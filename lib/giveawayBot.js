// Rozigrysh boti: /start -> kanalga obunani tekshiradi (saytga havola beradi).
// Alohida bot tokeni: GIVEAWAY_BOT_TOKEN (asosiy bot tokenidan farqli). Bot kanalda ADMIN bo'lishi kerak
// (aks holda Telegram getChatMember'ga ruxsat bermaydi).
//
// Webhook:
//   https://api.telegram.org/bot<GIVEAWAY_BOT_TOKEN>/setWebhook
//     ?url=https://<domen>/api/giveaway/webhook
//     &secret_token=<GIVEAWAY_WEBHOOK_SECRET>
//     &allowed_updates=["message","callback_query"]

import { createSessionToken, verifySessionToken } from './session';
import { addBotAdmin, findBotAdmin, isOwner, listBotAdmins, parseAdminCommand, removeBotAdmin } from './botAdmins';
import { POST_RULES, esc, prizeText, resultText, visibleLength, winnersTable } from './rafflePost';
import { readValue, takeLock, writeValue } from './raffleStore';
import { formatEndTime, parseEndTime } from './raffleTime';
import { getEntry, isEligible, linkSteam, listEntries, listWinners, recordWinner, resetEntries, setSubscribed, upsertEntry } from './giveawayStore';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://oxy-savdo.vercel.app').replace(/\/+$/, '');
// foydalanuvchiga ko'rsatiladigan sayt havolasi
const PUBLIC_SITE = 'https://oxyshop.uz';
const channelName = () => (process.env.GIVEAWAY_CHANNEL || process.env.TG_CHANNEL || 'oxyskinshop').trim().replace(/^@\s*/, '');
// Yopiq kanal bo'lsa GIVEAWAY_CHANNEL raqamli ID (-100...) va GIVEAWAY_CHANNEL_LINK (taklif havolasi) beriladi
// Kanal ID'si doim manfiy (-100...); minus tushib qolgan bo'lsa ham to'g'rilab olamiz
const channelId = () => {
  const c = channelName().trim();
  return /^-?\d+$/.test(c) ? Number(c.startsWith('-') ? c : `-${c}`) : `@${c}`;
};
const channelLink = () => process.env.GIVEAWAY_CHANNEL_LINK || `https://t.me/${channelName()}`;
const channelLabel = () => (/^-?\d+$/.test(channelName()) ? 'skin kanali' : `@${channelName()}`);
const LINK_TTL_MS = 30 * 60 * 1000;

export const giveawayEnabled = () => Boolean(process.env.GIVEAWAY_BOT_TOKEN);

export async function tgCall(method, body) {
  const token = process.env.GIVEAWAY_BOT_TOKEN;
  if (!token) throw new Error('GIVEAWAY_BOT_TOKEN sozlanmagan');
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  return tgResult(res);
}

async function tgResult(res) {
  const data = await res.json().catch(() => ({}));
  if (!data.ok) {
    const err = new Error(data.description || `telegram_${res.status}`);
    err.code = data.error_code || res.status;
    throw err;
  }
  return data.result;
}

// photo — Telegram file_id (botga yuborilgan rasm) yoki Blob (saytdan yuklangan fayl)
async function sendPhoto({ chat_id, photo, caption, parse_mode, reply_markup }) {
  if (typeof photo === 'string') return tgCall('sendPhoto', { chat_id, photo, caption, parse_mode, reply_markup });
  const token = process.env.GIVEAWAY_BOT_TOKEN;
  if (!token) throw new Error('GIVEAWAY_BOT_TOKEN sozlanmagan');
  const form = new FormData();
  form.append('chat_id', String(chat_id));
  form.append('photo', photo, 'sovga.jpg');
  if (caption) form.append('caption', caption);
  if (parse_mode) form.append('parse_mode', parse_mode);
  if (reply_markup) form.append('reply_markup', JSON.stringify(reply_markup));
  return tgResult(await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: 'POST', body: form, cache: 'no-store' }));
}

// Kanalga obuna bo'lganmi? Tekshirib bo'lmasa (bot admin emas) — xato tashlaydi.
export async function isSubscribed(userId) {
  const m = await tgCall('getChatMember', { chat_id: channelId(), user_id: userId });
  return ['member', 'administrator', 'creator'].includes(m.status) || (m.status === 'restricted' && m.is_member === true);
}

// Saytga o'tish uchun imzolangan, 30 daqiqalik havola tokeni
export function makeLinkToken(tgId, username) {
  return createSessionToken({ typ: 'gw', tg: Number(tgId), u: username || null, exp: Date.now() + LINK_TTL_MS });
}
export function readLinkToken(token) {
  const p = verifySessionToken(token);
  return p && p.typ === 'gw' && Number.isFinite(p.tg) ? { tgId: p.tg, username: p.u || null } : null;
}

const mark = (ok) => (ok ? '✅' : '❌');

export function statusText(entry, { subUnknown = false } = {}) {
  const sub = Boolean(entry?.subscribed);
  // obunani tekshirib bo'lmagan bo'lsa (bot kanalda admin emas) ❌ emas, ⚠️ ko'rsatamiz
  let t = `${subUnknown ? '⚠️' : mark(sub)} ${channelLabel()} kanaliga obuna`;
  t += isEligible(entry)
    ? "\n\n🎉 Siz rozigrishda ishtirok etyapsiz! Omad tilaymiz."
    : "\n\nKanalga obuna bo'lib, \"Qayta tekshirish\" tugmasini bosing.";
  return `${t}\n\n🌐 ${PUBLIC_SITE}`;
}

