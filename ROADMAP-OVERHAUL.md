# ROADMAP-OVERHAUL

Audit van de code (branch `overhaul/platform-v1`, basis commit 18328e85) tegen de eisen, met taken en status. Statussen: DONE, PARTIAL, TODO.

## Audit in het kort

- Startte met ongeveer 10k gescrapete mods, 538 games, geimporteerde creators (e-mail `@imported.invalid`) en 22k afbeeldingen in `public/media`. Tellers op de homepage kwamen uit die data.
- Uploads: ClamAV/EICAR synchroon, geen VirusTotal, geen scanstatus per versie, geen publieke badge.
- Dependencies: alleen `mod_deps` op moderniveau, geen versies, geen resolutie, geen bundel.
- Stripe: handtekeningcontrole ja, replay-bescherming nee, koppeling via e-mail, geen invoice-events.
- Geen tips, bounties, analytics-RPM, Plus-perks buiten premium-downloads.
- Companion bestaat als egui-app (`companion-rs`); `.dockerignore` sloot `*.exe` en `companion-rs` uit.
- Domein hardcoded in Dockerfile en `.env.example`; geen redirects, cookie-domein of CORS.

## Taken

| # | Pijler | Taak | Status |
|---|---|---|---|
| 1.1 | 1 | Nepstatistieken weg, tellers uit database, verborgen onder drempel (`STATS_MIN_*`) | DONE |
| 1.2 | 1 | Gescrapete creators/mods/catalogus/afbeeldingen uit repo, seeds, code; back-up + guarded migratie `purgeImported` | DONE |
| 1.3 | 1 | Early Creator Program: landing, pagina, aanmelding, admin-beoordeling | DONE |
| 1.4 | 1 | Domeinconfig: SITE_URL, COOKIE_DOMAIN, LEGACY_HOSTS (308), CORS_ORIGINS, MIGRATIE-DOMEIN.md | DONE |
| 2.1 | 2 | Games met eigen pagina, loaders en filters (via bestaande /games/[game]). Eigen artwork ontbreekt (gegenereerde tegels); Modrinth-stijl UI niet herontworpen | PARTIAL |
| 2.2 | 2 | Scan-pipeline: statische checks, VirusTotal (env), scanresultaat per versie, review-blokkade | DONE |
| 2.3 | 2 | Publieke beveiligingsbadge met details op modversiepagina | DONE |
| 2.4 | 2 | Dependency-metadata per versie, resolutie, conflicten, bundel-download | DONE |
| 3.1 | 3 | Stripe Plus (5 EUR/maand): client_reference_id, event-id idempotentie, invoice-events | DONE |
| 3.2 | 3 | Plus-perks: cloud-modpacks API, update-API en CDN-redirect (nodig: PLUS_CDN_URL) DONE; "geen ads": er is geen ad-netwerk, vlag `ADS_ENABLED` staat uit | PARTIAL |
| 3.3 | 3 | Tips 0% fee (Connect destination charge + PayPal-link) | DONE |
| 3.4 | 3 | Mod Bounties met escrow-achtige flow | DONE |
| 3.5 | 3 | Creator analytics en payout-dashboard (dagelijks, RPM, pool, schema) | DONE |
| 4.1 | 4 | `.dockerignore` fix | DONE |
| 4.2 | 4 | Tauri-scaffold: gamedetectie en profielen werken en zijn getest (`mp-core`); one-click install en auto-updates in de app zijn nog niet gebouwd (stappen in `companion-tauri/README.md`); Tauri-shell niet gecompileerd | PARTIAL |
| 5.1 | overig | Docs-inconsistenties (PAYOUTS.md, privacy-cookie, dollar-teken) | DONE |
| 5.2 | overig | Testrunner voor lib-logica (`npm test`) | DONE |

## Bewust niet gedaan

- Geen domein geregistreerd, geen live Stripe/PayPal/VirusTotal-aanroepen (geen sleutels).
- Belasting/BTW, juridische review van terms en privacy, object storage, WebSockets.
- Gepusht naar branch `overhaul/platform-v1`, niet naar `main`, omdat main automatisch deployt en de database-opschoning dan direct live zou draaien.
