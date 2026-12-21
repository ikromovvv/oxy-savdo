// Rozigrish botining adminlari. Egalar — GIVEAWAY_ADMINS (standart: ikromovvvl),
// qolganlarini egasi botning o'zida qo'shadi (/admin_qush). Ro'yxat saytda ham chiqadi.
import { readDoc, writeDoc } from './jsonStore';

const DOC = 'bot_admins';
export const ownerUsernames = () =>
  (process.env.GIVEAWAY_ADMINS || 'ikromovvvl')
    .split(',')
    .map((x) => x.trim().replace(/^@/, ''))
    .filter(Boolean);
export const isOwner = (username) => Boolean(username) && ownerUsernames().some((o) => o.toLowerCase() === username.toLowerCase());

const added = async () => {
  const list = await readDoc(DOC, []);
  return Array.isArray(list) ? list : [];
};
// admin — {username} yoki username'i yo'qlar uchun {id} (Telegram raqami)
const same = (a, b) => (b.id ? a.id === b.id : Boolean(a.username) && a.username.toLowerCase() === b.username.toLowerCase());

export async function listBotAdmins() {
  const owners = ownerUsernames().map((username) => ({ username, name: '', owner: true }));
  return [...owners, ...(await added()).filter((a) => !isOwner(a.username))];
}
export async function findBotAdmin(user) {
  const list = await listBotAdmins();
  return list.some((a) => (a.id ? a.id === String(user.id) : Boolean(user.username) && a.username.toLowerCase() === user.username.toLowerCase()));
}
export async function addBotAdmin(who, name = '') {
  const list = (await added()).filter((a) => !same(a, who));
  await writeDoc(DOC, [...list, { ...(who.id ? { id: who.id } : { username: who.username }), name: String(name).trim().slice(0, 40) }]);
}
export async function removeBotAdmin(who) {
  const list = await added();
  const next = list.filter((a) => !same(a, who));
  if (next.length === list.length) return false;
  await writeDoc(DOC, next);
  return true;
}

// "/admin", "/admin_qush @user Ism" yoki "/admin_qush 123456789 Ism", "/admin_ochir ..." ("/admin qush" ham)
export function parseAdminCommand(text) {
  const m = String(text || '').trim().match(/^\/admin(?:(?:_|\s+)(qush|qosh|qo'sh|ochir|o'chir))?(?:@\w+bot)?(?:\s+([\s\S]*))?$/i);
  if (!m) return null;
  const action = !m[1] ? 'list' : /^q/i.test(m[1]) ? 'add' : 'remove';
  const [, who = '', name = ''] = String(m[2] || '').match(/^(?:https?:\/\/t\.me\/|t\.me\/|@)?([A-Za-z0-9_]{4,32})(?:\s+([\s\S]*))?$/) || [];
  // Telegram username raqamdan boshlanmaydi — faqat raqam bo'lsa bu ID
  const id = /^\d+$/.test(who) ? who : '';
  return { action, id, username: id ? '' : who, name: name.trim() };
}