function keyboard(entry) {
  const rows = [];
  if (!entry?.subscribed) rows.push([{ text: '📢 Kanalga o‘tish', url: channelLink() }]);
  rows.push([{ text: '🌐 oxyshop.uz', url: PUBLIC_SITE }]);
  rows.push([{ text: '🔄 Qayta tekshirish', callback_data: 'check' }]);
  return { inline_keyboard: rows };
}

// Obunani tekshirib, holatni yangilaydi. Qaytaradi: { entry, subError }
export async function refreshEntry(user) {
  const tgId = user.id;
  const username = user.username || null;
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ') || null;
  let subscribed = false;
  let subError = null;
  try {
    subscribed = await isSubscribed(tgId);
  } catch (e) {
    subError = e.message || 'check_failed';
    console.error('[giveaway] getChatMember xato:', subError);
  }
  const entry = await upsertEntry({ tgId, username, name, subscribed });
  return { entry, subError };
}

async function sendStatus(chatId, user, intro) {
  const { entry, subError } = await refreshEntry(user);
  const body = subError
    ? `Obunani tekshirib bo'lmadi. Bot kanalda admin bo'lishi kerak — admin bilan bog'laning.
(${subError})`
    : statusText(entry);
  await tgCall('sendMessage', {
    chat_id: chatId,
    text: `${intro ? `${intro}\n\n` : ''}${body}`,
    reply_markup: keyboard(entry),
    disable_web_page_preview: true,
  });
}

// ---- Kanalga rozigrish posti (Randomizer botiga o'xshash): admin botda /yangi yozadi, bot kanalga post + "Qatnashish" tugmasi qo'yadi
let botUsernameCache = null;
async function botUsername() {
  if (process.env.GIVEAWAY_BOT_USERNAME) return process.env.GIVEAWAY_BOT_USERNAME.replace(/^@/, '');
  if (!botUsernameCache) botUsernameCache = (await tgCall('getMe', {})).username;
  return botUsernameCache;
}

// Bot adminlari: egalar, botda qo'shilganlar (lib/botAdmins) yoki kanal adminlari
async function isBotAdmin(user) {
  if (await findBotAdmin(user)) return true;
  try {
    const m = await tgCall('getChatMember', { chat_id: channelId(), user_id: user.id });
    return m.status === 'administrator' || m.status === 'creator';
  } catch {
    return false;
  }
}

async function eligibleCount() {
  return (await listEntries()).filter(isEligible).length;
}

// GIVEAWAY_WEBAPP (BotFather /newapp dagi qisqa nom) berilsa, "Qatnashish" tugmasi Mini App'ni ochadi (Randomizer kabi),
// aks holda oddiy callback tugma ishlaydi. Mini App'ga xabar ID'si startapp orqali uzatiladi (tugmadagi sonni yangilash uchun).
async function postKeyboard(msgId = null) {
  const bot = await botUsername();
  const app = (process.env.GIVEAWAY_WEBAPP || '').trim();
  const count = await eligibleCount();
  const label = (await readValue('gw:button')) || DEFAULT_BUTTON;
  const join = app
    ? { text: `${label} · ${count}`, url: `https://t.me/${bot}/${app}${msgId ? `?startapp=${msgId}` : ''}` }
    : { text: `${label} · ${count}`, callback_data: 'join' };
  return {
    inline_keyboard: [[join], [{ text: '🤖 Shartlarni tekshirish', url: `https://t.me/${bot}?start=check` }]],
  };
}

// /yangi <matn> (yoki rasm + izohda /yangi <matn>) — faqat adminlar uchun
async function handleNewGiveaway(m) {
  if (!(await isBotAdmin(m.from))) {
    await tgCall('sendMessage', { chat_id: m.chat.id, text: "Bu buyruq faqat kanal adminlari uchun." });
    return;
  }
  const raw = m.text || m.caption || '';
  const body = raw.replace(/^\/yangi(@\w+)?/i, '').trim();
  if (!body) {
    await startWizard(m);
    return;
  }
  const photo = m.photo?.length ? m.photo[m.photo.length - 1].file_id : null;
  const messageId = await publishGiveaway({ text: body, photo });
  await tgCall('sendMessage', { chat_id: m.chat.id, text: `✅ Post kanalga yuborildi (xabar ${messageId}).` });
}

// Kanalga "Qatnashish" tugmali rozigrish posti. -> xabar raqami
export async function publishGiveaway({ text: body, html = null, photo = null, button = null, chat = null }) {
  const chatId = chat || channelId();
  // yangi post chiqsa, oldingisiga qo'yilgan avto yakunlash bekor bo'ladi
  await writeValue('gw:auto', null);
  await writeValue('gw:button', button || DEFAULT_BUTTON);
  await writeValue('gw:target', chat);
  const reply_markup = await postKeyboard();
  const msg = html ? { text: html, parse_mode: 'HTML' } : { text: `${body}${POST_RULES}`.slice(0, photo ? 1024 : 4096) };
  const sent = photo
    ? await sendPhoto({ chat_id: chatId, photo, caption: msg.text, parse_mode: msg.parse_mode, reply_markup })
    : await tgCall('sendMessage', { chat_id: chatId, ...msg, reply_markup, disable_web_page_preview: true });
  if (process.env.GIVEAWAY_WEBAPP) {
    // Mini App havolasiga xabar ID'sini qo'shamiz
    await tgCall('editMessageReplyMarkup', {
      chat_id: chatId,
      message_id: sent.message_id,
      reply_markup: await postKeyboard(sent.message_id),
    }).catch((e) => console.error('[giveaway] tugma yangilanmadi:', e.message));
  }
  return sent.message_id;
}

