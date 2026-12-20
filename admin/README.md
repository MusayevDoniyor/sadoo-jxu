# SADOO admin

Next.js 15 staff panel. All browser calls go to the same origin (`/api/*`), which `next.config.ts` rewrites to the
backend — so the httpOnly session cookie stays first-party. Set `BACKEND_URL` (backend origin, no `/api`).

```bash
cp .env.example .env
npm install && npm run dev   # http://localhost:3001
```
