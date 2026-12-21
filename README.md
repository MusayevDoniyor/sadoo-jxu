# SADOO — ovozli xabardan imzolanadigan hujjatgacha

[![CI](https://github.com/MusayevDoniyor/sadoo-jxu/actions/workflows/ci.yml/badge.svg)](https://github.com/MusayevDoniyor/sadoo-jxu/actions/workflows/ci.yml)

**“Jamoat xavfsizligi – 2026” hackathoni · “Bitrix” jamoasi**

IIV xodimi Telegram botga **gapiradi**. SADOO o‘zbek nutqini matnga aylantiradi, **rasmiy hujjat loyihasini**
(DOCX/PDF) tayyorlaydi va undagi **topshiriqlarni** ijrochi va muddat bilan ajratib, ijrosini nazorat qiladi.
Xodim natijalarni saytdagi shaxsiy kabinetda ko‘radi, rahbar esa boshqaruv panelida ijro va murojaatlar statistikasini kuzatadi.

> AI faqat **loyiha** tayyorlaydi. Hujjatni xodim tekshiradi va imzolaydi, yakuniy qaror insonda qoladi.

| | Havola |
|---|---|
| Telegram bot | [@sadoouzBot](https://t.me/sadoouzBot) |
| Sayt va shaxsiy kabinet (uz/ru/en) | https://sadoo-jxu.vercel.app · kirish Telegram orqali, parolsiz |
| Boshqaruv paneli | https://sadoo-jxu.vercel.app/login · kirish ma’lumoti jamoadan so‘raladi |

---

## Mundarija

1. [Bir daqiqada sinab ko‘ring](#bir-daqiqada-sinab-koring)
2. [Qanday ishlaydi](#qanday-ishlaydi)
3. [Imkoniyatlar](#imkoniyatlar)
4. [Repo tuzilmasi](#repo-tuzilmasi)
5. [Arxitektura](#arxitektura)
6. [Axborot xavfsizligi](#axborot-xavfsizligi)
7. [Lokal ishga tushirish](#lokal-ishga-tushirish)
8. [Testlar va sifat](#testlar-va-sifat)
9. [Deploy](#deploy)
10. [Jamoa](#jamoa--bitrix)

---

## Bir daqiqada sinab ko‘ring

**Shaxsiy chatda**
1. [@sadoouzBot](https://t.me/sadoouzBot) ni oching va `/start` yuboring.
2. 20–30 soniyalik ovozli xabar yuboring, masalan xizmat yig‘ilishi haqida.
3. Natija kartasida **📑 Hujjat tayyorlash** ni bosing, hujjat turini tanlang va DOCX yoki PDF ni yuklab oling.
4. Ajratilgan topshiriqlar `/tasks` ro‘yxatiga tushadi.

**Guruhda (bo‘lim chati)**
1. Botni guruhga qo‘shing.
2. Ovozli xabarga **javob (reply)** qilib `/bayonnoma` yuboring.
3. Guruhga qisqa mazmun va topshiriqlar chiqadi; hujjatni so‘ragan xodim uni shaxsiy chatda oladi.

**Saytda**
- Eng tez yo‘l: botga `/sayt` yuboring (yoki `/cabinet` dagi **💻 Saytda ochish**). Bot bir martalik havola beradi, u parolsiz to‘g‘ridan-to‘g‘ri kabinetni ochadi.
- Yoki saytning o‘zidan:

1. https://sadoo-jxu.vercel.app/kirish da **Telegram orqali kirish** ni bosing.
2. Botda chiqqan kod saytdagi bilan bir xil ekanini tekshirib, **Tasdiqlash** ni bosing.
3. Kabinetda hujjatlarni yuklab oling va bajarilgan topshiriqlarni belgilang.

## Qanday ishlaydi

```
 ovoz / video / rasm / PDF / matn
        │
        ▼
 nutq → matn (o‘zbek, rus, ingliz)  ──►  AI tahlil  ──►  rasmiy hujjat loyihasi  ──►  topshiriqlar nazorati
                                         qisqa mazmun     5 shablon, DOCX / PDF        muddat eslatmasi
                                         asosiy fikrlar                                rahbar paneli
```

Material tanlangan hujjat turiga mos kelmasa, hujjat **yaratilmaydi** va limitdan hech narsa yechilmaydi.
AI yo‘q ma’lumotni o‘ylab topmaydi.

## Imkoniyatlar

### Telegram bot: shaxsiy chat
- Ovozli xabar, audio, video (≤20 MB, Telegram cheklovi), rasm, PDF yoki matn qabul qiladi.
- O‘zbek, rus va ingliz nutqi → matn; o‘zbekchaga tarjima; lotin ⇄ kirill.
- **5 hujjat shabloni:**

  | Shablon | Nimadan | Natija |
  |---|---|---|
  | Xizmat majlisi bayonnomasi | yig‘ilish yozuvi | qarorlar, topshiriqlar jadvali, imzo qatorlari |
  | Fuqaro murojaati kartochkasi | og‘zaki murojaat | toifa, shoshilinchlik, javob xati loyihasi |
  | Tushuntirish xati | voqea haqida tushuntirish | rasmiy shakldagi xat |
  | Kunlik xizmat hisoboti | kun davomidagi ishlar | qisqa hisobot |
  | Firibgarlik tekshiruvi | gumonli xabar yoki suhbat | belgilar tahlili |

- Topshiriqlar: `/tasks`, “Bajarildi” tugmasi, muddatdan 24 soat oldin eslatma (har 30 daqiqada tekshiriladi).
- Material bo‘yicha savol-javob, profil (lavozim va bo‘linma hujjatga yoziladi), 3 til, fikr yuborish.

### Telegram bot: guruh rejimi
- Guruhda bot **faqat chaqirilganda** ishlaydi: oddiy yozishmalarni o‘qimaydi, saqlamaydi va limitdan yechmaydi.
- `/bayonnoma` (reply): natija kartasi va avtomatik bayonnoma. `/hujjat` (reply): hujjat turini tanlash.
- `/topshiriqlar`: guruhdagi ochiq topshiriqlar. Topshiriq a’zoga **@username yoki familiya** bo‘yicha biriktiriladi,
  biriktirilmaganini a’zo “🙋 o‘zimga olaman” bilan oladi.
- `/sozlamalar` (faqat guruh adminlari): til, fayllar qayerga borishi, botdan kim foydalanishi, eslatmalar.

### Veb-sayt va shaxsiy kabinet
- Ochiq landing sahifa: o‘zbek, rus va ingliz tillarida, til tanlovi cookie’da saqlanadi.
- **Parolsiz kirish, ikki yo‘l:** botdagi `/sayt` bir martalik havola beradi (bosish bilan kiradi); yoki saytda kod va 4 xonali PIN chiqadi, xodim uni botda tasdiqlaydi.
- Kabinet: hujjatlar arxivi (PDF/DOCX yuklab olish), topshiriqlar (belgilash va bekor qilish), tarif limitlari va
  ogohlantirishlar. Kabinet foydalanuvchining botdagi tilida ochiladi.

### Boshqaruv paneli
- Dashboard: hujjat turlari, murojaatlar toifasi va shoshilinchligi, topshiriqlar ijrosi.
- Foydalanuvchilar va guruhlar: tarif biriktirish, qo‘shimcha ruxsatlar, bloklash, o‘chirish.
- Topshiriqlar, tariflar (narx, limit, funksiyalar kodsiz o‘zgaradi), adminlar va rollar, xabar tarqatish,
  tizim sozlamalari, faollik jurnali.

**Tariflar** (admin paneldan o‘zgaradi):

| Tarif | Narx | Limit |
|---|---|---|
| Sinov | bepul | 60 daqiqa/oy, 10 hujjat; hujjatda yengil watermark |
| Xodim | 49 000 so‘m/oy | 600 daqiqa/oy |
| Bo‘linma (20+ xodim) | 39 000 so‘m/xodim/oy | 600 daqiqa/oy |

## Repo tuzilmasi

```
sadoo-jxu/
├── backend/                  API + Telegram bot (NestJS, bitta jarayon)
│   ├── src/
│   │   ├── bot/              Telegraf: shaxsiy chat va guruh rejimi, uz/en/ru matnlari (i18n.ts)
│   │   ├── groups/           guruhlar, a’zolar, guruh sozlamalari
│   │   ├── lessons/          fayl qabul → limit → saqlash → AI tahlil (asinxron)
│   │   ├── ai/               Gemini: transkripsiya va tahlil; hujjat shablonlari (prompt + zod sxema)
│   │   ├── exports/          DOCX (docx) va PDF (jsPDF + Noto Serif) renderer
│   │   ├── tasks/            topshiriqlar
│   │   ├── plans/            tariflar, limitlar, funksiya ruxsatlari
│   │   ├── auth/             admin login, JWT cookie, saytga bot orqali kirish (web-login)
│   │   ├── web/              shaxsiy kabinet API (/api/web/*)
│   │   ├── admin/            boshqaruv API: RBAC, xabar tarqatish, jurnal
│   │   ├── storage/          fayllarni saqlash (lokal yoki ImageKit)
│   │   ├── realtime/         WebSocket (Socket.IO) hodisalari
│   │   ├── referrals/        taklif bonuslari
│   │   ├── common/           umumiy katalog (ruxsatlar, hujjat turlari), parol xeshlash, guard’lar
│   │   └── __tests__/        unit testlar (Jest)
│   ├── prisma/               schema.prisma, migratsiyalar, seed (boshlang‘ich tariflar va super admin)
│   ├── assets/               PDF shriftlari (OFL), logo, watermark
│   └── render.yaml           Render deploy sozlamasi
├── admin/                    veb-platforma (Next.js): sayt, shaxsiy kabinet va boshqaruv paneli
│   └── src/
│       ├── app/(site)/       ochiq sayt: landing (/), kirish (/kirish), kabinet (/app/*)
│       ├── app/dashboard/    boshqaruv paneli (/dashboard/*)
│       ├── app/login/        admin kirishi (/login)
│       ├── components/       panel UI; components/site/ — sayt va kabinet komponentlari
│       └── lib/              API klientlar, sayt tarjimalari (site-i18n.ts), formatlash
├── .github/workflows/ci.yml  har push va PR’da backend typecheck va testlar, veb typecheck
├── .editorconfig, .prettierrc  kod uslubi
└── LICENSE
```

Har bir qism bo‘yicha batafsil: [backend/README.md](backend/README.md) · [admin/README.md](admin/README.md).

## Arxitektura

```
Telegram ──webhook──► backend (NestJS 11)  ──►  PostgreSQL (Prisma 6, 14 jadval)
                          │
                          ├──► Google Gemini API (nutq → matn, tahlil, hujjat ma’lumotlari)
                          └──► cron: har 30 daqiqada topshiriq muddatlarini tekshirish

Brauzer ──► veb-platforma (Next.js 15, Vercel) ── /api/* proxy ──► backend
            sayt · kabinet · boshqaruv paneli        (sessiya cookie’si o‘z domenida qoladi)
```

**Texnologiyalar:** TypeScript · NestJS 11 · Prisma 6 · PostgreSQL · Telegraf · Google Gemini · docx · jsPDF ·
Next.js 15 / React 19 · Jest · GitHub Actions · Render (API va baza) · Vercel (veb).

## Axborot xavfsizligi

- **Admin kirishi:** parollar scrypt bilan xeshlanadi; IP bo‘yicha daqiqasiga 5 urinish va akkaunt bo‘yicha bloklash
  (15 daqiqada 5 xato). Noma’lum email ham bir xil javob oladi, ya’ni email mavjudligini aniqlab bo‘lmaydi.
- **Saytga kirish:** parol yo‘q. Bir martalik kod 5 daqiqa amal qiladi, bir marta ishlaydi; botdagi PIN saytdagi
  bilan solishtiriladi (begona havola orqali tasdiqlashdan himoya). `/sayt` havolasi faqat foydalanuvchining shaxsiy
  chatiga yuboriladi va ochilgach URL’dan o‘chiriladi.
- **Sessiyalar:** `httpOnly` cookie. Admin (`access_token`) va foydalanuvchi (`user_token`) sessiyalari alohida,
  foydalanuvchi API’si faqat foydalanuvchi tokenini qabul qiladi.
- **RBAC:** Super admin / Admin va 11 ta aniq ruxsat; har bir o‘zgarish `ActivityLog`ga (IP bilan) yoziladi.
- **Telegram:** webhook maxfiy header bilan tekshiriladi; guruhda har bir tugma kim bosishi mumkinligini tekshiradi.
- **AI:** foydalanuvchi matni alohida “ishonchsiz” blokda beriladi (prompt-injection himoyasi), javob zod sxema bilan tekshiriladi.
- **Infra:** global rate-limit, `helmet`, CORS faqat ruxsat etilgan domenlarga; maxfiy kalitlar faqat muhit
  o‘zgaruvchilarida, `.env` fayllar Vercel’ga yuklanmaydi (`admin/.vercelignore`).
- Foydalanuvchini barcha ma’lumotlari va fayllari bilan to‘liq o‘chirish mumkin.

## Lokal ishga tushirish

Talab: **Node.js 22+**, **PostgreSQL 15+**.

> ⚠️ Lokal uchun BotFather’da **alohida test bot** yarating. Prod bot tokeni bilan lokal backendni polling rejimida
> ishga tushirsangiz, prod webhook o‘chadi va jonli bot to‘xtaydi.

```bash
# 1) Backend: http://localhost:7070/api
cd backend
cp .env.example .env          # qiymatlarni to‘ldiring (jadval pastda)
npm install
npx prisma migrate deploy
npm run seed                  # boshlang‘ich tariflar + .env dagi super admin
npm run start:dev             # build + ishga tushirish, bot polling rejimida

# 2) Veb-platforma: http://localhost:3001
cd ../admin
cp .env.example .env          # BACKEND_URL=http://localhost:7070
npm install
npm run dev
```

**Backend muhit o‘zgaruvchilari** (to‘liq ro‘yxat izohlari bilan: `backend/.env.example`)

| O‘zgaruvchi | Nima uchun |
|---|---|
| `DATABASE_URL` | PostgreSQL ulanishi |
| `JWT_SECRET` | sessiya tokenlari (kamida 32 belgi, aks holda server ishga tushmaydi) |
| `TELEGRAM_BOT_TOKEN`, `BOT_USERNAME`, `BOT_MODE` | bot tokeni va nomi; lokal `polling`, prod `webhook` |
| `SITE_URL` | sayt manzili (standart `https://sadoo-jxu.vercel.app`); `/sayt` havolalari uchun |
| `BOT_WEBHOOK_URL`, `BOT_WEBHOOK_SECRET` | faqat prod: webhook manzili va maxfiy kaliti |
| `BOT_API_SECRET` | ishonchli tashqi klientlar uchun `/api/auth/telegram` kaliti |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | AI (transkripsiya va tahlil) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | seed yaratadigan birinchi super admin |
| `ADMIN_PANEL_URL` | CORS uchun veb-platforma manzili |
| `ADMIN_TELEGRAM_USERNAME`, `FEEDBACK_TELEGRAM_USERNAME` | “administrator bilan bog‘lanish” tugmasi va fikrlar qabul qiluvchisi |
| `STORAGE_TYPE`, `MAX_FILE_SIZE_MB`, `TRUST_PROXY` | fayl saqlash, yuklash cheklovi, proksi qatlamlari soni |

**Veb-platforma muhit o‘zgaruvchilari**

| O‘zgaruvchi | Nima uchun |
|---|---|
| `BACKEND_URL` | backend manzili (`/api`siz); brauzer so‘rovlari shu yerga proksi qilinadi |
| `NEXT_PUBLIC_BOT_USERNAME` | ixtiyoriy, standart `sadoouzBot`; saytdagi bot havolalari uchun |

## Testlar va sifat

```bash
cd backend && npm test            # 30 ta unit test
cd backend && npm run typecheck
cd admin && npx tsc --noEmit && npm run build
```

Testlar qamrovi: bot tarjimalarining to‘liqligi (3 tilda bir xil kalitlar), parol xeshlash, admin login va bloklash,
hujjat renderi va watermark, guruh rejimi qoidalari, saytga bot orqali kirish kodlari (muddat, bir martalik, PIN).
Har bir push va pull request’da GitHub Actions shularni avtomatik ishga tushiradi. Kod uslubi: `.prettierrc`.

## Deploy

| Qism | Qayerda | Qanday |
|---|---|---|
| Backend + PostgreSQL | Render (Frankfurt), `backend/render.yaml` | `main`ga push → avtomatik deploy; ishga tushishda `prisma migrate deploy` va seed |
| Veb-platforma | Vercel, loyiha `sadoo-jxu` | Git’dan avtomatik emas: `cd admin && vercel --prod` |

## Jamoa — “Bitrix”

| A’zo | Rol |
|---|---|
| Otabek Abduvaliyev | Jamoa sardori, mahsulot va taqdimot |
| Doniyor Musayev | Backend, AI integratsiya, bot |
| Abdurahmon Ikromov | Admin panel, dizayn, sinov |

## Litsenziya

© 2026 “Bitrix” jamoasi. Barcha huquqlar himoyalangan, qarang: [LICENSE](LICENSE).
