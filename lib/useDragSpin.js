'use client';

// Sharni aylantirish: o'zi sekin aylanadi (gorizontal + yengil tebranish), sichqoncha/barmoq bilan
// ikkala o'qda aylantiriladi (inersiya bilan). Burchaklar --spin va --tilt ga yoziladi.
import { useEffect, useRef } from 'react';

const AUTO = 9; // gradus/soniya
// vertikal chegara: yozuvlar teskari bo'lib qolmasin (tebranish bilan birga ±58°)
const LIMIT = 36;
const clamp = (v) => Math.max(-LIMIT, Math.min(LIMIT, v));

export default function useDragSpin() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let spin = 0;
    let tilt = 0;
    let phase = 0; // o'zi aylanayotgandagi vertikal tebranish
    let vel = 0; // qo'yib yuborilgandan keyingi inersiya, gradus/soniya
    let velY = 0;
    let drag = null;
    let hover = false;
    let moved = false;
    let last = performance.now();
    let raf = 0;
    const paint = () => {
      el.style.setProperty('--spin', `${spin.toFixed(2)}deg`);
      el.style.setProperty('--tilt', `${(tilt + 22 * Math.sin(phase)).toFixed(2)}deg`);
    };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!drag) {
        vel *= Math.exp(-3 * dt);
        velY *= Math.exp(-3 * dt);
        if (Math.abs(vel) < 1) vel = 0;
        if (Math.abs(velY) < 1) velY = 0;
        const idle = !(hover || still || el.contains(document.activeElement));
        spin += (vel || (idle ? AUTO : 0)) * dt;
        tilt = clamp(tilt + velY * dt);
        if (idle) phase += 0.35 * dt;
        paint();
      }
      raf = requestAnimationFrame(frame);
    };
    const down = (e) => {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp };
      moved = false;
      vel = 0;
      velY = 0;
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
      if (!moved) {
        moved = true;
        el.setPointerCapture(e.pointerId); // faqat tortish boshlanganda — oddiy bosish havolaga yetib boradi
        el.classList.add('is-dragging');
      }
      const dx = (e.clientX - drag.x) * 0.4;
      const dy = (drag.y - e.clientY) * 0.4;
      tilt = clamp(tilt + dy);
      spin += dx;
      vel = Math.max(-360, Math.min(360, (dx / Math.max(8, e.timeStamp - drag.t)) * 1000));
      velY = Math.max(-360, Math.min(360, (dy / Math.max(8, e.timeStamp - drag.t)) * 1000));
      drag = { ...drag, x: e.clientX, y: e.clientY, t: e.timeStamp };
      paint();
    };
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.timeStamp - drag.t > 80) vel = velY = 0; // to'xtab turib qo'yib yubordi
      drag = null;
      el.classList.remove('is-dragging');
    };
    const click = (e) => {
      if (!moved) return;
      e.preventDefault(); // tortishdan keyin skin sahifasi ochilib ketmasin
      e.stopPropagation();
      moved = false;
    };
    const enter = (e) => {
      if (e.pointerType === 'mouse') hover = true;
    };
    const leave = () => {
      hover = false;
    };
    const events = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['pointerenter', enter], ['pointerleave', leave]];
    events.forEach(([n, f]) => el.addEventListener(n, f));
    el.addEventListener('click', click, true);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      events.forEach(([n, f]) => el.removeEventListener(n, f));
      el.removeEventListener('click', click, true);
    };
  }, []);

  return ref;
}
