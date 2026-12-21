'use client';

import { useEffect, useState } from 'react';

export function useBotInfo() {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    fetch('/api/content?key=tgbot', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        const all = [...(d.data?.admins || []), ...(d.botAdmins || [])];
        const admins = all.filter((a, i) => all.findIndex((b) => b.username.toLowerCase() === a.username.toLowerCase()) === i);
        setInfo({ bot: d.data?.bot ?? 'oxygensavdobot', tradeUrl: d.data?.tradeUrl || '', admins });
      })
      .catch(() => {});
  }, []);
  return info;
}

export function BotAdmins() {
  const info = useBotInfo();
  if (!info?.admins?.length) return null;
  const link = 'rounded-xl border border-line px-4 py-3 text-sm transition hover:border-white/40';
  return (
    <div className="card mt-8 p-5">
      <h2 className="text-lg font-semibold">Telegram bot adminlari</h2>
      {info.bot && (
        <p className="mt-1 text-sm text-muted">
          Bot: <a href={`https://t.me/${info.bot}`} target="_blank" rel="noreferrer" className="text-accent hover:underline">@{info.bot}</a>
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {info.admins.map((a) => (
          <a key={a.username} href={`https://t.me/${a.username}`} target="_blank" rel="noreferrer" className={link}>
            <span className="block font-medium">{a.name || a.username}</span>
            <span className="text-xs text-muted">@{a.username}</span>
          </a>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">Faqat shu ro'yxatdagi adminlarga ishoning.</p>
    </div>
  );
}
