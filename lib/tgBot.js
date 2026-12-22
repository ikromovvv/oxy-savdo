// Bot bilan shaxsiy suhbat: /start bosilganda skinlar Mini App (web app) tugmasi yuboriladi.
// Webhook'da "message" ham yoqilgan bo'lishi kerak:
//   allowed_updates=["channel_post","edited_channel_post","message"]

import { addBotAdmin, findBotAdmin, isOwner, listBotAdmins, parseAdminCommand, removeBotAdmin } from './botAdmins';

import { rememberAdminChat } from './adminNotify';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://oxy-savdo.vercel.app').replace(/\/+$/, '');

export async function handleBotMessage(update) {
  const msg = update?.message;
  if (!msg) return { skip: 'no_message' };

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { skip: 'no_bot_token' };

  // /id (yoki /chatid) — istalgan chatda shu chatning ID'sini yuboradi (guruhni ulash uchun kerak)
  if (/^\/(id|chatid)(@\w+)?(\s|$)/i.test(msg.text || '')) {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: msg.chat.id,
        text: `Chat ID: <code>${msg.chat.id}</code>`,
        parse_mode: 'HTML',
        ...(msg.message_id ? { reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true } } : {}),
      }),
    });
    return r.ok ? { ok: true, replied: 'id' } : { error: `sendMessage_${r.status}` };
  }

  if (msg.chat?.type !== 'private') return { skip: 'not_private_message' };

  await rememberAdminChat(msg.from, msg.chat.id).catch(() => {});

  // /admin, /admin_qush, /admin_ochir — begona odamga oddiy /start javobi ketadi
  const cmd = parseAdminCommand(msg.text);
  if (cmd && msg.from && (isOwner(msg.from.username) || (await findBotAdmin(msg.from)))) {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: msg.chat.id, text: await adminReply(cmd, msg.from) }),
    });
    return r.ok ? { ok: true, replied: 'admin' } : { error: `sendMessage_${r.status}` };
  }

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: msg.chat.id,
      text: 'OXY SAVDO — CS2 skinlar. Kanaldagi barcha skinlarni ilova ichida ko\'ring:',
      reply_markup: {
        inline_keyboard: [[{ text: '🎮 Skinlarni ko\'rish', web_app: { url: `${SITE}/telegram-skinlar` } }]],
      },
    }),
  });
  // 200 qaytaramiz: xato bo'lsa Telegram bir xil /start'ni qayta-qayta yubormasin
  if (!res.ok) return { error: `sendMessage_${res.status}` };
  return { ok: true, replied: true };
}

// Admin ro'yxati rozigrish boti bilan umumiy (lib/botAdmins.js) va saytda ham chiqadi
async function adminReply({ action, id, username, name }, from) {
  if (action === 'list') {
    const lines = (await listBotAdmins()).map((a) => `• ${a.id ? `ID ${a.id}` : `@${a.username}`}${a.name ? ` — ${a.name}` : ''}${a.owner ? ' (egasi)' : ''}`);
    return `Bot adminlari:\n${lines.join('\n')}\n\nQo'shish: /admin_qush @username Ism\nO'chirish: /admin_ochir @username`;
  }
  if (!isOwner(from.username)) return "Adminlarni faqat bot egasi qo'sha va o'chira oladi.";
  const who = id ? { id } : username ? { username } : null;
  if (!who) return "Username yoki ID yozing: /admin_qush @username Ism\nUsername'i yo'q odam botga /id deb yozsin.";
  const label = id ? `ID ${id}` : `@${username}`;
  if (isOwner(username)) return `${label} — bot egasi.`;
  if (action === 'add') {
    await addBotAdmin(who, name);
    return `✅ ${label} admin qilindi.\nSavdo xabarlarini olishi uchun u shu botga /start bossin.`;
  }
  return (await removeBotAdmin(who)) ? `🗑 ${label} adminlardan o'chirildi.` : `${label} ro'yxatda yo'q.`;
}
