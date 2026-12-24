import { USD_UZS } from '@/lib/rate';
import { autoTemplate } from '@/lib/autoReply';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionToken, SESSION_COOKIE } from '@/lib/session';
import { payoutPercents, payoutPrice, SELL_ITEM_MIN_UZS, SELL_MIN_UZS } from '@/lib/sellPricing';
import { createSell, listSells, updateSell } from '@/lib/sellStore';
import { notifyBotAdmins } from '@/lib/adminNotify';
import { getInventoryWithPrices } from '@/lib/steamInventory';
import { addMessage } from '@/lib/chatStore';
import { parseTradeUrl } from '@/lib/steamTrade';

// Skin sotish ARIZASI: avval saqlanadi (admin panel -> "Sotish arizalari"),
// keyin Telegram'ga xabar yuboriladi. Balansga pul avtomatik TUSHMAYDI —
// admin skinni qabul qilgach panelda "To'landi" qiladi.
// .env.local: TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID bo'lmasa xabar faqat log qilinadi.

const PAYOUT_LABEL = {
  balance: 'Balans',
  cards: 'Karta',
  crypto: 'Kripto',
};

export async function POST(req) {
  try {
    const token = cookies().get(SESSION_COOKIE)?.value;
    const session = verifySessionToken(token);
    if (!session?.steamid) {
      return NextResponse.json({ ok: false, error: 'unauthorized' }, { status: 401 });
    }

    const data = await req.json();
    const { items = [], payout, contact = {} } = data;
    const { phone = '', tg = '' } = contact;

    if (!Array.isArray(items) || items.length === 0 || items.length > 200) {
      return NextResponse.json({ ok: false, error: 'invalid' }, { status: 400 });
    }

    // admin taklifni shu linkka yuboradi — u aynan kirgan akkauntniki bo'lishi kerak
    const trade = parseTradeUrl(data.tradeUrl);
    const own = trade && /^\d{17}$/.test(String(session.steamid)) && BigInt(session.steamid) - 76561197960265728n === BigInt(trade.partner);
    if (!own) return NextResponse.json({ ok: false, error: 'trade_url_invalid' }, { status: 400 });

    // Skin va bozor narxi SERVERDAGI inventardan olinadi (brauzer yuborgan narxga ishonilmaydi).
    // Inventar olinmasa (Steam javob bermadi) — brauzer ma'lumoti "tekshirilmagan" deb saqlanadi.
    let inv = null;
    try {
      inv = new Map((await getInventoryWithPrices(String(session.steamid))).items.map((x) => [String(x.assetid), x]));
    } catch {
      inv = null;
    }
    const source = items
      .map((i) => {
        if (!inv) return { ...i, marketPrice: i.marketPrice ?? i.price, verified: false };
        const x = inv.get(String(i.assetid || ''));
        if (!x || x.price == null) return null; // inventarda yo'q yoki narxi yo'q
        return { ...x, marketPrice: x.price, verified: true };
      })
      .filter(Boolean);
    if (source.length === 0) {
      return NextResponse.json({ ok: false, error: 'not_in_inventory' }, { status: 400 });
    }

    // narx serverda qayta hisoblanadi: bozor narxi × to'lov usuli foizi
    const pcts = payoutPercents();
    const method = pcts[payout] != null ? payout : 'balance';
    const priced = source.map((i) => ({ ...i, offer: payoutPrice(i.marketPrice, method, pcts), market: Number(i.marketPrice) || 0 }));
    const sum = priced.reduce((s, i) => s + i.offer, 0);
    const usdUzs = USD_UZS;
    if (priced.some((i) => Math.round(i.offer * usdUzs) < SELL_ITEM_MIN_UZS)) return NextResponse.json({ ok: false, error: 'below_min' }, { status: 400 });
    if (Math.round(sum * usdUzs) < SELL_MIN_UZS) return NextResponse.json({ ok: false, error: 'below_min' }, { status: 400 });

    // bir skinga ikkita ochiq ariza bo'lmasin
    const busy = new Set(
      (await listSells())
        .filter((s) => s.steamid === String(session.steamid) && ['new', 'accepted'].includes(s.status))
        .flatMap((s) => (s.items || []).map((i) => i.assetid))
    );
    if (priced.some((i) => i.assetid && busy.has(String(i.assetid)))) {
      return NextResponse.json({ ok: false, error: 'already_submitted' }, { status: 409 });
    }

    const sell = await createSell({
      steamid: String(session.steamid),
      name: String(session.name || ''),
      profileUrl: String(session.profileUrl || ''),
      phone: String(phone).slice(0, 40),
      tg: String(tg).slice(0, 64),
      tradeUrl: trade.url,
      payout: method,
      pct: pcts[method],
      usdUzs,
      items: priced.map((i) => ({
        name: String(i.name || '').slice(0, 160),
        exterior: String(i.exterior || '').slice(0, 40),
        assetid: String(i.assetid || '').slice(0, 40),
        icon: /^https:\/\//.test(String(i.icon || '')) ? String(i.icon).slice(0, 500) : '',
        market: i.market,
        offer: i.offer,
        verified: Boolean(i.verified),
        priceSource: i.verified ? i.priceSource || null : 'client',
        skinportUsd: i.verified ? i.skinportUsd ?? null : null,
        lisUsd: i.verified ? i.lisUsd ?? null : null,
        marketHashName: String(i.marketHashName || i.name || '').slice(0, 160),
        type: String(i.type || '').slice(0, 60),
        rarity: String(i.rarity || '').slice(0, 40),
        rarityColor: /^#[0-9a-fA-F]{6}$/.test(String(i.rarityColor || '')) ? i.rarityColor : '',
        inspect: /^steam:\/\/rungame\/730\//.test(String(i.inspect || '')) ? String(i.inspect).slice(0, 400) : '',
        tradable: i.verified ? Boolean(i.tradable) : null,
      })),
      sumUsd: Math.round(sum * 100) / 100,
      sumUzs: Math.round(sum * usdUzs),
      telegram: 'pending',
    });

    // xabarlarda narxlar so'mda
    const som = (usd) => `${Math.round(usd * usdUzs).toLocaleString('ru-RU')} so'm`;
    // chat xabari uzunligi cheklangan — jami summa kesilib qolmasligi uchun ro'yxat qisqartiriladi
    const chatLines = [];
    let left = 800;
    for (const i of priced) {
      const line = `• ${i.name} — ${som(i.offer)}`;
      if ((left -= line.length + 1) < 0) break;
      chatLines.push(line);
    }
    if (chatLines.length < priced.length) chatLines.push(`… yana ${priced.length - chatLines.length} ta skin`);

    // Suhbatga avtomatik xabar: admin chatda "shu odam skin sotyapti" ni ko'radi, foydalanuvchi esa tasdiq oladi
    try {
      await addMessage(
        { steamid: String(session.steamid), name: session.name, avatar: session.avatar },
        {
          from: 'system',
          kind: 'sell',
          ref: sell.id,
          items: priced.map((i) => ({ id: i.assetid, name: i.name, image: i.icon })),
          text:
            `📦 Skin sotish arizasi #${sell.id}\n` +
            chatLines.join('\n') +
            `\nJami: ${som(sum)} (${PAYOUT_LABEL[method] || method})\n` +
            `Admin tez orada siz bilan bog'lanadi.`,
        }
      );
      await autoTemplate({ steamid: String(session.steamid), name: session.name }, 'sell');
    } catch (e) {
      console.error('[sell] chat xabari yozilmadi:', e?.message);
    }

    const lines = priced
      .map((i) => `• ${i.name}${i.exterior && !i.name.includes(`(${i.exterior})`) ? ` (${i.exterior})` : ''} — ${som(i.offer)} (bozor ${som(i.market)})`)
      .join('\n');

    const text =
      `💰 Yangi SKIN SOTISH arizasi #${sell.id}\n\n` +
      `🎮 Steam: ${session.name} — ${session.profileUrl}\n` +
      (phone ? `📞 ${phone}\n` : '') +
      (tg ? `✈️ ${tg}\n` : '') +
      `💳 To'lov usuli: ${PAYOUT_LABEL[method] || method}\n\n` +
      `${lines}\n\n` +
      `💵 Jami: ${som(sum)} (${pcts[method]}%)\n` +
      `Admin panel -> Sotish arizalari`;

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chat = process.env.TELEGRAM_CHAT_ID;

    let telegram = 'off';
    if (botToken && chat) {
      try {
        const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chat, text }),
        });
        telegram = res.ok ? 'sent' : 'failed';
      } catch {
        telegram = 'failed';
      }
    } else {
      console.log('[SELL]\n' + text);
    }
    await notifyBotAdmins(text);
    await updateSell(sell.id, { telegram }, 'system').catch(() => {});

    return NextResponse.json({ ok: true, id: sell.id });
  } catch (e) {
    console.error('[sell] xato:', e?.message);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
