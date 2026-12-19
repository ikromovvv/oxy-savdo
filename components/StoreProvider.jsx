'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { t as translate, isLang } from '@/lib/i18n';
import { playSfx } from '@/lib/sfx';
import { setPriceLang, setRates } from '@/lib/money';
import { trackClicks, flyToCart } from '@/lib/fx';

const StoreCtx = createContext(null);

export function StoreProvider({ children }) {
  const [lang, setLang] = useState('uz');
  // admin panel doim so'mda
  if (typeof window !== 'undefined') setPriceLang(window.location.pathname.startsWith('/admin') ? 'uz' : lang);
  const [rates, setRatesState] = useState(null);
  const [items, setItems] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState(null);
  const [userLoading, setUserLoading] = useState(true);
  const [balance, setBalance] = useState(null); // null = noma'lum / kirmagan
  const [wallet, setWallet] = useState({ real: 0, demo: 0, frozen: 0, payable: 0 });

  useEffect(() => trackClicks(), []);

  useEffect(() => {
    fetch('/api/rates')
      .then((r) => r.json())
      .then((d) => {
        setRates(d.rates);
        setRatesState(d.rates);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const l = localStorage.getItem('oxy_lang');
      const c = localStorage.getItem('oxy_cart');
      const f = localStorage.getItem('oxy_favorites');
      if (l && isLang(l)) setLang(l);
      if (c) setItems(JSON.parse(c));
      if (f) {
        const parsed = JSON.parse(f);
        // eski versiyada favorites shunchaki id string massivi edi —
        // moslashtirib olamiz
        setFavorites(
          Array.isArray(parsed) ? parsed.map((x) => (typeof x === 'string' ? { id: x } : x)) : []
        );
      }
    } catch (e) {}
    setReady(true);
  }, []);

  // Steam orqali kirilgan bo'lsa, sessiyani serverdan olib kelamiz
  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setUser(d.loggedIn ? d : null))
      .catch(() => setUser(null))
      .finally(() => setUserLoading(false));
  }, []);

  // Balans faqat serverdan o'qiladi (frontend uni hech qachon o'zi belgilamaydi)
  const refreshBalance = useCallback(async () => {
    try {
      const r = await fetch('/api/wallet', { cache: 'no-store' });
      if (!r.ok) return setBalance(null);
      const d = await r.json();
      setBalance(Number.isFinite(d.balance) ? d.balance : null);
      setWallet({ real: d.realBalance || 0, demo: d.demoBalance || 0, frozen: d.frozenBalance || 0, payable: d.payable || 0 });
    } catch {
      /* eski qiymat qoladi */
    }
  }, []);

  useEffect(() => {
    if (user?.steamid) refreshBalance();
    else setBalance(null);
  }, [user, refreshBalance]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem('oxy_lang', lang);
      document.documentElement.lang = lang;
      localStorage.setItem('oxy_cart', JSON.stringify(items));
      localStorage.setItem('oxy_favorites', JSON.stringify(favorites));
    } catch (e) {}
  }, [lang, items, favorites, ready]);

  const value = useMemo(() => {
    const add = (product, qty = 1) => {
      playSfx('add');
      flyToCart(product.image);
      return setItems((prev) => {
        const i = prev.findIndex((x) => x.id === product.id);
        if (i > -1 && (product.kind === 'tgskin' || product.listingId)) return prev; // yagona nusxa
        if (i > -1) {
          const next = [...prev];
          next[i] = { ...next[i], qty: next[i].qty + qty };
          return next;
        }
        const isSkin = product.category === 'skins';
        return [
          ...prev,
          {
            id: product.id,
            name: product.name,
            price: product.price,
            qty: product.listingId ? 1 : qty,
            image: product.image || '',
            wear: product.wear || null,
            kind: product.kind === 'tgskin' ? 'tgskin' : isSkin ? 'skin' : 'product',
            marketHashName: isSkin ? product.fullName || product.name : undefined,
            listingId: product.listingId || undefined,
            lisId: product.lisId || undefined,
            floatValue: product.floatValue ?? undefined,
          },
        ];
      });
    };

    return {
      lang,
      setLang,
      t: (k) => translate(lang, k),
      items,
      add,
      remove: (id) => {
        playSfx('remove');
        setItems((p) => p.filter((x) => x.id !== id));
      },
      setQty: (id, qty) =>
        setItems((p) =>
          qty <= 0 ? p.filter((x) => x.id !== id) : p.map((x) => (x.id === id ? { ...x, qty: x.listingId ? 1 : qty } : x))
        ),
      clear: () => setItems([]),
      removeMany: (ids) => setItems((p) => p.filter((x) => !ids.includes(x.id))),
      count: items.reduce((s, x) => s + x.qty, 0),
      total: items.reduce((s, x) => s + x.qty * x.price, 0),
      cartOpen,
      setCartOpen: (v) => {
        if (v) playSfx('open');
        setCartOpen(v);
      },
      user,
      userLoading,
      balance,
      wallet,
      refreshBalance,
      favorites,
      isFavorite: (id) => favorites.some((f) => f.id === id),
      // to'liq mahsulot obyektini yuboring — shunda "saqlangan" sahifasida
      // qayta so'rovsiz ko'rsatish mumkin (skinlar endi statik ro'yxatda emas)
      toggleFavorite: (product) =>
        setFavorites((prev) =>
          prev.some((f) => f.id === product.id)
            ? prev.filter((f) => f.id !== product.id)
            : [
                ...prev,
                {
                  id: product.id,
                  name: product.name,
                  price: product.price,
                  image: product.image || '',
                  tone: product.tone || '',
                  weaponType: product.weaponType || null,
                  wear: product.wear || null,
                },
              ]
        ),
      favoritesCount: favorites.length,
    };
  }, [rates, lang, items, cartOpen, user, userLoading, favorites, balance, wallet, refreshBalance]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
