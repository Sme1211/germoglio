// Le frasi dei Germogli: dipendono da motivo, umore, carattere, gusti e modi di dire.
// "{o}" diventa o oppure a secondo il sesso.
import { natureOf } from './nature.js';
import { sexOf } from './genome.js';
import { postoDi } from './guardaroba.js';

const CHARACTER = {
  timido: ['Ah... mi stavi guardando?', 'Sto bene qui, vicino a te', 'Posso nascondermi dietro la foglia?', 'Lo dico piano: ciao', 'Se arrossisco non vale', 'Guardami, ma non troppo'],
  curioso: ['Cosa c\'è dietro lo schermo?', 'Oggi dove andiamo?', 'Ho contato tutte le stelle. Quasi.', 'E questo a cosa serve?', 'Perché il cielo non cade?', 'Ho mille domande e una foglia'],
  pigro: ['Cinque minuti ancora', 'Camminare? Bello. Domani.', 'Questa terra è comodissima', 'Ho già fatto tanto: mi sono svegliat{o}', 'Mi riposo per dopo', 'Vai tu, io ti guardo'],
  spavaldo: ['Guarda che equilibrio!', 'Quella collina? La salto', 'Nel giardino comando io', 'Ho battuto il vento. Due volte.', 'Paura? Mai sentita', 'Scommetti che ci riesco?'],
  dolce: ['Ti ho tenuto il posto', 'Che bello rivederti', 'Se vuoi ti presto una foglia', 'Oggi sorridi, vero?', 'Ho pensato a te', 'Mi piaci così'],
  burlone: ['Non ho spostato niente. Giuro.', 'Indovina chi ha annaffiato chi', 'Ho nascosto un sasso. Buona fortuna.', 'Hai una foglia in testa. Scherzo.', 'Toc toc. Chi è? Un seme!', 'Ti ho fregato una scarpa'],
  sognatore: ['Ho sognato di essere una nuvola', 'Secondo te la luna annaffia?', 'Un giorno sarò un bosco', 'Ascolta: l\'erba cresce', 'Ero altrove, scusa', 'Le stelle sono semi, lo sai?'],
  brontolone: ['Non ce l\'ho con te, è la mia faccia', 'Troppo rumore. Però bello.', 'E va bene, una carezza. Una.', 'Ai miei tempi la terra era meglio', 'Mah. Mi piace, ma mah.', 'Brontolo, quindi sono'],
  goloso: ['Hai detto merenda?', 'Questa terra sa di biscotto', 'Annaffiami con la spremuta', 'Ho fame di nuvole', 'L\'ultimo boccone è sempre mio', 'Che profumino, cos\'è?'],
  vanitoso: ['Come sto oggi?', 'Il mio lato migliore è questo', 'Attento al ciuffo, è nuovo', 'Uno specchio, per favore', 'Lo so, lo so: che stile', 'Mi hai fatto una foto?'],
  saggio: ['Chi va piano mette radici', 'Anche il bosco era un seme', 'La fretta secca le foglie', 'Ascolta prima, parla dopo', 'Ogni pioggia finisce', 'Il sasso sa aspettare'],
  pasticcione: ['Ops. Non ho visto niente', 'Il vaso era già così', 'Ho inciampato nella mia ombra', 'Lo aggiusto io! Forse no.', 'Dove ho messo i piedi?', 'Era un esperimento, giuro'],
};
const MOOD = {
  sereno: ['Si sta proprio bene', 'Tutto tranquillo qui', 'Che calma', 'Respiro e basta', 'Oggi va bene così'],
  felice: ['Oggi è una bella giornata!', 'Mi scappa da ridere', 'Evviva!', 'Ho le foglie leggere', 'Sono content{o}!'],
  scatenato: ['Balliamo!', 'Non riesco a stare ferm{o}!', 'Guarda che piroetta!', 'Ho energia per un bosco intero', 'Ancora, ancora!'],
  innamorato: ['Resti ancora un po\'?', 'Il mio posto è qui', 'Ti voglio bene, ecco', 'Ho il cuore che fa toc toc', 'Sei la mia persona preferita'],
  orgoglioso: ['Hai visto che roba?', 'Siamo una bella squadra', 'Oggi mi sento un albero', 'Applausi, grazie', 'Segnalo nell\'Erbario!'],
  beato: ['Aaah...', 'Non mi muovo più', 'Questo è il momento giusto', 'Che pace', 'Potrei mettere radici'],
  curioso: ['Hai sentito anche tu?', 'Cosa stai facendo?', 'Hmm. Interessante.', 'Fammi vedere!', 'E se guardassimo là?'],
  annoiato: ['Uffa', 'Ho contato i fili d\'erba. Tutti.', 'Succede qualcosa?', 'Giochiamo?', 'Che si fa?'],
  stanco: ['Ho le foglie molli', 'Mi siedo un attimo', 'Uff, che giornata', 'Mi porti in braccio?', 'Pausa. Pausa lunga.'],
  assonnato: ['Yaaawn', 'Sono svegli{o}, sono sveg... zzz', 'Chi ha spento il sole?', 'Un pisolino e arrivo', 'Parla piano'],
  accaldato: ['Che caldo!', 'Mi sto sciogliendo', 'Un ventaglio, presto', 'Sudo anche dalle foglie', 'Ombra! Ombra!'],
  infreddolito: ['Brrr', 'Mi presti la sciarpa?', 'Ho le radici gelate', 'Stringiamoci un po\'', 'Tremo, ma con stile'],
  triste: ['Oggi ho una nuvola dentro', 'Mi fai compagnia?', 'Sniff', 'Passa, lo so', 'Un abbraccio ci starebbe'],
  imbronciato: ['Hmpf', 'Non parlo. Quasi.', 'Faccio il muso. Guardami.', 'Tra poco mi passa. Forse.', 'Non è vero che ho il broncio'],
  arrabbiato: ['Grrr. Piccolo, ma grrr.', 'Adesso pesto una foglia', 'Sono furios{o}! Più o meno.', 'Fumo dalle foglie', 'Contami fino a dieci'],
  spaventato: ['Cos\'era?!', 'Mi nascondo dietro di te', 'Non ho paura. Tu hai paura?', 'Tienimi stretto', 'Aiutino?'],
};
const REASON = {
  'rain+': ['Piove! Piove! Piove!', 'Ogni goccia è una carezza', 'Apri la bocca e bevi!', 'Le pozzanghere sono mie'],
  'rain-': ['Ancora pioggia, uffa', 'Mi si bagna l\'umore', 'Un ombrello di foglia, grazie', 'Il cielo gocciola su di me'],
  'sun+': ['Il sole! Mi carico', 'Sento la fotosintesi', 'Luce, luce, luce', 'Oggi brillo'],
  'sun-': ['Troppo sole negli occhi', 'Cerco un\'ombra', 'Chi ha acceso tutto?', 'Preferivo le nuvole'],
  'wind+': ['Senti come volano le foglie!', 'Tienimi o decollo', 'Il vento mi pettina', 'Vuuuush!'],
  'wind-': ['Mi spettina tutto', 'Vento, basta!', 'Mi aggrappo a te', 'Ho perso una foglia. Forse due.'],
  'snow+': ['Nevica! Facciamo un pupazzo!', 'Assaggio un fiocco', 'Tutto bianco, che bello', 'Scivolooo!'],
  'snow-': ['Troppo bianco, troppo freddo', 'Ho la neve nel ciuffo', 'Svegliami in primavera', 'I fiocchi pungono'],
  'storm+': ['Che spettacolo i lampi!', 'Tuona ancora! Ancora!', 'Il cielo suona la batteria', 'Un lampo! L\'ho visto prima io'],
  'storm-': ['Il cielo brontola più di me', 'Quel tuono era vicinissimo', 'Resta qui finché passa', 'Conto fino al tuono'],
  nebbia: ['Dove siete finiti tutti?', 'Il mondo è tutto ovatta', 'Vedo solo il mio naso. Quale naso?', 'Gioco a nascondino con la nebbia'],
  arcobaleno: ['Un arcobaleno! Corri!', 'Voglio scivolarci sopra', 'Sette colori, li ho contati', 'Chi ha dipinto il cielo?'],
  foglie: ['Piovono foglie!', 'Quella la prendo io!', 'Faccio un mucchio e mi tuffo', 'Le foglie grandi vanno in vacanza'],
  petali: ['Nevica, ma profuma', 'Ho un petalo sul ciuffo', 'È primavera, si sente', 'Etciù! Scusa.'],
  lucciole: ['Stelline che volano basse', 'Ne ho una amica', 'Shhh, le lucciole ballano', 'Mi faccio luce anch\'io'],
  stelle: ['Hai visto? Esprimi un desiderio!', 'Una stella mi ha salutat{o}', 'Il mio desiderio è segreto', 'Le stelle cadono e io le conto'],
  caldo: ['Qui si cuoce', 'Fuori è un forno', 'Un goccio d\'acqua fresca?', 'Sto diventando un\'insalata tiepida'],
  freddo: ['Fuori si gela', 'Mi si congela il ciuffo', 'Una coperta di muschio?', 'Batto i denti. Se li avessi.'],
  temperatura: ['Temperatura perfetta', 'Né caldo né freddo: giusto', 'Così per sempre, grazie'],
  stanchezza: ['Quanta strada... mi fanno male i piedini', 'Ma dove corri?', 'La prossima volta in autobus', 'Io avevo detto passeggiata, non maratona'],
  sudore: ['Guarda, sudo rugiada', 'Ho sudato anche la camicia. Che non ho.', 'Fermati, gocciolo!', 'Anf... anf... arrivo'],
  'troppi-passi': ['Basta passi! Sciopero!', 'Io da qui non mi muovo', 'I miei piedi ti scrivono una lettera', 'Un altro passo e metto radici'],
  'bella-camminata': ['Ne facciamo un altro giro?', 'Che passo! Siamo fortissimi', 'La strada ci conosce ormai', 'Gambe mie, vi adoro'],
  'pochi-passi': ['Usciamo? Dai, usciamo!', 'Ho le gambe che scalpitano', 'La porta è lì, lo sai?', 'Fino all\'angolo e torno?'],
  'dormito-troppo': ['Finalmente! Era giorno da un pezzo', 'Ho bussato tre volte al cuscino', 'Dormivi come un tronco', 'La mattina era bellissima. Era.'],
  'dormito-poco': ['Hai gli occhi piccoli come i miei', 'Stasera a letto presto, eh', 'Chi ha dormito poco? Noi', 'Sbadiglio per solidarietà'],
  'dormito-bene': ['Abbiamo dormito benissimo', 'Sveglia fresca, foglie dritte', 'Che bella notte'],
  'ti-aspettavo': ['Oggi non mi hai ancora salutat{o}', 'Ti aspettavo, sai?', 'Una carezzina piccola?', 'Ho guardato la porta tutto il giorno'],
  compagnia: ['Siamo una bella compagnia', 'Abbiamo giocato a nascondino', 'Qui si ride tanto', 'Più siamo, più cresciamo'],
  solo: ['Il giardino è grande, da sol{o}', 'Mi piacerebbe un amico', 'Parlo con l\'eco', 'Pianti qualcuno accanto a me?'],
  folla: ['C\'è un po\' di confusione', 'Chi mi ha pestato la foglia?', 'Vorrei cinque minuti da sol{o}', 'Parlano tutti insieme'],
  pace: ['Finalmente silenzio', 'Io e i miei pensieri', 'Da sol{o} si sta larghi', 'Shhh, ascolta'],
  ritmo: ['Questa è la mia ora!', 'Adesso sì che si ragiona', 'A quest\'ora do il meglio'],
  'ritmo-': ['A quest\'ora? Ma sei seri{o}?', 'Non è la mia ora', 'Ripassa più tardi', 'Le mie foglie sono ancora chiuse'],
  coccole: ['Prrr', 'Lì, proprio lì', 'Mi fai il solletico!', 'Ancora una, l\'ultima. Bugia.', 'Mmmh, che bello'],
  'troppe-coccole': ['Ehi! Mi consumi!', 'Basta, mi spettini', 'Le coccole hanno un limite: questo', 'Mi hai lisciato tutte le foglie'],
  gioco: ['Ancora una! Ancora una!', 'Hai visto che mosse?', 'Mi sono divertit{o} un sacco', 'La rivincita quando vuoi', 'Siamo una gran squadra'],
  acqua: ['Che fresca!', 'Glu glu glu', 'Ancora un goccio?', 'La sento fino alle radici', 'Annata ottima, questa'],
  fame: ['Il mio pancino fa brum brum', 'C\'è una carota per me?', 'Ho fame di qualcosa di buono', 'Le foglie mi pendono, sarà l\'appetito'],
  sete: ['Ho la terra secca', 'Un goccio d\'acqua, anche piccolo?', 'Le radici cercano da bere', 'Sogno una pozzanghera'],
  consolato: ['Adesso ho meno paura', 'Con te il tuono è più piccolo', 'Resto qui ancora un po\', va bene?', 'Tremavo solo per gioco. Quasi.'],
  sporco: ['Ho terra anche nelle orecchie', 'Un tuffo nello stagno?', 'Questa macchia è nuova. Anche quella.', 'Profumo di pozzanghera, lo so'],
  sonno: ['Il nido mi chiama', 'Spegni tu le lucciole?', 'Mi si chiudono le foglie', 'Ho sonno fino alle radici'],
  noia: ['Giochiamo a qualcosa?', 'Oggi non succede niente', 'Una partita, una sola', 'Ho finito le cose da guardare'],
  'tutto-bene': ['Pancia piena e foglie pulite', 'Non mi manca niente', 'Che vita, la mia', 'Sto come un fiore'],
  pasto: ['Gnam!', 'Buono! Ce n\'è ancora?', 'Croc croc croc', 'Questo viene dal nostro orto, si sente', 'Grazie, ne avevo voglia'],
  adorato: ['Il mio preferito! Come lo sapevi?', 'Questo lo mangerei anche nel sonno', 'Mmmh! Il migliore del giardino!'],
  boccaccia: ['Mah. Ho mangiato di meglio', 'Lo mando giù, ma solo per te', 'Bleah. Scusa. Bleah.'],
  bagno: ['Splendo!', 'Le bolle fanno il solletico', 'Chi è questo bel germoglio allo specchio?', 'Pulit{o} fino all\'ultima foglia'],
  nanna: ['Buonanotte...', 'Zzz...', 'Solo cinque minuti... zzz'],
  sveglia: ['Che bella dormita!', 'Eccomi, tutt{o} stropicciat{o}', 'Buongiorno, o quello che è'],
  tisana: ['Mi scalda fino alle radici', 'Slurp', 'Un altro sorsetto?', 'Questa è magia della serra'],
  'troppa-acqua': ['Sono pien{o} fino al ciuffo', 'Così divento uno stagno', 'Mi hai preso per un pesce?', 'Blub'],
};
const SEED = ['Toc toc. Quasi pront{o}.', 'Qui sotto si sta al caldo', 'Sento dei passi. Sei tu?', 'Un attimo, sto crescendo', 'C\'è luce lassù?', 'Ho sentito il tuo nome', 'Quanto manca?'];
const NIGHT = ['Zzz...', 'Mmh... ancora un sogno', 'Zzz... la foglia... zzz', 'Shhh', 'Ronf'];

