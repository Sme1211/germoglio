# Germoglio: documento di progetto

Regole del gioco, decisioni prese e stato delle prove. Le voci segnate "deciso" non si cambiano senza un buon motivo.

## 1. Nomi (deciso)
- 1-a. Il singolo esserino è un **germoglio**, la specie sono i **Germogli**, il catalogo è l'**Erbario**.
- 1-b. Germoglio è un gioco e basta (deciso il 27 dicembre 2026): giardino, creature, minigiochi.

## 2. Principi (deciso)
- 2-a. Mai brutti, mai morti, mai punizioni: con poca cura cambia solo l'aspetto, sempre carino.
- 2-b. Ogni Germoglio sta in un solo posto alla volta: il giardino, o un dispositivo che lo porta con sé.
- 2-c. Personaggi originali: nessuna copia di giochi esistenti.

## 3. DNA e crescita (regole in `comune/`, valori da provare)
- 3-a. Otto geni doppi (uno si vede, uno resta nascosto), dieci misure continue, quattordici mutazioni (1 su 500).
  Varianti: 25 corpi, 36 motivi, 64 colori (16 tinte in 4 toni), 30 occhi, 23 bocche, 46 ciuffi, 19 piedi, 12 caratteri.
  Disegni in `parts.js` e `face.js`, nomi in `names.js`: le varianti nuove si aggiungono solo in fondo agli elenchi.
- 3-a-bis. Sesso (deciso): ricavato dal seme, si vede già dal seme (fiocco o sopracciglia di foglia). Quattordici segni
  particolari per le femmine e quattordici per i maschi, sfumature diverse, parole concordate.
- 3-a-ter. Eredità (deciso): i figli prendono una copia di ogni gene da ciascun genitore; genitori scelti o a caso,
  sempre **un maschio e una femmina** (`canCross`), adulti e nel giardino. Si fa da "Pianta un seme", "Da due genitori"; il figlio conta nel tetto dei tre in crescita.
  La pagina Info dice da chi arriva ogni parte (`heritage`) e se nel genitore era nascosta.
- 3-a-quater. Indole (deciso, `comune/nature.js`): altri 13 geni doppi (25 orecchie, 25 code, 16 guance, 20 braccia con la loro mano, gusti per
  pioggia, sole, vento, neve e temporali, ritmo della giornata, cosa preferita, fissazione, modo di dire) e 10 tratti
  (temperatura ideale, fiato, coccole, sete, compagnia, sonno, pazienza, allegria, parlantina). I figli la ereditano.
- 3-a-quinquies. Accessori in più stili (`stylesOf`): ogni Germoglio ha i suoi per sempre, ricavati dal seme.
- 3-a-sexies. Tabula rasa (deciso il 22 dicembre 2026): DNA versione 2, nessuna compatibilità con il primo. Al primo avvio
  il giardino riparte vuoto, gli abbinamenti restano, il vecchio salvataggio va in `germoglio-v1.json`.
- 3-b. Quattro fasi: seme, germoglio, arbusto, adulto. Con giornate normali si cambia verso il giorno 3, 14 e 45 (allungate
  su richiesta). Senza passi dall'orologio circa il doppio.
- 3-c. Sei tendenze (energia, altitudine, luna, calma, compagnia, casa) portano a 22 forme adulte.
- 3-d. I passi si confrontano con la media personale degli ultimi 14 giorni.
- 3-e. Aspetti del momento: Morbidone, Bonsai, Fogliasecca, Dormiglione, Spettinato.

- 3-f. Umore (deciso, `comune/mood.js`): sedici umori con espressione e frasi, scelti da indole, meteo, passi, sonno,
  coccole, compagnia e ora. Cambia faccia e frasi, **mai la crescita**. I gusti si scoprono vivendo ed entrano nell'Erbario.
- 3-g. Cielo (deciso, `comune/sky.js`): il giardino ha il tempo del paese scelto, più una sorpresa di stagione in media venti minuti
  ogni due ore (la neve solo se fa davvero freddo). Senza un paese scelto ha un tempo suo, di stagione.

- 3-h. Tetto agli extra (deciso): al massimo 3 da piccoli e 4 da adulti, contando orecchie, coda, dettaglio di
  maschio o femmina, ricordi della crescita e accessorio per il meteo. Armonioso porta solo una corona di sei colori.
