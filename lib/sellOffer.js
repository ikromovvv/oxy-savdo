// Admin taklifni sotuvchiga o'zi yuboradi: for_item sotuvchining skinini oldindan tanlab qo'yadi.
// Steam bir linkda bitta skinni tanlaydi — qolganlarini admin oynada qo'shadi.
export function offerUrl(sell) {
  const asset = (sell?.items || []).find((i) => /^\d+$/.test(String(i.assetid || '')))?.assetid;
  return sell?.tradeUrl && asset ? `${sell.tradeUrl}&for_item=730_2_${asset}` : sell?.tradeUrl || '';
}
