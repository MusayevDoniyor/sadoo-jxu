# SADOO web

Next.js 15 / React 19 ilovasi. Bitta loyihada uch qism bor: ochiq sayt, xodimning shaxsiy kabineti va boshqaruv paneli.
Prod: https://sadoo-jxu.vercel.app · umumiy ko‘rinish: [root README](../README.md).

> Papka tarixiy sababga ko‘ra `admin/` deb nomlangan: avval bu yerda faqat boshqaruv paneli bo‘lgan.

## Tez boshlash

```bash
cp .env.example .env              # BACKEND_URL=http://localhost:7070
npm install
npm run dev                       # http://localhost:3001
```

Backend ishlab turishi kerak ([backend/README.md](../backend/README.md)).

## Sahifalar

| Yo‘l | Kim uchun | Fayl |
|---|---|---|
| `/` | hamma | `src/app/(site)/page.tsx` — landing (uz/ru/en) |
| `/kirish` | hamma | `src/app/(site)/kirish/` — Telegram bot orqali parolsiz kirish |
| `/app`, `/app/hujjatlar`, `/app/topshiriqlar` | kirgan xodim | `src/app/(site)/app/` — shaxsiy kabinet |
| `/login` | admin | `src/app/login/` — boshqaruv paneliga kirish |
| `/dashboard/*` | admin | `src/app/dashboard/` — dashboard, foydalanuvchilar, guruhlar, topshiriqlar, tariflar, adminlar, xabar tarqatish, sozlamalar, tranzaksiyalar, jurnal |

## Qanday tuzilgan

- **Bitta domen.** Brauzer faqat o‘z domeniga (`/api/*`) murojaat qiladi, `next.config.ts` uni `BACKEND_URL`ga
  proksi qiladi. Shuning uchun `httpOnly` sessiya cookie’lari birinchi tomon (first-party) bo‘lib qoladi.
- **Ikki xil sessiya.** Admin `access_token`, xodim `user_token` cookie’sidan foydalanadi; ular bir-birini bosib yozmaydi.
- **Tarjimalar.** Sayt va kabinet matnlari `src/lib/site-i18n.ts`da (uz — asosiy shakl, ru va en bir xil kalitlarga ega).
  Til `lang` cookie’sidan olinadi (`src/lib/site-lang.ts`); kabinetda cookie bo‘lmasa foydalanuvchining botdagi tili ishlatiladi.
  Boshqaruv paneli faqat o‘zbekcha.
- **Dizayn.** Sayt va kabinet: `src/app/(site)/site.css` (tokenlar, kabinet) va `landing.css` (landing va Telegram demosi).
  Boshqaruv paneli: `src/app/globals.css` va `src/components/ui.tsx`.

## Tuzilma

```
src/
├── app/
│   ├── (site)/            sayt va kabinet (o‘z layout’i, shriftlari va tarjimalari bilan)
│   ├── dashboard/         boshqaruv paneli sahifalari
│   ├── login/             admin kirishi
│   └── globals.css        panel dizayn tizimi
├── components/
│   ├── site/              sayt va kabinet: navigatsiya, til tanlagich, toast, checkbox, holatlar, Telegram demosi
│   └── *.tsx              panel komponentlari: shell, sidebar, ui, select, grafiklar
└── lib/
    ├── api.ts             panel uchun API klient (server va brauzer)
    ├── user-api.ts        kabinet uchun API klient va tiplar
    ├── site-i18n.ts       sayt tarjimalari
    └── format.ts          sana, pul va boshqa formatlash
```

## Muhit o‘zgaruvchilari

| O‘zgaruvchi | Nima uchun |
|---|---|
| `BACKEND_URL` | backend manzili (`/api`siz) |
| `NEXT_PUBLIC_BOT_USERNAME` | ixtiyoriy, standart `sadoouzBot` |

## Deploy

Vercel loyihasi `sadoo-jxu`. Git’dan avtomatik deploy yo‘q: `vercel --prod` (shu papkadan).
`.vercelignore` `.env` fayllarni yuklashga yo‘l qo‘ymaydi; qiymatlar Vercel sozlamalarida turadi.
