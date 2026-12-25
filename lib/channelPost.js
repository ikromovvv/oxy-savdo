// Admin paneldan kanalga skin e'loni matni. Format lib/tgParse.js o'qiydigan ko'rinishda —
// shunda post saytdagi "Telegram skinlar" bo'limiga ham o'zi tushadi.
export const QUALITIES = ['factory new', 'minimal wear', 'field tested', 'well worn', 'battle scarred'];

const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clean = (x, max) => String(x ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

// -> { text } yoki { error }
export function composeSkinPost(input = {}) {
  const name = clean(input.name, 100);
  const plain = input.plain === true || input.plain === '1'; // qurol bo'lmagan buyum: sifat/float shart emas
  if (plain ? !name : !/\S\s*\|\s*\S/.test(name)) return { error: "Nom «Qurol | Skin» ko'rinishida bo'lsin, masalan: M4A1-S | Solitude" };
  const quality = QUALITIES.includes(input.quality) ? input.quality : '';
  const float = clean(input.float, 20).replace(',', '.');
  if (float && !(Number(float) >= 0 && Number(float) <= 1)) return { error: "Float 0 bilan 1 orasida bo'lsin" };
  if (!plain && !quality && !float) return { error: 'Sifat yoki float yozing' };
  const price = Number(clean(input.price, 20).replace(/\D/g, ''));
  if (!price) return { error: 'Narxni yozing' };
  const qty = Number(clean(input.qty, 6).replace(/\D/g, ''));
  const unban = clean(input.unban, 20);
  const admin = clean(input.admin, 40).replace(/^@/, '');
  if (admin && !/^\w{3,32}$/.test(admin)) return { error: "Admin username noto'g'ri" };

  const tag = name.split('|')[0].replace(/★/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const lines = [
    `${input.stattrak ? 'StatTrak™ ' : ''}${name}`,
    '',
    quality && `🔹 Quality: ${quality}`,
    float && `🔹 Float: ${float}`,
    qty > 0 && `🔹 Mavjud: ${qty} ta`,
    '',
    `💵 Narx: ${String(price).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} so'm`,
    '',
    `${unban ? `⛔ unban: ${unban}` : '✅ No ban'}${tag ? `   #${tag}` : ''}`,
    admin && `👤 Admin: @${admin}`,
  ];
  const text = lines.filter((l) => l !== false && l !== 0 && l != null && !(typeof l === 'number')).join('\n');
  return { text, html: esc(text) };
}