const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

function pools(c, reason, mood) {
  const n = natureOf(c.genome);
  const signed = n[reason] !== undefined && REASON[`${reason}+`] ? `${reason}${n[reason] > 0 ? '+' : '-'}` : reason === 'ritmo' && mood === 'assonnato' ? 'ritmo-' : reason;
  const own = [
    `Oggi ho pensato a ${n.favorite}`.replace(/ a (i|gli|le|il|la) /, (_, a) => ` ${{ i: 'ai', gli: 'agli', le: 'alle', il: 'al', la: 'alla' }[a]} `),
    `Sai cosa mi piace? ${n.favorite[0].toUpperCase()}${n.favorite.slice(1)}`, `Parliamo un po' di ${n.favorite}? No? Dopo.`.replace(/di (i|gli|le|il|la) /, (_, a) => `${{ i: 'dei', gli: 'degli', le: 'delle', il: 'del', la: 'della' }[a]} `),
    ...({ ombrello: ['Ti piace il mio ombrello?', 'C\'è posto anche per te qui sotto'], cappello: ['Il berretto mi dona, vero?', 'Orecchie al calduccio'], occhiali: ['Con questi occhiali sembro famos{o}', 'Chi, io? In incognito.'], sciarpa: ['Questa sciarpa sa di casa', 'Bella la mia sciarpa, eh?'], ventaglio: ['Un po\' d\'aria, finalmente', 'Te ne sventolo un po\'?'],
      testa: ['Mi sta bene, in testa?', 'Sotto qui penso meglio'], viso: ['Mi riconosci lo stesso?', 'Ho l\'aria misteriosa, eh?'], collo: ['Elegante, vero?', 'Oggi mi sento in festa'], mano: ['Guarda cos\'ho qui!', 'Questo non lo mollo'], schiena: ['Visto da dietro sono ancora meglio', 'Mi sento prontissim{o} a tutto'] }[postoDi(c.wear) ?? c.wear] ?? []),
    `${n.saying}! Ti stavo cercando`, `${n.saying}!`,
  ];
  return { n, reason: REASON[signed], mood: MOOD[mood], own, character: CHARACTER[c.character] ?? CHARACTER.dolce };
}

