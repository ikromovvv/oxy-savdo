# OXY SAVDO (oxyshop.uz) — loyiha holati

Sana: 2026-12-13. Stack: Next.js 14 (App Router), Tailwind, Vercel Hobby, Neon (Postgres), Upstash KV. Repo: `ikromovvv/oxy-savdo`, branch `master` (push qilinsa Vercel o'zi deploy qiladi).

Belgilar: ✅ ishlaydi (tekshirilgan) · 🟡 yozilgan, lekin to'liq tekshirilmagan · ⛔ ulanmagan / qilinmagan

---

## 1. Savdo va katalog

| Qism | Holat | Izoh |
|---|---|---|
| Skin katalogi `/skinlar` | ✅ | Filtrlar (narx, wear, rarity, mavjudlik), saralash, `?type=` bilan tur tanlash |
| Skin sahifasi `/mahsulot/<id>` | ✅ | Variantlar (FN/MW/FT), narx paneli, 3D ko'rish |
| Savat (localStorage `oxy_cart`) | ✅ | Miqdor, o'chirish, jami; sotilgan skinlar alohida "Sotilgan · mavjud emas" bo'limida (`/api/cart/check`) |
| Narx siyosati (`lib/pricing.js`) | ✅ | Tiered USD ustama: ≤$5 +$1, ≤$10 +$1.5, ≤$30 +$2, ≤$50 +$3, ≤$100 +$3.5, ≤$500 +$4, ≤$1000 va undan yuqori +$8. Production'da tekshirilgan. Vercel'da `PRICING_MODE=cost/markup` aniq qo'yilgan bo'lsa tiers ishlamaydi (tekshirilmagan) |
| Telegram skinlar `/telegram-skinlar` | ✅ | Admin orqali sotiladi |
| Kovriklar/aksessuar `/katalog/...` | ✅ | |
| Balans bo'yicha to'plam `/balans` | ✅ | |
| Skin sotish `/sotish` | ✅ | Operator bilan kelishib (LIS'da foydalanuvchi sotish API'si yo'q, tekshirilgan) |
| Hayriya fondi `/hayriya` | ✅ | Profil menyusi va mobil menyuda havola. Haqiqiy matn/rekvizit berilmagan |
| Pul ishlash `/pul-ishlash` | ✅ | 3 ta karta |
| Qo'llab-quvvatlash chati | ✅ | Matn + rasm (to'lov cheki), skin nomlari havola, buyurtma xabarida tugma |
| Telegram bot xabarnomalari | ✅ | Chat, buyurtma, rasm |
| 7 til (uz, ru, en, es, tr, zh, kk) | ✅ | |
| Sevimlilar | ✅ | |

## 2. To'lov va yetkazish

| Qism | Holat | Izoh |
|---|---|---|
| Payme / Click kodi | 🟡 | `lib/pay/payme.js`, `lib/pay/click.js` bor |
| Haqiqiy to'lov ulanishi | ⛔ | `PAYMENT_PROVIDER` sukut bo'yicha `manual`. Merchant kalitlari (`PAYME_*`, `CLICK_*`) ulanmagan bo'lsa, avtomatik pul qabul qilinmaydi. Balans to'ldirish kodda vaqtincha o'chirilgan, savatda "DEMO balans" yozuvi bor |
| Steam login, trade URL | ✅ | |
| Avtomatik yetkazish (LIS / cs2shop) | 🟡 | Kod bor, haqiqiy pul bilan boshdan-oxir sinab ko'rilmagan |
| Buyurtma holati, `/buyurtmalarim`, `/tolov/<ref>` | ✅ | |

## 3. Admin

| Qism | Holat |
|---|---|
| `/admin` kirish, buyurtmalar, statistika | ✅ |
| Chatlar: rasm ko'rish, "Skinlarni ko'rish" tugmasi (katalog modal: rasm, trade URL, "Berildi" belgisi) | ✅ |
| LIS katalogi: LIS narxi (oq belgi "LIS") + saytdagi narx va ustama (yashil qator) | ✅ |
| Narx override, mahsulotlar, giveaway | ✅ |

## 4. Bosh sahifa (yangi landing) — bu sessiyada qilinganlar

Fayl: `components/HomeLanding.jsx`, `app/page.jsx`, stillar `app/globals.css`.

**Tuzilma:** hero (sarlavha, tugmalar, Click/Payme belgilari) · statistika qatori · "Mashhur CS2 skinlar" (4 tab) · kategoriyalar · savol-javob (FAQ).

**Hero animatsiyalari**
- Desktop: 3 ustun skin, 1 va 3-ustun tepaga, 2-ustun pastga uzluksiz aylanadi, sichqoncha ustida to'xtaydi ✅
- Telefon: gorizontal avtomatik aylanuvchi qator (teginsa to'xtaydi) ✅
- Skinlar **tuxumdan chiqadi**: tuxum tebranadi → yoriladi → skin sakrab chiqadi ✅
- Tuxum yorilganda: rarity rangidagi halqalar, konfetti, kartadan yaltirash chizig'i, tugma pulsatsiyasi 🟡 (kadrma-kadr tekshirilgan; yaltirash va pulsatsiya ko'rilmagan)
- Intro (OXY animatsiyasi) hero skinlari va rasmlari to'liq yuklanguncha turadi (eng ko'pi 7 s), keyin parda ochiladi va tuxumlar yoriladi ✅
- Intro 7 kunda bir marta ko'rsatiladi; qaytgan mijozga tuxum animatsiyasi baribir ishlaydi

