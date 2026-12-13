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
