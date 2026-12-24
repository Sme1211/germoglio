# Germoglio

Un giardino che vive sul telefono, sul tablet, sull'orologio e sul PC. Pianti un seme, nasce un Germoglio diverso da tutti gli altri, lo curi e lo porti con te.

![Il giardino a Natale](immagini/giardino.jpg)

[**Scarica l'ultima versione**](https://github.com/Sme1211/germoglio/releases/latest)

Qui ci sono solo i programmi pronti, le novità e le istruzioni. Il codice non è pubblicato.

## Cosa c'è dentro

- Germogli con un DNA proprio: aspetto, carattere e gusti cambiano da uno all'altro, e passano ai figli.
- Un giardino largo che segue il sole, la stagione e il tempo, con orto, stagno, nido, radura, serra e mercatino.
- Tema chiaro, scuro o automatico.
- 31 minigiochi, anche di relax. La rugiada si guadagna giocando: non si compra niente con soldi veri.
- Sedici feste con i loro addobbi, compleanno compreso; dodici regalano un seme rarissimo, diverso ogni anno.
- Per chi ha compiuto 18 anni, e solo se lo accende: una squadra di assistenti con agenda, timer, sveglie, calendario e casa.

| | |
|---|---|
| ![Il giardino sul telefono](immagini/telefono.jpg) | ![Un minigioco](immagini/gioco.jpg) |

## Installare

### Telefono e tablet (Android 8 o successivo)

1. Apri la [pagina dell'ultima versione](https://github.com/Sme1211/germoglio/releases/latest) dal telefono e scarica `germoglio-telefono-….apk`.
2. Apri il file. Android chiede di consentire l'installazione da quella fonte: consenti, poi torna indietro.
3. Tocca Installa. Alla prima apertura scrivi nome, età e giorno del compleanno.

### Orologio (Wear OS 3 o successivo)

L'orologio non apre gli APK da solo: serve un PC con gli [strumenti di piattaforma di Android](https://developer.android.com/tools/releases/platform-tools), sulla stessa rete.

1. Sull'orologio: Impostazioni, Informazioni sull'orologio, Informazioni sul software, e tocca più volte "Versione software" finché compaiono le Opzioni sviluppatore.
2. In Opzioni sviluppatore accendi Debug ADB e Debug wireless, poi tocca "Associa nuovo dispositivo": mostra indirizzo, porta e codice.
3. Sul PC, nella cartella degli strumenti (la porta per collegarsi è diversa da quella per associare):

```
adb pair INDIRIZZO:PORTA_ASSOCIAZIONE
adb connect INDIRIZZO:PORTA
adb -s INDIRIZZO:PORTA install -r germoglio-orologio-….apk
```

4. Apri Germoglio sul telefono almeno una volta, poi sull'orologio tocca "Dal telefono".
5. Alla fine spegni il Debug wireless.

I nomi delle voci possono cambiare da un orologio all'altro.

### PC (Windows 10 o 11)

1. Scarica `germoglio-pc-….exe` dalla [pagina dell'ultima versione](https://github.com/Sme1211/germoglio/releases/latest) e aprilo.
2. Il programma non è firmato: se compare "PC protetto da Windows", tocca "Ulteriori informazioni" e poi "Esegui comunque". Fallo solo se l'hai preso da questa pagina.
3. Non servono diritti di amministratore. Chiudendo la finestra Germoglio resta accanto all'orologio di Windows: tasto destro per uscire.

## Aggiornare

Germoglio avvisa quando esce una versione nuova. Su telefono e tablet si scarica e si installa dall'avviso; per orologio e PC si prende il file da qui. Si installa sopra a quella vecchia, senza disinstallare: giardino e profilo restano.

## Dati e rete

- Il giardino, il nome e la data del compleanno restano sul dispositivo. Non c'è nessun account, nessuna pubblicità e nessuna statistica.
- Per sapere se c'è una versione nuova, l'app legge un file da questa pagina, al massimo qualche volta al giorno. Non manda niente di tuo.
- Il tempo vero, se scegli un paese, viene da [Open-Meteo](https://open-meteo.com/).
- Gli assistenti sono spenti. Se li accendi con una tua chiave di Gemini, le domande che fai vanno a Google.
- Gli aggiornamenti non toccano i dati. Salva ogni tanto una copia di sicurezza dal profilo: disinstallando l'app si perde tutto. La copia contiene giardino, agenda, appunti, sveglie e prezzi, ma non le chiavi di Gemini e di Home Assistant.

Un gioco Loft 3D Game.
