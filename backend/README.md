# SADOO backend

NestJS 11 modulli monolit: REST API (`/api`) va unga o‘rnatilgan Telegram bot bitta jarayonda ishlaydi.
Umumiy ko‘rinish va arxitektura: [root README](../README.md).

## Tez boshlash

```bash
cp .env.example .env              # qiymatlarni to‘ldiring
npm install
npx prisma migrate deploy
npm run seed                      # boshlang‘ich tariflar + super admin
npm run start:dev                 # build + ishga tushirish: http://localhost:7070/api
```

> ⚠️ Lokal uchun alohida test bot tokenidan foydalaning. Prod tokeni bilan polling rejimi prod webhook’ni o‘chiradi.
> Botsiz ishga tushirish uchun `TELEGRAM_BOT_TOKEN` ni bo‘sh qoldiring: API ishlaydi, bot ishga tushmaydi.

## Skriptlar

| Buyruq | Nima qiladi |
|---|---|
| `npm run start:dev` | TypeScript build va ishga tushirish (`dist/src/main.js`) |
| `npm run build` / `npm start` | prod build va ishga tushirish |
| `npm test` | Jest unit testlari (`src/__tests__/`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run seed` | tariflar va super admin; mavjud yozuvlarni qayta yozmaydi |
| `npm run prisma:migrate` | yangi migratsiya yaratish (dev) |
| `npm run prisma:deploy` | migratsiyalarni qo‘llash (prod) |

## Modullar

| Papka | Vazifasi |
|---|---|
| `bot/` | Telegraf bot: shaxsiy chat, guruh rejimi (`group-logic.ts` — sof qoidalar), uz/en/ru matnlar (`i18n.ts`), eslatmalar cron’i |
| `groups/` | guruhlar, a’zolar, guruh sozlamalari |
| `lessons/` | material qabul qilish, limit tekshiruvi, saqlash, asinxron AI tahlil |
| `ai/` | Gemini mijozi; `document-templates.ts` — 5 shablon (prompt + zod sxema + sarlavhalar) |
| `exports/` | `document-renderer.ts` — DOCX va PDF; hujjat generatsiyasi va yuklab olish |
| `tasks/` | topshiriqlar: hujjatdan ajratish, holat, guruhda biriktirish |
| `plans/` | tariflar, limitlar, funksiya ruxsatlari |
| `auth/` | admin login (scrypt, bloklash), JWT cookie, `web-login.service.ts` — saytga bot orqali kirish |
| `web/` | shaxsiy kabinet API |
| `admin/` | boshqaruv API, RBAC (`@RequirePermissions`), xabar tarqatish, faollik jurnali |
| `storage/` | fayllar: lokal disk yoki ImageKit (`STORAGE_TYPE`) |
| `realtime/` | Socket.IO gateway (JWT bilan) |
| `referrals/` | taklif bonuslari |
| `common/` | `catalog.ts` (ruxsatlar, hujjat turlari, tillar), parol xeshlash, bot API kaliti guard’i |

## API qisqacha

Barcha yo‘llar `/api` prefiksi bilan. Ishlab chiqishda Swagger: `http://localhost:7070/api/docs` (prod’da o‘chiq).

| Yo‘l | Kim uchun | Izoh |
|---|---|---|
| `GET /health`, `GET /ready` | hamma | holat va baza tekshiruvi |
| `POST /bot/webhook` | Telegram | `X-Telegram-Bot-Api-Secret-Token` bilan |
| `POST /auth/web/start`, `GET /auth/web/poll/:code`, `POST /auth/web/logout` | sayt | bot orqali kirish, `user_token` cookie |
| `GET /web/me`, `GET /web/documents`, `GET /web/tasks`, `PATCH /web/tasks/:id` | kirgan foydalanuvchi | shaxsiy kabinet |
| `GET /exports/:lessonId/documents/:type?format=PDF\|DOCX` | kirgan foydalanuvchi | hujjatni yuklab olish |
| `POST /auth/admin/login`, `POST /auth/admin/logout` | admin | `access_token` cookie |
| `/admin/*` | admin | ruxsatlar bo‘yicha (RBAC) |
| `POST /auth/telegram` | ishonchli klient | `X-Bot-Secret` (`BOT_API_SECRET`) talab qiladi |

## Ma’lumotlar bazasi

PostgreSQL + Prisma 6, 14 jadval (`prisma/schema.prisma`). Migratsiyalar `prisma/migrations/`da:

| Migratsiya | Nima qo‘shadi |
|---|---|
| `0001_init` | asosiy sxema |
| `0002_jxu_features_rbac` | topshiriqlar, dinamik tariflar, admin rollari va ruxsatlari |
| `0003_plan_prices` | joriy tarif narxlari va limitlari |
| `0004_group_mode` | guruhlar, a’zolar, topshiriqni guruh va ijrochiga bog‘lash |

## Prod

Render Blueprint: `render.yaml`. Asosiy sozlamalar: `BOT_MODE=webhook`,
`BOT_WEBHOOK_URL=https://<host>/api/bot/webhook`, `TRUST_PROXY=2`. Ishga tushishda migratsiyalar va seed bajariladi.
