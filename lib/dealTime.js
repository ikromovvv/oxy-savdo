// Buyurtma admin tasdig'ini shuncha kutadi
export const DEAL_MINUTES = 10;
export const autoCancelled = (order) => order?.status === 'cancelled' && order.history?.at(-1)?.by === 'auto';
