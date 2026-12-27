# Germoglio: le app

- `telefono`: telefono e tablet, da Android 8. Il giardino intero, i minigiochi e l'Erbario.
- `orologio`: Galaxy Watch 4 e altri Wear OS 3.
- `pc`: Windows 10 e 11, con icona vicino all'orologio.
- `core`: logica pura con test, comune alle due app Android.

Le pagine sono quelle di `giochi-server`: Gradle e npm le copiano da lì, quindi serve il repository intero.

## Telefono e tablet

```bash
cd germoglio
./gradlew :core:test :telefono:assembleDebug
```

L'APK di prova usa la chiave di debug del repository, uguale per telefono e orologio: i due si parlano solo se la firma è la stessa.
Non si installa sopra a quello pubblicato, che ha un'altra firma: prima bisogna salvare una copia di sicurezza e disinstallare.
Con `FIRMA_FILE` (un archivio PKCS12 con la chiave `germoglio`) e `FIRMA_PASSWORD` nell'ambiente, `assembleRelease` firma con la propria chiave.

`prova/telefono.mjs` è la prova completa su emulatore: gira su GitHub, a mano, con il flusso `prove`.

Dentro l'app:

1. Passi: Profilo, "Conta i miei passi", poi in "Sposta" tocca "Trasferisci qui" sul Germoglio da far crescere.
2. Doni e scambi: "Sposta", poi "Scambi". Due telefoni con NFC si appoggiano retro contro retro; per gli amici lontani c'è il postino.
3. Avvisi e tempo vero: Profilo, "Avvisi e tempo fuori". Spenti finché non li accendi.
4. Chi ha un server Germoglio in casa lo trova nel profilo, in "Giardino di casa (facoltativo)".

## PC

```bash
cd germoglio/pc
npm ci
npm test
npm start
npm run prova          # prova completa con il server vero, in cartelle temporanee
npm run installatore   # crea dist/germoglio-pc-VERSIONE.exe
```

Dopo `npm run gioco` si possono lanciare le altre prove, tutte con la finestra vera e giardini finti in cartelle temporanee:

| Prova | Che cosa controlla |
|---|---|
| `prova/mondo.mjs` | Il giardino che scorre |
| `prova/cura.mjs` | I sei luoghi della cura |
| `prova/disponi.mjs` | Gli oggetti da spostare |
| `prova/tempo.mjs` | Tema, meteo e schermo che gira |
| `prova/copia.mjs` | La copia di sicurezza su un'app vuota |
| `prova/versioni.mjs` | Gli avvisi di versione nuova |
| `prova/fuori.mjs` | Il server facoltativo, in casa e fuori |
| `prova/impaginazione.mjs` | Ogni pagina su sei schermi: testi tagliati, tasti piccoli, cose che si coprono |
| `prova/catalogo.mjs` | Ogni disegno ingrandito, segnalando quelli scritti male |
| `prova/giochi.mjs` | Fotografa tutti i minigiochi |
| `prova/statuina.mjs CARTELLA` | Salva otto file 3MF da aprire con lo slicer |

Non vanno lanciate insieme a `npm test`, che riscrive la stessa cartella `gioco`.
Le immagini della pagina iniziale si rifanno con `:orologio:testDebugUnitTest`, `prova/giochi.mjs`, `prova/vetrina.mjs` e poi `npx electron prova/vetrina-composta.mjs`.

## Orologio

Porta con te un Germoglio del telefono, via Bluetooth, oppure del server facoltativo, via Wi-Fi.

- Conta passi, piani, minuti di cammino e, se l'orologio lo permette, le ore di sonno.
- Si accarezza toccandolo e si annaffia con la goccia. Lontano dal telefono tutto resta sul polso e si allinea al ritorno.
- L'umore cambia con i passi secondo la sua indole, anche senza rete.
- Quattro giochi, dai tre puntini e poi "Giochi": Rugiada, Apine, Salta la corda e Respiro.

```bash
cd germoglio
./gradlew :orologio:assembleDebug
./gradlew :orologio:testDebugUnitTest   # disegna le schermate senza orologio, in orologio/build/schermate
```

`core/src/test/resources/disegni/tutti.txt` contiene 60 disegni usciti da `giochi-server/comune/draw.js`: se quel file
cambia, si rifanno con `node germoglio/core/disegni.mjs` e il test dice se l'orologio li capisce.

Per installarlo, vedi la [pagina iniziale](../README.md#orologio-wear-os-3-o-successivo).