**Boshqa animatsiyalar**
- Statistika raqamlari 0 dan sanaydi ✅
- Bo'limlar skrollda pastdan ko'tarilib chiqadi (`Reveal`) ✅
- Kartalar kursor bo'yicha og'adi (tilt, 3D) ✅
- Hoverda karta pastidan panel: rarity, holat (wear), soni ✅
- "Mashhur skinlar"ga yetganda birinchi skin tepadan uchib tushadi 🟡
- Qor animatsiyasi (orqada, sekin) ✅

**Sahifa o'tish animatsiyasi** (`components/PageTransition.jsx`) ✅
- Havola bosilganda o'ngdan qora panel (OXY yozuvi) kirib, yopadi, yangi sahifa ochiladi, panel chapga ketadi.
- Admin, `/rozigrish/app`, `/api`, Ctrl/Shift+klik, yangi oyna, tugma/input bosilishida ishlamaydi (tugma bosilishi bilan bog'liq xato tuzatilgan).

**Butun saytga qo'shilgan effektlar**
- Savatga uchish: rasm savat belgisiga uchadi, belgi silkinadi ✅
- Savat paneli: qatorlar sirg'alib kiradi/chiqadi ✅
- Narx o'zgarganda sanash va rang miltillashi (`AnimatedPrice`: savat, skin sahifasi narxi) 🟡
- Sevimli yurakcha: yurak urib, 7 ta mayda yurak sochiladi ✅
- "Kam qoldi" belgisi (soni 1–3 bo'lsa, haqiqiy `count` bor skinlarda) 🟡 (mahalliy kataloglarda bunday skin bo'lmagani uchun ko'rilmagan)
- Xarid bayrami: to'lov tasdiqlanganda konfetti + "Skin yo'lda!" (har buyurtma uchun bir marta) 🟡 (to'lov tasdiqlangan buyurtma bilan sinalmagan)
- Barcha animatsiyalar "harakatni kamaytirish" sozlamasida o'chadi.

## 5. SEO

- Bosh sahifa title/description (so'm, Payme, Click, ruscha kalit so'z), Open Graph ✅
- FAQ bo'limi + FAQPage JSON-LD (faqat o'zbekcha) ✅
- `/skinlar` sarlavhasi yangilangan ✅
- Avvaldan bor: sitemap, robots, canonical (`oxyshop.uz`), skin sahifalarida JSON-LD ✅
- Google Search Console'da bosh sahifani qayta indekslashga yuborish kerak (qilinmagan).

## 6. Sinovlar

**Yuk sinovi (2026-12-13, oxyshop.uz, faqat GET):** 10 → 25 → 50 → 100 → 200 bir vaqtdagi foydalanuvchi, har bosqich 20 s.
- 200 foydalanuvchida: 329 so'rov/s, xato 0%, p50 105 ms, p95 129 ms, max 733 ms.
- Jami ~12 500 so'rov, xato yo'q.
- Sinalmagan: yozuvchi amallar (buyurtma, chat, to'lov, kirish), `/mahsulot/...` sahifalari, Upstash/Neon limitlari.
- Skript: `scripts/loadtest.mjs`

```powershell
node scripts/loadtest.mjs https://oxyshop.uz 200 20
```

**Build:** har o'zgarishdan keyin `npx next build` o'tgan. Build paytida `[api/lis-skins] xato: network_error` chiqadi — zararsiz (prerender paytida tarmoq).

## 7. Ma'lum cheklovlar va xavflar

1. **Haqiqiy to'lov ulanmagan** (Payme/Click merchant shartnomasi va kalitlar kerak).
2. **Vercel Hobby tarifi tijorat uchun emas.** Pul olishdan oldin Pro tarifga o'tish yoki VPS'ga ko'chirish kerak. VPS'da `vercel.json` ichidagi 2 ta cron (`/api/fulfill/run`, `/api/tg-skins/sync`) qayta sozlanadi, `@vercel/functions` 3 joyda ishlatilgan.
3. **Upstash/Neon bepul limitlari** (KV kunlik buyruq limiti, Neon ulanishlari) yuk oshganda to'siq bo'lishi mumkin.
4. **O'zbekiston shaxsiy ma'lumotlar qonuni** (serverlar hududda bo'lishi) — yurist bilan aniqlashtirish kerak.
5. LIS support'ga yozilgan xat (2026-12-09) javobsiz; Telegram `@lis_help_bot` taklif qilingan.
6. Dev muhitida narxlar noto'g'ri (254 so'm) — muhit o'zgaruvchilari yo'q, production'da to'g'ri.
7. Savatdagi "sotilgan skin" ajratish — foydalanuvchi talqini aniq tasdiqlanmagan.

## 8. Qilinmagan g'oyalar

Kunning skini belgisi, case-opening (skinlar chizig'i), sarlavha harflari animatsiyasi, narx ogohlantirishlari (price alerts), float/pattern filtri, inventar narxlash, referal, Reviews/Articles bo'limlari, haqiqiy Click/Payme logotiplari.

## 9. Standart ish tartibi

Har bir tasdiqlangan o'zgarishdan keyin: `npx next build` → commit (`Co-Authored-By` bilan) → `git push origin master`. Ishga tushirilgan dev serverlar to'xtatiladi.
