// Admin nomidan avtomatik javoblar (chatda).
import { addMessage, getMessages } from './chatStore';
import { getAutoReplies, matchRule } from './autoReplyStore';

const QUIET = 12 * 3600 * 1000;

export const STATUS_TEXT = {
  sent: (ref) => `📦 ${ref}: skin yuborildi. Steam trade takliflaringizni tekshiring.`,
  done: (ref) => `✅ ${ref}: savdo yakunlandi. Ishonchingiz uchun rahmat!`,
  cancelled: (ref) => `❌ ${ref}: savdo bekor qilindi. Savolingiz bo'lsa shu yerga yozing.`,
};

export const SELL_STATUS_TEXT = {
  accepted: (ref) => `📥 ${ref}: skiningiz qabul qilindi. Endi to'lovni o'tkazamiz.`,
  paid: (ref) => `💰 ${ref}: to'lov o'tkazildi. Ishonchingiz uchun rahmat!`,
  frozen: (ref) => `💰 ${ref}: pul muzlatilgan balansingizga tushdi. Savdo tugagach haqiqiy balansga o'tadi.`,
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

// Sozlamadagi tayyor javob: 'order' | 'sell'
export async function autoTemplate(user, key) {
  const t = (await getAutoReplies())[key];
  if (t?.on) await autoReply(user, t.text);
}

// Foydalanuvchi o'zi yozganda: kalit so'z bo'lsa shu javob, aks holda 12 soatda bir marta salomlashuv
export async function replyToUser(user, text) {
  const [settings, { messages }] = await Promise.all([getAutoReplies(), getMessages(String(user.steamid))]);
  const recent = (ms) => messages.filter((m) => m.from === 'admin' && Date.now() - m.at < ms);
  const rule = matchRule(settings.rules, text);
  if (rule) {
    // bir xil javobni 10 daqiqa ichida takrorlamaymiz
    if (!recent(10 * 60 * 1000).some((m) => m.text === rule.text)) await autoReply(user, rule.text);
  } else if (settings.greeting.on && !recent(QUIET).length) {
    await autoReply(user, settings.greeting.text);
  }
}
