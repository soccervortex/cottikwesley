# Onderzoek: Modrinth en CurseForge

Bron en betrouwbaarheid: opgesteld uit eigen kennis van de publieke sites, docs.modrinth.com en docs.curseforge.com. Er zijn in deze run geen live fetches of Playwright-sessies gedaan. Percentages en cijfers (vooral uitbetalingen en premium) moeten voor lancering opnieuw geverifieerd worden.

## 1. Homepage
- Modrinth: minimalistisch, zoekbalk centraal, uitleg over open source en creators, snelle laadtijd, projecttypes (mods, modpacks, resource packs, shaders, plugins, datapacks).
- CurseForge: vol met games, promo's, advertenties en uitgelichte lijsten. Drukker, minder rustig.
- Goed: Modrinth is helder. Slecht: CurseForge is rommelig, veel ads.
- ModPlatform wint met: rustige homepage, snelle zoekbalk (/ sneltoets), uitgelichte trending per game, geen opdringerige ads.

## 2. Per-game pagina's
- CurseForge is multi-game (Minecraft, WoW, Sims, Hytale-achtig e.d.) met eigen categorieboom per game. Sterk punt.
- Modrinth is vrijwel alleen Minecraft, met projecttypes in plaats van games.
- Goed: CurseForge schaalt over games. Slecht: per-game pagina's zijn visueel ongelijk en traag.
- Winst: consistente game-hub (banner, populaire mods, categorieen, nieuwste), per game eigen filtervelden, gedeeld ontwerp.

## 3. Zoeken en filters
- Modrinth: Meilisearch-gebaseerd, filters op loader, game-versie, categorie, omgeving (client/server), licentie, sortering (relevantie, downloads, volgers, nieuwste, bijgewerkt). Snel, URL bevat filters.
- CurseForge: filters op game-versie, loader, categorie, sortering (populariteit, laatst bijgewerkt, naam, totale downloads). Zoeken is trager en minder precies.
- Goed: Modrinth URL-gestuurde filters, instant resultaten. Slecht: CurseForge zware pagina's, filters verstopt.
- Winst: instant search, deelbare filter-URL's, multi-select loader en versie, "werkt met mijn setup" opgeslagen profiel, sortering op trending (recente downloads), paginering zonder volledige reload.

## 4. Modpagina
- Modrinth: tabs Beschrijving, Galerij, Changelog, Versies; zijbalk met compatibiliteit, links, creators, licentie, details. Markdown-beschrijving, galerij met uitgelichte afbeelding.
- CurseForge: tabs Description, Files, Images, Relations, Source, Issues, Wiki; veel ruimte voor ads.
- Afhankelijkheden: Modrinth toont required/optional/incompatible/embedded per versie. CurseForge toont Relations.
- Goed: Modrinth versielijst met filters en changelog per versie. Slecht: CurseForge Files-tab is log, ads storen.
- Winst: tabs zonder reload, versiematrix (loader x game-versie), duidelijke afhankelijkheidsgrafiek, changelog diff, galerij met lightbox, sticky downloadknop.

## 5. Downloadflow
- Modrinth: directe download via CDN, geen wachtscherm. App (Modrinth App) installeert in een klik.
- CurseForge: downloadpagina met korte wachttijd en ads voor web, CurseForge App voor installatie. Sommige auteurs blokkeren third-party distributie.
- Goed: Modrinth direct. Slecht: CurseForge wachtpagina's.
- Winst: directe download, SHA-hash zichtbaar, "installeer in launcher" deeplink, automatische afhankelijkheden, geen wachtscherm.

## 6. Creator-dashboard
- Modrinth: projectenlijst, analytics (downloads, views, inkomsten), organisaties, teams met rollen, verzamelingen, notificaties.
- CurseForge: Authors Portal met projecten, statistieken, points en rewards, team-beheer.
- Goed: Modrinth analytics is helder. Slecht: CurseForge portal is verspreid over meerdere schermen.
- Winst: een dashboard met grafieken (downloads, views, volgers, inkomsten), live uitbetalingsschatting, projectstatus en moderatiestatus.

