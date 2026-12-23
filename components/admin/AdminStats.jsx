'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatPrice } from '@/lib/products';
import { poll } from '@/lib/poll';
import { Icon, Svg } from './ui';

const n = (v) => Number(v || 0).toLocaleString('ru-RU');
const money = (v) => formatPrice(Number(v || 0));
const when = (ts) => {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
};

// Kartalar ranglari: money — pul, people — odamlar, skin — skinlar, warn — kutilayotgan
const TONES = {
  money: 'bg-emerald-400/10 text-emerald-300',
  people: 'bg-sky-400/10 text-sky-300',
  skin: 'bg-violet-400/10 text-violet-300',
  warn: 'bg-amber-400/10 text-amber-300',
  plain: 'bg-white/10 text-white/80',
};

function Stat({ label, value, sub, icon = Icon.grid, tone = 'plain', onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={`card group relative min-w-0 p-4 text-left sm:p-5 ${onClick ? 'transition hover:-translate-y-0.5 hover:border-white/25' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium leading-snug text-muted">{label}</span>
        <span className={`grid h-8 w-8 flex-none place-items-center rounded-xl ${TONES[tone]}`}>
          <Svg d={icon} className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2 text-xl font-bold tracking-tight tabular-nums sm:text-[26px]">{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
      {onClick && <span aria-hidden="true" className="absolute bottom-3 right-4 text-muted opacity-0 transition group-hover:opacity-100">→</span>}
    </Tag>
  );
}

function Block({ title, hint, children }) {
  return (
    <section className="mt-8">
      <div className="mb-3">
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const Grid = ({ children, cols = 'lg:grid-cols-4' }) => <div className={`grid grid-cols-2 gap-3 ${cols}`}>{children}</div>;

// Oddiy ustunli grafik (kunlik seriya): tepasida jami va eng yuqori kun
function Bars({ data, valueKey, label, fmt = n }) {
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  const total = data.reduce((a, d) => a + (d[valueKey] || 0), 0);
  const best = data.reduce((a, d) => (d[valueKey] > (a?.[valueKey] || 0) ? d : a), null);
  const day = (d) => (d ? `${d.slice(8)}.${d.slice(5, 7)}` : '');
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap gap-x-8 gap-y-2">
        <div>
          <div className="text-[11px] text-muted">Jami</div>
          <div className="text-lg font-bold tabular-nums">{fmt(total)}</div>
        </div>
        <div>
          <div className="text-[11px] text-muted">Eng yuqori kun</div>
          <div className="text-lg font-bold tabular-nums">
            {best ? fmt(best[valueKey]) : '—'} {best && <span className="text-xs font-medium text-muted">{day(best.d)}</span>}
          </div>
        </div>
      </div>
      <div className="mt-4 flex h-40 items-end gap-[3px] border-b border-line bg-[linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[length:100%_25%]">
        {data.map((d, i) => (
          <div key={d.d} className="group relative flex h-full flex-1 items-end">
            <div
              className={`w-full rounded-t-[4px] transition ${d[valueKey] ? 'bg-gradient-to-t from-emerald-500/40 to-emerald-300 group-hover:to-white' : 'bg-white/10'}`}
              style={{ height: d[valueKey] ? `${Math.max(4, (d[valueKey] / max) * 100)}%` : '3px' }}
            />
            <div className={`pointer-events-none absolute -top-2 z-10 hidden -translate-y-full whitespace-nowrap rounded-lg border border-line bg-panel px-2.5 py-1.5 text-[11px] shadow-xl group-hover:block ${i < data.length / 3 ? 'left-0' : i > (data.length * 2) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}>
              <span className="text-muted">{day(d.d)}</span> <b>{fmt(d[valueKey])}</b>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-muted">
        <span>{day(data[0]?.d)}</span>
        <span>{label}</span>
        <span>{day(data[data.length - 1]?.d)}</span>
      </div>
    </div>
  );
}

// Jadval: birinchi ustun — nom, oxirgisi o'ngga tekislanadi
function Table({ head, rows, min = 'min-w-[460px]' }) {
  const align = (i) => (i === 0 ? 'text-left' : 'text-right');
  return (
    <div className="card overflow-x-auto p-0">
      <table className={`w-full text-sm ${min}`}>
        <thead className="bg-white/[0.03]">
          <tr className="text-[11px] uppercase tracking-wide text-muted">
            {head.map((h, i) => (
              <th key={h} className={`px-4 py-3 font-semibold ${align(i)}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-line/60 transition hover:bg-white/[0.03]">
              {r.cells.map((v, i) => (
                <td key={i} className={`px-4 py-3 tabular-nums ${align(i)} ${i === r.cells.length - 1 ? 'font-semibold' : i ? 'text-white/80' : ''}`}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Ulushlar: nom, chiziq, son
function Meter({ items }) {
  const max = Math.max(1, ...items.map(([, v]) => v));
  return (
    <div className="card space-y-3 p-4 sm:p-5">
      {items.map(([name, v]) => (
        <div key={name} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_4rem] items-center gap-3 text-sm">
          <span className="truncate text-white/80">{name}</span>
          <span className="h-2 overflow-hidden rounded-full bg-white/[0.07]">
            <span className="block h-full rounded-full bg-gradient-to-r from-violet-500/70 to-violet-300" style={{ width: `${(v / max) * 100}%` }} />
          </span>
          <b className="text-right tabular-nums">{n(v)}</b>
        </div>
      ))}
    </div>
  );
}

function Empty({ children }) {
  return <div className="card p-8 text-center text-sm text-muted">{children}</div>;
}

// ---------------- bo'limlar ----------------

function Overview({ d, onGo }) {
  const { tg, sales, traffic, users } = d;
  return (
    <>
      <Block title="Sayt" hint="Kartani bosing — batafsil ochiladi">
        <Grid>
          <Stat icon={Icon.play} tone="people" label="Hozir onlayn" value={n(traffic?.activeNow)} sub="oxirgi 5 daqiqa" onClick={() => onGo('stat_traffic')} />
          <Stat icon={Icon.users} tone="people" label="Bugun kirganlar" value={n(traffic?.today.visitors)} sub={`${n(traffic?.today.hits)} ta tashrif`} onClick={() => onGo('stat_traffic')} />
          <Stat icon={Icon.users} tone="people" label="30 kunda kirganlar" value={n(traffic?.unique30d)} sub={`jami ${n(traffic?.totalVisitors)}`} onClick={() => onGo('stat_traffic')} />
          <Stat icon={Icon.lock} tone="people" label="Steam bilan kirganlar" value={n(users?.loggedIn.total)} sub={`24 soatda ${n(users?.loggedIn.active24h)} faol`} onClick={() => onGo('stat_users')} />
        </Grid>
      </Block>

      <Block title="Telegram skinlar">
        <Grid>
          <Stat icon={Icon.box} tone="skin" label="Mavjud skinlar" value={n(tg?.available.count)} sub={`${n(tg?.available.withPrice)} tasida narx bor`} onClick={() => onGo('stat_tg')} />
          <Stat icon={Icon.wallet} tone="money" label="Mavjudlar qiymati" value={money(tg?.available.totalValue)} sub={`o'rtacha ${money(tg?.available.avgPrice)}`} onClick={() => onGo('stat_tg')} />
          <Stat icon={Icon.check} tone="skin" label="Sotilgan" value={n(tg?.sold.count)} sub={money(tg?.sold.totalValue)} onClick={() => onGo('stat_tg')} />
          <Stat icon={Icon.star} tone="skin" label="Eng qimmati" value={money(tg?.available.maxPrice)} sub={`eng arzoni ${money(tg?.available.minPrice)}`} onClick={() => onGo('stat_tg')} />
        </Grid>
      </Block>

      <Block title="Sayt savdosi va balans">
        <Grid>
          <Stat icon={Icon.cart} tone="money" label="Bugungi savdo" value={money(sales?.today.revenue)} sub={`${n(sales?.today.orders)} ta buyurtma`} onClick={() => onGo('stat_sales')} />
          <Stat icon={Icon.cart} tone="money" label="30 kunlik savdo" value={money(sales?.d30.revenue)} sub={`${n(sales?.d30.skins)} ta skin sotildi`} onClick={() => onGo('stat_sales')} />
          <Stat icon={Icon.plus} tone="money" label="Balans to'ldirdi (30 kun)" value={money(users?.deposits.d30.sum)} sub={`${n(users?.deposits.d30.users)} kishi`} onClick={() => onGo('stat_users')} />
          <Stat icon={Icon.wallet} tone="money" label="Hamyonlardagi pul" value={money(users?.wallets.total)} sub={`${n(users?.wallets.count)} ta hamyon`} onClick={() => onGo('stat_users')} />
        </Grid>
      </Block>
    </>
  );
}

function Telegram({ d }) {
  const q = Object.entries(d.byQuality).sort((a, b) => b[1] - a[1]);
  const skins = (rows, timeHead, timeKey) =>
    rows?.length ? (
      <Table
        head={['Nomi', 'Holat', timeHead, 'Narx']}
        min="min-w-[560px]"
        rows={rows.map((r, i) => ({
          key: r.id,
          cells: [
            <span key="n" className="flex items-center gap-3">
              <span className="w-5 text-right text-xs text-muted">{i + 1}</span>
              <span>{r.name}{r.stattrak && <span className="ml-1.5 rounded bg-amber-400/15 px-1.5 text-[10px] font-semibold text-amber-300">ST</span>}</span>
            </span>,
            <span key="q" className="rounded-md bg-white/10 px-2 py-0.5 text-xs">{r.quality || '—'}</span>,
            when(r[timeKey]),
            money(r.priceUzs),
          ],
        }))}
      />
    ) : (
      <Empty>Hozircha ma'lumot yo'q.</Empty>
    );
  return (
    <>
      <Grid>
        <Stat icon={Icon.box} tone="skin" label="Mavjud skinlar" value={n(d.available.count)} sub={`${n(d.available.withPrice)} tasida narx bor`} />
        <Stat icon={Icon.wallet} tone="money" label="Mavjudlar qiymati" value={money(d.available.totalValue)} sub="narxi yozilganlar yig'indisi" />
        <Stat icon={Icon.star} tone="plain" label="O'rtacha narx" value={money(d.available.avgPrice)} sub={`${money(d.available.minPrice)} – ${money(d.available.maxPrice)}`} />
        <Stat icon={Icon.check} tone="money" label="Sotilgan" value={n(d.sold.count)} sub={money(d.sold.totalValue)} />
      </Grid>

      <Block title="Holat bo'yicha" hint="Mavjud skinlar ichida">
        {q.length === 0 ? <Empty>Ma'lumot yo'q</Empty> : <Meter items={[...q, ['StatTrak', d.stattrak], ['No-ban', d.noBan]]} />}
      </Block>

      <Block title="Eng qimmat 10 ta mavjud skin">{skins(d.topAvailable, "E'lon vaqti", 'postedAt')}</Block>
      <Block title="Oxirgi sotilganlar">{skins(d.recentSold, 'Sotilgan vaqti', 'soldAt')}</Block>

      <p className="mt-4 text-xs text-muted">Kanal oxirgi yangilangan: {when(d.lastSync)}</p>
    </>
  );
}

function Sales({ d }) {
  const row = (label, p) => ({ key: label, cells: [label, n(p.orders), n(p.skins), n(p.other), money(p.revenue)] });
  return (
    <>
      <Grid>
        <Stat icon={Icon.cart} tone="money" label="Bugun" value={money(d.today.revenue)} sub={`${n(d.today.orders)} ta buyurtma`} />
        <Stat icon={Icon.cart} tone="money" label="7 kun" value={money(d.d7.revenue)} sub={`${n(d.d7.orders)} ta buyurtma`} />
        <Stat icon={Icon.cart} tone="money" label="30 kun" value={money(d.d30.revenue)} sub={`${n(d.d30.orders)} ta buyurtma`} />
        <Stat icon={Icon.wallet} tone="money" label="Jami" value={money(d.all.revenue)} sub={`${n(d.buyers)} ta xaridor`} />
      </Grid>
      <Block title="Buyurtmalar holati">
        <Grid cols="lg:grid-cols-3">
          <Stat icon={Icon.box} label="Jami buyurtma" value={n(d.totalOrders)} />
          <Stat icon={Icon.wallet} tone="warn" label="To'lov kutilmoqda" value={n(d.pending)} />
          <Stat icon={Icon.warn} tone="warn" label="Yetkazishda xato" value={n(d.failed)} />
        </Grid>
      </Block>
      <Block title="Kunlik tushum" hint="Oxirgi 30 kun"><Bars data={d.series} valueKey="revenue" label="kunlik tushum" fmt={money} /></Block>
      <Block title="Davrlar bo'yicha" hint="Faqat to'langan buyurtmalar">
        <Table head={['Davr', 'Buyurtma', 'Skin', 'Boshqa', 'Tushum']} rows={[row('Bugun', d.today), row('7 kun', d.d7), row('30 kun', d.d30), row('Jami', d.all)]} />
      </Block>
    </>
  );
}

function Traffic({ d }) {
  return (
    <>
      <Grid>
        <Stat icon={Icon.play} tone="money" label="Hozir onlayn" value={n(d.activeNow)} sub="oxirgi 5 daqiqada" />
        <Stat icon={Icon.users} tone="people" label="Bugun kirganlar" value={n(d.today.visitors)} sub={`${n(d.today.newVisitors)} tasi yangi`} />
        <Stat icon={Icon.users} tone="people" label="24 soatda faol" value={n(d.active24h)} sub="kamida bir marta kirgan" />
        <Stat icon={Icon.eye} tone="people" label="Bugungi tashriflar" value={n(d.today.hits)} sub="sahifa ochilishlari" />
      </Grid>
      <Block title="Uzoqroq davr">
        <Grid>
          <Stat icon={Icon.users} label="7 kunda" value={n(d.unique7d)} sub="noyob tashrifchi" />
          <Stat icon={Icon.users} label="30 kunda" value={n(d.unique30d)} sub="noyob tashrifchi" />
          <Stat icon={Icon.users} label="Jami tashrifchi" value={n(d.totalVisitors)} sub="kuzatuv boshlangandan beri" />
          <Stat icon={Icon.eye} label="Jami tashrif" value={n(d.totalHits)} sub={d.trackingSince ? `${when(d.trackingSince)} dan` : ''} />
        </Grid>
      </Block>
      <Block title="Kunlik tashrifchilar" hint="Oxirgi 30 kun, noyob odamlar"><Bars data={d.series} valueKey="visitors" label="kishi" /></Block>
      <Block title="Kunlik tashriflar" hint="Oxirgi 30 kun, sahifa ochilishlari"><Bars data={d.series} valueKey="hits" label="tashrif" /></Block>
      <p className="mt-4 text-xs text-muted">Tashrifchi = brauzer (anonim ID). Botlar hisobga olinmaydi. Kun Toshkent vaqti bilan.</p>
    </>
  );
}

function Users({ d }) {
  const dep = (label, p) => ({ key: label, cells: [label, n(p.users), n(p.count), money(p.sum)] });
  return (
    <>
      <Block title="Steam orqali kirganlar">
        <Grid>
          <Stat icon={Icon.users} tone="people" label="Jami kirgan" value={n(d.loggedIn.total)} sub="kuzatuv boshlangandan beri" />
          <Stat icon={Icon.play} tone="money" label="Hozir faol" value={n(d.loggedIn.activeNow)} sub="oxirgi 5 daqiqa" />
          <Stat icon={Icon.users} tone="people" label="24 soatda faol" value={n(d.loggedIn.active24h)} />
          <Stat icon={Icon.users} tone="people" label="7 kunda faol" value={n(d.loggedIn.active7d)} />
        </Grid>
      </Block>

      <Block title="Balans va to'ldirishlar" hint="Demo (sinov) pullar hisobga olinmaydi">
        <Grid>
          <Stat icon={Icon.wallet} label="Hamyonlar" value={n(d.wallets.count)} sub="balansi bor foydalanuvchilar" />
          <Stat icon={Icon.wallet} tone="money" label="Hamyonlardagi pul" value={money(d.wallets.total)} />
          <Stat icon={Icon.users} tone="people" label="Jami to'ldirgan" value={n(d.deposits.all.users)} sub={`${n(d.deposits.all.count)} ta to'ldirish`} />
          <Stat icon={Icon.plus} tone="money" label="To'ldirilgan summa" value={money(d.deposits.all.sum)} />
        </Grid>
        <div className="mt-3">
          <Table head={['Davr', 'Kishi', "To'ldirish", 'Summa']} rows={[dep('Bugun', d.deposits.today), dep('7 kun', d.deposits.d7), dep('30 kun', d.deposits.d30), dep('Jami', d.deposits.all)]} />
        </div>
      </Block>

      <Block title="Kunlik to'ldirishlar" hint="Oxirgi 30 kun"><Bars data={d.series} valueKey="sum" label="kunlik summa" fmt={money} /></Block>
    </>
  );
}

const TITLES = {
  stat_overview: 'Umumiy ko\'rinish',
  stat_tg: 'Telegram skinlar',
  stat_sales: 'Sayt savdosi',
  stat_traffic: 'Tashrifchilar',
  stat_users: 'Foydalanuvchilar va balans',
};
const SECTION = { stat_overview: 'overview', stat_tg: 'telegram', stat_sales: 'sales', stat_traffic: 'traffic', stat_users: 'users' };
export const STAT_VIEWS = Object.keys(TITLES);
export const statTitle = (view) => TITLES[view];

export default function AdminStats({ view, onGo }) {
  const section = SECTION[view] || 'overview';
  // natija qaysi bo'limga tegishli ekani saqlanadi: bo'lim almashganda eski bo'lim ma'lumoti chizilmasin
  const [res, setRes] = useState(null);
  const data = res && res.section === section ? res.d : null;
  const [err, setErr] = useState('');
  const [updated, setUpdated] = useState(0);

  const load = useCallback(() => {
    fetch(`/api/admin/analytics?section=${section}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('http_' + r.status))))
      .then((d) => {
        setRes({ section, d });
        setErr('');
        setUpdated(Date.now());
      })
      .catch(() => setErr("Ma'lumotni yuklab bo'lmadi"));
  }, [section]);

  useEffect(() => {
    load();
    return poll(load, { visible: 60000 }); // jonli: har 60 soniyada yangilanadi
  }, [load]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs text-muted">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          {updated ? `Jonli · ${new Date(updated).toLocaleTimeString('ru-RU')} da yangilandi` : 'Yuklanmoqda…'}
        </p>
        <button onClick={load} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-medium text-white/80 transition hover:border-white/30 hover:text-white">
          <Svg d={Icon.refresh} className="h-3.5 w-3.5" /> Yangilash
        </button>
      </div>
      {err && <Empty>{err}</Empty>}
      {!err && !data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      )}
      {data && !err && (
        <>
          {view === 'stat_overview' && <Overview d={data} onGo={onGo} />}
          {view === 'stat_tg' && <Telegram d={data} />}
          {view === 'stat_sales' && <Sales d={data} />}
          {view === 'stat_traffic' && <Traffic d={data} />}
          {view === 'stat_users' && <Users d={data} />}
        </>
      )}
    </div>
  );
}
