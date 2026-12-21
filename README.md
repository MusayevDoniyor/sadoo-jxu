# SADOO — ovozdan tayyor rasmiy hujjatgacha

[![CI](https://github.com/MusayevDoniyor/sadoo-jxu/actions/workflows/ci.yml/badge.svg)](https://github.com/MusayevDoniyor/sadoo-jxu/actions/workflows/ci.yml)

**"Jamoat xavfsizligi – 2026" xakatoni · "Bitrix" jamoasi**

Xodim Telegram botga **gapiradi** — SADOO o'zbek nutqini matnga aylantiradi, **rasmiy hujjat loyihasini** (DOCX/PDF)
tayyorlaydi va undagi **topshiriqlarni** ajratib, muddatini nazorat qiladi. Rahbar esa boshqaruv panelida hujjatlar,
kechikkan topshiriqlar va murojaatlar statistikasini ko'radi.

> AI faqat **qoralama** tayyorlaydi. Hujjatni xodim tekshiradi va imzolaydi — yakuniy qaror insonda.

---

## Bir daqiqada sinab ko'ring

| | Havola |
|---|---|
| Telegram bot | [@sadoouzBot](https://t.me/sadoouzBot) |
| Sayt (landing + shaxsiy kabinet) | https://sadoo-jxu.vercel.app — Telegram bot orqali kirish (parolsiz) |
| Boshqaruv paneli | https://sadoo-jxu.vercel.app/login (kirish ma'lumoti jamoadan so'raladi) |

**Shaxsiy chatda:** botni oching (`/start`) → ovozli xabar yuboring (masalan, xizmat yig'ilishi haqida 20–30 soniya) →
natija kartasida **📑 Hujjat tayyorlash** → hujjat turini tanlang → DOCX yoki PDF yuklab oling.
Ajratilgan topshiriqlar `/tasks` ro'yxatiga tushadi.

**Guruhda (bo'lim chati):** botni guruhga qo'shing → ovozli xabarga **javob (reply)** qilib, buyruqlar menyusidan
`/bayonnoma` ni tanlang → guruhga qisqa mazmun va topshiriqlar chiqadi, hujjat so'ragan xodimga shaxsiy chatda keladi.

---

## Qanday ishlaydi

```
 ovoz / video / matn ──► matnga (o'zbek, rus, ingliz) ──► AI tahlil ──► rasmiy hujjat loyihasi ──► topshiriqlar nazorati
                                                         qisqa mazmun   5 shablon, DOCX / PDF      muddat eslatmasi
```

Material tanlangan hujjat turiga mos kelmasa, hujjat **yaratilmaydi** va limitdan hech narsa yechilmaydi —
AI yo'q ma'lumotni o'ylab topmaydi.

## Imkoniyatlar

**Bot — shaxsiy chat**
- Ovozli xabar, audio, video (≤20 MB), rasm, PDF yoki matn qabul qiladi.
- O'zbek / rus / ingliz nutqi → matn; o'zbekchaga tarjima; lotin ⇄ kirill.
- **5 hujjat shabloni:** xizmat majlisi bayonnomasi (+ topshiriqlar jadvali), fuqaro murojaati kartochkasi (+ javob xati),
  tushuntirish xati, kunlik xizmat hisoboti, firibgarlik tekshiruvi.
- Topshiriqlar: `/tasks`, "Bajarildi" tugmasi, muddatdan 24 soat oldin eslatma (har 30 daqiqada tekshiriladi).
- Material bo'yicha savol-javob, profil (lavozim, bo'linma → hujjatga yoziladi), 3 til (uz / en / ru), fikr yuborish.

**Bot — guruh rejimi**
- Guruhda bot **faqat chaqirilganda** ishlaydi: oddiy yozishmalarni o'qimaydi, saqlamaydi va limitdan yechmaydi.
- `/bayonnoma` (reply) — natija kartasi + avtomatik bayonnoma; `/hujjat` (reply) — hujjat turini tanlash.
- Topshiriqlar guruh a'zolariga **@username yoki familiya** bo'yicha biriktiriladi; biriktirilmaganini a'zo
  "🙋 o'zimga olaman" bilan oladi. Yopish huquqi: ijrochi, topshiriqni yaratgan xodim yoki guruh admini.
- `/sozlamalar` (faqat guruh adminlari): til, fayllar qayerga borishi, botdan kim foydalanishi, eslatmalar.

**Boshqaruv paneli**
- Dashboard: hujjat turlari, murojaatlar toifasi va shoshilinchligi, topshiriqlar ijrosi.
- Foydalanuvchilar va guruhlar: tarif biriktirish, qo'shimcha ruxsatlar, bloklash, o'chirish.
- Topshiriqlar, tariflar (narx, limit, funksiyalar — kodsiz o'zgaradi), adminlar va rollar,
  xabar tarqatish, tizim sozlamalari, faollik jurnali.

**Tariflar** (admin paneldan o'zgaradi): Sinov — bepul, 60 daq/oy, 10 hujjat · Xodim — 49 000 so'm/oy, 600 daq ·
Bo'linma (20+ xodim) — 39 000 so'm/xodim/oy, 600 daq. Bepul tarif hujjatlarida yengil watermark bor.

## Arxitektura

```
Telegram ──webhook──► backend (NestJS 11, bitta jarayon) ──► PostgreSQL (Prisma 6)
                        ├─ bot/       Telegraf: shaxsiy chat va guruh rejimi, uz/en/ru
                        ├─ groups/    guruhlar, a'zolar, guruh sozlamalari
                        ├─ lessons/   fayl qabul → limit → saqlash → AI tahlil (asinxron)
                        ├─ ai/        Gemini: transkripsiya + tahlil; hujjat shablonlari (prompt + zod sxema)
                        ├─ exports/   DOCX (docx) va PDF (jsPDF + Noto Serif) renderer
                        ├─ tasks/     topshiriqlar va muddat eslatmasi (cron)
                        ├─ plans/     tariflar, limitlar, funksiya ruxsatlari
                        ├─ admin/     RBAC, boshqaruv API, xabar tarqatish, jurnal
                        └─ auth/      admin login (scrypt), JWT cookie, bloklash

Brauzer ──► admin (Next.js 15) ── /api/* proxy ──► backend   (sessiya cookie'si o'z domenida qoladi)
```

**Texnologiyalar:** TypeScript · NestJS 11 · Prisma 6 · PostgreSQL · Telegraf · Google Gemini · docx · jsPDF ·
Next.js 15 / React 19 · Jest · GitHub Actions · Render (API + DB) · Vercel (admin).

## Loyiha tuzilmasi

```
backend/
  src/            NestJS modullari (yuqoridagi sxema)
  src/__tests__/  unit testlar
  prisma/         schema.prisma, migratsiyalar, seed (boshlang'ich tariflar va super admin)
  assets/         PDF shriftlari, logo, watermark
  render.yaml     Render deploy sozlamasi
admin/
  src/app/        Next.js sahifalari (dashboard/*, login)
  src/components/ umumiy UI: shell, sidebar, jadval, modal, select
  src/lib/        API klient, formatlash, ruxsatlar (use-me)
```

## Axborot xavfsizligi

- **Kirish:** admin parollari scrypt bilan xeshlanadi; IP bo'yicha 5 urinish/daqiqa va akkaunt bo'yicha bloklash
  (15 daqiqada 5 xato → 15 daqiqa). Noma'lum email ham bir xil javob oladi — email mavjudligini aniqlab bo'lmaydi.
- **Sessiya:** `httpOnly` cookie; admin paneli API'ga o'z domeni orqali murojaat qiladi. Admin va foydalanuvchi
  tokenlari bir-birining o'rnida ishlamaydi.
- **RBAC:** Super admin / Admin + 11 ta aniq ruxsat; har bir o'zgarish `ActivityLog`ga (IP bilan) yoziladi.
- **Telegram:** webhook maxfiy header bilan tekshiriladi; guruhda har bir tugma kim bosishi mumkinligini tekshiradi.
- **AI:** foydalanuvchi matni alohida blokda beriladi (prompt-injection himoyasi), javob zod sxema bilan tekshiriladi.
- **Infra:** global rate-limit, `helmet`, admin xavfsizlik headerlari; maxfiy kalitlar faqat muhit o'zgaruvchilarida.
- Foydalanuvchini barcha ma'lumotlari va fayllari bilan to'liq o'chirish mumkin.

## Lokal ishga tushirish

Talab: Node.js 22+, PostgreSQL 15+.

> ⚠️ Lokal uchun BotFather'da **alohida test bot** yarating. Prod bot tokeni bilan lokal backendni polling rejimida
> ishga tushirsangiz, prod webhook o'chadi va jonli bot to'xtaydi.

```bash
# 1) Backend
cd backend
cp .env.example .env          # qiymatlarni to'ldiring (pastdagi jadval)
npm install
npx prisma migrate deploy
npm run seed                  # boshlang'ich tariflar + .env dagi super admin
npm run start:dev             # build + ishga tushirish: http://localhost:7070/api, bot polling rejimida

# 2) Admin panel
cd ../admin
cp .env.example .env          # BACKEND_URL=http://localhost:7070
npm install
npm run dev                   # http://localhost:3001
```

| O'zgaruvchi (backend) | Nima uchun |
|---|---|
| `DATABASE_URL` | PostgreSQL ulanishi |
| `JWT_SECRET` | sessiya tokenlari (kamida 32 belgi, aks holda server ishga tushmaydi) |
| `TELEGRAM_BOT_TOKEN`, `BOT_MODE` | bot tokeni; lokal `polling`, prod `webhook` |
| `BOT_WEBHOOK_URL`, `BOT_WEBHOOK_SECRET` | faqat prod: webhook manzili va maxfiy kaliti |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | AI (transkripsiya va tahlil) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | seed yaratadigan birinchi super admin |
| `ADMIN_PANEL_URL` | CORS uchun admin panel manzili |
| `ADMIN_TELEGRAM_USERNAME`, `FEEDBACK_TELEGRAM_USERNAME` | "administrator bilan bog'lanish" tugmasi va fikrlar qabul qiluvchisi |

Qolganlari (`STORAGE_TYPE`, `MAX_FILE_SIZE_MB`, `TRUST_PROXY` …) `backend/.env.example` da izohlari bilan.

## Testlar va sifat

```bash
cd backend && npm test          # 23 ta unit test
cd backend && npm run typecheck
cd admin && npx tsc --noEmit
```

Testlar: i18n to'liqligi (3 tilda bir xil kalitlar), parol xeshlash, admin login va bloklash, hujjat renderi va
watermark, guruh rejimi qoidalari (buyruqlarni ajratish, topshiriqni biriktirish, ruxsatlar).
Har bir push va pull request'da GitHub Actions shularni avtomatik ishga tushiradi. Kod uslubi: `.prettierrc`.

## Deploy

- **Backend + PostgreSQL → Render** (`backend/render.yaml`, Frankfurt). `main`ga push → avtomatik deploy;
  ishga tushishda `prisma migrate deploy` va seed bajariladi.
- **Admin → Vercel** (`admin/`, `BACKEND_URL` = Render manzili): `cd admin && vercel --prod`.

## Jamoa — "Bitrix"

| A'zo | Rol |
|---|---|
| Otabek Abduvaliyev | Jamoa sardori, mahsulot va taqdimot |
| Doniyor Musayev | Backend, AI integratsiya, bot |
| Abdurahmon Ikromov | Admin panel, dizayn, sinov |

## Litsenziya

© 2026 "Bitrix" jamoasi. Barcha huquqlar himoyalangan — qarang: [LICENSE](LICENSE).
