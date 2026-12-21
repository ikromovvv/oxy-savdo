// Admin taklifni sotuvchiga o'zi yuboradi. Skinlarni public/oxy-trade.user.js skripti (#oxy=...) qo'shadi.
// Skriptsiz ham oyna ochiladi — skinlar qo'lda tanlanadi.
export function offerUrl(sell) {
  const ids = (sell?.items || []).map((i) => String(i.assetid || '')).filter((id) => /^\d+$/.test(id));
  if (!sell?.tradeUrl || !ids.length) return sell?.tradeUrl || '';
  return `${sell.tradeUrl}&for_item=730_2_${ids[0]}#oxy=${ids.join(',')}`;
}
