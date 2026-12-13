// Kichik vizual effektlar: savatga uchish (flyToCart) va "bump".
// Faqat brauzerda ishlaydi; "harakatni kamaytirish" yoqilgan bo'lsa hech narsa qilmaydi.

let lastClick = null;

export function trackClicks() {
  if (typeof document === 'undefined') return () => {};
  const on = (e) => {
    lastClick = { el: e.target, x: e.clientX, y: e.clientY };
  };
  document.addEventListener('click', on, true);
  return () => document.removeEventListener('click', on, true);
}

function visible(el) {
  return el && el.getClientRects().length > 0;
}

function cartButton() {
  return [...document.querySelectorAll('[data-cart-btn]')].find(visible) || null;
}

// Bosilgan tugma atrofidagi (karta ichidagi) skin rasmini topadi
function sourceRect() {
  if (!lastClick) return null;
  let n = lastClick.el;
  for (let i = 0; n && i < 7; i += 1, n = n.parentElement) {
    const img = n.querySelector?.('img');
    if (img && visible(img)) {
      const r = img.getBoundingClientRect();
      if (r.width > 20 && r.bottom > 0 && r.top < innerHeight) return r;
    }
  }
  return { left: lastClick.x - 36, top: lastClick.y - 36, width: 72, height: 72 };
}

export function flyToCart(imageUrl) {
  try {
    if (typeof window === 'undefined' || !imageUrl) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const btn = cartButton();
    const from = sourceRect();
    if (!btn || !from) return;
    const to = btn.getBoundingClientRect();

    const size = Math.min(110, Math.max(56, from.width));
    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = '';
    Object.assign(img.style, {
      position: 'fixed',
      zIndex: 120,
      left: 0,
      top: 0,
      width: `${size}px`,
      height: `${size}px`,
      objectFit: 'contain',
      pointerEvents: 'none',
      filter: 'drop-shadow(0 8px 14px rgba(0,0,0,.55))',
      willChange: 'transform',
    });
    document.body.appendChild(img);

    const sx = from.left + from.width / 2 - size / 2;
    const sy = from.top + from.height / 2 - size / 2;
    const ex = to.left + to.width / 2 - size / 2;
    const ey = to.top + to.height / 2 - size / 2;
    const midX = sx + (ex - sx) * 0.55;
    const midY = Math.min(sy, ey) - 70; // yuqoriga ko'tarilib, keyin savatga tushadi

    const anim = img.animate(
      [
        { transform: `translate(${sx}px, ${sy}px) scale(1) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${midX}px, ${midY}px) scale(.8) rotate(-10deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${ex}px, ${ey}px) scale(.16) rotate(14deg)`, opacity: 0.35 },
      ],
      { duration: 750, easing: 'cubic-bezier(.45,.05,.55,.95)' }
    );
    anim.onfinish = () => {
      img.remove();
      btn.classList.remove('cart-bump');
      void btn.offsetWidth; // animatsiyani qayta ishga tushirish
      btn.classList.add('cart-bump');
      setTimeout(() => btn.classList.remove('cart-bump'), 600);
    };
    anim.oncancel = () => img.remove();
  } catch {
    /* effekt xato bersa ham savat ishlayveradi */
  }
}

// Sevimlilarga qo'shilganda yurak urib, atrofiga mayda yuraklar sochiladi
export function heartBurst(el) {
  try {
    if (typeof window === 'undefined' || !el) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    el.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.35)', offset: 0.35 }, { transform: 'scale(.92)', offset: 0.65 }, { transform: 'scale(1)' }],
      { duration: 450, easing: 'ease-out' }
    );
    for (let i = 0; i < 7; i += 1) {
      const h = document.createElement('span');
      h.textContent = '\u2665';
      const ang = (-Math.PI / 2) + (i - 3) * 0.55 + (Math.random() - 0.5) * 0.3;
      const dist = 30 + Math.random() * 26;
      Object.assign(h.style, {
        position: 'fixed', left: `${cx - 6}px`, top: `${cy - 8}px`, zIndex: 130, pointerEvents: 'none',
        fontSize: `${10 + Math.random() * 7}px`, color: i % 2 ? '#fb7185' : '#f43f5e', lineHeight: 1,
      });
      document.body.appendChild(h);
      const a = h.animate(
        [
          { transform: 'translate(0,0) scale(.4)', opacity: 1 },
          { transform: `translate(${Math.cos(ang) * dist}px, ${Math.sin(ang) * dist}px) scale(1.1)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${Math.cos(ang) * dist * 1.2}px, ${Math.sin(ang) * dist * 1.2 - 14}px) scale(.7)`, opacity: 0 },
        ],
        { duration: 700 + Math.random() * 250, easing: 'cubic-bezier(.2,.8,.3,1)' }
      );
      a.onfinish = () => h.remove();
    }
  } catch {
    /* effekt xato bersa ham sevimli ishlayveradi */
  }
}