export const postFits = (html, withPhoto) => visibleLength(html) <= (withPhoto ? 1024 : 4096);
export const channelInfo = () => ({ label: channelLabel(), link: channelLink() });

// Kanalga chiqarmasdan, tanlangan xabar namunasini botning EGASIGA (shaxsiy chat) yuboradi.
// kind: post | bot | result | prize. Post'dan boshqalari tepasida "NAMUNA" deb belgilanadi.
export async function sendPreview({ kind = 'post', html = '', photo = null, skin = '' }) {
  const me = (await listEntries()).find((e) => isOwner(e.tgUsername));
  if (!me) return false;
  const send = (text, reply_markup) => tgCall('sendMessage', { chat_id: me.tgId, text, parse_mode: 'HTML', reply_markup, disable_web_page_preview: true });
  const label = '👀 <i>NAMUNA (faqat sizga)</i>\n\n';
  if (kind === 'bot') {
    await send(label + esc(statusText({ subscribed: true, joined: true })), keyboard({ subscribed: true }));
  } else if (kind === 'result') {
    await send(label + resultText([me], (await eligibleCount()) || 1), { inline_keyboard: [[{ text: "🛒 Skinlarni ko'rish", url: `${SITE}/telegram-skinlar` }]] });
  } else if (kind === 'prize') {
    await send(label + prizeText(skin || '★ Skin nomi', me));
  } else if (photo) {
    await sendPhoto({ chat_id: me.tgId, photo, caption: html, parse_mode: 'HTML', reply_markup: await postKeyboard() });
  } else await send(html, await postKeyboard());
  return true;
}

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const MAX_WINNERS = 20;
export { prizeText, winnersTable };

