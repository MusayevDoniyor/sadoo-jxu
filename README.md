# SADOO — ovozdan tayyor rasmiy hujjatgacha

**"Jamoat xavfsizligi – 2026" xakatoni · "Bitrix" jamoasi**

Jamoat xavfsizligi xodimlari (profilaktika inspektori, navbatchi, tergovchi, rahbar) uchun AI yordamchi.
Xodim Telegram botga **gapiradi** yoki yozuv yuboradi — tizim o'zbek nutqini matnga aylantiradi va
**rasmiy hujjat loyihasini** (DOCX/PDF) tayyorlaydi, topshiriqlarni ajratib, ijrosini nazorat qiladi.
Rahbar esa boshqaruv panelida hujjatlar, kechikkan topshiriqlar va fuqarolar murojaatlari statistikasini ko'radi.

> AI faqat **loyiha** tayyorlaydi. Har bir hujjatda "xodim tekshirib, tasdiqlaydi" belgisi bor — yakuniy qaror insonda.

## Imkoniyatlar

| Bot (Telegram) | Boshqaruv paneli (web) |
|---|---|
| Ovozli xabar, audio, video (≤20 MB), rasm, PDF yoki matn qabul qilish | Dashboard: hujjat turlari, murojaatlar toifasi va shoshilinchligi, topshiriqlar ijrosi |
| O'zbek / rus / ingliz nutqini transkripsiya, o'zbekchaga tarjima, lotin ⇄ kirill | Foydalanuvchilar: tarif biriktirish, qo'shimcha ruxsatlar, bloklash, o'chirish, materiallari va hujjatlari |
| **5 hujjat shabloni:** majlis bayonnomasi (+ topshiriqlar jadvali), fuqaro murojaati kartochkasi (+ javob xati), tushuntirish xati, kunlik xizmat hisoboti, firibgarlik tekshiruvi | Topshiriqlar: holat va muddatni boshqarish |
| Material mos kelmasa — hujjat yaratilmaydi va limit yechilmaydi | Tariflar: narx, limit va funksiyalar (dinamik, kodsiz) |
| Topshiriqlar nazorati: `/tasks`, "Bajarildi", muddat eslatmalari | Adminlar va rollar (RBAC, 11 ta ruxsat) |
| Material bo'yicha savol-javob, xulosa, eksport (DOCX / PDF / TXT) | Botdan xabar tarqatish, tizim sozlamalari, faollik jurnali (filtrlar bilan) |
| Bepul tarifda hujjatlarga yengil watermark, pullik tarifda toza rasmiy hujjat | Skeleton yuklanish holatlari, mobil moslashuv |

## Arxitektura

```
Telegram ──webhook──► backend (NestJS 11, bitta jarayon)
                       ├─ bot/        Telegraf: menyu, progress-xabarlar, uz/en/ru
                       ├─ lessons/    fayl qabul → limit → saqlash → AI tahlil (asinxron)
                       ├─ ai/         Gemini: transkripsiya + tahlil; 5 hujjat shabloni (prompt + zod sxema)
                       ├─ exports/    DOCX (docx) va PDF (jsPDF + Noto Serif) renderer, watermark
                       ├─ tasks/      topshiriqlar, muddat eslatmasi (cron)
                       ├─ plans/      dinamik tariflar, limitlar, funksiya ruxsatlari
                       ├─ admin/      RBAC, foydalanuvchi/tarif/topshiriq boshqaruvi, broadcast, jurnal
                       └─ auth/       admin login (scrypt), JWT cookie, akkaunt bo'yicha bloklash
                      PostgreSQL (Prisma 6)

Brauzer ──► admin (Next.js 15) ── /api/* proxy ──► backend   (cookie birinchi tomon domenida qoladi)
```

**Texnologiyalar:** TypeScript · NestJS 11 · Prisma 6 · PostgreSQL · Telegraf · Google Gemini · docx · jsPDF ·
Next.js 15 / React 19 · Jest · Render (API + DB) · Vercel (admin).

## Axborot xavfsizligi

- Admin parollari **scrypt** bilan xeshlanadi; login: IP bo'yicha 5 urinish/daq + **akkaunt bo'yicha bloklash** (15 daqiqada 5 xato → 15 daqiqa).
  Noma'lum email ham bir xil vaqt va bir xil xabar oladi (email mavjudligini aniqlab bo'lmaydi).
- Sessiya — `httpOnly` cookie; admin panel API'ga o'z domeni orqali (proxy) murojaat qiladi.
- **RBAC:** Super admin / Admin + 11 ta aniq ruxsat; har bir o'zgarish `ActivityLog`ga (IP bilan) yoziladi.
- Telegram webhook maxfiy header bilan tekshiriladi; global rate-limit; `helmet` va admin xavfsizlik headerlari (clickjacking, nosniff, noindex).
- **Prompt-injection himoyasi:** foydalanuvchi matni alohida blokda beriladi, model uning ichidagi ko'rsatmalarga amal qilmaydi; javob zod sxema bilan tekshiriladi.
- Foydalanuvchi va uning barcha ma'lumotlarini (fayllar bilan) admin to'liq o'chira oladi.

## Lokal ishga tushirish

Talab: Node.js 22+, PostgreSQL 15+.

```bash
# 1) Backend
cd backend
cp .env.example .env          # DATABASE_URL, TELEGRAM_BOT_TOKEN, GEMINI_API_KEY, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npx prisma migrate deploy
npm run seed                  # boshlang'ich tariflar + .env dagi super admin
npm run start:dev             # http://localhost:7070/api, bot polling rejimida

# 2) Admin panel
cd ../admin
cp .env.example .env          # BACKEND_URL=http://localhost:7070
npm install
npm run dev                   # http://localhost:3001
```

**Testlar:** `cd backend && npm test` — i18n to'liqligi, parol xeshlash, admin login/bloklash, hujjat renderi va watermark.

## Deploy

- **Backend + PostgreSQL → Render** (`backend/render.yaml`, Frankfurt). Prod'da bot `BOT_MODE=webhook`.
- **Admin → Vercel** (`admin/`, `BACKEND_URL` = Render manzili).

## Jamoa — "Bitrix"

| A'zo | Rol |
|---|---|
| Otabek | Jamoa sardori, mahsulot va taqdimot |
| Doniyor Musayev | Backend, AI integratsiya, bot |
| Abdurahmon Ikromov | Admin panel, dizayn, sinov |

## Litsenziya

© 2026 "Bitrix" jamoasi. Barcha huquqlar himoyalangan — qarang: [LICENSE](LICENSE).
