// Buyurtma summasi chegarasi (so'm). Server (lib/orderStore.js) va savat (brauzer) bir xil qiymatdan foydalanadi.
// Brauzer faqat NEXT_PUBLIC_* o'zgaruvchisini ko'radi: sukut 5000 dan boshqa qiymat kerak bo'lsa
// ikkalasini ham (ORDER_MIN_UZS va NEXT_PUBLIC_ORDER_MIN_UZS) bir xil qo'ying.
export const ORDER_MIN_UZS =
  Number(process.env.NEXT_PUBLIC_ORDER_MIN_UZS || process.env.ORDER_MIN_UZS) || 5000;
