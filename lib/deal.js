'use client';

// Faol savdo (brauzerda saqlanadi): savdo sahifasi, burchakdagi oyna va savat bir xil holatni ko'rsatadi.
import { useEffect, useState } from 'react';
import { DEAL_MINUTES } from './dealTime';

const KEY = 'oxy:deal';
const EVENT = 'oxy:deal';
const TTL = 24 * 3600 * 1000;
// buyurtma holati -> nechanchi bosqich (3 = tugagan)
export const STAGE = { new: 0, pending: 0, accepted: 1, paid: 2, fulfilling: 2, sent: 2, frozen: 2, done: 3 };

export function readDeal() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    // raqamsiz yozuv (eski versiya) holatni yangilay olmaydi — hisobga olinmaydi
    return d?.id && Date.now() - d.at < TTL ? d : null;
  } catch {
    return null;
  }
}

export function saveDeal(deal) {
  try {
    if (deal) localStorage.setItem(KEY, JSON.stringify(deal));
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

export const dealTitle = (status) =>
  status === 'cancelled' || status === 'refunded' || status === 'rejected'
    ? 'Savdo bekor qilindi'
    : status === 'done'
      ? 'Savdo yakunlandi'
      : status === 'accepted'
        ? "Skin qabul qilindi, to'lov kutilmoqda"
        : status === 'frozen'
          ? 'Pul muzlatilgan balansda'
          : STAGE[status] === 2
        ? 'Skin yuborilmoqda'
        : 'Admin tasdiqlashi kutilmoqda';

export const clock = (sec) => `${sec >= 3600 ? `${Math.floor(sec / 3600)}:` : ''}${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

// override — sahifa URL'idan kelgan savdo (localStorage o'rniga)
export function useDeal(override) {
  const [stored, setStored] = useState(undefined);
  const [order, setOrder] = useState(null);
  const [now, setNow] = useState(0);
  const deal = override === undefined ? stored : override;

  useEffect(() => {
    const sync = () => setStored(readDeal());
    sync();
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      clearInterval(t);
      window.removeEventListener(EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const id = deal?.id || null;
  const sell = deal?.type === 'sell';
  useEffect(() => {
    setOrder(null);
    if (!id) return undefined;
    let off = false;
    const load = () =>
      fetch(sell ? `/api/my/deals?id=${encodeURIComponent(id)}` : `/api/orders/${encodeURIComponent(id)}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          const o = sell ? d.deal : d.order;
          // serverda bunday savdo yo'q (o'chirilgan) — brauzerdagi yozuvni ham olib tashlaymiz
          if (!off && !o && !d.error && (sell ? d.deal : d.order) === null && readDeal()?.id === id) return saveDeal(null);
          if (off || !o) return;
          if (!sell) return setOrder(o);
          setOrder({ ...o, createdAt: o.at, status: o.status === 'paid' ? (o.frozen ? 'frozen' : 'done') : o.status });
        })
        .catch(() => {});
    load();
    const t = setInterval(load, 10000);
    return () => {
      off = true;
      clearInterval(t);
    };
  }, [id, sell]);

  const status = order?.status || 'new';
  const start = order?.createdAt ? new Date(order.createdAt).getTime() : deal?.at || now;
  const seconds = Math.max(0, Math.floor((now - start) / 1000));
  const waiting = !sell && ['new', 'pending'].includes(status);
  return {
    deal,
    order,
    status,
    expired: Boolean(order?.expired),
    // ekranda ko'rsatiladigan vaqt: tasdiq kutilsa — qolgan vaqt, aks holda o'tgani
    timer: waiting ? Math.max(0, DEAL_MINUTES * 60 - seconds) : seconds,
    waiting,
    cancelled: ['cancelled', 'refunded', 'rejected'].includes(status),
    stage: STAGE[status] ?? 0,
    items: order?.items || deal?.items || [],
    total: order?.total ?? deal?.total,
    ref: order?.ref || deal?.ref || '',
  };
}
