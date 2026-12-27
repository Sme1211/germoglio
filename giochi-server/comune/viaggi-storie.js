// Le storie che si raccontano al ritorno: una partenza, un incontro, quello che ci ha messo il suo carattere, un finale.
// "{n}" è il nome, "{o}" diventa o oppure a secondo il sesso.
import { sexOf } from './genome.js';
import { natureOf } from './nature.js';

const PARTENZA = {
  prato: ['{n} ha seguito il vento fino al Prato lungo, dove l\'erba arriva al ciuffo', 'Al Prato lungo c\'era odore di fieno e {n} ha starnutito sei volte', '{n} ha attraversato il Prato lungo in linea retta, più o meno'],
  bosco: ['Nel Bosco fitto la luce arriva a pezzetti, e {n} li ha raccolti quasi tutti', '{n} è entrat{o} nel Bosco fitto in punta di piedi per non svegliare i funghi', 'Il Bosco fitto oggi scricchiolava, ma {n} scricchiolava di più'],
  lago: ['Il Lago basso era così fermo che {n} ha salutato il proprio riflesso', '{n} è arrivat{o} al Lago basso seguendo una libellula che non aveva fretta', 'Al Lago basso {n} ha tenuto i piedi a mollo finché non sono diventati rughe'],
  vetta: ['La salita alla Vetta è lunga: {n} ha contato i passi fino a mille, poi ha ricominciato', 'Sulla Vetta le nuvole passano sotto, e {n} ne ha pettinata una', '{n} è salit{o} fino alla Vetta con il ciuffo pieno di neve'],
};
const INCONTRO = {
  prato: ['Una talpa gli ha chiesto l\'ora, poi la strada, poi un parere sul cappello', 'Tre grilli provavano una canzone e a loro mancava il ritornello', 'Una nuvola a forma di teiera è rimasta lì tutto il tempo', 'Una lumaca ha accettato una gara e l\'ha quasi vinta'],
  bosco: ['Un gufo ha aperto un occhio solo, che per un gufo è molto', 'Uno scoiattolo ha perso il conto delle ghiande e si è ricominciato da capo', 'Un ceppo aveva l\'aria di voler parlare, ma alla fine non ha detto niente', 'Il muschio teneva ancora la forma di chi ci aveva dormito'],
  lago: ['Una rana ha tenuto un discorso e nessuno ha capito l\'argomento', 'Una papera ha chiesto un passaggio, ma dall\'altra parte', 'Un pesce è saltato due volte, la seconda per farsi vedere', 'Le canne suonavano una cosa lenta, tutte insieme'],
  vetta: ['Una pecora faceva la guardia al niente, con molta serietà', 'L\'eco ha risposto, ma con parole sue', 'Una marmotta ha fischiato: era un saluto, pare', 'Il vento ha provato a portarsi via il ciuffo, senza riuscirci'],
};
const CARATTERE = {
  timido: ['Per salutare ha aspettato che non guardasse nessuno', 'Ha fatto amicizia con un sasso, perché non faceva domande'],
  curioso: ['Ha guardato sotto ogni foglia, e poi sotto quella dopo', 'Ha fatto quarantadue domande e ricevuto tre risposte'],
  pigro: ['Si è sedut{o} quattro volte, e la quinta si è sdraiat{o}', 'La strada più corta l\'ha trovata dormendoci sopra'],
  spavaldo: ['Dice di aver saltato un fosso enorme. Era una pozzanghera', 'Ha camminato davanti a tutti, anche se non c\'era nessuno'],
  dolce: ['Ha aiutato una formica con una briciola troppo grande', 'Ha rimesso nel nido una piuma caduta'],
  burlone: ['Ha scambiato due cartelli, poi li ha rimessi a posto. Forse', 'Ha raccontato una barzelletta a un cespuglio, che ha frusciato'],
  sognatore: ['A metà strada si è fermat{o} a guardare una nuvola che somigliava a casa', 'Ha perso un\'ora dietro a un pensiero, e ne è valsa la pena'],
  brontolone: ['Ha brontolato all\'andata. Al ritorno anche, ma sorrideva', 'Dice che era tutto troppo bello, uffa'],
  goloso: ['Ha assaggiato tre bacche e ne ha tenute due per dopo', 'Ha annusato la merenda ogni dieci passi'],
  vanitoso: ['Si è specchiat{o} in ogni goccia di rugiada', 'Ha salutato tutti dal suo lato migliore'],
  saggio: ['Si è fermat{o} ad ascoltare, e ha capito da che parte andare', 'Ha detto che la strada insegna, basta non correre'],
  pasticcione: ['È inciampat{o} proprio dove c\'era qualcosa da trovare', 'Ha preso il sentiero sbagliato, ed era quello giusto'],
};
const VOLENTIERI = ['Non voleva più tornare, ma poi ha pensato a te', 'È già il suo posto preferito', 'Vuole tornarci domani. Anche stasera'];
const TROVATO = ['Nello zaino, avvolto in una foglia, c\'è: {t}', 'E guarda cosa ha portato: {t}', 'Ha camminato piano per non rovinare quello che ha trovato: {t}'];
const FINALE = ['È tornat{o} con le foglie impolverate e una gran voglia di raccontare', 'A casa ha dormito cinque minuti, poi ha ricominciato la storia da capo', 'Ha detto solo "{s}!" e ha aperto lo zaino', 'Per tutto il ritorno ha pensato a {f}'];
const PRESTO = ['{n} ha sentito che lo chiamavi ed è tornat{o} subito: il viaggio può aspettare', 'A metà strada {n} si è girat{o} ed è corso da te, con un po\' di rugiada sul ciuffo'];

/** "a" davanti a una cosa: ai sassi lisci, alle nuvole. */
const con = (cosa) => cosa.replace(/^(i|gli|le|il|la) /, (_, a) => `${{ i: 'ai', gli: 'agli', le: 'alle', il: 'al', la: 'alla' }[a]} `);
/** Tre o quattro frasi, sempre le stesse per la stessa sorte. */
export function racconta({ rng, genome, nome, carattere, meta, felice, presto, trovato }) {
  const donna = sexOf(genome).sex === 'femmina', { favorite, saying } = natureOf(genome);
  const frasi = presto ? [rng.pick(PRESTO)] : [rng.pick(PARTENZA[meta]), rng.pick(INCONTRO[meta]), rng.pick(CARATTERE[carattere] ?? CARATTERE.dolce), ...(felice ? [rng.pick(VOLENTIERI)] : []), trovato ? rng.pick(TROVATO) : rng.pick(FINALE)];
  const chiude = !presto && trovato && !felice ? [rng.pick(FINALE)] : [];
  return [...frasi, ...chiude].map((f) => f.replaceAll('{o}', donna ? 'a' : 'o').replaceAll('{n}', nome).replaceAll('{t}', trovato?.nome.toLowerCase() ?? '').replace(/ a \{f\}/, () => ` ${con(favorite)}`).replaceAll('{s}', saying)
    .replace('gli ha chiesto', donna ? 'le ha chiesto' : 'gli ha chiesto').replace('che lo chiamavi', donna ? 'che la chiamavi' : 'che lo chiamavi').replace('è corso da te', donna ? 'è corsa da te' : 'è corso da te')).map((f) => `${f}.`).join(' ');
}
