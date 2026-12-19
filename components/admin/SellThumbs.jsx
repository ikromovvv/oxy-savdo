'use client';

// Chatdagi sotish arizasi ostida: sotilayotgan skinlar rasmi
import { useEffect, useState } from 'react';
import DealThumb from '../DealThumb';

export default function SellThumbs({ sellId }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    fetch('/api/admin/sells', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setItems(d.sells?.find((s) => s.id === sellId)?.items || []))
      .catch(() => {});
  }, [sellId]);
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {items.slice(0, 12).map((it, i) => <DealThumb key={i} src={it.icon} className="h-14 w-[72px]" />)}
    </div>
  );
}
