// Shar yoqlari: barcha uchlari sharda yotadigan trapetsiyalar (12 ustun, 4 kamar) + ikki 12 burchakli qopqoq.
// Qo'shni yoqlar qirralari aynan ustma-ust tushadi — kartalar bir-birining ustiga chiqmaydi va tirqish qolmaydi.
// O'lchamlar sahna eniga nisbatan.
export const R = 0.38;
export const COLS = 12;
const EDGES = [-60, -30, 0, 30, 60];
const rad = (d) => (d * Math.PI) / 180;
const D = Math.PI / COLS;
const f = (v) => +v.toFixed(5);

export function globeFaces() {
  return EDGES.slice(0, -1).flatMap((low, b) => {
    const a = rad(low);
    const c = rad(EDGES[b + 1]);
    const bottom = 2 * R * Math.cos(a) * Math.sin(D);
    const top = 2 * R * Math.cos(c) * Math.sin(D);
    const dy = -R * (Math.sin(c) - Math.sin(a));
    const dz = R * Math.cos(D) * (Math.cos(c) - Math.cos(a));
    const h = Math.hypot(dy, dz);
    const w = Math.max(top, bottom);
    const inset = (v) => f(((w - v) / 2 / w) * 100);
    const face = {
      w: f(w),
      h: f(h),
      y: f((-R * (Math.sin(a) + Math.sin(c))) / 2),
      z: f((R * Math.cos(D) * (Math.cos(a) + Math.cos(c))) / 2),
      tilt: f((Math.asin(-dz / h) * 180) / Math.PI),
      clip: `polygon(${inset(top)}% 0, ${100 - inset(top)}% 0, ${100 - inset(bottom)}% 100%, ${inset(bottom)}% 100%)`,
      upper: low >= 0, // yuqori yarmida keng tomoni pastda
    };
    return Array.from({ length: COLS }, (_, i) => ({ ...face, lon: (360 / COLS) * i }));
  });
}

const capR = R * Math.cos(rad(60));
export const CAP = {
  d: f(2 * capR),
  z: f(R * Math.sin(rad(60))),
  clip: `polygon(${Array.from({ length: COLS }, (_, i) => {
    const t = (2 * i + 1) * D;
    return `${f(50 + 50 * Math.sin(t))}% ${f(50 + 50 * Math.cos(t))}%`;
  }).join(', ')})`,
};
