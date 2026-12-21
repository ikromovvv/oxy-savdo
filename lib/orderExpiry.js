// Admin 10 daqiqada tasdiqlamagan (to'lanmagan) buyurtma bekor bo'ladi.
// Cron yo'q — buyurtma o'qilganda tekshiriladi. Admin keyin ham «To'lov keldi» bosa oladi.
import { updateOrder } from './orderStore';
import { autoReply, STATUS_TEXT } from './autoReply';
import { DEAL_MINUTES } from './dealTime';

export async function expireStale(order) {
  if (!order || !['new', 'pending'].includes(order.status) || order.payment?.status === 'paid') return order;
  if ((order.items || []).some((i) => i.kind === 'deposit')) return order;
  const age = Date.now() - new Date(order.createdAt).getTime();
  if (!(age > DEAL_MINUTES * 60000)) return order;
  try {
    const r = await updateOrder(order.id, {
      status: 'cancelled',
      onlyFrom: ['new', 'pending'],
      by: 'auto',
      note: `${DEAL_MINUTES} daqiqada tasdiqlanmadi`,
    });
    if (!r?.order) return order;
    // eski qolib ketgan buyurtmalar uchun xabar yubormaymiz
    const sid = order.steam?.steamid;
    if (sid && age < 3600000 && r.order.status === 'cancelled') {
      await autoReply({ steamid: String(sid) }, STATUS_TEXT.cancelled(order.ref), 'status');
    }
    return r.order;
  } catch (e) {
    console.error('[orderExpiry]', e.message);
    return order;
  }
}
