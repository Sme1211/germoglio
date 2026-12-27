// Lo scambio con un tocco: due telefoni si passano un foglio ciascuno, sempre lo stesso finché non cambia qualcosa.
// Chi comincia ("offre") mette un Germoglio, in dono o in scambio; l'altro ("riceve") risponde. Ogni tocco porta
// i due fogli da una parte all'altra; quando dicono la stessa cosa lo scambio è fatto. Se un tocco si interrompe
// si ripete: il foglio di chi ha già finito resta valido, e solo per l'altro telefono di prima.
import { GardenError, cleanName } from './errori.js';
import { IMPRONTA, openEnvelope } from './busta.js';

export const TIPI = ['dono', 'scambio'];
const SID = /^[0-9a-f]{16}$/;

/** @param o { sid, nick, ruolo: 'offre' o 'riceve', tipo, busta, pieno: non c'è posto per un altro Germoglio da crescere } */
export const openTouch = ({ sid, nick, ruolo, tipo = null, busta = null, pieno = false }) => ({ sid, nick, ruolo, tipo, busta, pieno, ok: null, loro: null, fatto: null });

/** Il foglio da passare all'altro telefono. */
export const sheetOf = (s) => ({ v: 1, impronta: IMPRONTA, sid: s.sid, nick: s.nick, ruolo: s.ruolo, tipo: s.tipo, busta: s.busta, pieno: s.pieno, ok: s.ok, per: s.fatto ? s.loro.sid : null });

/** Chi riceve sceglie cosa dare in cambio: è già un sì. Cambiare idea rende il foglio nuovo. */
export function answerWith(s, busta, sid) { Object.assign(s, { busta, sid }); s.ok = txOf(s); }
/** Chi ha cominciato guarda la risposta e accetta. */
export function accept(s) { s.ok = txOf(s); }

const txOf = (s) => (s.ruolo === 'offre' ? s.sid + s.loro.sid : s.loro.sid + s.sid);

/**
 * È arrivato il foglio dell'altro telefono. Dice a che punto si è:
 * 'scegli' (tocca a chi riceve scegliere cosa dare), 'guarda' (tocca a chi ha cominciato accettare), 'aspetta', 'fatto'.
 */
export function meet(s, sheet) {
  if (sheet?.v !== 1 || sheet.impronta !== IMPRONTA || !SID.test(sheet.sid) || !['offre', 'riceve'].includes(sheet.ruolo)) throw new GardenError('I due telefoni hanno versioni diverse del gioco: aggiornatele e riprovate');
  if (sheet.ruolo === s.ruolo) throw new GardenError(s.ruolo === 'offre' ? 'Sull\'altro telefono tocca Ricevi' : 'Sull\'altro telefono scegli un Germoglio e tocca Dona o Scambia');
  if (s.fatto) { if (sheet.sid !== s.loro.sid) throw new GardenError('Questo scambio è già finito con un altro telefono: cominciane uno nuovo'); return 'fatto'; }
  if (sheet.per && sheet.per !== s.sid) throw new GardenError('L\'altro telefono ha già finito questo scambio con qualcun altro');
  const busta = sheet.busta ? (openEnvelope(sheet.busta), sheet.busta) : null;
  s.loro = { sid: sheet.sid, nick: cleanName(sheet.nick, 'un altro giardiniere'), tipo: sheet.tipo, busta, ok: sheet.ok };
  const tipo = s.ruolo === 'offre' ? s.tipo : sheet.tipo, tx = txOf(s);
  if (!TIPI.includes(tipo) || (s.ruolo === 'riceve' && !busta)) throw new GardenError('L\'altro telefono non ha ancora scelto un Germoglio');
  if (tipo === 'scambio') {
    if (s.ruolo === 'riceve' && !s.busta) return 'scegli';
    if (s.ruolo === 'offre' && !busta) return 'aspetta';
    if (busta.id === s.busta.id) throw new GardenError('È lo stesso Germoglio');
    if (s.ok !== tx) return s.ruolo === 'offre' ? 'guarda' : 'scegli';
    if (sheet.ok !== tx) return 'aspetta';
  } else {
    // Un dono si chiude al primo tocco: tutti e due i telefoni devono sapere subito se c'è posto.
    if (s.ruolo === 'offre' && sheet.pieno && s.busta.stage < 3) throw new GardenError(`${s.loro.nick} sta già crescendo troppi Germogli: per ora può ricevere solo un adulto`);
    if (s.ruolo === 'riceve' && s.pieno && busta.stage < 3) throw new GardenError('Stai già crescendo troppi Germogli: per ora puoi ricevere solo un adulto');
  }
  s.fatto = tx;
  return 'fatto';
}

/** Quello che cambia nel giardino quando lo scambio è fatto. */
export function deedsOf(s) {
  const scambio = (s.ruolo === 'offre' ? s.tipo : s.loro.tipo) === 'scambio', out = [];
  if (s.loro.busta) out.push({ k: 'ricevi', id: s.loro.busta.id, busta: s.loro.busta, da: s.loro.nick, tx: s.fatto, scambio });
  if (s.busta) out.push({ k: 'dona', id: s.busta.id, a: s.loro.nick, tx: s.fatto, scambio });
  return out;
}

/** C'è posto? Il tetto è sui Germogli ancora da crescere, contando chi parte e chi arriva. */
export function checkRoom(creatures, max, arriving, leaving) {
  if (arriving.stage === 3) return;
  const growing = creatures.filter((c) => c.stage < 3 && c.id !== leaving).length;
  if (growing >= max) throw new GardenError(`Stai già crescendo ${max} Germogli: per riceverne un altro aspetta che uno diventi adulto`, 409);
}
