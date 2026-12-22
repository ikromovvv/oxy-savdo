// Savdo xabarlarini (yangi buyurtma, sotish arizasi) bot adminlariga shaxsiy yuborish — do'kon boti orqali.
// Telegram bot faqat o'ziga yozgan odamga xabar yubora oladi: admin botga bir marta /start bosishi kerak.
// Username bilan qo'shilgan adminning chat ID'si o'sha paytda eslab qolinadi.
import { findBotAdmin, listBotAdmins } from './botAdmins';
import { readDoc, writeDoc } from './jsonStore';

const CHATS = 'bot_admin_chats'; // { "username": chatId }

export async function rememberAdminChat(from, chatId) {
  if (!from?.username || !(await findBotAdmin(from))) return;
  const chats = (await readDoc(CHATS, {})) || {};
  const key = from.username.toLowerCase();
  if (chats[key] !== chatId) await writeDoc(CHATS, { ...chats, [key]: chatId });
}

// Asosiy chat (TELEGRAM_CHAT_ID) xabarni o'zi oladi — unga takror yuborilmaydi. Xato buyurtmani to'xtatmaydi.
export async function notifyBotAdmins(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return 0;
  try {
    const chats = (await readDoc(CHATS, {})) || {};
    const ids = new Set(
      (await listBotAdmins())
        .map((a) => String(a.id || chats[a.username?.toLowerCase()] || ''))
        .filter((id) => id && id !== String(process.env.TELEGRAM_CHAT_ID || ''))
    );
    const results = await Promise.all(
      [...ids].map((chat_id) =>
        fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ chat_id, text, disable_web_page_preview: true }),
          signal: AbortSignal.timeout(5000),
        })
          .then((r) => r.ok)
          .catch(() => false)
      )
    );
    return results.filter(Boolean).length;
  } catch (e) {
    console.error('[adminNotify] xato:', e?.message);
    return 0;
  }
}
