# ModPlatform: volledig architectuurverslag

Peildatum: 17 december 2026. Branch main, laatste commit "Set Premium price back to 5 EUR per month". Er is niets aan de code gewijzigd en niets gepusht of gecommit. Dit bestand is bewust niet gecommit. Er staan geen geheimen in, alleen namen van variabelen.

## 0. Wat er gelezen is (eerlijk geteld)

Totaal 164 bestanden geopend. Daarvan 142 helemaal gelezen en 22 gedeeltelijk.

Helemaal gelezen (142):
- 16 config en rootbestanden: package.json, Dockerfile, .dockerignore, .env.example, next.config.mjs, tailwind.config.ts, tsconfig.json, postcss.config.mjs, .gitignore, globals.css, middleware.ts, instrumentation.ts, docs/env.md, docs/persistence.md, SKILLS-LAYOUT.md, .github/workflows/companion-windows.yml.
- 23 bestanden in src/lib (alles).
- 45 serverbestanden in src/app: alle 41 API-route-bestanden, plus companion/download/route.ts, manifest.ts, robots.ts, sitemap.ts.
- 26 paginabestanden (.tsx) in src/app, inclusief layout, error en not-found.
- 24 bestanden in src/components (alles).
- 8 documenten: HANDOFF-BRIEFING, PLAN, DESIGN, PAYOUTS, CLAIMS, desktop-sync, COMPANION-DEPLOY, IOS-PWA.

