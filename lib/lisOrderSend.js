// Admin: buyurtmadagi skinlarni LIS'dan sotib olib, xaridorning trade-linkiga yuborish.
// Route runWithLisKey() ichida chaqiradi — xarid shu adminning LIS balansidan ketadi.
import { USD_UZS } from './rate.js';
import * as lis from './fulfill/lis';
import { parseTradeUrl } from './steamTrade';
import { getOrder, setFulfillment, updateOrder } from './orderStore';
import { adminBuyMaxUsd } from './lisAdminBuy';
import { kvEnabled, kvSetNx, kvDel } from './kv';

const TOLERANCE = 1.03;
const OPEN = ['paid', 'fulfilling', 'sent'];
const rate = () => USD_UZS;
const fail = (error, status = 400) => ({ ok: false, error, status });

// har dona skin alohida xarid: custom_id = <buyurtma>-<skin>-<n>
const unitsOf = (order) =>
  (order.items || [])
    .filter((it) => it.kind === 'skin')
    .flatMap((it) =>
      Array.from({ length: it.qty || 1 }, (_, n) => ({
        key: `${order.ref}-${it.id}-${n}`,
        id: it.id,
        name: it.marketHashName || it.name,
        listingId: it.lisId || undefined,
        paidUzs: it.price,
      }))
    );

const boughtBefore = (order, key) => (order.fulfillment?.items || []).find((x) => x.key === key && x.providerRef && x.state !== 'error');

async function check(orderId) {
  const order = await getOrder(orderId);
  if (!order) return fail('Buyurtma topilmadi', 404);
  if (order.payment?.provider === 'wallet-demo') return fail('Demo buyurtma — skin yuborilmaydi');
  if (!OPEN.includes(order.status)) return fail("Avval «To'lov keldi» bosing");
  return { ok: true, order, units: unitsOf(order) };
}

// Modal uchun: trade-link, har skinning LIS narxi/holati va balans. Hech narsa sotib olmaydi.
export async function preview(orderId) {
  const c = await check(orderId);
  if (!c.ok) return c;
  const { order, units } = c;
  const base = { ok: true, ref: order.ref, status: order.status, tradeUrl: order.tradeUrl || '', rate: rate() };
  if (!lis.configured()) return { ...base, configured: false, units };

  const bal = await lis.balance();
  const prices = new Map(); // nom -> qulfsiz arzon nusxalar narxi
  const out = [];
  for (const u of units) {
    const done = boughtBefore(order, u.key);
    if (done) {
      const s = await lis.status(done.providerRef);
      out.push({ ...u, bought: true, state: s.state, error: s.error || null, costUsd: done.costUsd ?? null });
      continue;
    }
    if (!prices.has(u.name)) {
      const list = await lis.searchSkins({ name: u.name, onlyUnlocked: true });
      prices.set(u.name, list.filter((s) => !s.unlock_at && Number(s.price) > 0).map((s) => Number(s.price)).sort((a, b) => a - b));
    }
    const list = prices.get(u.name);
    // bir xil skindan bir nechta bo'lsa — keyingi arzonlari
    const nth = out.filter((x) => x.name === u.name && !x.bought).length;
    out.push({ ...u, bought: false, costUsd: list[nth] ?? list[list.length - 1] ?? null });
  }
  return { ...base, configured: true, balance: bal.available, units: out };
}

// expected: { [key]: USD } — modalda ko'rsatilgan narxlar (shundan 3% dan qimmatga olinmaydi)
export async function send(orderId, expected, admin) {
  const lock = `oxy:lisbuy:${orderId}`;
  if (kvEnabled && !(await kvSetNx(lock, '1', 60))) return fail('Bu buyurtma hozir yuborilmoqda', 409);
  try {
    const c = await check(orderId);
    if (!c.ok) return c;
    const { order, units } = c;
    if (!lis.configured()) return fail('LIS kaliti sozlanmagan');
    const trade = parseTradeUrl(order.tradeUrl);
    if (!trade) return fail("Xaridorning trade-linki yo'q yoki noto'g'ri");
    if (!units.length) return fail("Buyurtmada LIS orqali yuboriladigan skin yo'q");
    // boshqa adminning LIS akkauntidan olingan bo'lsa, biz uni ko'rmaymiz — qayta sotib olib qo'yamiz
    const prev = order.fulfillment?.adminId;
    if (prev && prev !== admin.id && units.some((u) => boughtBefore(order, u.key))) {
      return fail(`Bu buyurtmani ${order.fulfillment.adminName} yuborgan — o'zi davom ettirsin`, 409);
    }

    const results = [];
    for (const u of units) {
      const done = boughtBefore(order, u.key);
      const want = Number(expected?.[u.key]);
      let row = { key: u.key, id: u.id, marketHashName: u.name };
      if (done) {
        const s = await lis.status(done.providerRef);
        // qaytarilgan bo'lsa pastda qaytadan sotib olinadi
        if (s.state !== 'error') {
          results.push({ ...done, state: s.state, error: null });
          continue;
        }
      }
      if (!(want > 0) || want > adminBuyMaxUsd()) {
        results.push({ ...row, providerRef: null, state: 'error', error: 'Narx ko\'rsatilmagan yoki chegaradan yuqori' });
        continue;
      }
      let r;
      try {
        r = await lis.buy({
          marketHashName: u.name,
          listingId: u.listingId,
          capUSD: Math.round(want * TOLERANCE * 100) / 100,
          partner: trade.partner,
          token: trade.token,
          customId: u.key,
        });
      } catch (e) {
        r = { ok: false, error: e.message };
      }
      results.push(
        r.ok
          ? { ...row, providerRef: r.providerRef, state: r.state || 'processing', error: null, costUsd: want }
          : { ...row, providerRef: null, state: 'error', error: r.error || 'xato' }
      );
    }

    const failed = results.filter((x) => x.state === 'error');
    await setFulfillment(order.id, {
      provider: 'lis',
      adminId: admin.id,
      adminName: admin.name,
      items: results,
      status: failed.length ? 'error' : 'sent',
      error: failed[0]?.error || null,
    });
    const status = failed.length ? 'fulfilling' : 'sent';
    if (order.status !== status) {
      await updateOrder(order.id, {
        status,
        by: admin.name,
        note: failed.length ? `LIS: ${failed.length} ta skin yuborilmadi — ${failed[0].error}` : 'LIS orqali yuborildi',
      });
    }
    return {
      ok: !failed.length,
      error: failed[0]?.error,
      status: failed.length ? 502 : 200,
      first: !failed.length && order.status !== 'sent', // mijozga "yuborildi" xabari bir marta
      ref: order.ref,
      steamid: order.steam?.steamid || null,
      results,
    };
  } finally {
    if (kvEnabled) await kvDel(lock);
  }
}