## 7. Uploadflow
- Modrinth: project aanmaken (naam, slug, samenvatting), beschrijving, gallery, links, licentie, daarna versies uploaden met loader, game-versies, afhankelijkheden, changelog. Project gaat in review voor eerste publicatie. Checklist vooraf.
- CurseForge: project aanmaken met categorie, daarna files uploaden met release-type (alpha/beta/release), game-versies, relaties. Review per bestand en project.
- Goed: Modrinth checklist en versiebeheer. Slecht: lange reviewtijd bij beide, soms onduidelijke afwijzingen.
- Winst: gestapte upload (info, media, bestand, controle), automatische detectie van loader en versie uit jar-metadata, concept-opslag, duidelijke reviewstatus met redenen.

## 8. Accounts
- Modrinth: login via GitHub, Discord, Google, Microsoft, GitLab, Steam; 2FA; PATs voor API.
- CurseForge: eigen account plus Overwolf/Google/Discord; gekoppeld aan Overwolf.
- Winst: OAuth + e-mail, 2FA, eenvoudige gebruikersprofielen, API-tokens met scopes.

## 9. Volgen en verzamelingen
- Modrinth: volg projecten, collecties, notificaties voor nieuwe versies.
- CurseForge: volgen en favorieten, e-mail bij updates, modpack-lijsten.
- Winst: volgen van mods en creators, digest per week, meldingen via Discord-webhook en e-mail, "volg per game-versie".

## 10. Reacties
- Modrinth: geen volledig reactiesysteem op projectpagina's (nadruk op Discord/issues-links, enkele beperkte discussie). Dit is een bewuste keuze.
- CurseForge: reacties op projectpagina's, met veel spam en vragen zonder antwoord.
- Winst: moderatie-vriendelijke reacties (threads, upvotes, markering "antwoord van creator", rate-limits), plus review-score gekoppeld aan geinstalleerde versie.

## 11. Premium en betaalde mods
- Modrinth: geen verkoop van mods. Wel Modrinth+ abonnement (ongeveer 5 dollar per maand) voor gebruikers: geen ads, hoger aandeel voor creators.
- CurseForge: heeft in de afgelopen jaren marktplaats-/premiumconcepten getest (o.a. Bedrock Marketplace, donaties via Patreon-links, "Premium Projects" in 2025/2026 onder voorbehoud). Bevestig actuele status.
- Goed: Modrinth zonder paywall houdt community open. Slecht: CurseForge beleid rond betaald is wisselend en omstreden.
- Winst: optionele betaalde mods met duidelijke regels (licentie, refund, bewijs van eigendom), creator kiest prijs, plus eerlijke split (zie 12).

## 12. Creator-uitbetalingen
- Modrinth Creator Rewards: een deel van de advertentie-inkomsten (ongeveer 75 procent) wordt verdeeld over creators op basis van views/downloads, plus aandeel uit Modrinth+. Uitbetaling maandelijks (na ca. 60 dagen vertraging), via PayPal, Venmo, bankkaart, cadeaubonnen; fees en minimum drempel gelden. Transparant dashboard.
- CurseForge Rewards: punten per download gewogen naar type en populariteit, uitgekeerd uit een pool; uitbetaling via PayPal, maandelijks, drempel van ca. 10 dollar; effectief aandeel klein bij kleine mods. Percentages minder transparant.
- Goed: Modrinth transparantie en hoog percentage. Slecht: beide hebben vertraging, fees, lage opbrengsten voor kleine creators.
- Winst (eerlijke uitbetaling): vast en publiek percentage (bijv. 80-90 procent van netto-inkomsten), per-mod inkomsten zichtbaar, wekelijkse of maandelijkse uitbetaling, lage drempel, abonnementsinkomsten verdeeld op basis van werkelijke downloads van abonnees (user-centric), geen verrekening van ad-fraude zonder uitleg.