- 3-i. Accessori per il meteo (deciso): ombrello con pioggia e temporale, berretto o sciarpa con il freddo, sciarpa con
  il vento, ventaglio con il caldo, occhiali con il sole. Nessuno è obbligato: decide l'indole (chi adora la pioggia si bagna), con un capriccio che cambia ogni tre ore. Prendono il posto di ciò che sta in mano, in testa o sul viso; finito il momento torna tutto come prima.

## 4. Erbario (deciso)
Per ogni Germoglio: foto di ogni fase, data del seme, date dei cambi di fase, statistiche che hanno
influito sulla crescita, tempo passato a camminare insieme, passi totali, genitori.
"Info" (deciso): chi l'ha creato e quando, origine, carattere, temperamento, gusti, tratti e ciò che ha di raro
(mutazione, misure da un seme su 50, aspetti buffi, parti mostrate per primo). Dai figli si apre la scheda dei genitori toccandone il nome.
"Dettagli" (deciso, `comune/details.js`) mostra ogni parte ingrandita con il suo nome, i ricordi e l'armadio degli accessori.
Le parti non ancora cresciute restano una sorpresa.
"Collezione" (deciso, `comune/collection.js`) elenca tutte le parti che esistono: a colori quelle mostrate almeno una volta da un
Germoglio del giardino, sagoma appena visibile e sfocata con "?????" le altre. Quello che si sblocca resta per sempre (`GET /api/collezione`). Il catalogo di tutto è `web/anteprima.html`.

## 5. Minigiochi
- 5-a. Trentaquattro, con lo stesso codice nel browser e nelle app, in tre gruppi. I primi dieci: Lucciole, Pozzanghere, Aquilone, Soffione, Annaffia, Bruchi,
  Campanelle, Gara di lumache e, tra i calmi, Respiro e Ninna nanna. Regole in `comune/games.js`, partite in `web/giochi*.js`.
  Altri undici con le meccaniche dei passatempi classici, disegni e nomi nostri (`web/giochi-arcade.js`): Merenda, Su per i rami,
  Carriola, Ninfee, Rigori, Torre fiorita e, di testa, Tre in fila, Bolle, Coppie, Dov'è finito? e Tris.
  Altri quattro (`web/giochi-nuovi.js`): Bruco goloso, Palleggi, Talpe birichine e Fioritura.
  Gli ultimi tre (`web/giochi-prato.js`): Pesca allo stagno, Minigolf (dodici buche, se ne giocano nove, a volte allo specchio) e Nascondino.
- 5-a-bis. Relax (`web/giochi-relax.js`, `web/giochi-calmi.js`, suoni in `web/suoni.js`): Foglie sul fiume (meditazione guidata a parole
  nostre), Giardino zen, Suoni del giardino, Cerchi nell'acqua, Sassi in equilibrio, Mandala, Respiro (4-6, 4-4-4-4, 4-7-8) e Ninna nanna con
  otto canzoni: sette melodie libere da diritti e una nostra. Fiume, zen, suoni e cerchi durano da 2 a 20 minuti, a scelta; non si perde mai e lo schermo
  resta acceso. Suoni e musica nascono dal codice: nessun file audio. Non sono strumenti medici e il gioco non lo lascia intendere.
