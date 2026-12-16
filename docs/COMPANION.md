# ModPlatform Companion — Rust/Windows

De companion is een zelfstandige native Rust-app. De Next.js-site blijft verantwoordelijk voor accounts, de catalogus en de sync-queue; de `.exe` doet alleen lokale installatie op de pc van de gebruiker.

## Wat is veranderd

- Geen Node.js-installatie meer op de pc van de gebruiker.
- Geen handmatige map per game tijdens de eerste setup.
- De client gebruikt dezelfde beveiligde `mpd_...` device-token als de bestaande queue.
- Bij elk queue-item zoekt de client automatisch naar de game.
- Steam library paths worden uit `libraryfolders.vdf` gelezen.
- Minecraft gebruikt automatisch `%APPDATA%\\.minecraft\\mods` op Windows.
- Voor Steam-games worden `BepInEx/plugins`, `Mods`, `mods` en `plugins` geprobeerd.
- Downloads worden met SHA-256 gecontroleerd, eerst naar `.part` geschreven en daarna atomisch hernoemd.
- De client voert gedownloade bestanden nooit uit.

## Build op Windows

Voer dit uit in PowerShell in `modplatform\\companion-rs`:

```powershell
cargo build --release
```

De executable staat daarna op:

```text
target\\release\\modplatform-companion.exe
```

Voor een kleinere distributie gebruikt de release-profielconfiguratie LTO, één codegen-unit en symbol stripping. Maak voor distributie een zip met de `.exe` en dit document, of maak een installer die de exe naar `%LOCALAPPDATA%\\ModPlatform` kopieert.

## Exacte gebruikersstappen

1. Log in op ModPlatform.
2. Open **Library** en maak onder apparaten een nieuw desktop/device-token aan. Het token wordt maar één keer getoond.
3. Download `modplatform-companion.exe` vanaf `/companion/download` en start het bestand.
4. Plak het device-token wanneer de client daarom vraagt. De client bewaart dit in `%APPDATA%\\modplatform\\companion.json` met normale gebruikersrechten.
5. Zet een mod in de queue met **Send to my PC**.
6. De companion controleert de queue elke vijf minuten. Gebruik `--once` voor een directe eenmalige controle.
7. Controleer in Library of het item `done` of `failed` is.

Er hoeft geen gamepad of mod-map ingevuld te worden. Als een game niet gevonden wordt, blijft het queue-item veilig op `failed` staan en wordt geen bestand ergens willekeurig neergezet.

## Ontwikkelen en testen

```powershell
cargo fmt --check
cargo check
cargo build --release
target\\release\\modplatform-companion.exe --once
```

Test eerst met een testaccount en een kleine directe mod-download. Controleer daarna dat:

1. een ongeldige token `401` oplevert;
2. een onjuiste SHA-256 geen bestand achterlaat;
3. een game zonder detecteerbare installatie als `failed` terugkomt;
4. een bestaande bestemming niet half overschreven wordt bij een onderbroken download;
5. het token na revocation niet meer werkt.

## Waarom de companion eerst verborgen leek

De route `/companion` bestond al, maar de downloadknop leverde alleen `modplatform-companion.mjs`. De pagina vroeg vervolgens Node.js en handmatige paden. Dat maakte de desktopfunctie praktisch onzichtbaar voor gebruikers die een normale Windows-app verwachtten. De nieuwe route moet de gecompileerde Rust-binary aanbieden; zolang er nog geen release-binary op de server staat, blijft de source-buildprocedure hierboven de betrouwbare fallback.