## 13. API
- Modrinth: open REST API v2 (Labrinth), geen sleutel nodig voor lezen, User-Agent verplicht, rate limit ca. 300 req/min, OpenAPI-spec, CDN voor bestanden, hashes voor lookup (sha1/sha512), Maven-repo.
- CurseForge: Core API vereist API-sleutel via aanvraag, game-IDs en class-IDs, strengere voorwaarden, mod-eigenaars kunnen API-distributie uitzetten.
- Goed: Modrinth open en goed gedocumenteerd. Slecht: CurseForge sleutel en beperkingen.
- Winst: openbare API v1 met OpenAPI, tokens met scopes, webhooks, hash-lookup, voorspelbare rate limits, SDK's.

## 14. Moderatie
- Modrinth: handmatige review van nieuwe projecten en versies, regels voor beschrijving en licentie, meldingen, gebruikersverbanning. Reviewtijd kan dagen tot weken zijn.
- CurseForge: automatische en handmatige review, malware-scan, strengere naamgeving, grote queue.
- Goed: duidelijke regels. Slecht: lange wachttijden, soms afwijzing zonder uitleg, malware-incidenten in de scene (fractureiser 2023).
- Winst: automatische scan (hash, statische analyse, sandbox), snelle review voor vertrouwde creators, status en reden zichtbaar, appeal-flow, verified-badge.

## 15. SEO
- Modrinth: Nuxt/SSR, nette slugs (/mod/naam), meta-tags, OpenGraph, snelle LCP. Goed.
- CurseForge: sterke domeinautoriteit, veel pagina's geindexeerd, maar zware pagina's en ads schaden Core Web Vitals.
- Winst: SSR/SSG, schema.org (SoftwareApplication), sitemap per game, canonical URL's, OpenGraph-previews, snelle pagina's, per-game landingspagina's.

## 16. Waar ModPlatform kan winnen (samenvatting)
- Snelheid: server-rendering, edge-cache, instant search, geen ads-zware pagina's.
- Nette UX: een consistent donker design, tabbladen, stappen-upload, sneltoetsen.
- Eerlijke uitbetaling: publiek percentage, transparant dashboard, kleine drempel.
- Abonnement: Plus-abonnement zonder ads, user-centric verdeling naar creators.
- Betere ontdekking: trending, "mods voor mijn setup", aanbevelingen op volgers en tags, collecties.

## Top 10 prioriteiten
1. Snel zoeken met URL-filters (loader, game-versie, categorie, sortering) en trending.
2. Game-hubs per game met eigen categorieen en consistente layout.
3. Modpagina met tabs, galerij, versiematrix, changelog en afhankelijkheden.
4. Directe download zonder wachtscherm, hashes en launcher-deeplink.
5. Gestapte uploadflow met auto-detectie uit jar-metadata en concepten.
6. Creator-dashboard met analytics en live inkomstenoverzicht.
7. Transparant uitbetalingsmodel met publiek percentage en lage drempel.
8. Plus-abonnement (geen ads) met user-centric verdeling aan creators.
9. Moderatiepijplijn: automatische malware-scan, zichtbare status, appeal.
10. Open API met tokens en scopes, plus SEO (SSR, sitemap, schema.org, OpenGraph).

## Verificatie uitbetalingspercentages (laatste controle)
Niet gecontroleerd: er is geen live bronnencontrole gedaan (zie regel 3). Alle cijfers hieronder moeten voor lancering opnieuw bij de bron gecheckt worden.

| Bewering | Bron | Status |
| --- | --- | --- |
| Modrinth keert ongeveer 75 procent van advertentie-inkomsten uit | docs/blog Modrinth | NIET GECONTROLEERD |
| Modrinth betaalt maandelijks na ca. 60 dagen vertraging, met minimumdrempel en fees | Modrinth help | NIET GECONTROLEERD |
| CurseForge Rewards: puntensysteem, uitbetaling via PayPal, drempel ca. 10 dollar | CurseForge docs | NIET GECONTROLEERD |
| Eigen model: 70 procent voor creators, 75 procent vanaf 100k downloads per maand (`src/lib/revenue.ts`, Premium-pagina) | eigen keuze, geen bron | Beleidskeuze, geen feit. Moet nog juridisch en financieel (Stripe-kosten, btw, belasting) doorgerekend worden |
| Het voorstel van 80-90 procent in dit document | eigen suggestie | Komt niet overeen met het gekozen 70/75 procent; kies een definitief percentage voor publicatie |
