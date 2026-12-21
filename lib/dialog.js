// Sayt uslubidagi tasdiqlash/ogohlantirish oynasi (brauzerning confirm/alert o'rniga).
// ask(...) -> Promise<boolean>. Oynani components/DialogHost.jsx chizadi.
let show = null;

export function setDialogHost(fn) {
  show = fn;
}

export function ask(message, { ok = 'Ha', cancel = 'Bekor qilish', danger = false } = {}) {
  if (!show) return Promise.resolve(false);
  return new Promise((resolve) => show({ message, ok, cancel, danger, resolve }));
}

export const notice = (message) => ask(message, { ok: 'Tushunarli', cancel: null });
