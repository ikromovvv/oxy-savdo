// Rozigrish xabarlari matni. Sayt (jonli ko'rinish) va bot (yuborish) AYNAN shu funksiyalarni ishlatadi,
// shuning uchun admin panelda ko'ringani bilan kanalga chiqqani bir xil bo'ladi. Server kodiga bog'lanmagan.

export const POST_RULES = "\n\nShartlar:\n1) Kanalga obuna bo'lish\n2) Saytda Steam orqali kirish (botda tekshiriladi)\n\nQatnashish uchun pastdagi tugmani bosing 👇";

export const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Telegram chegarani HTML teglarisiz hisoblaydi
export const visibleLength = (html) => html.replace(/<[^>]*>/g, '').replace(/&(lt|gt|amp);/g, '_').length;

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
// "2026-12-30T20:00" (datetime-local) -> "30-dekabr, 20:00"
export const dateText = (v) => {
  const d = new Date(v);
  return v && !Number.isNaN(d.getTime()) ? `${d.getDate()}-${MONTHS[d.getMonth()]}, ${String(v).slice(11, 16)}` : '';
};

// Uzun qiymat kesilmaydi, keyingi qatorga o'tadi
function wrap(text, width) {
  const out = [];
  let line = '';
  for (let word of String(text).split(/\s+/).filter(Boolean)) {
    while (Array.from(word).length > width) {
      if (line) out.push(line);
      line = '';
      out.push(Array.from(word).slice(0, width).join(''));
      word = Array.from(word).slice(width).join('');
    }
    if (line && Array.from(`${line} ${word}`).length > width) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out.length ? out : ['—'];
}

// Ikki ustunli jadval (monospace): nomi | qiymati. Telefonga sig'adigan kenglik.
export function tableText(rows) {
  const clean = rows.map(([k, v]) => [String(k || '').trim(), String(v || '').trim()]).filter(([, v]) => v);
  if (!clean.length) return '';
  const left = Math.min(12, Math.max(...clean.map(([k]) => Array.from(k).length)));
  const right = 30 - left - 3;
  const lines = clean.flatMap(([k, v]) => {
    const a = wrap(k, Math.max(left, 1));
    const b = wrap(v, right);
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => {
      const key = i < a.length && k ? a[i] : '';
      return `${key}${' '.repeat(Math.max(0, left - Array.from(key).length))} | ${b[i] || ''}`;
    });
  });
  return `<pre>${esc(lines.join('\n'))}</pre>`;
}

// Kanalga chiqadigan post (Telegram HTML)
export function composePost({ title = '', intro = '', rows = [], start = '', end = '', footer = '' } = {}) {
  const table = tableText([...rows, ['Boshlanishi', dateText(start)], ['Yakuni', dateText(end)]]);
  const parts = [title.trim() && `🎁 <b>${esc(title.trim())}</b>`, esc(intro.trim()), table, footer.trim() && `<i>${esc(footer.trim())}</i>`];
  return `${parts.filter(Boolean).join('\n\n')}${esc(POST_RULES)}`;
}

const MEDALS = ['🥇', '🥈', '🥉'];

// Natija jadvali (monospace): o'rin | ism | username. Matn avval tekislanadi, keyin HTML qochiriladi.
export function winnersTable(winners) {
  const cut = (v, n) => {
    const c = Array.from(String(v ?? '').trim() || '—');
    return (c.length > n ? [...c.slice(0, n - 1), '…'] : c).join('').padEnd(n);
  };
  const rows = winners.map(
    (w, i) => `${String(i + 1).padEnd(3)}| ${cut(w.tgName || w.steamName, 12)} | ${w.tgUsername ? '@' + w.tgUsername : '—'}`
  );
  const head = `${'№'.padEnd(3)}| ${'Ism'.padEnd(12)} | Username`;
  return `<pre>${esc([head, '-'.repeat(34), ...rows].join('\n'))}</pre>`;
}

// G'olib e'loni (kanalga va g'oliblarga)
export function resultText(winners, pool) {
  const lines = winners.map((w, i) => `${MEDALS[i] || `${i + 1}.`} <a href="tg://user?id=${w.tgId}">${w.tgUsername ? `@${w.tgUsername}` : esc(w.tgName || w.tgId)}</a>`);
  return [
    '🎉 <b>Rozigrish natijalari:</b>',
    '',
    `🏆 <b>${winners.length > 1 ? "G'oliblar" : "G'olib"}:</b>`,
    winnersTable(winners),
    ...lines,
    '',
    `👥 Ishtirokchilar: <b>${pool}</b>`,
    '',
    "Tabriklaymiz! 🎁 G'olib admin bilan bog'lanadi: @oxy_skins",
    '',
    '<i>OXY SAVDO — CS2 skinlar</i>',
  ].join('\n');
}

// Bitta odamga yuboriladigan yutuq xabari
export const prizeText = (skin, winner) =>
  [
    '🎉 <b>TABRIKLAYMIZ!</b> 🎉',
    '',
    "Siz OXY SAVDO rozigrishida g'olib bo'ldingiz!",
    ...(winner ? ['', "🏆 <b>G'olib:</b>", winnersTable([winner])] : []),
    `🏆 Yutuq: <b>${esc(skin)}</b>`,
    '',
    "🎁 Skinni olish uchun admin bilan bog'laning: @oxy_skins",
    '',
    '<i>OXY SAVDO — CS2 skinlar</i>',
  ].join('\n');
