// Admin nomidan avtomatik javoblar (chatda).
import { addMessage, getMessages } from './chatStore';
import { getAutoReplies, matchRule } from './autoReplyStore';

const DAY = 24 * 3600 * 1000;

export const STATUS_TEXT = {
  sent: (ref) => `📦 ${ref}: skin yuborildi. Steam trade takliflaringizni tekshiring.`,
  done: (ref) => `✅ ${ref}: savdo yakunlandi. Ishonchingiz uchun rahmat!`,
  cancelled: (ref) => `❌ ${ref}: savdo bekor qilindi. Savolingiz bo'lsa shu yerga yozing.`,
};

export const SELL_STATUS_TEXT = {
  accepted: (ref) => `📥 ${ref}: skiningiz qabul qilindi. Endi to'lovni o'tkazamiz.`,
  paid: (ref) => `💰 ${ref}: to'lov o'tkazildi. Ishonchingiz uchun rahmat!`,
  frozen: (ref) => `💰 ${ref}: savdo yakunlandi, pul muzlatilgan balansingizga tushdi. Admin uni keyinroq haqiqiy balansga o'tkazadi.`,
  released: (ref) => `✅ ${ref}: pul haqiqiy balansingizga o'tdi. Ishonchingiz uchun rahmat!`,
  rejected: (ref) => `❌ ${ref}: ariza rad etildi. Sababini shu chatda so'rashingiz mumkin.`,
};

// kind 'auto' — admin ro'yxatida bu "javob berildi" deb hisoblanmaydi
export async function autoReply(user, text, kind = 'auto') {
  try {
    await addMessage(user, { from: 'admin', text, kind });
  } catch (e) {
    console.error('[autoReply]', e?.message);
  }
}

// oxirgi 24 soatdagi admin xabarlari (avto javob ham shu yerda)
const lastDay = async (user) => (await getMessages(String(user.steamid))).messages.filter((m) => m.from === 'admin' && Date.now() - m.at < DAY);

// Sozlamadagi tayyor javob: 'order' | 'sell' — bir xil matn kuniga bir marta
export async function autoTemplate(user, key) {
  const t = (await getAutoReplies())[key];
  if (t?.on && !(await lastDay(user)).some((m) => m.text === t.text)) await autoReply(user, t.text);
}

// Foydalanuvchi o'zi yozganda: bir odamga kuniga ko'pi bilan bitta avto javob.
// Kalit so'z bo'lsa shu javob, aks holda salomlashuv (admin o'zi yozgan bo'lsa salomlashmaymiz).
export async function replyToUser(user, text) {
  const [settings, recent] = await Promise.all([getAutoReplies(), lastDay(user)]);
  if (recent.some((m) => m.kind === 'auto')) return;
  const rule = matchRule(settings.rules, text);
  if (rule) await autoReply(user, rule.text);
  else if (settings.greeting.on && !recent.length) await autoReply(user, settings.greeting.text);
}