Gedeeltelijk gelezen (22), dus mogelijk missen details:
- 18 scripts (scripts/*.ts, scripts/import/*.ts, scripts/batch/*.ts): alleen de eerste regels en de doc-commentaar. De interne logica van fetch.ts, bulk.ts, import.ts en repair.ts is niet regel voor regel doorgenomen.
- README.md en RESEARCH.md: alleen kopjes en commando's.
- companion/modplatform-companion.mjs en companion/README.md: kop plus de API-aanroepen.
- In de paginabestanden en componenten zijn regels afgekapt op 400 respectievelijk 260 tekens bij het inlezen. Heel lange JSX-regels (bijvoorbeeld de tabellen in dashboard en de mod-pagina) zijn dus niet volledig gezien.

Niet gelezen: docs/COMPANION.md, docs/COMPANION-DESKTOP-DESIGN.md, package-lock.json, binaire bestanden (png, webp, ico, exe, deb), data/catalog*.json (grote datasets, alleen de structuur via catalog.ts), companion-rs (door de opdracht uitgesloten), node_modules, .next, .data.

## 1. Stack en versies

Gemeten in node_modules en package.json:
- Node 24.24.0 lokaal. Docker gebruikt node:20-bookworm-slim.
- Next.js 14.2.35 (App Router, package.json zegt ^14.2.15). Experimental: serverComponentsExternalPackages (sharp, pg, pglite) en instrumentationHook.
- React 18.3.1 en react-dom 18.3.1.
- TypeScript 5.9.3, strict aan, target ES2020, moduleResolution bundler, alias @/* naar src/*.
- Tailwind CSS 3.4.19 met PostCSS en autoprefixer. Geen UI-bibliotheek, geen component framework.
- PostgreSQL via pg 8.23.1 (pool, max 10). Zonder DATABASE_URL: ingebedde PGlite 0.6.3 in DATA_DIR/pgdata (alleen voor ontwikkeling).
- sharp 0.35.6 voor galerij-afbeeldingen (naar WebP).
- tsx 4.x om scripts te draaien.
- Lettertype Inter via next/font/google.
- Geen ORM, geen auth-bibliotheek, geen Stripe-SDK, geen mail-SDK, geen testframework. Stripe, Resend en SMTP gaan via eigen fetch of sockets (node:net, node:tls).
- Companion: native Rust-programma in companion-rs (buiten dit onderzoek), oude Node-variant in companion/ als legacy.

Scripts in package.json: dev, build, start, lint (is tsc --noEmit), import, check, audit:images, batch:import, fetch, batch:repair, batch:split, bulk, import:load, companion:build (cargo).

## 2. Mappenstructuur

- src/app: routes. Pagina's (page.tsx), layout.tsx, error.tsx, not-found.tsx, globals.css, manifest.ts, sitemap.ts, robots.ts, iconen (icon.svg, apple-icon.png, favicon.ico, twitter-image.png).
- src/app/api/v1/<gebied>/route.ts: de JSON-API (versie in het pad).
- src/app/companion: pagina met uitleg plus download/route.ts die het binaire bestand serveert.
- src/components: 24 bestanden. Clientformulieren (UploadWizard, AuthForm, AccountForms, DashboardForms, ModActions, SyncPanel, PremiumBits, PayoutCard, ClaimButton, TakedownForm, Filters, SearchBox, UserMenu, MobileNav, Gallery) en weergave (ModCard, GameCard, Thumb, SafeImage, Bits, Icons). Hulp: api-client.ts (fetch-wrapper `call`), Dismiss.ts (popup sluiten).
- src/lib: serverlogica.
  - db.ts: schema (als SQL-string), verbindingen, DATA_DIR-paden, opstart.
  - pg.ts: dunne laag met prepare(sql).get/all/run en transacties via AsyncLocalStorage.
  - queries.ts: zoeken, mod/versie/creator-queries met kleine TTL-cache.
  - mods.ts: mod en versie aanmaken, uploadrecord, downloadtelling.
  - auth.ts: wachtwoorden, sessies, tokens, ratelimit, rollen.
  - api.ts: json/fail/body/str, actor(), legacy-token.
  - accounts.ts + mail.ts: verificatie-, reset- en welkomstmails; Resend of SMTP.
  - stripe.ts (Plus-checkout), connect.ts (Stripe Connect uitbetalingen), revenue.ts (verdeling).
  - catalog.ts: importeert data/catalog*.json in de database.
  - claims.ts, sync.ts (wachtrij voor companion), mirror.ts (tijdelijke kopie van externe bestanden), moderation.ts (ClamAV), filecheck.ts (uploadregels), github.ts (URL-validatie), present.ts (publieke JSON-vorm), site.ts (SITE_URL), sorts.ts, types.ts, ui.ts (opmaakhulpjes).
- src/middleware.ts: CSRF-controle voor /api. src/instrumentation.ts: opent de database bij het starten.
- scripts: importers en onderhoud. import/ (Modrinth, GitHub, uMod, Steam, games.ts met de lijst spellen), batch/ (fetch, import, repair, split, schema voor grote JSONL-batches), check.ts (zelftests), audit-images.ts, icons.ts (maakt logo en favicons uit een SVG).
- data: catalog.json (2,5 MB) en data/catalog/<game>.json (per spel; minecraft.json is 12 MB), data/batch en data/cache (niet in Docker).
- public: media (banners, iconen, mod-afbeeldingen als webp), icons, downloads (companion-binaries), logo.svg.
- docs, DESIGN.md, PLAN.md, RESEARCH.md, README.md, SKILLS-LAYOUT.md, .env.example, Dockerfile, .dockerignore, .github/workflows.
- companion (legacy Node), companion-rs (Rust, buiten scope).

## 3. Routing, pagina's en API-routes

Aanpak: alle pagina's zijn server components met `export const dynamic = "force-dynamic"` (bijna overal) die direct de database bevragen. Formulieren zijn kleine client components die via `call()` naar /api/v1 POST'en of PATCH'en, daarna `router.refresh()`. De root layout haalt per verzoek de gebruiker en de spellenlijst op (daarom is alles dynamisch). Zoekparameters (q, game, category, loader, version, tag, sort, page) staan in de URL; Filters.tsx past ze aan met router.push.

### Pagina's
- / (home: stats, spellen, trending, recent bijgewerkt, top-creators)
- /games en /games/[game]
- /mods (zoeken en filteren, 24 per pagina) en /mods/[slug] (tabs via ?tab=description|versions|changelog|comments)
- /creators en /creators/[name]
- /upload (UploadWizard), /dashboard, /dashboard/mods/[slug]
- /library (opgeslagen, geclaimd, sync-wachtrij en apparaten, volgend)
- /settings (bio, GitHub-link, e-mailstatus, uitbetalingskaart; anker #payouts)
- /login, /register, /forgot-password, /reset-password?token=, /verify-email?token=
- /premium, /companion, /admin (alleen staff), /dmca, /terms, /privacy
- /companion/download?platform=windows|linux|deb (route, geen pagina)
- Metadata-routes: /manifest.webmanifest, /sitemap.xml, /robots.txt, iconen.

### API (alles onder /api/v1)
Auth en account:
- POST auth/register, auth/login, auth/logout, auth/forgot, auth/reset, auth/verify, auth/resend; GET auth/me
- PATCH me (bio, GitHub-profiel)
Mods:
- GET mods (lijst/zoeken), POST mods (aanmaken)
- GET, PATCH, DELETE mods/[slug]
- GET, POST mods/[slug]/versions
- POST, DELETE mods/[slug]/gallery
- POST mods/[slug]/icon
- POST, DELETE mods/[slug]/dependencies
- POST mods/[slug]/interact (follow, favorite, rate)
- POST, DELETE mods/[slug]/comments
- GET search, GET games
- POST upload (chunked)
- GET download (?slug=&version=)
- GET gallery/[file], GET media/[slug]
Creators en moderatie:
- POST creators/[name]/follow
- GET, PATCH moderation (staff of legacy token)
- POST reports
- POST claims, GET claims, POST claims/[id] (verify, object, approve, reject)
- POST takedown (publiek), PATCH takedown (staff)
Betalingen:
- POST subscribe (Plus-checkout)
- GET, POST connect (Stripe Connect onboarding en status)
- POST admin/payouts (uitbetaling berekenen en uitvoeren, alleen admin)
- POST webhooks/stripe, POST webhooks/github
Sync en companion:
- GET, POST sync/queue; POST sync/queue/[id]
- GET, POST, DELETE sync/devices
- GET, POST mobile/queue; POST mobile/sync (legacy, vaste bearer-token)
Overig:
- POST waitlist, GET health

Patronen in een handler: `actor(req)` of `userFromReq(req)` bovenaan, dan validatie met `str()` en `body()`, dan SQL, dan `json()` of `fail()`. Ratelimits per handler met `allow(sleutel, max, venster)`.

## 4. Database, tabellen en queries

PostgreSQL. Het hele schema staat als een SQL-string (SCHEMA in db.ts) en draait bij elke start. Alles is idempotent (CREATE ... IF NOT EXISTS, ALTER TABLE ADD COLUMN IF NOT EXISTS) en loopt onder een advisory lock (727001), zodat twee instanties niet racen. Er is geen migratietool en geen versienummer van het schema.

Hulpdingen: extensie citext (gebruikersnaam en e-mail zijn hoofdletteronafhankelijk), SQL-functies mp_now() en mp_date() (tijd als tekst "YYYY-MM-DD HH24:MI:SS" in UTC). Tijden zijn dus TEXT, geen timestamptz. Lijsten (loaders, versions, gallery, tags, game_versions) zijn JSON in TEXT-kolommen en worden met LIKE doorzocht.

Tabellen:
- meta (key, value): o.a. catalog_sig.
- users: id, username, email (citext, uniek), password_hash, bio, role (user, mod, admin), plan (free, plus), banned, is_seed, hue, avatar_url, external_url (GitHub-link), external_key, imported, email_verified, stripe_account, connect_ready.
- sessions (token_hash PK, user_id, expires_at), auth_tokens (token_hash, user_id, kind verify of reset, expires_at).
- games (slug PK, name, tagline, genre, hue, loaders, versions, icon, banner, credit, official_url).
- mods: slug uniek, name, summary, description, category, game_slug, author_id, license, source_url, issues_url, icon_file, icon_url, premium, status (pending, approved, rejected), reject_reason, gallery, tags, origin, origin_id (uniek samen), origin_url, origin_author(_url), origin_downloads, origin_followers, claimed, downloads_total, is_seed. Indexen op (status, downloads_total), game, author, status.
- versions: mod_id, version (uniek per mod), channel, game_versions, loaders, changelog, file_path, file_name, size, sha256, downloads, scan, external_url, source_downloads, mirror_path, mirror_sha256, mirror_size, mirror_expires_at.
- download_stats (mod_id, day, count), dl_seen (key, ts) voor ontdubbelen per uur.
- follows, favorites, creator_follows, ratings (stars 1 tot 5), comments (hidden), reports, mod_images, mod_deps (required of optional).
- uploads (id, user_id, file_name, size, sha256, path, scan, used).
- subscriptions (user_id, status, stripe_customer, stripe_subscription), payouts (creator_id, period, cents, status, transfer_id; uniek per creator en periode), waitlist.
- takedowns, claims, claim_objections.
- devices (token_hash, kind, last_seen, revoked), sync_queue (status queued, delivered, done, failed, cancelled; unieke open regel per gebruiker, mod en apparaat), legacy_jobs.

Queryen: `db().prepare("... ? ...").get/all/run(...)`. pg.ts herschrijft een paar SQLite-spellingen (datetime('now'), date('now'), COLLATE NOCASE, LIKE naar ILIKE, INSERT OR IGNORE naar ON CONFLICT DO NOTHING) en zet ? om in $1, $2. `run()` voegt RETURNING id toe voor de tabellen in ID_TABLES, zodat `lastInsertRowid` werkt. Transacties: `db().tx(async () => ...)`; queries in dezelfde async context doen automatisch mee.

Belangrijkste queries (queries.ts): één grote BASE-select met subqueries voor laatste versie, volgers, favorieten, gemiddelde score en downloads van de laatste 30 dagen. searchMods bouwt WHERE dynamisch, escapet LIKE-tekens, sorteert op downloads, trending, updated, newest, followed, rating of relevance, pagineert met LIMIT/OFFSET (max 100 per pagina). listGames, siteStats en creators zitten 60 seconden in een geheugencache.

Catalogus laden (catalog.ts): bij elke start, in de achtergrond. Leest data/catalog.json en data/catalog/*.json, berekent een handtekening uit bestandsnamen en groottes, slaat over als die gelijk is. Anders in één transactie onder advisory lock 727002: verwijdert seed-rijen, upsert games, maakt creators aan (e-mail @imported.invalid, onbruikbaar wachtwoord), upsert mods en versies in bulk (chunks van ongeveer 30000 parameters), behoudt door deze site verdiende downloads en laat geclaimde mods bij hun nieuwe eigenaar.

## 5. Auth, sessies en rollen

- Wachtwoord: scrypt met willekeurige salt van 16 bytes, formaat `scrypt$salt$hash`, vergelijking met timingSafeEqual. Bij onbekende gebruiker wordt toch een dummy-hash gecontroleerd tegen timing-lekken.
- Sessie: willekeurig token van 32 bytes in cookie `mp_session` (httpOnly, sameSite lax, Secure in productie tenzij INSECURE_COOKIES=1). In de database staat alleen de SHA-256 van het token. Levensduur 365 dagen met schuivende verlenging (wordt vernieuwd als er meer dan een dag van is verbruikt). Verlopen sessies worden bij elke nieuwe sessie opgeruimd.
- Registratie: gebruikersnaam 3 tot 30 tekens (letters, cijfers, - en _), geldig e-mail, wachtwoord 8 tot 200. Gereserveerde namen: api, admin, root, new, me. Gebruiker is direct ingelogd, verificatiemail wordt in de achtergrond verstuurd.
- E-mailverificatie en wachtwoordreset: eenmalige tokens (verify 48 uur, reset 1 uur), alleen hash opgeslagen, oudere van hetzelfde soort worden verwijderd. Verificatie gaat via POST, zodat link-previews het token niet verbranden. Reset beëindigt alle sessies en markeert het e-mailadres als bevestigd. /auth/forgot geeft altijd hetzelfde antwoord en slaat geïmporteerde accounts over.
- Rollen: user, mod, admin. `isStaff` is admin of mod. ADMIN_USERNAMES (komma-lijst) maakt een gebruiker admin zodra de sessie wordt gelezen. Alleen admins kunnen bannen en payouts draaien. Auteurs en staff mogen mods bewerken (`author_id !== u.id && role === "user"` is de standaardcheck).
- Legacy token: API_TOKEN als Bearer. Zonder waarde is die in productie uit, in ontwikkeling is het "devtoken". `actor()` geeft dan een serviceaccount "api" met rol admin (de code-commentaar zegt "moderator", de code zet admin).
- Apparaattokens: `mpd_` plus 64 hex, alleen hash opgeslagen, maximaal 10 per gebruiker, intrekbaar, gebruikt voor sync/queue en download.
- CSRF: middleware.ts blokkeert POST/PATCH/DELETE op /api als Origin niet bij de host hoort of Sec-Fetch-Site cross-site is. Uitzonderingen: Bearer-verzoeken en /api/v1/webhooks. userFromReq herhaalt de Origin-controle.
- Ratelimiting: in-memory Map in auth.ts (per proces), sleutels per IP of gebruiker. Client-IP is de laatste waarde van X-Forwarded-For.
- Beveiligingsheaders in next.config.mjs: CSP (script-src 'self' 'unsafe-inline', in dev ook unsafe-eval), nosniff, X-Frame-Options DENY, Referrer-Policy, Permissions-Policy, COOP, HSTS in productie.
- Geblokkeerde gebruikers (banned) krijgen geen sessie en geen apparaattoegang.

## 6. Betalingen (Stripe) en mail (Resend)

Alles staat uit tot de variabelen gezet zijn.

Plus-abonnement:
- Prijs: 5 euro per maand. De tekst staat hard in src/app/premium/page.tsx ("€5 / month") en in de rekenhulp (EarningsCalc rekent met 5 euro per lid). De echte prijs die Stripe in rekening brengt komt uit het Stripe-prijsobject achter STRIPE_PRICE_PLUS; of dat 5 euro is kan uit de code niet gecontroleerd worden.
- stripeEnabled() vereist STRIPE_SECRET_KEY, STRIPE_PRICE_PLUS en STRIPE_WEBHOOK_SECRET.
- POST /subscribe maakt via fetch een Checkout Session (mode subscription, customer_email, success_url /premium?plus=1, cancel_url /premium). Redirect-URL's komen uit SITE_URL, nooit uit de Host-header.
- Webhook /webhooks/stripe controleert de handtekening met HMAC-SHA256 (tolerantie 10 minuten, timingSafeEqual) en 503 zonder STRIPE_WEBHOOK_SECRET. Afgehandeld: checkout.session.completed (zoekt gebruiker op e-mail, zet plan=plus, schrijft subscriptions), customer.subscription.deleted (plan=free), account.updated (Connect-status).
- Premium-mods: download geeft 402 tenzij de gebruiker plan plus heeft, de auteur is of staff is.

Creator-uitbetalingen (Stripe Connect Express, connect.ts):
- connectEnabled() vereist alleen STRIPE_SECRET_KEY (docs/PAYOUTS.md beweert nog drie sleutels; de code en HANDOFF zeggen één).
- Onboarding: /connect POST maakt een Express-account (individual, maandelijkse uitbetaling op dag 1) en geeft een account_link terug. Status wordt ververst via GET of via de account.updated-webhook.
- Berekening: POST /admin/payouts {period "YYYY-MM", poolCents} verdeelt de pool over creators naar downloads van hun Plus-mods die maand (download_stats), met 70 procent voor de creator en 75 procent vanaf 100.000 downloads per maand (revenue.ts). {run:true} verstuurt transfers (eur, idempotency-key payout-<id>) aan klare creators boven MIN_PAYOUT_CENTS (standaard 1000).
- Nooit tegen de echte Stripe-API getest (staat in de code en docs). Belasting en btw zijn niet geregeld.

Mail:
- mail.ts: `RESEND_API_KEY` gebruikt de Resend HTTP-API (POST https://api.resend.com/emails). Anders `SMTP_HOST` met eigen SMTP-client (poort 465 TLS, anders STARTTLS, AUTH PLAIN). Zonder beide wordt het bericht met links in de serverlog geschreven en geeft sendMail false terug.
- Afzender: `MAIL_FROM` met formaat `Naam <adres@geverifieerd-domein>` (voorbeeld in .env.example: ModPlatform <noreply@modplatform.stratahost.xyz>). from() haalt aanhalingstekens weg, normaliseert, en valt bij een ongeldige waarde terug op de Resend-testafzender `onboarding@resend.dev`, die alleen naar de eigenaar van het Resend-account kan leveren. Bij een Resend-fout wordt status, gebruikte from-waarde en de eerste 500 tekens van het antwoord gelogd.
- Mails: bevestiging (48 uur), reset (1 uur), welkom. Takedown-aanvragen gaan naar CONTACT_EMAIL als die gezet is en staan altijd in /admin.
- Als mail aanstaat, moeten gewone gebruikers hun e-mail bevestigen voor ze mods kunnen aanmaken of uploaden.

## 7. Uploads, GitHub-link en opslag

Uploadstroom (UploadWizard plus /api/v1/upload):
1. Browser knipt het bestand in stukken van 2 MB en POST'et ze naar `upload?id&index&total`. Server max per stuk 8 MB, totaal 200 MB, max 5000 stukken. De eerste chunk legt een bestand `owner` aan zodat niemand anders erin kan schrijven.
2. Browser berekent SHA-256 en roept `upload?id&complete=1&draft=1&filename&sha256` aan. Server plakt de stukken, verwijdert de tijdelijke map en controleert: extensie op toegestane lijst (zip, jar, 7z, rar, dll, pak, enzovoort; exe, bat, sh, msi worden geweigerd), niet leeg, magic bytes voor zip, 7z en rar, geen Windows-executable behalve als .dll, .asi of .bin, zip-slip in de centrale directory, en de checksum.
3. Scan: ingebouwde EICAR-controle, plus ClamAV via CLAMAV_HOST (INSTREAM). Onbereikbaar: upload wordt geaccepteerd met een notitie, tenzij CLAMAV_REQUIRED=1. De admin-pagina waarschuwt.
4. Bestand wordt opgeslagen in `DATA_DIR/uploads/<id>/final.bin`, record in `uploads`.
5. Client maakt daarna de mod (POST /mods) en koppelt het bestand als versie (POST /mods/[slug]/versions). Bij een mislukte versie wordt een zojuist gemaakte mod weer verwijderd. Optioneel icoon (PNG, JPEG, WebP, max 2 MB) naar /mods/[slug]/icon.
6. Moderatie: de eerste mod van een gebruiker staat op pending, daarna gaan mods van dezelfde auteur direct op approved. Admins publiceren altijd direct.
7. Oude variant: `complete=1` zonder `draft` maakt zelf een mod aan (voor de legacy API).

Galerij: maximaal 8 afbeeldingen per mod, 8 MB, minimaal 200x120. sharp decodeert, draait volgens EXIF, schaalt naar maximaal 1920 px, strip metadata en slaat WebP op onder `DATA_DIR/files/gallery/<32 hex>.webp`; geserveerd via /api/v1/gallery/[file] met strikte bestandsnaamcontrole.

GitHub-link:
- lib/github.ts: `normalizeGithubUrl` accepteert owner/repo, github.com/owner/repo en volledige URL's (ook .git en /tree/...), geeft de canonieke https-URL of null. `normalizeGithubProfile` laat ook alleen github.com/naam toe.
- Gebruikt voor het profiel (PATCH /me, veld github, opgeslagen in users.external_url) en voor mods (source_url in POST /mods en PATCH /mods/[slug]). Een mod-bronveld dat GitHub lijkt maar niet klopt wordt geweigerd; andere http(s)-URL's tot 200 tekens zijn toegestaan.
- GitHub-webhook (/webhooks/github) is een stub: controleert de handtekening alleen als GITHUB_WEBHOOK_SECRET gezet is, antwoordt met "queued: version-import" voor release-events maar importeert niets.
- Claims gebruiken de GitHub- en Modrinth-API's om een code in README of beschrijving te vinden.

Opslag:
- Gestructureerde data in PostgreSQL (DATABASE_URL). Bestanden op schijf onder DATA_DIR (standaard ./.data): files/ (icons, gallery), uploads/ (versies), mirror/ (tijdelijk), pgdata/ (alleen zonder DATABASE_URL). Zonder persistente DATA_DIR verdwijnen uploads bij een herdeploy. Object storage staat als open punt in docs/persistence.md.
- Geïmporteerde catalogus-mods hosten wij niet: ze linken naar het origineel. Voor de companion maakt mirror.ts een tijdelijke kopie (maximaal 400 MB, 20 minuten, SHA-256 berekend), serveert die en verwijdert hem direct daarna. Steam Workshop wordt overgeslagen; Factorio-bestanden vereisen FACTORIO_USERNAME en FACTORIO_TOKEN.
- Downloadtelling: één keer per IP en versie per uur (dl_seen), verhoogt versions.downloads, mods.downloads_total en download_stats per dag.

## 8. Styling

Ontwerpbron: DESIGN.md, gebaseerd op de stijl van Linear (alleen de stijl). Donker, rustig, dicht. Eén lavendel accent, groen alleen voor Download.

Kleuren (tailwind.config.ts):
- bg #08090b, s1 #0f1114, s2 #14171b, s3 #1a1e24
- line #23272e, line2 #323843
- ink #f4f5f7, soft #c5cad3, muted #8b92a0, dim #5f6673
- accent #6d78e0, accent2 #8b95ff (hover, focus, links, actieve tabs en filters)
- dl #2fb457, dl2 #3cc965 (alleen Download en succesmeldingen)
- Fout rood (red-300 en red-500/30) en waarschuwing amber (amber-200, amber-400/30) komen uit standaard Tailwind.
- Radii: md 6px, lg 10px, xl 16px. Lettertype Inter (variabele --font-sans).

Componentklassen (globals.css, @layer components met @apply): .wrap (max 1280px, padding 16/24/32), .card (s1, rand, hover 2px omhoog en rand line2), .panel, .btn (accent, h-10, op sm h-9), .btn-dl (groen), .btn-ghost (omlijnd), .input (h-10, focus rand accent), .chip (pil), .eyebrow (12px, hoofdletters, tracking .08em), .h2, .tnum (tabular nums), .pwa-header. Basislaag: h1 tot h3 met -0.025em letterspatiëring, focus-ring 2px accent2, selectie accent.

Layoutpatronen:
- Pagina: `<div className="wrap py-10">` met eyebrow, h1 `text-3xl`, dan secties met `h2 mb-4 mt-10`.
- Kaartenrasters: `grid gap-4 sm:grid-cols-2 lg:grid-cols-4` (spellen 3 kolommen).
- Zoekpagina: `grid gap-6 lg:grid-cols-[260px_1fr]` met sticky filterkolom, op mobiel inklapbaar.
- Modpagina: `lg:grid-cols-[1fr_300px]` met tabs onder een rand en een zijkolom met panelen.
- Formulieren: `panel space-y-4 p-6`, labels met gedeelde `lab`-klasse, `role="status"` of `role="alert"` voor meldingen.
- Kaart: 16:9 cover, 40px icoon dat de rand overlapt, cijfers met tnum. SafeImage valt bij ontbrekende of kapotte afbeelding terug op een gegenereerde kleurtegel met initialen (kleur uit hue).
- Stat-blokken, SVG-staafgrafiek (Bars) met toegankelijke titels, lege staten (Empty), Pager.
- Toegankelijkheid: skip-link, aria-labels, focus-zichtbaar, prefers-reduced-motion.
- PWA/iOS: viewportFit cover, appleWebApp, solide header zonder backdrop-filter, safe-area-padding (docs/IOS-PWA.md). Manifest met iconen 48, 96, 192, 512.
- Regels: geen em-streepjes in teksten, geen emoji-iconen, geen glow, geen verloop in tekst.

## 9. Conventies, naamgeving en foutafhandeling

- Taal: UI-teksten in het Engels, documenten deels Nederlands.
- Bestanden: componenten in PascalCase (.tsx), lib in kleine letters (.ts), routes altijd `route.ts` en `page.tsx`. Database: snake_case, tabelnamen meervoud. TypeScript-types in camelCase of PascalCase; databasekolommen blijven snake_case in rijtypes.
- Code is compact: veel korte regels, `const x = ..., y = ...`, minimale commentaar maar duidelijke doc-commentaar boven functies.
- API-fouten: altijd `{ error: "tekst" }` met statuscode (400, 401, 403, 404, 409, 413, 422, 429, 502, 503). Succes `{ ok: true }` of het object. 401 bij niet ingelogd, 403 bij geen recht, 404 ook voor onzichtbare (niet-gepubliceerde) mods.
- Validatie op de server (str() kapt af en trimt, regex voor namen en versies, lijsten uit games.loaders en games.versions). De client helpt alleen.
- Client: `call()` vangt netwerkfouten en geeft `{ok, status, data}`; formulieren tonen `res.data.error`.
- Mail- en achtergrondtaken: `void sendX(...)`, fouten worden gelogd, niet doorgegeven.
- Logging: console.error met prefix [modplatform], [mail], [scan].
- Paginafouten: error.tsx (client, met Try again) en not-found.tsx. Onzichtbare mods roepen notFound() aan.
- Rate limits en dubbele acties: INSERT OR IGNORE, unieke indexen, idempotency keys bij Stripe.
- Veiligheid: nooit geheimen in code of docs, `Prose` rendert beperkte markdown zonder ruwe HTML, JSON-LD wordt met `<` ontsnapt, externe links met rel noopener noreferrer nofollow.

## 10. Deploy

- Hosting: StrataHost, app "modplatform", deployt vanaf GitHub main (repo soccervortex/modplatform). Live: https://modplatform.stratahost.xyz. Database: aparte PostgreSQL ("modplatform-db") via DATABASE_URL.
- Dockerfile (drie fases, node:20-bookworm-slim): deps (`npm ci`), build (kopieert alles, zet NEXT_PUBLIC_SITE_URL als build-arg met standaard de productie-URL, `npm run build`), runtime (kopieert /app volledig inclusief node_modules, NODE_ENV=production, PORT=3000, `CMD npm start`, EXPOSE 3000). Geen HEALTHCHECK, geen niet-root gebruiker, devDependencies blijven in het image.
- .dockerignore sluit uit: node_modules, .next, .git, .env en .env.*, data/cache, data/batch, data/uploads, .data, companion-rs, companion, .github, *.zip, *.exe, *.msi, *.dmg, *.tar.gz en meer. data/catalog en public/media blijven mee (nodig voor de catalogus).
- Startvolgorde: instrumentation.ts opent de database, draait het schema, en laadt de catalogus in de achtergrond (niet tijdens `next build`).
- Health: GET /api/v1/health (database bereikbaar, aantal catalogus-mods, uploadmap schrijfbaar).
- Companion-binaries: /companion/download zoekt eerst de omgevingsvariabele, dan public/downloads/<bestand>, dan companion-rs/dist/<bestand>. Windows-build via GitHub Actions (companion-windows.yml, windows-latest en ubuntu-22.04), daarna handmatig in public/downloads gezet.

Omgevingsvariabelen (alleen namen):
- Vereist: DATABASE_URL, NEXT_PUBLIC_SITE_URL, ADMIN_USERNAMES.
- Aanbevolen: DATA_DIR, MAIL_FROM, RESEND_API_KEY (of SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS), CONTACT_EMAIL.
- Optioneel: API_TOKEN, CLAMAV_HOST, CLAMAV_REQUIRED, GITHUB_WEBHOOK_SECRET, MIN_PAYOUT_CENTS, INSECURE_COOKIES, IMG_CONC (alleen importscripts), FACTORIO_USERNAME, FACTORIO_TOKEN, MODPLATFORM_COMPANION_BINARY, MODPLATFORM_COMPANION_LINUX_BINARY, MODPLATFORM_COMPANION_DEB_BINARY.
- Betalingen: STRIPE_SECRET_KEY, STRIPE_PRICE_PLUS, STRIPE_WEBHOOK_SECRET.
- Door het platform gezet: NODE_ENV, NEXT_PHASE, NEXT_RUNTIME, PORT.

## 11. Wat openstaat, ontbreekt of kapot lijkt

Bewust niet gebouwd:
- WebSockets: niet gebouwd. Alleen een regel in docs/desktop-sync.md ("Push (websocket) ... Polling is enough for v1"). De companion pollt de wachtrij (de pagina zegt elke vijf minuten, desktop-sync.md zegt 15 minuten: inconsistent).
- OAuth-koppeling met Steam, Modrinth of Thunderstore voor claims; automatische goedkeuring na het 7-dagenvenster (OBJECTION_DAYS wordt in code niet afgedwongen); e-mails aan claimers.
- E-mailmeldingen voor gevolgde mods, twee-factor-login, account verwijderen in de UI, versie-afhankelijkheden, GitHub release-import (webhook is een stub).
- Object storage voor uploads. Opruimen van achtergebleven chunk-mappen.
- Terms en privacy zijn concepten zonder operatorgegevens en moeten juridisch nagekeken worden.

Niet getest tegen echte diensten (volgens eigen docs): Stripe Connect en uitbetalingen, SMTP STARTTLS, ClamAV met een draaiende daemon, persistente DATA_DIR op StrataHost, Resend met geverifieerd domein.

Dingen die in de code kapot, inconsistent of risicovol lijken:
1. .dockerignore sluit `*.exe` uit, dus public/downloads/modplatform-companion.exe zit niet in de Docker-build. In een Docker-deploy geeft /companion/download?platform=windows dan 404, tenzij MODPLATFORM_COMPANION_BINARY naar een bestand wijst. (Afgeleid uit de bestanden, niet live getest.)
2. privacy/page.tsx zegt dat de sessiecookie 30 dagen geldt; auth.ts gebruikt 365 dagen met schuivende verlenging.
3. companion/README.md noemt /api/v1/device/queue, maar de echte routes zijn /api/v1/sync/queue (de .mjs gebruikt de juiste).
4. PLAN.md beschrijft nog SQLite (node:sqlite); de code gebruikt PostgreSQL.
5. docs/PAYOUTS.md zegt dat connectEnabled en stripeEnabled alle drie de sleutels eisen; connectEnabled eist alleen STRIPE_SECRET_KEY.
6. Dashboard toont uitbetalingen met een dollarteken, PayoutCard en Premium met euro. De geschatte verdiensten op het dashboard rekenen met een vaste 2,5 per download.
7. GitHub-webhook accepteert ongetekende verzoeken als GITHUB_WEBHOOK_SECRET niet gezet is (en doet toch niets).
8. Stripe-webhook koppelt een betaling aan een gebruiker via e-mailadres uit de sessie, zonder client_reference_id of opslag van event-id's (geen replay-bescherming binnen de tijdsmarge, geen afhandeling van mislukte betalingen of invoice-events).
9. `actor()` geeft het legacy-token adminrechten, terwijl het commentaar "moderator" zegt.
10. ADMIN_USERNAMES promoveert op naam: wie die naam eerst registreert wordt admin. De eigenaar moet het account dus meteen aanmaken.
11. Rate limits zitten in procesgeheugen: werken niet over meerdere instanties en worden bij herstart gewist.
12. Download en mirror lezen het hele bestand met readFileSync in geheugen (tot 200 MB, mirror tot 400 MB). Bij veel gelijktijdige downloads is dat zwaar.
13. De catalogus-handtekening is alleen bestandsnaam plus grootte; een wijziging met exact dezelfde grootte wordt niet herladen. Bij elke start worden grote JSON-bestanden (tot 12 MB) ingelezen zodra de handtekening verschilt.
14. Zoeken gebruikt ILIKE en LIKE op JSON-tekst zonder trigram- of full-text-index; dat schaalt matig bij een grote catalogus.
15. Tijden zijn TEXT en lijsten JSON in TEXT; geen migratieversies. Een kolomwijziging vraagt een handmatige ALTER in SCHEMA.
16. Sitemap bevat maximaal 5000 mods en 100 creators.
17. Sessies worden aangemaakt bij registratie vóór e-mailbevestiging (alleen uploaden en mods maken wordt geblokkeerd).
18. De klasse `prose-page` wordt in dmca/page.tsx gebruikt maar is nergens gedefinieerd (geen visuele schade, wel een dode klasse).
19. Er is geen testrunner of CI voor de webapp. Alleen scripts/check.ts (handmatig) en een workflow die de companion bouwt. `npm run lint` is alleen tsc.
20. Moderatie-PATCH negeert het veld `resolve`; elke afhandeling hangt aan `hide`. Werkt, maar de API-vorm is misleidend.
21. CSP staat 'unsafe-inline' voor scripts toe (nodig voor Next inline scripts zonder nonce).
22. COMPANION.md en COMPANION-DESKTOP-DESIGN.md zijn in dit onderzoek niet gelezen; het Rust-deel is bewust buiten beschouwing gelaten.

## 12. Stappenplan om zo'n programma opnieuw vanaf nul te bouwen

1. Project: `npx create-next-app@14` met TypeScript en App Router, voeg Tailwind 3, PostCSS en autoprefixer toe. Zet `strict`, alias `@/*`, `experimental.serverComponentsExternalPackages` voor pg en sharp, en `instrumentationHook`.
2. Ontwerpbasis: schrijf DESIGN.md en tailwind.config.ts met de kleurtokens en radii hierboven. Maak globals.css met `.wrap`, `.panel`, `.card`, `.btn`, `.btn-dl`, `.btn-ghost`, `.input`, `.chip`, `.eyebrow`, `.tnum`. Voeg Inter toe via next/font en een solide sticky header.
3. Database: `pg` pool plus een kleine `Database`-laag (`prepare().get/all/run`, `tx()` met AsyncLocalStorage). Schrijf het schema als idempotente SQL-string en draai die in `instrumentation.ts` onder een advisory lock. Voeg PGlite toe als lokale fallback.
4. Basislib: `api.ts` (json, fail, body, str), `auth.ts` (scrypt, sessietabel met gehashte tokens, cookie, ratelimit, createToken en consumeToken), `site.ts` (SITE_URL).
5. Auth-API en pagina's: register, login, logout, me, forgot, reset, verify, resend. Voeg `middleware.ts` toe voor de Origin-controle. Maak AuthForm en AccountForms als kleine clientcomponenten rond `call()`.
6. Mail: `mail.ts` met Resend via fetch, SMTP-fallback en logfallback; normaliseer MAIL_FROM en documenteer dat het domein geverifieerd moet zijn.
7. Kerndata en lezen: tabellen games, mods, versions, download_stats; `queries.ts` met een BASE-select en `searchMods`; pagina's /, /games, /games/[game], /mods, /mods/[slug], /creators. Bouw ModCard, GameCard, Thumb, SafeImage, Filters, Pager.
8. Schrijven: `createMod`, `addVersion`, chunked `/upload` met `filecheck.ts` (extensielijst, magic bytes, zip-slip), `moderation.ts` (EICAR en optioneel ClamAV), UploadWizard, dashboard en beheerpagina's. Voeg GitHub-URL-validatie toe.
9. Sociaal en moderatie: follows, favorites, ratings, comments, reports, dependencies, galerij met sharp, /admin met wachtrij, rapporten, claims en takedowns.
10. Betalingen: Stripe via fetch. Checkout-sessie, webhook met handtekeningcontrole, plan-veld, Connect-onboarding en payout-berekening. Houd alles achter omgevingsvariabelen en een waitlist.
11. Catalogus en scripts: JSON-formaat voor games, mods en versies, een bulkloader met upsert en advisory lock, importscripts per bron, en `scripts/check.ts` voor zelftests.
12. Companion: apparaten- en wachtrijtabellen, `/sync/queue` met apparaattokens, mirror voor externe bestanden, download-route die SHA-256 meegeeft. Bouw de client apart (Rust) en publiceer binaries via CI.
13. Afwerking: metadata, sitemap, robots, JSON-LD, manifest en PWA-details, beveiligingsheaders, health-route, privacy- en voorwaardenpagina's.
14. Deploy: Dockerfile in drie fases, .dockerignore, `.env.example` en docs/env.md met alleen namen, health-check, persistente DATA_DIR of object storage, daarna `npm run lint`, `npm run build`, `npm run check`.
15. Verbeteringen die dit project nog mist en die je meteen beter kunt doen: versiebeheerde migraties, tests en CI voor de webapp, gedeelde ratelimit (database of Redis), streaming van downloads, `timestamptz` en echte JSON-kolommen, full-text zoeken, en WebSockets of server-sent events voor pushmeldingen naar de companion.
