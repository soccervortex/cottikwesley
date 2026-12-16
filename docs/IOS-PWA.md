# iPhone/PWA checklist

## Wat is onderzocht

iOS 26/27 tekent Home Screen-webapps edge-to-edge en past Liquid Glass/status-bar-sampling toe. Een vaste of sticky balk met `backdrop-filter` kan daardoor een wazige strook onder de statusbar veroorzaken. ModPlatform had nog geen `viewport-fit=cover`, geen expliciete Apple web-app metadata en geen veilige-area-layout voor de standalone-modus.

## Implementatie

- `viewportFit: "cover"` laat de app het volledige scherm gebruiken.
- `appleWebApp.statusBarStyle: "default"` vermijdt de verouderde `black-translucent`-route die het hele topgebied onder de statusbar kan laten vervagen.
- `pwa-header` is een volledig ondoorzichtige donkere sampling-edge. Er wordt geen `backdrop-filter` op de buitenste topbalk gebruikt.
- `env(safe-area-inset-top)` wordt als padding aan de header toegevoegd.
- `env(safe-area-inset-bottom)` beschermt de home-indicator.
- De layout gebruikt `100dvh` met `100vh` als fallback.
- Het manifest heeft een vaste `id`, `scope`, `orientation` en `maskable` iconen.

## Testen op een iPhone

1. Deploy via HTTPS; Service Workers en Home Screen-installatie werken niet betrouwbaar via plain HTTP.
2. Open de site in Safari en verwijder eerst de oude Home Screen-app. iOS cachet manifest- en icooninformatie.
3. Open opnieuw, kies **Share → Add to Home Screen** en start de nieuwe app vanaf het icoon.
4. Controleer portret en landschap, iPhone met Dynamic Island/notch, scrollen, zoeken, menu openen, uploadformulier en footer.
5. Controleer dat de eerste content niet onder de klok/camera komt, dat de header niet wazig wordt en dat de onderkant niet achter de home-indicator valt.
6. Test ook in Safari zelf. De `display-mode: standalone`-regels mogen de gewone Safari-tab niet verschuiven.
7. Test met **Reduce Transparency** aan en uit; beide moeten leesbaar blijven.

## Belangrijk

De iOS 27 statusbar-blur is deels een WebKit-systeembug. Een webapp kan het systeemfilter niet rechtstreeks uitzetten. De robuuste workaround is daarom een solide kleurvlak aan de viewport-edge, geen blur op de buitenste fixed/sticky bar, plus correcte safe-area-insets. Als Apple het gedrag wijzigt, moeten deze twee modi opnieuw op een echte iPhone worden gecontroleerd.
