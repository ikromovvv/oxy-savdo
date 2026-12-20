// Admin nomidan avtomatik javoblar (chatda).
import { addMessage, getMessages } from './chatStore';

const QUIET = 12 * 3600 * 1000;

export const ORDER_THANKS = "Assalomu alaykum! Buyurtmangiz adminga yuborildi. Ishonchingiz uchun rahmat! To'lov tartibini shu chatda yozamiz — boshqa odamga pul o'tkazmang.";
export const SELL_THANKS = "Assalomu alaykum! Arizangiz adminga yuborildi. Ishonchingiz uchun rahmat! Admin javob bermaguncha hech kimga skin yubormang.";
export const CHAT_HELLO = 'Assalomu alaykum! Xabaringiz adminga yetdi, tez orada javob beramiz. Ishonchingiz uchun rahmat!';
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

export async function autoReply(user, text) {
  try {
    await addMessage(user, { from: 'admin', text });
  } catch (e) {
    console.error('[autoReply]', e?.message);
  }
}

// Foydalanuvchi o'zi yozganda: oxirgi 12 soatda admindan xabar bo'lmasa, bir marta salomlashamiz
export async function greetIfQuiet(user) {
  const { messages } = await getMessages(String(user.steamid));
  if (!messages.some((m) => m.from === 'admin' && Date.now() - m.at < QUIET)) await autoReply(user, CHAT_HELLO);
}
