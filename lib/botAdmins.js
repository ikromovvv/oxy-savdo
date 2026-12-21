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
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

export async function listBotAdmins() {
  const owners = ownerUsernames().map((username) => ({ username, name: '', owner: true }));
  return [...owners, ...(await added()).filter((a) => !isOwner(a.username))];
}
export async function addBotAdmin(username, name = '') {
  const list = (await added()).filter((a) => !same(a.username, username));
  await writeDoc(DOC, [...list, { username, name: String(name).trim().slice(0, 40) }]);
}
export async function removeBotAdmin(username) {
  const list = await added();
  const next = list.filter((a) => !same(a.username, username));
  if (next.length === list.length) return false;
  await writeDoc(DOC, next);
  return true;
}

// "/admin", "/admin_qush @user Ism", "/admin_ochir @user" (bo'sh joy bilan ham: "/admin qush @user")
export function parseAdminCommand(text) {
  const m = String(text || '').trim().match(/^\/admin(?:(?:_|\s+)(qush|qosh|qo'sh|ochir|o'chir))?(?:@\w+bot)?(?:\s+([\s\S]*))?$/i);
  if (!m) return null;
  const action = !m[1] ? 'list' : /^q/i.test(m[1]) ? 'add' : 'remove';
  const [, username = '', name = ''] = String(m[2] || '').match(/^(?:https?:\/\/t\.me\/|t\.me\/|@)?([A-Za-z0-9_]{4,32})(?:\s+([\s\S]*))?$/) || [];
  return { action, username, name: name.trim() };
}
