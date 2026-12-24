// "KK.OO SS:DD" yoki "KK.OO.YYYY SS:DD" (Toshkent vaqti, UTC+5) -> millisekund; noto'g'ri yoki o'tgan bo'lsa null
const OFFSET = 5 * 3600 * 1000;

export function parseEndTime(text, now = Date.now()) {
  const m = String(text || '').trim().match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?\s+(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const [day, month, year, hour, minute] = [m[1], m[2], m[3] || new Date(now + OFFSET).getUTCFullYear(), m[4], m[5]].map(Number);
  if (hour > 23 || minute > 59) return null;
  const build = (y) => {
    const d = new Date(Date.UTC(y, month - 1, day, hour, minute));
    return d.getUTCDate() === day && d.getUTCMonth() === month - 1 ? d.getTime() - OFFSET : null;
  };
  let at = build(year);
  if (at !== null && at <= now && !m[3]) at = build(year + 1); // dekabrda yanvar sanasi yozilsa
  return at !== null && at > now && at - now < 180 * 86400000 ? at : null;
}

export function formatEndTime(ms) {
  const d = new Date(ms + OFFSET);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}.${p(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}
