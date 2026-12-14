# ModPlatform
Next.js 14 + Tailwind mod platform. `npm install && npm run dev` (or `npm run build && npm start`).
- Data: in-memory seed (`src/lib/store.ts`); Postgres schema in `supabase/schema.sql`, helpers in `src/lib/supabase.ts`.
- API (`Authorization: Bearer $API_TOKEN` for write routes): `/api/v1/mods`, `/search`, `/download`, `/upload` (chunked), `/moderation`, `/mobile/queue`, `/mobile/sync`, `/subscribe`, webhooks `/webhooks/github|stripe`.
- Revenue split 70%/75%: `src/lib/revenue.ts`. Scanning: ClamAV via `CLAMAV_HOST`. See `.env.example`.