- 5-a-ter. Ogni partita ha Pausa (anche con Indietro, o quando l'app va dietro), tre secondi per ripartire e il record sempre in vista.
- 5-b. Gioca il Germoglio scelto. Tre partite al giorno lo fanno crescere, le altre valgono per il record, che è uno per tutto il giardino.
- 5-c. Sull'orologio, quattro giochi scritti per lo schermo tondo: Rugiada (polso inclinato, o dito tenuto sullo schermo),
  Apine (dito o bordo che gira), Salta la corda (un tocco) e Respiro (tenere premuto, guidati dalla vibrazione). Le regole sono in
  `germoglio/core` (`Games.kt`). Respiro ha lo stesso record degli altri schermi, gli altri tre ne hanno uno loro.
  Gioca il compagno che hai con te; fuori casa le partite restano in coda sul polso e tornano con la loro ora.

## 6. Trasferimenti e scambi (deciso il 22 dicembre 2026)
- Ogni dispositivo ospita un Germoglio alla volta: trasferirne un altro rimanda il primo nel giardino. Menu "Trasferimenti".
- Su telefono e tablet acqua e carezze valgono per tutti quelli nel giardino, i giochi solo per quello trasferito.
  Dal PC e dal browser si gioca con tutti quelli nel giardino.
- L'orologio non mostra il giardino: alla prima connessione si sceglie chi adottare o si pianta un seme nuovo.
- Trascurarlo cambia solo umore, aspetto e velocità di crescita: niente malattie, niente morte.
- Doni e scambi (deciso il 22 dicembre 2026): tutte le fasi, semi compresi. Il Germoglio parte con età, passi, foto delle fasi e nome di
  chi l'ha creato; a chi dona resta la pagina nell'Erbario, con "Donato a NOME". Un Germoglio sta sempre in un giardino solo.
- Con un codice (deciso il 27 dicembre 2026, la strada consigliata): chi offre riceve sei caratteri, l'altro li scrive. Stessi fogli e stesse regole del tocco
  (`comune/scambi.js`), ma passano da una stanza del postino. Il postino fa da arbitro: conferma solo chi ha visto l'ultimo foglio dell'altro, e dopo il primo sì nessuno può
  annullare. Il giardino cambia solo dopo la conferma, quindi un Germoglio non si duplica né si perde, anche senza rete a metà. Codice valido un giorno, scambio a metà 14 giorni.
- Con un tocco: due telefoni con NFC, senza Internet. Uno fa la tessera e l'altro la legge (`germoglio/core`, `Tap.kt`), regole in `comune/scambi.js`.
  Chi dona consegna per primo: se i telefoni si staccano sull'ultima risposta, il Germoglio resta "in viaggio" e basta un altro tocco.
  Non può nascerne una copia; può restare in attesa se l'altro telefono non torna più.
- Da lontano: codice amico e postino (`postino/`, guida in `postino/LEGGIMI.md`), un Worker di Cloudflare gratuito,
  acceso dal 26/12/2026. Se `postino/indirizzo.txt` è vuoto, le app dicono che il postino non è ancora acceso.
- Suggerimenti: dal profilo al postino, senza nome né codice amico; ne restano gli ultimi 200, cinque all'ora per indirizzo.
  Il server di chi fa il gioco (`src/idee.js`) li legge ogni 15 minuti firmando con la sua chiave Ed25519, nata lì;
  il postino conosce solo quella pubblica (`LETTORE`). Li vede il primo profilo, dal profilo. L'email parte dal postino, se c'è `EMAIL_A`.
- Limite: chi riapre una vecchia copia di sicurezza dopo un dono si ritrova anche quel Germoglio. Senza un server unico non si può impedire.

## 7. Cura a tema giardino (regole in `comune/cura.js`)
- Orto (mangiare), Stagno (lavarsi strofinando), Nido con le lucciole (dormire), Radura (giocare), Serra (tisane), Mercatino della lumaca.
- Bisogni: Linfa, Freschezza, Riposo, Allegria, da 0 a 100. Calano in ore, mai sotto 10; la notte (22-7) il riposo risale da solo.
  Trascurare cambia solo umore e aspetto, mai la crescita (deciso).
- Rugiada: 12 gocce per una partita normale, da 3 a 30. Nessun acquisto con soldi veri.
- Sei posti nell'orto, dieci verdure da mezz'ora a sedici ore; annaffiate crescono in tre quarti del tempo. Ogni Germoglio adora un piatto
  e uno non lo sopporta: si scopre assaggiando.
- Dodici arredi: si mettono, si ripongono e si trascinano dove si vuole (`web/disponi.js`, posti in `cura.posti`). Ognuno ha un posto di partenza; la mongolfiera resta in cielo.
- Finestra morbida (`web/finestra.js`): l'oggetto o l'addobbo che copre un Germoglio si vela solo in quel punto. Chi passeggia evita di fermarsi dietro.
- Il gioco Merenda dà linfa: 4 punti più uno ogni tre bocconi, al massimo 45. Gli altri giochi no.

## 8. Ad app chiusa (telefono e tablet)
- Non resta acceso niente. Ogni volta che il giardino cambia, la pagina calcola che cosa succederà e lo consegna ad Android, che lo mostra all'ora giusta.
- Gli avvisi sono spenti finché chi gioca non li accende (deciso il 27 dicembre 2026): sul telefono da Profilo, "Avvisi e tempo fuori"; sul PC dal menu dell'icona.
- I Germogli chiamano (`comune/richiami.js`) per fame, sete, sonno, bagno, noia, compagnia e paura del temporale. Regole: dalle 8 alle 22, quattro volte al giorno al massimo,
  due ore di silenzio dopo una visita, una notifica alla volta. Chi non passa viene chiamato sempre meno, e dopo una settimana più.
  Non è mai una punizione: chi non risponde trova lo stesso giardino. Dalla notifica si cura con un tasto.
- Tempo fuori: Open-Meteo, senza chiave. Escono solo il nome cercato e le coordinate del posto scelto, arrotondate a un decimo di grado. Mai la posizione del telefono.

## 9. Stampa 3D (regole in `comune/statuina.js`)
- Dall'Erbario, pagina del Germoglio, "Stampa 3D": portachiavi, medaglia o statuina. Esce un file 3MF in cui ogni colore è una parte.
- Medaglia: base di un colore e tre strati a colori sopra, per sprecare poco filamento nei cambi.
- Statuina: due metà con il retro piatto, senza supporti, con due fori per perni di filamento da 1,75 mm e un piedistallo.
- Verificato: otto file risultano chiusi per OrcaSlicer e tre sono stati affettati con Anycubic Slicer Next.
  **Non ancora stampati**: tolleranze di perni e piedistallo da provare.

## 10. Il gioco basta a sé (deciso il 22 dicembre 2026)
- Telefono, tablet e PC funzionano senza server: basta un nome da giardiniere.
- Il server è una scelta in più, chiusa nel profilo, per chi vuole lo stesso giardino su più schermi.
- L'orologio parla con il telefono via Bluetooth (Data Layer di Google), senza server.

## 11. Grafica e giardino largo
- Il giardino è più largo dello schermo: si scorre con il dito, la rotella o le frecce (`web/mondo.js`). I piani lontani si muovono meno di quelli vicini.
  La striscia in alto mostra dove si è e dove sono i Germogli.
- Paesaggio (`web/paesaggio.js`): dipinto dall'app una volta per ora, stagione e tempo, poi solo spostato. Le montagne sono un rilievo calcolato, non un disegno.
  Nei giochi di corsa è un anello che si richiude da solo.
- Luce (`comune/luce.js`): prende i disegni a tinte piatte e aggiunge volume, ombre e colore dell'ora. Vale per Germogli, arredi e oggetti.
  L'orologio e la stampa 3D restano a tinte piatte: schermo piccolo e meno lavoro da una parte, colori netti per i filamenti dall'altra.
- Materiali (`web/materia.js`): legno, foglie, petali, stoffa, pietra e paglia, usati da tutti gli altri disegni. Sono disegni fatti con regole, senza immagini scaricate.
- Minigiochi: copertine in `web/giochi-icone.js`, oggetti in `web/figure.js`. Ogni oggetto si dipinge una volta alla misura dello schermo e poi si copia. Regole e misure di gioco non sono cambiate.
- Misurato al PC con il processore rallentato di quattro volte: 60 fotogrammi al secondo in sei giochi, formato telefono e tablet. **Da rivedere su un telefono vero.**

## 12. Feste e serra dei semi (deciso il 23 dicembre 2026)
- Calendario (`comune/feste.js`): Natale 20 dicembre - 6 gennaio, Capodanno 31 dicembre - 2 gennaio, Epifania 4 - 6 gennaio, San Valentino 12 - 15 febbraio,
  Carnevale da giovedì a martedì grasso, papà 17 - 20 marzo, Pasqua dalle Palme al martedì dopo, mamma dal venerdì al lunedì, Ferragosto 10 - 17 agosto,
  Halloween 28 ottobre - 1 novembre, Immacolata 6 - 9 dicembre, compleanno due giorni prima e due dopo. Solo addobbi, senza seme: 25 aprile, 1 maggio, 2 giugno, Ognissanti.
- Semi rarissimi (`comune/feste-semi.js`): sei per festa, uno all'anno per giardino, senza doppioni finché non si hanno tutti. Il segno sta nel DNA come `natale:2`,
  non passa ai figli e viaggia negli scambi. Dodici feste, 72 semi (gli ultimi 36 in `feste-semi-anno.js`, i pezzi comuni in `feste-pezzi.js`).
- Addobbi (`web/feste-disegni.js`, messi al loro posto da `web/feste.js`): più fitti ma non chiassosi. Capodanno ed Epifania cadono dentro il Natale e aggiungono le loro cose alle sue.
  Lucine, fiamme e stella restano accese anche di notte (`accesi`).
- Serra (`comune/serra.js`): dieci vasi per semi selvatici, incroci e semi nati da soli. I regali non occupano posto e non scadono.
  Il primo seme dei genitori arriva appena ci sono una femmina e un maschio adulti, poi uno ogni due mesi; a serra piena quel giro si salta.
- Telefono e server fanno nascere gli stessi semi da soli, perché tutto parte da un numero del giardino (`serra.sale`). Ogni seme ha una chiave (`natale-2026`):
  piantarlo due volte non si può, e un telefono rimasto fuori casa manda anche il DNA di quello che ha piantato.
- Altri addobbi: `web/feste-disegni-anno.js`; i mattoni comuni stanno in `web/feste-mattoni.js`. Il 1 novembre si vede Ognissanti, ma il seme di Halloween arriva ancora.

## 13. Primo avvio e compleanno (deciso il 27 dicembre 2026)
- Alla prima apertura si chiede solo il nome. Giorno e mese del compleanno sono facoltativi (`web/nascita.js`, regole in `comune/compleanno.js`); l'anno e l'età non si chiedono.
  Restano sul dispositivo e, per chi lo usa, sul server di casa, che li manda solo al loro proprietario.
- Compleanno: addobbi due giorni prima e due dopo, fuochi a ogni apertura il giorno stesso, un seme rarissimo per persona e per anno.

## 14. Tema, sole e tempo (deciso il 23 dicembre 2026)
- Tema (`web/tema.js`): chiaro, scuro o automatico; di partenza automatico, cioè chiaro dall'alba al tramonto. La stagione non si sceglie, cambia da sola. L'orologio resta scuro.
  Il tema chiaro scambia i ruoli dei colori nelle variabili di `giardino.css`: chi aggiunge un colore usa quelle, non un numero. Ogni coppia testo e fondo sta sopra 4,5 a 1 (lo controlla `prova/tempo.mjs`).
- Sole (`comune/sole.js`): alba e tramonto calcolati per il giorno e per il posto scelto per il tempo; senza posto, latitudine 42,5 e meridiano del fuso orario. Decide la luce del giardino, il tema e il buio per stelle e lucciole.
  L'ora di dormire dei Germogli resta fissa, dalle 22 alle 7.
- Tempo (`web/meteo.js`, disegni in `web/meteo-disegni.js`): pioggia e neve sono due strati interi che scivolano di un riquadro e ricominciano, più pochi pezzi vicini. Pioggia a quindici scatti al secondo, neve a dodici, tutti negli stessi istanti: ogni scatto fa ricomporre lo schermo.
- Luoghi: il tempo si vede anche lì; al nido e in serra passa dietro. D'inverno in orto e radura non ci sono fiori.
- Minigiochi: il paesaggio segue stagione e tempo, e la pioggia o la neve cadono dietro al gioco, mai davanti. L'ora resta quella di ogni gioco. Le regole non cambiano.

## 15. Copia di sicurezza
- Contiene giardino, cose fatte e non ancora consegnate, scambi, scelte, luogo del tempo e indirizzo del server. Dentro c'è la chiave del codice amico, mai quelle del server.
- Riaprendola, il giardino prende il posto di quello che c'è. Le copie vecchie si aprono ancora. Prova: `prova/copia.mjs`.
- Niente copia nell'account Google (deciso il 24 dicembre 2026): Google non garantisce il ripristino per gli APK installati a mano.

## 16. Stato delle prove
- Provati con test automatici: DNA, incroci, crescita, disegni, cura, feste, scambi, server, salvataggi.
- App per PC provata con la finestra vera su Windows 11: giardino, luoghi, minigiochi, copia di sicurezza, impaginazione su sei schermi. Non è firmata: Windows mostra l'avviso SmartScreen.
- App per telefono e tablet: provata su emulatore Android nelle versioni precedenti; fluidità, batteria e avvisi vanno verificati su più apparecchi.
- Orologio: compilato, e le schermate sono disegnate dai test. **Passi, piani, sonno, batteria e Bluetooth non sono ancora provati su un orologio vero.**
- Tocco NFC: il passaggio dei fogli è provato con test, tagli in ogni punto compresi. **Tra due telefoni veri è stato provato una volta e non ha funzionato**; la causa non è ancora trovata.
- Postino: iscrizione, amicizia, dono e scambio provati da Internet con `prova.mjs`, non ancora da due telefoni.
- Scambio con il codice: provato tra due app sul PC (`prova/scambi.mjs`), nel motore di Cloudflare in locale e con cento scambi interrotti a caso. **Non ancora tra due telefoni.**
- Giochi: i 27 con punteggio simulati con giocatori finti di tre livelli (`test/robot.js`); i 7 di relax solo guardati nelle foto. È un modello, non persone vere.

## 17. Viaggi, desideri e traguardi (deciso il 27 dicembre 2026)
- Viaggi (`comune/viaggi.js`, storie in `comune/viaggi-storie.js`): solo adulti, al massimo due via insieme. Prato lungo 1 ora, Bosco fitto 3, Lago basso 5 (dopo 3 viaggi),
  Vetta 8 (dopo 8 viaggi). Chi ha fiato fa prima, i pigri si fermano. Richiamarli si può sempre, ma lo zaino avrà solo rugiada.
- Quello che troveranno è deciso alla partenza da un numero (`sorte`): telefono e server trovano le stesse cose, e riaprire il gioco non le cambia. Carattere, gusti e merenda contano.
- Ventiquattro ricordi, sei per posto; quelli che mancano escono più spesso, i doppioni valgono 4, 9 o 25 gocce. Il diario tiene le ultime 40 storie.
- Desideri (`comune/desideri.js`): tre al giorno in tutto il giardino, uguali su ogni schermo perché nascono da `serra.sale` e dalla data. Da 8 a 24 gocce, 10 in più se si esaudiscono tutti e tre.
- Traguardi: sedici, quattro livelli, 10, 25, 50 e 90 gocce. Si contano dal giardino com'è, quindi valgono anche per chi gioca da prima.
- Pagina `web/viaggi.js`, disegni `web/viaggi-disegni.js`, prova `prova/viaggi.mjs`.

### Ospiti (regole in `comune/ospiti.js`)

- Dodici animali, uno alla volta, per turni di due ore. Contano gli oggetti nel prato, i mesi, le ore e il tempo che fa. Chi non si è mai visto ha la precedenza.
- Chi passa è deciso da giorno, turno e `ospiti.sale`: riaprire il gioco non cambia l'ospite. Dopo il saluto resta fino alla fine del turno.
- Un saluto per visita: 20 gocce la prima volta, poi poche gocce o un seme. Alla terza visita un accessorio, uno diverso per ogni ospite.
- A gioco chiuso restano le impronte dell'ultima giornata. Chi vuole un tempo preciso non ne lascia, perché il tempo di allora non si sa.

### Guardaroba (regole in `comune/guardaroba.js`, disegni in `comune/abiti.js`)

- Ventiquattro accessori in cinque posti: testa, viso, collo, mano, schiena. Otto si comprano, quattro si trovano in viaggio (uno per posto), dodici li regalano gli ospiti.
- Se ne porta uno alla volta e prende il posto di quello per il meteo: il tetto di cose addosso non cambia. Di ognuno ce n'è uno solo.
- Tre scelte per ogni Germoglio: un accessorio, niente, oppure "sceglie da sé". In quel caso segue il tempo e ogni tanto pesca dall'armadio.
- Chi viene donato parte senza accessorio: resta nel giardino.

### Vivaio (regole in `comune/vivaio.js`, pagina `web/vivaio.js`, prova `prova/vivaio.mjs`)

- Tre vicini al massimo, uno nuovo ogni otto ore. Chiedono parti che una coppia del giardino può davvero dare, in vista o nascoste: la richiesta nasce possibile e una facile c'è sempre.
- Una parte all'inizio, due dopo due vicini contenti, tre dopo otto. Valgono 40, 80 e 140 gocce. Nessuna scadenza; un vicino al giorno si può cambiare, sempre se la richiesta è diventata impossibile.
- Vale solo chi nasce da due adulti del giardino dopo la richiesta e ha già messo il primo germoglio. Il cucciolo non si perde mai.
- Vassoio: sei semi degli stessi genitori, il primo del giorno gratis, poi 12 gocce. Si vede solo quello che i vicini cercano. Uno va nella serra, gli altri no.
- Ogni cinque vicini un seme raro; se la serra è piena aspetta.

### Torneo (regole in `comune/torneo.js`, riquadro `web/torneo.js`)

- Da lunedì a domenica, tre giochi non di relax. Punti in percentuale di una partita normale, tetto 200 per gioco.
- Sette rivali inventati, e la pagina lo dice. I loro punti nascono da un numero del giardino e crescono durante la settimana.
- Premi 90, 65 e 45 gocce con coppa, 25 a chi ha giocato. Arrivano da soli al cambio di settimana, anche senza aprire il gioco quel giorno.

## 18. Server facoltativo (in via di ritiro)

- Deciso il 28 dicembre 2026: il gioco gira solo sui dispositivi. L'app non propone più il server; chi lo usava porta tutto sul dispositivo con "Porta tutto qui" (`trasloca` in `app/casa.js`).
  Finché il giardino sta su un server più vecchio, viaggi, ospiti e guardaroba aspettano il trasloco.
- Node.js 20 o successivo, senza dipendenze. Si installa su Debian 13 con `deploy/installa.sh`. Dati in `/var/lib/germoglio`, con copia precedente e 14 copie giornaliere.
- Anche solo per guardare serve un dispositivo riconosciuto: a chi non lo è il server risponde solo alla pagina per entrare, a `/api/abbina` e a `/api/entra`.
  Uno schermo tolto dal profilo smette subito di ricevere. Il server parla in HTTP e sta in rete locale: non va esposto così com'è a Internet.
- Profili (`src/profili.js`): nickname unico e password di almeno 8 caratteri, salvata solo come impronta scrypt. Il primo profilo nasce con il codice di
  `germoglio-codice`, valido 10 minuti e una volta sola. Poi telefoni e PC entrano con nickname e password, l'orologio e i nuovi giocatori con un codice creato dal profilo.
  Cinque password sbagliate fermano quel profilo dieci minuti. In casa si viaggia in HTTP: usare una password che non serva altrove.
- Passi e sonno sono di ogni persona; giardino, Collezione e tetto dei tre semi sono comuni. Tutti possono curare tutti.
- Da fuori casa: un tunnel di Cloudflare con davanti Cloudflare Access. Le app passano con un token di servizio (comando `germoglio-fuori`: rifiuta un indirizzo che
  risponde anche senza chiave), consegnato solo ad app già riconosciute e tenuto cifrato nella parte nativa. Ogni risposta del server porta `x-germoglio`, un nome a caso
  sempre uguale: prima di mandare il proprio token l'app guarda chi risponde, e se non è lui passa da fuori. La prima volta ci si collega sempre da casa.
- I token dei dispositivi si salvano solo come impronta SHA-256. I dispositivi mandano i totali del giorno, non le aggiunte: rimandarli non raddoppia i passi.
- Ritorno a casa: ogni azione fatta fuori ha un numero e la sua ora. `/api/ritorno` le rivive in ordine, salta quelle già ricevute e risponde con la copia del giardino
  (senza password, token e passi degli altri). Se due persone hanno fatto cose incompatibili, vale chi arriva prima e l'app dice cosa è stato saltato.
- Fino a 3 Germogli non adulti insieme; ogni dispositivo ne porta uno solo.

| Metodo | Percorso | Cosa fa |
|---|---|---|
| GET | `/api/stato`, `/api/eventi` | Stato attuale; aggiornamenti in diretta |
| POST | `/api/abbina` | `{codice, nome, tipo}`, con `{nickname, password}` crea un profilo; restituisce il token |
| POST | `/api/entra` | `{nickname, password, nome, tipo}` restituisce il token |
| POST | `/api/profilo` | `{nickname, password}` per un dispositivo abbinato senza profilo |
| GET | `/api/io` | Il profilo e i suoi dispositivi |
| POST | `/api/nascita` | Giorno e mese del compleanno |
| POST | `/api/codice` | Codice per l'orologio o per un nuovo giocatore |
| POST | `/api/dispositivi/ID/togli` | Toglie un proprio dispositivo |
| GET | `/api/collezione` | Le parti scoperte |
| POST | `/api/semi` | `{nome}` pianta un seme |
| POST | `/api/incroci` | `{nome, madre, padre}`: ID dei genitori, vuoto per scegliere a caso |
| POST | `/api/serra` | Semi della serra |
| POST | `/api/germogli/ID/cura` | `{tipo: acqua o carezza}` |
| POST | `/api/cura` | `{k: semina, irriga, raccogli, compra, arredo, cibo, bagno, nanna o tisana, ...}` |
| POST | `/api/germogli/ID/gioco` | `{gioco, punti}` |
| POST | `/api/germogli/ID/nome` | `{nome}` |
| POST | `/api/germogli/ID/luogo` | `{dove: giardino o con-me}` |
| POST | `/api/passi` | `{giorni: [{date, steps, floors, nightSteps, walkMinutes, acqua, carezza, sleepMinutes}]}` |
| GET | `/api/germogli/ID/disegno?umore=X&addosso=Y&sonno=0` | Disegno SVG |
| GET | `/api/germogli/ID/fuori` | Frasi e reazioni per l'orologio senza rete |
| GET | `/api/fuori` | La strada da fuori casa, solo per le app |
| POST | `/api/idee` | Suggerimenti ricevuti, solo per il primo profilo |
| POST | `/api/ritorno` | `{azioni, viste, revisione, senzaCopia}`: azioni fatte fuori casa, risponde con la copia del giardino |

## 19. App per telefono e tablet
- Un guscio Android con dentro le stesse pagine del giardino: disegni, frasi e regole sono uno solo per tutti gli schermi.
  Cambia un file: `app/casa.js`, che tiene il giardino nel telefono, prende il posto di `web/casa.js`, che parla con il server.
- Fuori casa funziona tutto, tranne ciò che riguarda i profili (entrare, creare codici, togliere dispositivi).
- Il server non serve: chi vuole può entrare dopo nel giardino di casa, e i Germogli nati nel telefono si uniscono agli altri.
- Il token resta nella parte Android, la pagina non lo vede. In chiaro (http) l'app parla solo con indirizzi di casa.
  Limite noto: su un'altra rete che usa lo stesso indirizzo, l'app proverebbe a parlare con il dispositivo che trova lì.

## 20. Versioni nuove
- Un rilascio per versione, con etichetta `v1.0.0`: APK di telefono e orologio, programma per PC e `aggiornamenti.json`.
- Le app leggono `releases/latest/download/aggiornamenti.json` e basta: il telefono una volta al giorno anche da chiuso (`UpdateJob.kt`), il PC ogni dodici ore.
  Una notifica sola per versione. Aprendo il giardino compare la pagina con le novità, poi di nuovo dopo tre giorni; intanto resta il segno sul Profilo.
- Telefono e tablet: "Scarica e installa" prende l'APK, ne controlla l'impronta SHA-256 e lo passa ad Android, che chiede conferma e accetta solo la stessa firma.
  PC e orologio: si apre la pagina e si installa a mano.
- **Niente pagine sciolte scaricate in silenzio**: non sarebbero firmate da nessuno. Chi rubasse l'accesso a GitHub potrebbe mettere un file, ma non un APK che Android accetti
  sopra a questo. Il programma per PC invece non è firmato: lì la garanzia è solo l'accesso a GitHub.
- La chiave di firma sta fuori dal repository, e nel codice non va mai scritto niente della casa di chi lo sviluppa. Una parte la controlla `test/app.test.js`.
- A ogni versione: voce nuova in `web/novita.js`, `versionCode` e `versionName` nei due `build.gradle.kts`, `version` in `pc/package.json`,
  `telefono/novita.json`, `telefono/RILASCIO.md`, `README.md` e `CHANGELOG.md`. Poi si compila e si preparano i file:
  `node app/rilascio.mjs CARTELLA telefono.apk orologio.apk pc.exe`. Si ferma se le versioni non coincidono.
