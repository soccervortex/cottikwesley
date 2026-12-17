# SKILLS-LAYOUT: how ModPlatform is built

Use this to build a new program in the same style. No secrets belong here or in the repo.

## Stack
Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS 3, `pg` (PostgreSQL; an embedded local DB when DATABASE_URL is unset), Inter via `next/font/google`. Deployed by StrataHost from the `main` branch (Docker build, `npm run build`, `npm start`, port 3000).

## Folder structure
- `src/app/`: routes. `page.tsx` per route (home, mods, games, creators, dashboard, upload, settings, premium, login, register, forgot-password, reset-password, verify-email, admin, dmca, privacy, terms), `layout.tsx` (header, footer, font), `globals.css`, `manifest.ts`, `sitemap.ts`, `robots.ts`.
- `src/app/api/v1/<area>/route.ts`: JSON API (auth, mods, me, upload, download, search, moderation, webhooks, ...). Handlers use helpers `body`, `json`, `fail`, `str` from `src/lib/api.ts` and `userFromReq` from `src/lib/auth.ts`.
- `src/components/`: UI pieces. Client forms (`UploadWizard`, `AuthForm`, `DashboardForms`, `AccountForms`) call the API through `api-client.ts`; display parts (`ModCard`, `GameCard`, `Gallery`, `Icons`, `Thumb`, `SafeImage`, `Filters`, `SearchBox`, `UserMenu`, `MobileNav`).
- `src/lib/`: server logic: `db.ts` (schema + queries via `db().prepare(sql).get/all/run`), `mods.ts`, `queries.ts`, `auth.ts`, `mail.ts`, `site.ts` (SITE_URL), `github.ts` (URL validation), `stripe.ts`, `catalog.ts`, `moderation.ts`.
- `scripts/`: import and maintenance scripts run with `tsx`. `data/` catalog and cache, `public/` static media, `docs/` notes, `companion-rs/` desktop companion (Rust).
- Root: `DESIGN.md` (design rules), `PLAN.md`, `.env.example`, `Dockerfile`, `.dockerignore`.

## Style
Dark, calm, dense. Near-black canvas, hairline borders, one lavender accent, green used only for the Download action. Tight negative letter-spacing on headings, tabular numbers for counts. Page width 1280px, side padding 16/24/32, 4px grid, section gap 56px desktop and 40px mobile. Radii: 6 (inputs, buttons), 10 (cards), 16 (heroes). Visible focus rings, reduced motion respected. Plain copy, real numbers, no em-dashes, no emoji icons, no glow shadows, no gradient text.

## Colors (Tailwind tokens in `tailwind.config.ts`)
- bg `#08090b`, s1 `#0f1114`, s2 `#14171b`, s3 `#1a1e24`
- line `#23272e`, line2 `#323843`
- ink `#f4f5f7`, soft `#c5cad3`, muted `#8b92a0`, dim `#5f6673`
- accent `#6d78e0`, accent2 `#8b95ff` (hover, focus, active filters, tabs, links)
- dl `#2fb457`, hover `#3cc965` (Download only)

## Component classes (`globals.css`, `@apply`)
`.wrap` (centered 1280px container), `.panel` (rounded-lg, border-line, bg-s1), `.btn` (primary, h-10), `.btn-dl` (green), `.btn-ghost` (outlined), `.input` (h-10, bg-s1, border-line, focus accent), `.chip` (pill filter). Labels use a shared `lab` class. Cards: surface s1, 1px hairline, hover lifts 2px and border becomes line2, 16:9 cover on top.

## Conventions
- Server components fetch data directly; forms are small client components that POST/PATCH to `/api/v1/...` and show a `role="status"` message.
- Validate on the server in the route handler; the client only helps.
- Config via env (see `.env.example`): DATABASE_URL, NEXT_PUBLIC_SITE_URL (default https://modplatform.stratahost.xyz), MAIL_FROM, RESEND_API_KEY, STRIPE_*. Optional features stay off until their env is set.
- Plus plan costs 29 euro per month.
- Mail: Resend HTTP API or SMTP; MAIL_FROM must be `Name <addr@verified-domain>`; without it the Resend test sender is used.
- Type check with `npm run lint` (tsc), build with `npm run build`.
