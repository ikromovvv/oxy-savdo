// Admin panel uchun tejamkor takrorlash: tab ko'rinib turganda har `visible` ms,
// yashirin bo'lsa har `hidden` ms (berilmasa — umuman so'ramaydi). Tabga qaytilganda
// darhol bir marta yangilaydi. Birinchi yuklashni chaqiruvchining o'zi qiladi.
export function poll(fn, { visible, hidden = 0 }) {
  let timer = null;
  const isHidden = () => document.visibilityState === 'hidden';

  const schedule = () => {
    clearTimeout(timer);
    const ms = isHidden() ? hidden : visible;
    if (!ms) return;
    timer = setTimeout(() => {
      fn();
      schedule();
    }, ms);
  };
  const onChange = () => {
    if (!isHidden()) fn();
    schedule();
  };

  document.addEventListener('visibilitychange', onChange);
  schedule();
  return () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}