/**
 * Una frase adatta al momento. event: null (tocco o chiacchiera), una cosa appena fatta (acqua, carezza, acquaTroppa,
 * carezzaTroppa, pasto...) oppure un desiderio per gli avvisi ad app chiusa (fame, sete, paura...).
 * random è una funzione: serve più di un numero per ogni frase.
 */
export function say(c, event = null, { night = false, random = Math.random } = {}) {
  const { sex } = sexOf(c.genome);
  const end = (text) => text.replaceAll('{o}', sex === 'femmina' ? 'a' : 'o');
  if (night && !event) return end(pick(NIGHT, random()));
  const p = pools(c, c.reason, c.mood);
  const direct = { acqua: 'acqua', acquaTroppa: 'troppa-acqua', carezza: 'coccole', carezzaTroppa: 'troppe-coccole', gioco: 'gioco', pasto: 'pasto', adorato: 'adorato', boccaccia: 'boccaccia', bagno: 'bagno', nanna: 'nanna', sveglia: 'sveglia', tisana: 'tisana', paura: 'storm-', consolato: 'consolato', fame: 'fame', sete: 'sete', sporco: 'sporco', sonno: 'sonno', noia: 'noia', 'ti-aspettavo': 'ti-aspettavo' }[event];
  let list;
  if (direct) list = REASON[direct];
  else {
    const r = random();
    if (c.stage === 0 && r < 0.45) list = SEED;
    else if (p.reason && r < 0.6) list = p.reason;
    else if (p.mood && r < 0.78) list = p.mood;
    else if (r < 0.9) list = p.character;
    else list = p.own;
  }
  const text = end(pick(list, random()));
  return list !== p.own && text.length < 26 && random() < 0.16 ? `${p.n.saying}! ${text}` : text;
}

/** Frasi pronte e tutte diverse, per chi non può eseguire questo file (l'app dell'orologio). */
export function sayings(c, event, count, options) {
  const out = new Set();
  for (let i = 0; i < count * 6 && out.size < count; i++) out.add(say(c, event, options));
  return [...out];
}
export const characters = Object.keys(CHARACTER);
export const allTexts = { ...CHARACTER, ...MOOD, ...REASON, seme: SEED, notte: NIGHT };
