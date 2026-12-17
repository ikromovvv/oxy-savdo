// Saytning asosiy rejimi.

// QO'LDA REJIM: sotib olish ham, sotish ham faqat admin orqali.
// true bo'lsa: avtomatik yetkazish (LIS/cs2shop/...) o'chiq, onlayn to'lov (Payme/Click) va
// DEMO to'lov sahifasi o'chiq. Buyurtma 'new' bo'lib adminga tushadi, operator to'lovni
// "To'landi", skinni "Yuborildi" deb qo'lda belgilaydi. Avtomatikaga qaytish uchun false qiling.
export const MANUAL_MODE = true;

// Hamyon (balans) ko'rsatilishi: ikkita balans — tayyor (xarid uchun) va muzlatilgan (skin sotishdan tushgan,
// admin "Muzdan chiqarish" bosguncha ishlatib bo'lmaydi). Balansga pul faqat admin orqali tushadi.
export const SHOW_BALANCE = true;