// /golib [soni] — g'olib(lar)ni tanlaydi. Avval har bir nomzodning obunasi qayta tekshiriladi,
// oldingi g'oliblar qayta tanlanmaydi (shuning uchun /golib ni qayta yuborish = qayta tanlash).
async function handleDraw(m) {
  if (!(await isBotAdmin(m.from))) {
    await tgCall('sendMessage', { chat_id: m.chat.id, text: "Bu buyruq faqat adminlar uchun." });
    return;
  }
  const arg = Number(m.text.replace(/^\/golib(@\w+)?/i, '').trim());
  // menyudan bosilganda buyruq darhol yuboriladi — shuning uchun sonsiz /golib hech kimni tanlamaydi
  if (!(Number.isInteger(arg) && arg >= 1)) {
    await tgCall('sendMessage', { chat_id: m.chat.id, text: `G'olib kanalga e'lon qilinadi. Tasdiqlash uchun nechta g'olib kerakligini yozing:\n/golib 1\n\nHozir ishtirokchilar: ${await eligibleCount()}` });
    return;
  }
  const count = Math.min(arg, MAX_WINNERS);

  await writeValue('gw:auto', null); // qo'lda tanlandi — avto tanlash kerak emas
  const { winners, announced } = await drawWinners(count);
  if (!winners.length) {
    await tgCall('sendMessage', { chat_id: m.chat.id, text: "Shartni bajargan (va hali yutmagan) ishtirokchi yo'q." });
    return;
  }
  const detail = winners.map((w, i) => `${i + 1}. ${w.tgUsername ? '@' + w.tgUsername : w.tgName || w.tgId} ${w.steamid ? ` — Steam: ${w.steamName || '—'} (https://steamcommunity.com/profiles/${w.steamid})` : ''}`);
  await tgCall('sendMessage', {
    chat_id: m.chat.id,
    text: `✅ ${winners.length} ta g'olib tanlandi${announced ? " va kanalga e'lon qilindi" : ", lekin kanalga e'lon yuborilmadi"}:\n${detail.join('\n')}${winners.length < count ? `\n\n(so'ralgan ${count} ta, nomzod yetmadi)` : ''}`,
    disable_web_page_preview: true,
  });
}

// G'olib(lar)ni tanlaydi, kanalga va g'oliblarga e'lon qiladi. -> { winners, pool, announced }
export async function drawWinners(want = 1) {
  const count = Math.min(Math.max(1, Math.floor(Number(want)) || 1), MAX_WINNERS);
  const won = new Set((await listWinners()).map((w) => w.tgId));
  const candidates = (await listEntries()).filter((e) => e.joined && !won.has(e.tgId));
  const valid = [];
  for (const e of shuffle(candidates)) {
    let sub = e.subscribed;
    try {
      sub = await isSubscribed(e.tgId);
      if (sub !== e.subscribed) await setSubscribed(e.tgId, sub);
    } catch {
      // tekshirib bo'lmasa — oxirgi ma'lum holat
    }
    if (sub) valid.push(e);
    if (valid.length >= count) break;
  }
  if (!valid.length) return { winners: [], pool: 0, announced: false };

  for (const w of valid) {
    await recordWinner({ tgId: w.tgId, steamid: w.steamid, note: `${valid.length}/${count} g'olib` });
  }
  const pool = await eligibleCount();
  const announce = resultText(valid, pool);
  // g'oliblarning o'ziga ham xuddi shu natija boradi
  for (const w of valid) {
    await tgCall('sendMessage', { chat_id: w.tgId, text: announce, parse_mode: 'HTML', disable_web_page_preview: true }).catch(() => {});
  }
  let announced = true;
  await tgCall('sendMessage', { chat_id: (await readValue('gw:target')) || channelId(), text: announce, parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: { inline_keyboard: [[{ text: '🛒 Skinlarni ko\'rish', url: `${SITE}/telegram-skinlar` }]] } }).catch((e) => {
    announced = false;
    console.error('[giveaway] g\'olib e\'lon qilinmadi:', e.message);
  });
  return { winners: valid, pool, announced };
}

// /yutuq @username Skin nomi — adminning o'zi tanlagan ishtirokchiga shaxsiy yutuq xabari.
// Skin rasmiga shu matnni izoh qilib yuborilsa, xabar rasm bilan boradi. Kanalga e'lon qilinmaydi.
// Faqat botda /start bosgan foydalanuvchiga yuboriladi (Telegram boshqasiga yozishga ruxsat bermaydi).
export function parsePrize(text) {
  const m = String(text || '').match(/^\/yutuq(?:@\w+)?\s+@?([A-Za-z0-9_]{3,32})\s+([\s\S]+)$/i);
  return m ? { username: m[1], skin: m[2].trim().slice(0, 200) } : null;
}
async function handlePrize(m) {
  const reply = (text) => tgCall('sendMessage', { chat_id: m.chat.id, text });
  if (!(await isBotAdmin(m.from))) return reply('Bu buyruq faqat adminlar uchun.');
  const p = parsePrize(m.text || m.caption);
  if (!p) return reply('Yozilishi: /yutuq @username Skin nomi\n(skin rasmi bilan yuborsangiz ham bo\'ladi)');
  const entry = (await listEntries()).find((e) => (e.tgUsername || '').toLowerCase() === p.username.toLowerCase());
  if (!entry) return reply(`@${p.username} botda topilmadi. U avval botga /start bosishi kerak.`);
  const photo = m.photo?.length ? m.photo[m.photo.length - 1].file_id : null;
  try {
    await sendPrize(entry, p.skin, photo);
  } catch (e) {
    return reply(`Xabar yuborilmadi: ${e.message}`);
  }
  return reply(`✅ @${p.username} ga yuborildi: ${p.skin}`);
}

// Tanlangan ishtirokchiga shaxsiy yutuq xabari (kanalga chiqmaydi)
export async function sendPrize(entry, skin, photo = null) {
  const text = prizeText(skin, entry);
  if (photo) await sendPhoto({ chat_id: entry.tgId, photo, caption: text, parse_mode: 'HTML' });
  else await tgCall('sendMessage', { chat_id: entry.tgId, text, parse_mode: 'HTML' });
  await recordWinner({ tgId: entry.tgId, steamid: entry.steamid, note: `/yutuq: ${skin}` });
}

// /reset ha — hamma ishtirokchilarni o'chiradi (tasdiqlash so'zi bilan)
async function handleReset(m) {
  if (!(await isBotAdmin(m.from))) {
    await tgCall('sendMessage', { chat_id: m.chat.id, text: "Bu buyruq faqat adminlar uchun." });
    return;
  }
  if (m.text.replace(/^\/reset(@\w+)?/i, '').trim().toLowerCase() !== 'ha') {
    await tgCall('sendMessage', { chat_id: m.chat.id, text: "Yangi rozigrish boshlanadi: hamma ishtirokchi nolga tushadi va g'oliblar tarixi tozalanadi. Steam bog'lanishlari saqlanadi.\nTasdiqlash: /reset ha" });
    return;
  }
  await writeValue('gw:auto', null);
  const n = await resetEntries();
  await tgCall('sendMessage', { chat_id: m.chat.id, text: `✅ Yangi rozigrish: ${n} ta ishtirokchi nolga tushirildi (Steam bog'lanishlari saqlandi). Hisob 0.` });
}

// Kanaldagi "Qatnashish" tugmasi bosildi
async function handleJoin(q) {
  const { entry, subError } = await refreshEntry(q.from);
  let text;
  if (subError) text = "Obunani tekshirib bo'lmadi. Keyinroq urinib ko'ring.";
  else if (isEligible(entry)) text = "✅ Siz rozigrishda ishtirok etyapsiz! Omad!";
  else {
    const miss = [];
    if (!entry.subscribed) miss.push("kanalga obuna");
    text = `❌ Yetishmayapti: ${miss.join(' va ')}.\n"Shartlarni tekshirish" tugmasini bosing.`;
  }
  await tgCall('answerCallbackQuery', { callback_query_id: q.id, text, show_alert: true }).catch(() => {});
  if (q.message?.chat?.id && q.message?.message_id) {
    // tugmadagi sonni yangilaymiz (o'zgarmagan bo'lsa Telegram xato qaytaradi — e'tiborsiz)
    tgCall('editMessageReplyMarkup', {
      chat_id: q.message.chat.id,
      message_id: q.message.message_id,
      reply_markup: await postKeyboard(),
    }).catch(() => {});
  }
}

// Mini App: foydalanuvchi holati. Shartlar bajarilgan bo'lsa ishtirokchi hisoblanadi; kanaldagi tugma soni yangilanadi.
export async function joinStatus(user, msgId = null) {
  const { entry, subError } = await refreshEntry(user);
  const out = {
    subscribed: Boolean(entry.subscribed),
    eligible: isEligible(entry),
    checkFailed: Boolean(subError),
    channelLink: channelLink(),
    channelLabel: channelLabel(),
    siteUrl: PUBLIC_SITE,
  };
  out.count = await eligibleCount();
  if (msgId) {
    tgCall('editMessageReplyMarkup', { chat_id: (await readValue('gw:target')) || channelId(), message_id: msgId, reply_markup: await postKeyboard(msgId) }).catch(() => {});
  }
  return out;
}

// /admin — ro'yxat; /admin_qush @user Ism, /admin_ochir @user — faqat bot egasi
async function handleAdmins(m, cmd) {
  const reply = (text) => tgCall('sendMessage', { chat_id: m.chat.id, text });
  if (!(await isBotAdmin(m.from))) return reply('Bu buyruq faqat adminlar uchun.');
  const help = "Qo'shish: /admin_qush @username Ism\nO'chirish: /admin_ochir @username\n\nUsername'i bo'lmasa: u odam botga /id yozadi, keyin /admin_qush <raqam> Ism";
  const label = (a) => (a.id ? `ID ${a.id}` : `@${a.username}`);
  if (cmd.action !== 'list') {
    if (!isOwner(m.from.username)) return reply("Admin qo'shish va o'chirish faqat bot egasiga mumkin.");
    if (!cmd.username && !cmd.id) return reply(help);
    if (isOwner(cmd.username)) return reply(`@${cmd.username} — bot egasi, ro'yxatda doim turadi.`);
    if (cmd.action === 'add') await addBotAdmin(cmd, cmd.name);
    else if (!(await removeBotAdmin(cmd))) return reply(`${label(cmd)} ro'yxatda yo'q.`);
  }
  const lines = (await listBotAdmins()).map((a) => `• ${label(a)}${a.name ? ` — ${a.name}` : ''}${a.owner ? ' (egasi)' : ''}`);
  return reply(`Bot adminlari:\n${lines.join('\n')}\n\n${help}`);
}

// Telegram'dagi "Menyu" tugmasi: hammaga umumiy buyruqlar, adminlarga qo'shimcha boshqaruv buyruqlari
const USER_COMMANDS = [
  { command: 'start', description: 'Bosh menyu' },
  { command: 'rozigrish', description: 'Rozigrish holati' },
  { command: 'kanal', description: 'Kanalimiz' },
];
const ADMIN_COMMANDS = [
  USER_COMMANDS[0],
  { command: 'yangi', description: 'Yangi rozigrish' },
  USER_COMMANDS[1],
  { command: 'golib', description: "G'olib tanlash" },
  USER_COMMANDS[2],
  { command: 'admin', description: 'Adminlar' },
  { command: 'reset', description: 'Nolga tushirish' },
];
const menuDone = new Set(); // server nusxasi bo'yicha bir marta yetadi
async function setupMenu(m) {
  if (menuDone.has(m.from.id)) return;
  try {
    if (!menuDone.has('default')) {
      await tgCall('setMyCommands', { commands: USER_COMMANDS, scope: { type: 'all_private_chats' } });
      await tgCall('setChatMenuButton', { menu_button: { type: 'commands' } });
      menuDone.add('default');
    }
    const scope = { type: 'chat', chat_id: m.chat.id };
    if (await isBotAdmin(m.from)) await tgCall('setMyCommands', { commands: ADMIN_COMMANDS, scope });
    else await tgCall('deleteMyCommands', { scope }); // adminlikdan olingan bo'lsa eski menyu qolmasin
    menuDone.add(m.from.id);
  } catch (e) {
    console.error("[giveaway] menyu o'rnatilmadi:", e.message);
  }
}

// /rozigrish — joriy holat; adminga oxirgi g'oliblar ham ko'rsatiladi
async function handleStatus(m) {
  const { entry, subError } = await refreshEntry(m.from);
  let text = `🎁 Joriy rozigrish\n\nIshtirokchilar: ${await eligibleCount()}\n\n`;
  text += subError ? "Obunani tekshirib bo'lmadi. Keyinroq urinib ko'ring." : statusText(entry);
  if (await isBotAdmin(m.from)) {
    const byId = new Map((await listEntries()).map((e) => [e.tgId, e]));
    const last = (await listWinners()).slice(0, 5).map((w) => {
      const e = byId.get(w.tgId);
      return `• ${e?.tgUsername ? '@' + e.tgUsername : e?.tgName || `ID ${w.tgId}`}`;
    });
    text += `\n\nOxirgi g'oliblar:\n${last.join('\n') || "hali yo'q"}`;
  }
  await tgCall('sendMessage', { chat_id: m.chat.id, text, reply_markup: keyboard(entry), disable_web_page_preview: true });
}

// Pastdagi katta tugmalar: bosilganda matni yuboriladi va mos buyruqqa aylantiriladi
const BUTTONS = {
  '🎁 Rozigrish yaratish': '/yangi',
  '🏆 G‘olib tanlash': '/golib',
  '📋 Rozigrish holati': '/rozigrish',
  '📢 Kanalimiz': '/kanal',
  '👥 Adminlar': '/admin',
  '🌐 Saytimiz': '/sayt',
};
const USER_KEYBOARD = [['📋 Rozigrish holati'], ['📢 Kanalimiz', '🌐 Saytimiz']];
const ADMIN_KEYBOARD = [
  ['🎁 Rozigrish yaratish', '🏆 G‘olib tanlash'],
  ['📋 Rozigrish holati', '👥 Adminlar'],
  ['📢 Kanalimiz', '🌐 Saytimiz'],
];

// /start — bot menyusi: qisqa salom va pastdagi tugmalar; obuna bo'lmaganga obuna tugmalari ham
async function sendMenu(chatId, user) {
  const { entry, subError } = await refreshEntry(user);
  const rows = (await isBotAdmin(user)) ? ADMIN_KEYBOARD : USER_KEYBOARD;
  const line = subError
    ? "\n\n⚠️ Obunani tekshirib bo'lmadi. Keyinroq urinib ko'ring."
    : isEligible(entry)
      ? '\n\n✅ Siz rozigrishda ishtirok etyapsiz.'
      : '';
  const hello = user.first_name ? `👋 Salom, ${user.first_name}!` : '👋 Salom!';
  await tgCall('sendMessage', {
    chat_id: chatId,
    text: `${hello}\nOXY SAVDO rozigrish boti.${line}`,
    reply_markup: { keyboard: rows.map((r) => r.map((text) => ({ text }))), resize_keyboard: true, is_persistent: true },
  });
  if (!subError && !entry.subscribed) {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `Qatnashish uchun ${channelLabel()} kanaliga obuna bo'ling 👇`,
      reply_markup: { inline_keyboard: [[{ text: '📢 Obuna bo‘lish', url: channelLink() }], [{ text: '✅ Tekshirish', callback_data: 'menu' }]] },
    });
  }
}

// Menyudagi tugmalar — mos buyruqni bosgandek ishlaydi (ruxsat o'sha funksiyalarda tekshiriladi)
async function handleMenuButton(q) {
  const m = { chat: q.message.chat, from: q.from };
  if (q.data === 'menu') await sendMenu(m.chat.id, q.from);
  else if (q.data === 'status') await handleStatus({ ...m, text: '/rozigrish' });
  else if (q.data === 'new') await handleNewGiveaway({ ...m, text: '/yangi' });
  else if (q.data === 'draw') await handleDraw({ ...m, text: '/golib' });
  else if (q.data === 'admins') await handleAdmins(m, { action: 'list' });
  else return false;
  return true;
}

// ---- Bosqichma-bosqich rozigrish yaratish (matn -> tugma -> g'oliblar soni -> tugash vaqti -> tasdiq)
const DEFAULT_BUTTON = '🎁 Qatnashish';
const CANCEL = '❌ Bekor qilish';
const ADD_CHANNEL = '➕ Kanal qo‘shish';
const MANUAL = '✋ Qo‘lda yakunlayman';
const wizardKey = (id) => `gw:wizard:${id}`;
const replyKeyboard = (rows) => ({ keyboard: rows.map((r) => r.map((text) => ({ text }))), resize_keyboard: true });
const ask = (chatId, text, rows = []) => tgCall('sendMessage', { chat_id: chatId, text, reply_markup: replyKeyboard([...rows, [CANCEL]]) });
const menuKeyboard = () => ({ ...replyKeyboard(ADMIN_KEYBOARD), is_persistent: true });

async function startWizard(m) {
  await writeValue(wizardKey(m.from.id), { step: 'text' });
  await ask(m.chat.id, "1/4 · Rozigrish matnini yuboring.\nRasm qo'shmoqchi bo'lsangiz, rasmni matni bilan (izohida) yuboring.");
}

function postHtml(d) {
  const info = [`🏆 G'oliblar soni: ${d.winners}`, d.endAt ? `⏰ Yakuni: ${formatEndTime(d.endAt)}` : ''].filter(Boolean).join('\n');
  return `${esc(d.text)}\n\n${info}${esc(POST_RULES)}`;
}

// Post joylanadigan kanallar: asosiy kanal + botda qo'shilganlar
async function listTargets() {
  let title = channelLabel();
  try {
    title = (await tgCall('getChat', { chat_id: channelId() })).title || title;
  } catch {
    /* nomini olib bo'lmasa username ko'rsatiladi */
  }
  const extra = (await readValue('gw:channels')) || [];
  return [{ id: null, title }, ...extra].map((t, i, all) => {
    const same = all.slice(0, i).filter((o) => o.title === t.title).length;
    return { ...t, label: `📢 ${t.title}${same ? ` (${same + 1})` : ''}` };
  });
}

async function askChannel(chatId, intro) {
  const targets = await listTargets();
  await ask(chatId, `${intro}Qaysi kanalga joylaymiz?`, [...targets.map((t) => [t.label]), [ADD_CHANNEL]]);
}

// @username, t.me havolasi yoki kanaldan forward qilingan post -> ro'yxatga qo'shadi. Qaytaradi: xato matni yoki null
async function addTarget(m) {
  const fwd = m.forward_origin?.chat || m.forward_from_chat;
  const name = String(m.text || '').trim().match(/^(?:@|(?:https?:\/\/)?t\.me\/)([A-Za-z0-9_]{4,32})\/?$/i)?.[1];
  const ref = fwd?.type === 'channel' ? fwd.id : name ? `@${name}` : null;
  if (!ref) return 'Kanalning @username ini yozing yoki undan bitta postni shu yerga forward qiling.';
  let chat;
  try {
    chat = await tgCall('getChat', { chat_id: ref });
    const bot = await tgCall('getMe', {});
    const me = await tgCall('getChatMember', { chat_id: chat.id, user_id: bot.id });
    if (me.status !== 'administrator' || me.can_post_messages === false) throw new Error('bot_not_admin');
    const user = await tgCall('getChatMember', { chat_id: chat.id, user_id: m.from.id });
    if (!['administrator', 'creator'].includes(user.status)) return 'Siz bu kanalda admin emassiz.';
  } catch {
    return "Kanalni tekshirib bo'lmadi. Avval botni kanalga admin qilib qo'shing (post yozish huquqi bilan), keyin qayta yuboring.";
  }
  if (chat.type !== 'channel') return 'Bu kanal emas.';
  const list = ((await readValue('gw:channels')) || []).filter((t) => t.id !== chat.id);
  await writeValue('gw:channels', [...list, { id: chat.id, title: chat.title || String(ref) }].slice(-8));
  return null;
}

// Yaratish davom etayotgan bo'lsa xabarni shu yerda qabul qiladi -> true
async function handleWizard(m) {
  const key = wizardKey(m.from.id);
  const d = await readValue(key);
  if (!d) return false;
  const chatId = m.chat.id;
  const text = (m.text || m.caption || '').trim();
  const done = async (message) => {
    await writeValue(key, null);
    await tgCall('sendMessage', { chat_id: chatId, text: message, reply_markup: menuKeyboard() });
    return true;
  };
  if (text === CANCEL) return done('Bekor qilindi.');
  // boshqa buyruq yoki menyu tugmasi bosilsa, yaratish to'xtaydi va o'sha buyruq bajariladi
  if (text.startsWith('/')) {
    await writeValue(key, null);
    return false;
  }
  if (!(await isBotAdmin(m.from))) return done('Bu buyruq faqat adminlar uchun.');

  if (d.step === 'text') {
    const photo = m.photo?.length ? m.photo[m.photo.length - 1].file_id : null;
    if (!text) return ask(chatId, "Matn kerak. Rasm bo'lsa, matnni uning izohiga yozing.").then(() => true);
    if (!postFits(postHtml({ text, winners: MAX_WINNERS, endAt: Date.now() }), Boolean(photo))) {
      await ask(chatId, `Matn juda uzun${photo ? ' (rasm bilan joy kamroq)' : ''}. Qisqartirib qayta yuboring.`);
      return true;
    }
    await writeValue(key, { step: 'button', text, photo });
    await ask(chatId, "2/4 · Tugmada nima yozilsin? Tanlang yoki o'zingiz yozing.", [[DEFAULT_BUTTON, '🎉 Ishtirok etaman']]);
  } else if (d.step === 'button') {
    if (!text || text.length > 40) {
      await ask(chatId, "Tugma matni 40 belgidan oshmasin.", [[DEFAULT_BUTTON]]);
      return true;
    }
    await writeValue(key, { ...d, step: 'winners', button: text });
    await ask(chatId, `3/4 · Nechta g'olib bo'lsin? (1–${MAX_WINNERS})`, [['1', '2', '3'], ['5', '10']]);
  } else if (d.step === 'winners') {
    const n = Number(text);
    if (!Number.isInteger(n) || n < 1 || n > MAX_WINNERS) {
      await ask(chatId, `1 dan ${MAX_WINNERS} gacha son yozing.`);
      return true;
    }
    await writeValue(key, { ...d, step: 'end', winners: n });
    await ask(chatId, "4/4 · Qachon tugaydi? Toshkent vaqti bilan yozing: kun.oy soat:daqiqa\nMasalan: 31.12 20:00\n\nShu vaqtda g'olib o'zi tanlanib, kanalga e'lon qilinadi.", [[MANUAL]]);
  } else if (d.step === 'end') {
    const endAt = text === MANUAL ? null : parseEndTime(text);
    if (text !== MANUAL && !endAt) {
      await ask(chatId, "Tushunmadim yoki vaqt o'tib ketgan. Masalan: 31.12 20:00", [[MANUAL]]);
      return true;
    }
    const draft = { ...d, step: 'confirm', endAt };
    await writeValue(key, draft);
    const common = { chat_id: chatId, parse_mode: 'HTML' };
    if (draft.photo) await sendPhoto({ ...common, photo: draft.photo, caption: postHtml(draft) });
    else await tgCall('sendMessage', { ...common, text: postHtml(draft), disable_web_page_preview: true });
    await askChannel(chatId, `Tayyor. Yuqorida postning ko'rinishi, tugma: "${draft.button}".\n\n`);
  } else if (d.step === 'add_channel') {
    const error = await addTarget(m);
    if (error) {
      await ask(chatId, error);
      return true;
    }
    await writeValue(key, { ...d, step: 'confirm' });
    await askChannel(chatId, "✅ Kanal qo'shildi. ");
  } else {
    if (text === ADD_CHANNEL) {
      await writeValue(key, { ...d, step: 'add_channel' });
      await ask(chatId, "1) Botni kanalga admin qilib qo'shing.\n2) Kanalning @username ini yozing yoki undan bitta postni shu yerga forward qiling.");
      return true;
    }
    const target = (await listTargets()).find((t) => t.label === text);
    if (!target) {
      await askChannel(chatId, 'Pastdagi tugmalardan birini bosing. ');
      return true;
    }
    if (d.endAt && d.endAt <= Date.now()) {
      await writeValue(key, { ...d, step: 'end' });
      await ask(chatId, "Tugash vaqti o'tib ketdi. Yangisini yozing.", [[MANUAL]]);
      return true;
    }
    try {
      await publishGiveaway({ html: postHtml(d), photo: d.photo, button: d.button, chat: target.id });
    } catch (e) {
      console.error('[giveaway] post joylanmadi:', e.message);
      await askChannel(chatId, "⚠️ Joylab bo'lmadi: bot kanalda admin ekanini tekshiring. ");
      return true;
    }
    if (d.endAt) await writeValue('gw:auto', { endAt: d.endAt, winners: d.winners, chatId });
    return done(d.endAt ? `✅ ${target.title} kanaliga joylandi. G'olib ${formatEndTime(d.endAt)} da tanlanadi (5 daqiqagacha kechikishi mumkin).` : `✅ ${target.title} kanaliga joylandi. G'olibni o'zingiz tanlaysiz: 🏆 G‘olib tanlash.`);
  }
  return true;
}

// Cron chaqiradi: belgilangan vaqt kelgan bo'lsa g'oliblarni tanlab, e'lon qiladi -> true
export async function runAutoDraw(now = Date.now()) {
  const job = await readValue('gw:auto');
  if (!job || job.endAt > now) return false;
  if (!(await takeLock(`gw:auto:lock:${job.endAt}`, 30 * 86400))) return false;
  await writeValue('gw:auto', null);
  let report;
  try {
    const { winners, announced } = await drawWinners(job.winners);
    report = !winners.length
      ? "⏰ Rozigrish vaqti tugadi, lekin shartni bajargan ishtirokchi yo'q."
      : `⏰ Rozigrish yakunlandi: ${winners.length} ta g'olib${announced ? " kanalga e'lon qilindi" : " tanlandi, lekin kanalga e'lon yuborilmadi"}.\n${winners.map((w) => (w.tgUsername ? `@${w.tgUsername}` : w.tgName || w.tgId)).join('\n')}`;
  } catch (e) {
    console.error('[giveaway] avto tanlash xato:', e.message);
    report = "⚠️ G'olibni avtomatik tanlab bo'lmadi. G'oliblar e'lon qilinganini tekshiring, bo'lmasa qo'lda tanlang: 🏆 G‘olib tanlash.";
  }
  await tgCall('sendMessage', { chat_id: job.chatId, text: report }).catch(() => {});
  return true;
}

// Webhook yangilanishi
export async function handleGiveawayUpdate(update) {
  if (update?.message) {
    const raw = update.message;
    const m = BUTTONS[raw.text] ? { ...raw, text: BUTTONS[raw.text] } : raw;
    if (m.chat?.type !== 'private' || !m.from) return { skip: 'not_private' };
    // Kanal postini botga forward qilsa — kanalning raqamli ID'sini qaytaradi (yopiq kanal sozlash uchun)
    // username'i yo'q odam admin bo'lishi uchun o'z raqamini shu yerdan oladi
    if (/^\/id(@\w+)?\s*$/i.test(m.text || '')) {
      await tgCall('sendMessage', { chat_id: m.chat.id, text: `Sizning ID: ${m.from.id}` });
      return { ok: true };
    }
    await setupMenu(m);
    if (await handleWizard(m)) return { ok: true };
    if (/^\/rozigrish(@\w+)?\s*$/i.test(m.text || '')) {
      await handleStatus(m);
      return { ok: true };
    }
    if (/^\/kanal(@\w+)?\s*$/i.test(m.text || '')) {
      await tgCall('sendMessage', { chat_id: m.chat.id, text: `📢 Kanalimiz: ${channelLabel()}`, reply_markup: { inline_keyboard: [[{ text: '📢 Kanalga o‘tish', url: channelLink() }]] } });
      return { ok: true };
    }
    if (/^\/sayt(@\w+)?\s*$/i.test(m.text || '')) {
      await tgCall('sendMessage', { chat_id: m.chat.id, text: `🌐 ${PUBLIC_SITE}`, reply_markup: { inline_keyboard: [[{ text: '🌐 Saytni ochish', url: PUBLIC_SITE }]] } });
      return { ok: true };
    }
    const adminCmd = parseAdminCommand(m.text);
    if (adminCmd) {
      await handleAdmins(m, adminCmd);
      return { ok: true };
    }
    if (/^\/golib(@\w+)?(\s|$)/i.test(m.text || '')) {
      await handleDraw(m);
      return { ok: true };
    }
    if (/^\/yutuq(@\w+)?(\s|$)/i.test(m.text || m.caption || '')) {
      await handlePrize(m);
      return { ok: true };
    }
    if (/^\/reset(@\w+)?(\s|$)/i.test(m.text || '')) {
      await handleReset(m);
      return { ok: true };
    }
    if (/^\/yangi(@\w+)?(\s|$)/i.test(m.text || m.caption || '')) {
      await handleNewGiveaway(m);
      return { ok: true };
    }
    const fwd = m.forward_origin?.chat || m.forward_from_chat;
    if (fwd?.type === 'channel') {
      await tgCall('sendMessage', { chat_id: m.chat.id, text: `Kanal ID: ${fwd.id}` });
      return { ok: true };
    }
    // kanaldagi "Shartlarni tekshirish" tugmasi /start check bilan keladi — unga holat, qolganiga menyu
    if (/^\/start(@\w+)?\s+check\s*$/i.test(m.text || '')) await sendStatus(m.chat.id, m.from, null);
    else await sendMenu(m.chat.id, m.from);
    return { ok: true };
  }
  if (update?.callback_query) {
    const q = update.callback_query;
    if (q.data === 'join') {
      await handleJoin(q);
      return { ok: true };
    }
    await tgCall('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
    if (q.message?.chat?.id && (await handleMenuButton(q))) return { ok: true };
    if (q.data === 'check' && q.message?.chat?.id) {
      await sendStatus(q.message.chat.id, q.from, null);
      return { ok: true };
    }
  }
  return { skip: 'ignored' };
}

// Sayt tomonidan chaqiriladi: Steam bog'landi -> obunani qayta tekshirib, botda xabar yuboradi
export async function completeLink({ tgId, username, steamid, steamName }) {
  const res = await linkSteam({ tgId, username, steamid, steamName });
  if (res.error) return res;
  let subscribed = res.entry.subscribed;
  let subUnknown = false;
  try {
    subscribed = await isSubscribed(tgId);
    await setSubscribed(tgId, subscribed);
  } catch (e) {
    subUnknown = true;
    console.error('[giveaway] obuna qayta tekshirilmadi:', e.message);
  }
  const entry = (await getEntry(tgId)) || res.entry;
  if (giveawayEnabled()) {
    tgCall('sendMessage', { chat_id: tgId, text: `✅ Steam akkaunt ulandi.\n\n${statusText(entry, { subUnknown })}${subUnknown ? "\n\n⚠️ Obunani tekshirib bo'lmadi: bot kanalda admin bo'lishi kerak. Admin bilan bog'laning." : ''}` }).catch(() => {});
  }
  return { entry, eligible: isEligible(entry) };
}
