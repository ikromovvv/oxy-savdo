// Saytning asosiy rejimi.

// QO'LDA REJIM: sotib olish ham, sotish ham faqat admin orqali.
// true bo'lsa: avtomatik yetkazish (LIS/cs2shop/...) o'chiq, onlayn to'lov (Payme/Click) va
// DEMO to'lov sahifasi o'chiq. Buyurtma 'new' bo'lib adminga tushadi, operator to'lovni
// "To'landi", skinni "Yuborildi" deb qo'lda belgilaydi. Avtomatikaga qaytish uchun false qiling.
export const MANUAL_MODE = true;

// Hamyon (balans) ko'rsatilishi va balansdan to'lash. Qo'lda rejimda yashirin: hisoblardagi pul
// DEMO (haqiqiy emas), haqiqiy pul admin orqali qabul qilinadi. Yoqilganda: sarlavhadagi balans,
// mobil menyu, savatda "Balansdan to'lash" va "Balans bo'yicha" sahifasidagi tugma qaytadi.
export const SHOW_BALANCE = !MANUAL_MODE;
