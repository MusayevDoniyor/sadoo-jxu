# SADOO backend

NestJS modular monolith: REST API (`/api`) + embedded Telegram bot. See the root [README](../README.md).

```bash
cp .env.example .env
npm install && npx prisma migrate deploy && npm run seed
npm run start:dev      # build + run (bot in polling mode locally)
npm test               # unit tests
npm run typecheck
```

Production: `BOT_MODE=webhook`, `BOT_WEBHOOK_URL=https://<host>/api/bot/webhook`, `TRUST_PROXY=2` (see `render.yaml`).
