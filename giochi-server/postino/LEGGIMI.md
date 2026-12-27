# Il postino

Fa incontrare due giardinieri: scambi con un codice di sei caratteri, amicizie, doni e scambi con il codice amico. È un piccolo
programma (Worker) su Cloudflare, piano gratuito. Il gioco e il tocco NFC funzionano senza.

## Cosa sa di chi gioca
- Codice amico, nome da giardiniere, elenco degli amici e i Germogli in viaggio (con età, passi del Germoglio e foto delle fasi).
- Nessuna email, nessuna password, nessuna posizione. La chiave segreta è conservata solo come impronta SHA-256.
- L'indirizzo IP resta in memoria pochi minuti, soltanto per fermare chi manda troppe richieste. Non viene scritto.
- I suggerimenti scritti dal profilo: testo, ora, versione del gioco e tipo di dispositivo, senza codice amico. Restano gli ultimi 200.
  Li legge solo chi firma con la chiave privata gemella di `LETTORE` (32 byte in base64; vuota, non li legge nessuno). Il server Germoglio scrive la sua chiave pubblica nel registro all'avvio.
  Se è impostata `EMAIL_A`, ogni suggerimento parte anche per email da `EMAIL_DA`, al massimo 30 al giorno. L'indirizzo va prima verificato in Cloudflare.
- Per uno scambio con il codice: i due nomi da giardiniere e i due Germogli, senza codice amico né altro che dica chi siete. Un codice mai
  usato sparisce dopo un giorno, uno scambio a metà dopo 14, uno concluso dopo 60 (serve a chi era senza rete nell'ultimo momento).
- Uno scambio finito e visto da tutti e due sparisce. Una proposta senza risposta si annulla dopo 14 giorni.

Chi amministra l'account Cloudflare può leggere questi dati: il collegamento è cifrato (https), la memoria no.

## Limiti
- Piano gratuito: 100.000 richieste al giorno per tutto l'account. Oltre, le richieste ricevono un errore fino al giorno dopo,
  senza addebiti. L'app chiede novità solo quando si apre, quando torna in primo piano e nella pagina Scambi;
  durante uno scambio con il codice, ogni 3 secondi finché la finestra è aperta.
- 90 richieste al minuto, 5 iscrizioni, 5 suggerimenti e 30 codici (aperti o provati) all'ora per ogni indirizzo; 2000 scambi con il codice aperti insieme; 60 amici e 20 proposte aperte per giardiniere.
- Chi perde il telefono senza una copia di sicurezza perde anche il codice amico: se ne fa uno nuovo.

## Provarlo sul PC
Serve Node.js 22 o più recente. Non serve un account.

```bash
cd giochi-server/postino
npm ci
npm run prova
```

`locale.js` è lo stesso postino senza Cloudflare: lo usano le prove delle app per PC e telefono.

## Dove vive
Acceso il 26 dicembre 2026 su `https://postino.loft3dgame.online/`: Worker `germoglio-postino`, un oggetto con memoria SQLite, indirizzo
personalizzato del dominio. L'indirizzo `workers.dev` è spento. `indirizzo.txt` contiene quello buono, con la barra finale: le app lo
ricevono quando si costruisce la versione.

Per averne uno proprio si cambiano nome, indirizzo e variabili in `wrangler.jsonc`, e poi:

```bash
cd giochi-server/postino
npx wrangler login      # apre il browser: si conferma lì
npm run pubblica
node prova.mjs https://INDIRIZZO_DEL_POSTINO/   # lascia due giardinieri di prova
```

Appena creato, per qualche decina di secondi può rispondere `error code: 1101`: la memoria non è ancora pronta.
Il postino importa `comune/feste-nomi.js` e non i disegni delle feste, così resta di 13 KB.

## Spegnerlo
`npx wrangler delete` cancella programma e dati. I giardini sui telefoni non cambiano: si perdono solo amicizie e proposte aperte.
