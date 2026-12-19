# Migratie naar een schoon primair domein

Er wordt hier geen domein geregistreerd. Dit is de stappenlijst voor de eigenaar. Alles is via omgevingsvariabelen instelbaar, er is geen codewijziging nodig.

## Variabelen

| Variabele | Doel |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Primaire basis-URL (bijvoorbeeld `https://naam.gg`). Wordt ingebakken tijdens de build, dus ook als Docker build-arg zetten en opnieuw bouwen. Gebruikt voor canonical, sitemap, Open Graph, mails, Stripe success/cancel-URL's en companion-links. |
| `COOKIE_DOMAIN` | Optioneel, bijvoorbeeld `.naam.gg`, zodat www en subdomeinen de sessie delen. Leeg laten = alleen de host zelf. |
| `LEGACY_HOSTS` | Komma-lijst van oude hosts (bijvoorbeeld `modplatform.stratahost.xyz`). Verzoeken daarheen krijgen een 308-redirect naar het nieuwe domein met pad en query. |
| `CORS_ORIGINS` | Extra origins (volledige origin) die de publieke GET-API cross-origin mogen lezen. De site zelf mag altijd. Schrijf-verzoeken blijven same-origin (CSRF-check). |
| `MAIL_FROM` | Afzender op het nieuwe domein (domein verifieren bij Resend of SMTP). |

## Stappen

1. Registreer het domein (eigenaar) en wijs DNS (A/CNAME) naar StrataHost. Laat het oude domein voorlopig ook naar dezelfde app wijzen.
2. Voeg het nieuwe domein toe aan de StrataHost-app en wacht op TLS.
3. Zet `NEXT_PUBLIC_SITE_URL` (ook als build-arg), `MAIL_FROM`, optioneel `COOKIE_DOMAIN`, en `LEGACY_HOSTS=<oud domein>` en deploy opnieuw.
4. Verifieer de afzenderdomein in Resend (SPF, DKIM) en test een wachtwoordreset.
5. Stripe (dashboard): update de webhook-endpoint naar `https://<nieuw>/api/v1/webhooks/stripe` (bewaar het nieuwe `whsec_` in `STRIPE_WEBHOOK_SECRET`), controleer de Connect-redirect- en branding-URL's en eventuele allowlist van domeinen. Laat het oude endpoint nog 1 week bestaan als je overlap wilt.
6. PayPal-links van creators zijn gewone paypal.me-URL's en hoeven niet te veranderen.
7. Controleer `https://<nieuw>/sitemap.xml`, `/robots.txt` en een mod-pagina op `<link rel="canonical">`.
8. Meld de nieuwe site in Google Search Console en gebruik "Wijziging van adres" voor het oude domein. De 308-redirects dragen de SEO-waarde over.
9. Update de companion (`MODPLATFORM_URL` in de configuratie) en de GitHub-repo-beschrijving.
10. Na 3 tot 6 maanden: verwijder `LEGACY_HOSTS` pas als het oude domein niet meer verwijst; houd het domein zelf aangehouden zodat redirects blijven werken.

## Terugdraaien

Zet `NEXT_PUBLIC_SITE_URL` terug en haal `LEGACY_HOSTS` weg. Sessies blijven geldig zolang `COOKIE_DOMAIN` niet verandert (wijzigen logt gebruikers uit).
