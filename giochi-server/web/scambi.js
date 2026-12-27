// La finestra degli scambi: donare, scambiare, ricevere. La memoria e le regole stanno in casa.scambi (app/scambi.js);
// dal browser, che guarda il giardino del server, gli scambi non si fanno.
import { drawGermoglio } from '/comune/draw.js';
import { openEnvelope } from '/comune/busta.js';
import { STAGES } from '/comune/growth.js';
import { sexOf } from '/comune/genome.js';
import { gendered } from '/comune/words.js';
import { casa } from '/casa.js';

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const code = (c) => `${c.slice(0, 4)}-${c.slice(4)}`;
/** Il codice di uno scambio, a gruppi di tre: si detta meglio. */
const tre = (c) => `${c.slice(0, 3)}\u00a0${c.slice(3)}`;

let deps = null;
// what: '' la pagina principale, 'offri' cosa fare con uno (id), 'rispondi' chi dare in cambio di una proposta (p)
let view = { what: '' };

/** Un Germoglio che arriva da fuori, disegnato e descritto: mai quello che c'è scritto, sempre quello che risulta. */
function card(envelope, note = '') {
  const c = openEnvelope(envelope), { sex } = sexOf(c.genome);
  return `<div class="ospite">${drawGermoglio(c.genome, { stage: c.stage, axes: c.form?.axes ?? [], look: c.look, mood: 'felice', title: esc(c.name) })}<span><b>${esc(c.name)}</b>${esc(gendered(c.form?.name ?? cap(STAGES[c.stage]), sex))}, ${sex}${note ? `<small>${note}</small>` : ''}</span></div>`;
}
const album = (label) => {
  const list = deps.state().creatures.map((c) => ({ c, no: casa.scambi.puoDare(c.id) }));
  return list.length ? `<div class="album scelte" role="group" aria-label="${label}">${list.map(({ c, no }) => `<button data-germoglio="${esc(c.id)}" ${no ? 'disabled' : ''}>${deps.art(c)}<b>${esc(c.name)}</b>${no ? `<small>${esc(no)}</small>` : esc(c.kind)}</button>`).join('')}</div>` : '<p class="nota">Il giardino è vuoto: prima pianta un seme.</p>';
};

// ---------- pagine ----------
function render() {
  if (!$('scambi').open) return;
  const s = casa.scambi, focus = document.activeElement?.dataset?.azione, typed = ['codice-altrui', 'codice-scambio'].map((id) => [id, $(id)?.value]), scrive = document.activeElement?.id;
  let html;
  if (!s) html = '<p>Gli scambi si fanno dall\'app per telefono, tablet o PC. Dal browser puoi guardare chi è stato donato, nell\'Erbario.</p>';
  else if (!s.nome()) html = `<p>Chi riceve un tuo Germoglio vedrà il tuo nome, e tu vedrai il suo nell'Erbario.</p><label for="nome-scambi">Come ti chiami, giardiniere?</label><input id="nome-scambi" maxlength="20" autocomplete="off"><div class="riga"><button class="si" data-azione="nome">Continua</button></div>`;
  else if (s.tocco.stato()) html = touchPage(s.tocco.stato());
  else if (view.what === 'offri') html = offerPage(deps.state().creatures.find((c) => c.id === view.id));
  else if (view.what === 'rispondi') html = answerPage(s.posta.stato()?.proposte.find((p) => p.id === view.p));
  else html = mainPage(s);
  const aiuto = $('scambi-corpo').querySelector('.aiuto-nfc')?.open;
  $('scambi-corpo').innerHTML = html;
  if (aiuto) $('scambi-corpo').querySelector('.aiuto-nfc')?.setAttribute('open', '');
  for (const [id, v] of typed) if (v && $(id)) $(id).value = v;
  if (typed.some(([id]) => id === scrive)) $(scrive)?.focus();
  if (focus) $('scambi-corpo').querySelector(`[data-azione="${focus}"]`)?.focus();
}
const back = '<button data-azione="indietro">Indietro</button>';

function mainPage(s) {
  const nfc = s.nfc(), paused = s.tocco.sospeso(), mail = s.posta.stato(), mine = s.posta.codice();
  return `${paused ? suspended(paused) : ''}
    <h3>Ricevi</h3>
    ${s.internet() ? `<p>Chi ti dona un Germoglio, o vuole scambiarlo, ti detta un codice di sei caratteri: scrivilo qui.</p><label for="codice-scambio">Codice dello scambio</label><div class="riga unita"><input id="codice-scambio" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC 234"><button class="si" data-azione="entra">Ricevi</button></div>` : ''}
    ${nfc === 'si' ? `<p>${s.internet() ? 'Se siete vicini, potete anche avvicinare i due telefoni.' : 'Avvicinate i due telefoni.'}</p><button data-azione="ricevi">Ricevi con un tocco NFC</button>` : nfc === 'spento' && !s.internet() ? '<p>L\'NFC di questo telefono è spento.</p><button data-azione="accendi">Apri le impostazioni NFC</button>' : ''}
    <h3>Dona o scambia</h3><p>Scegli chi parte.</p>${album('Chi parte')}
    <h3>Amici lontani</h3>
    ${!s.internet() ? '<p class="nota">Il postino che fa incontrare i giardinieri via Internet non è ancora acceso. Due telefoni con l\'NFC possono già scambiare con un tocco.</p>' : `
    ${mine ? `<p>Il tuo codice amico</p><p class="codice">${code(mine)}</p><div class="riga"><button data-azione="condividi">Condividi il codice</button></div>` : '<p>Con un codice amico scambi anche da lontano, via Internet. Il postino conosce solo il tuo nome da giardiniere e i Germogli in viaggio.</p><button data-azione="codice">Crea il mio codice amico</button>'}
    <label for="codice-altrui">Codice di un amico</label><div class="riga unita"><input id="codice-altrui" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-2345"><button data-azione="amico">Aggiungi</button></div>
    ${mail?.proposte.length ? `<h3>Proposte</h3>${mail.proposte.map(proposal).join('')}` : ''}
    ${mail?.amici.length ? `<h3>I tuoi amici</h3><ul class="dispositivi">${mail.amici.map((a) => `<li><span><b>${esc(a.nick)}</b>${{ amici: code(a.codice), chiesta: 'Aspetta la sua risposta', ricevuta: 'Vuole essere tuo amico' }[a.stato]}</span><span class="riga">${a.stato === 'ricevuta' ? `<button class="si" data-azione="accetta-amico" data-chi="${a.codice}">Accetta</button>` : ''}<button data-azione="togli-amico" data-chi="${a.codice}">${a.stato === 'ricevuta' ? 'No' : 'Togli'}</button></span></li>`).join('')}</ul>` : ''}`}`;
}
/** Uno scambio rimasto in sospeso: con il codice va avanti da solo, con il tocco va ripreso. */
function suspended(t) {
  const who = t.loro ? esc(t.loro.nick) : '', st = t.stanza;
  const text = st ? (t.loro ? `Lo scambio con ${who} è ancora in corso, con il codice ${tre(st.codice)}.` : `${t.busta ? esc(t.busta.name) : 'Lo scambio'} aspetta qualcuno con il codice ${tre(st.codice)}. Vale un giorno.`)
    : t.fatto ? `Lo scambio con ${who} qui è finito. Se sull'altro telefono no, riprendilo e avvicinateli ancora.` : `Lo scambio con ${who} è rimasto a metà.`;
  return `<div class="avanzo"><p>${text}</p><div class="riga"><button class="si" data-azione="riprendi">Riprendi</button><button data-azione="scorda">${t.fatto && !st ? 'Chiudi' : 'Annulla lo scambio'}</button></div></div>`;
}
function proposal(p) {
  const id = `data-proposta="${p.id}"`, gift = p.tipo === 'dono', who = esc(p.con);
  if (!['aperta', 'risposta'].includes(p.stato)) return '';
  let text, buttons;
  if (p.mia) {
    text = p.stato === 'risposta' ? `${who} risponde con ${esc(p.risposta.name)}. Accetti lo scambio con ${esc(p.offerta.name)}?` : gift ? `Dono per ${who}: aspetta che lo accetti.` : `Scambio con ${who}: aspetta la sua risposta.`;
    buttons = `${p.stato === 'risposta' ? `<button class="si" data-azione="accetta" ${id}>Accetta lo scambio</button>` : ''}<button data-azione="annulla" ${id}>${p.stato === 'risposta' ? 'No, tengo il mio' : 'Ritira'}</button>`;
  } else {
    text = p.stato === 'risposta' ? `Hai offerto ${esc(p.risposta.name)} a ${who}: aspetta il suo sì.` : gift ? `${who} te lo dona.` : `${who} te lo scambia con uno dei tuoi.`;
    buttons = `${p.stato === 'aperta' ? (gift ? `<button class="si" data-azione="accetta" ${id}>Accetta il dono</button>` : `<button class="si" data-azione="rispondi" ${id}>Scegli chi dare</button>`) : ''}<button data-azione="annulla" ${id}>${p.stato === 'risposta' ? 'Ritira' : 'No, grazie'}</button>`;
  }
  try { return `<div class="avanzo">${card(p.stato === 'risposta' && p.mia ? p.risposta : p.offerta)}<p>${text}</p><div class="riga">${buttons}</div></div>`; } catch (e) { return `<div class="avanzo"><p>${who}: ${esc(e.message)}</p><div class="riga"><button data-azione="annulla" ${id}>Togli</button></div></div>`; }
}
function offerPage(c) {
  if (!c) { view = { what: '' }; return mainPage(casa.scambi); }
  const s = casa.scambi, no = s.puoDare(c.id), swap = view.tipo === 'scambio', nfc = s.nfc(), friends = (s.posta.stato()?.amici ?? []).filter((a) => a.stato === 'amici'), o = c.sex === 'femmina' ? 'a' : 'o';
  if (no) return `${back}<p>${esc(no)}.</p>`;
  return `${back}<div class="ospite">${deps.art(c)}<span><b>${esc(c.name)}</b>${esc(c.kind)}, ${esc(c.sex)}</span></div>
    <div class="riga scelta" role="group" aria-label="Donare o scambiare"><button data-azione="dono" aria-pressed="${!swap}">Dona</button><button data-azione="scambio" aria-pressed="${swap}">Scambia</button></div>
    <p>${swap ? `${esc(c.name)} parte solo se accetti chi ti danno in cambio.` : `${esc(c.name)} lascerà il tuo giardino. Nell'Erbario resta la sua pagina, con scritto a chi l'hai donat${o}.`}</p>
    ${s.internet() ? `<h3>Con un codice</h3><p>Ricevi sei caratteri da dettare o da mandare. Funziona vicini e lontani, su telefono, tablet e PC.</p><button class="si" data-azione="codice-nuovo">${swap ? 'Scambia' : 'Dona'} con un codice</button>` : ''}
    ${nfc === 'si' ? `<h3>Con un tocco NFC</h3><button data-azione="tocca">${swap ? 'Scambia' : 'Dona'} con un tocco</button>` : nfc === 'spento' ? '<h3>Con un tocco NFC</h3><button data-azione="accendi">Accendi l\'NFC</button>' : s.internet() ? '' : '<p class="nota">Questo dispositivo non ha l\'NFC.</p>'}
    <h3>A un amico lontano</h3>${!s.internet() ? '<p class="nota">Il postino via Internet non è ancora acceso.</p>' : friends.length ? `<div class="riga">${friends.map((a) => `<button data-azione="manda" data-chi="${a.codice}">${esc(a.nick)}</button>`).join('')}</div>` : '<p class="nota">Prima aggiungi un amico con il suo codice.</p>'}`;
}
function answerPage(p) {
  if (!p) { view = { what: '' }; return mainPage(casa.scambi); }
  return `${back}${card(p.offerta, `Da ${esc(p.con)}`)}<h3>Chi dai in cambio?</h3><p>Lo scambio si chiude quando ${esc(p.con)} accetta la tua scelta.</p>${album('Chi dai in cambio')}`;
}
const AIUTO = `<details class="aiuto-nfc"><summary>Non succede niente?</summary><ul>
  <li>Tenete accesi e sbloccati tutti e due gli schermi, con questa pagina aperta e la stessa versione di Germoglio.</li>
  <li>Togliete le custodie spesse, magnetiche o con carte dentro. L'antenna di solito è a metà del retro: spostate piano un telefono sull'altro.</li>
  <li>Aspettate una decina di secondi: se in un verso non si sentono, i telefoni recenti si scambiano le parti da soli.</li>
  <li>Sui Samsung, nelle impostazioni dei pagamenti contactless c'è una scheda Altro: se compare Germoglio, sceglilo.</li></ul>
  <div class="riga"><button data-azione="accendi">Impostazioni NFC</button><button data-azione="diario">Condividi il diario del tocco</button></div><p class="nota">Il diario dice solo il modello del telefono e cosa ha sentito l'NFC.</p></details>`;
/** La finestra dello scambio con un codice: gli stessi passi del tocco, senza avvicinare niente. */
function roomPage(t) {
  const st = t.stanza, offers = t.ruolo === 'offre', who = esc(t.loro?.nick ?? ''), swap = (offers ? t.tipo : t.loro?.tipo) === 'scambio';
  const row = (...b) => `<div class="riga">${b.map(([text, action, si]) => `<button ${si ? 'class="si" ' : ''}data-azione="${action}">${text}</button>`).join('')}</div>`;
  const problem = t.problema ? `<p class="errore">${esc(t.problema)}</p>` : '', mine = (note) => (t.busta ? card(t.busta, note) : '');
  if (t.passo === 'fatto') return `<h3>Fatto</h3>${t.loro.busta ? card(t.loro.busta, `Adesso vive nel tuo giardino. Da ${who}`) : ''}${t.busta ? `<p><b>${esc(t.busta.name)}</b> adesso vive da ${who}. La sua pagina resta nell'Erbario.</p>` : ''}${row(['Chiudi', 'ferma', true])}`;
  if (st.persa) return `${problem}${row(['Chiudi', 'ferma', true])}`;
  if (t.passo === 'scegli') return `${card(t.loro.busta, `Da ${who}`)}<h3>Chi dai in cambio?</h3><p>Lo scambio si chiude quando ${who} accetta la tua scelta.</p>${problem}${album('Chi dai in cambio')}${row(['Annulla lo scambio', 'scorda'])}`;
  if (t.passo === 'guarda') return `<h3>${who} ti offre</h3>${card(t.loro.busta, `In cambio di ${esc(t.busta.name)}`)}${problem}${row(['Accetta', 'accetta-tocco', true], ['No, annulla', 'scorda'])}`;
  const wait = '<div class="attesa-codice" aria-hidden="true"><i></i><i></i><i></i></div>', later = '<p class="nota">Puoi anche chiudere: lo scambio ti aspetta qui.</p>', stop = st.ferma || t.problema ? [['Riprova', 'riprova', true]] : [];
  if (offers && !t.loro && !st.altro) return `${mine(swap ? 'Da scambiare' : 'Da donare')}<h3>Detta questo codice</h3><p class="codice grande" aria-label="${st.codice.split('').join(' ')}">${tre(st.codice)}</p><p>L'altro giardiniere apre Sposta, Scambi e lo scrive sotto Ricevi.</p>${wait}${problem}${row(['Manda il codice', 'manda-codice'], ...stop, ['Annulla', 'scorda'])}<p class="nota">Vale un giorno. Puoi anche chiudere: lo scambio ti aspetta qui.</p>`;
  const text = t.fatto ? 'Ci siamo quasi: il postino sta chiudendo lo scambio.' : !t.loro ? 'Siete collegati: un momento.' : offers ? (t.ok ? `Hai accettato: un momento e lo scambio con ${who} è fatto.` : swap ? `${who} sta scegliendo chi darti.` : `Un momento: ${esc(t.busta.name)} sta andando da ${who}.`) : t.busta ? `Offri ${esc(t.busta.name)}. Adesso ${who} guarda la tua scelta e decide.` : `Un momento: arriva il Germoglio di ${who}.`;
  return `${mine(offers ? (swap ? 'Da scambiare' : 'Da donare') : 'La tua offerta')}${wait}<p>${text}</p>${problem}${row(...stop, ...(t.fatto ? [] : [['Annulla lo scambio', 'scorda']]))}${later}`;
}
/** La finestra mentre i telefoni si cercano. */
function touchPage(t) {
  if (t.stanza) return roomPage(t);
  const offers = t.ruolo === 'offre', who = esc(t.loro?.nick ?? ''), swap = (offers ? t.tipo : t.loro?.tipo) === 'scambio';
  const close = (text, action = 'ferma') => `<div class="riga"><button data-azione="${action}">${text}</button></div>`;
  const problem = t.problema ? `<p class="errore">${esc(t.problema)}</p>` : '';
  const radar = '<div class="radar" aria-hidden="true"><i></i><i></i><i></i></div>';
  if (t.passo === 'fatto') {
    const got = t.loro.busta, gave = t.busta;
    return `<h3>Fatto</h3>${got ? card(got, `Adesso vive nel tuo giardino. Da ${who}`) : ''}${gave ? `<p><b>${esc(gave.name)}</b> adesso vive da ${who}. La sua pagina resta nell'Erbario.</p>` : ''}
      <p class="nota">Controlla che anche l'altro telefono dica Fatto. Se no, avvicinateli ancora prima di chiudere.</p>${problem}${close('Chiudi')}`;
  }
  if (t.passo === 'scegli') return `${card(t.loro.busta, `Da ${who}`)}<h3>Chi dai in cambio?</h3>${problem}${album('Chi dai in cambio')}${close('Annulla', 'scorda')}`;
  if (t.passo === 'guarda') return `<h3>${who} ti offre</h3>${card(t.loro.busta, `In cambio di ${esc(t.busta.name)}`)}${problem}<div class="riga"><button class="si" data-azione="accetta-tocco">Accetta</button><button data-azione="scorda">No</button></div><p class="nota">Dopo il sì avvicinate i telefoni un'ultima volta.</p>`;
  const text = t.passo === 'aspetta' ? (offers ? (t.ok ? `Hai accettato. Avvicina di nuovo i telefoni per finire lo scambio con ${who}.` : `Aspetta che ${who} scelga chi darti, poi avvicinate di nuovo i telefoni.`) : `Offri ${esc(t.busta.name)}. Avvicina di nuovo i telefoni: ${who} deve vedere la tua scelta e accettarla.`)
    : offers ? `Sull'altro telefono aprite Sposta, Scambi e "Ricevi con un tocco". Poi appoggiate i due telefoni, retro contro retro, e teneteli fermi.` : 'Sull\'altro telefono scegliete il Germoglio e "Con un tocco". Poi appoggiate i due telefoni, retro contro retro, e teneteli fermi.';
  return `${t.busta ? card(t.busta, offers ? (swap ? 'Da scambiare' : 'Da donare') : 'La tua offerta') : ''}${radar}<progress id="passaggio" max="100" value="0" hidden aria-label="Passaggio in corso"></progress><p>${text}</p>${problem}${AIUTO}${close('Annulla', 'scorda')}`;
}

// ---------- tocchi ----------
const run = {
  nome: () => casa.scambi.chiamami($('nome-scambi').value),
  indietro: () => { view = { what: '' }; }, accendi: () => casa.scambi.accendiNfc(),
  ricevi: () => casa.scambi.tocco.ricevi(), riprendi: () => casa.scambi.tocco.riprendi(), scorda: () => casa.scambi.tocco.ferma(true), ferma: () => { view = { what: '' }; return casa.scambi.tocco.ferma(); },
  'codice-nuovo': () => casa.scambi.tocco.offriCodice(view.id, view.tipo ?? 'dono'), entra: () => casa.scambi.tocco.riceviCodice($('codice-scambio').value), riprova: () => casa.scambi.tocco.riprova(),
  'manda-codice': () => { const c = tre(casa.scambi.tocco.stato().stanza.codice); if (casa.scambi.condividi(`Ho un Germoglio per te. Apri Germoglio, poi Sposta, Scambi, e sotto Ricevi scrivi ${c}`) === 'copiato') deps.notice('Codice copiato: incollalo dove vuoi'); },
  tocca: () => casa.scambi.tocco.offri(view.id, view.tipo ?? 'dono'), 'accetta-tocco': () => casa.scambi.tocco.accetta(),
  diario: () => { if (casa.scambi.condividi(`Germoglio, diario del tocco\n${casa.scambi.diario()}`) === 'copiato') deps.notice('Diario copiato: incollalo dove vuoi'); },
  dono: () => { view.tipo = 'dono'; }, scambio: () => { view.tipo = 'scambio'; },
  codice: () => casa.scambi.posta.apri(),
  condividi: () => { if (casa.scambi.condividi(`Il mio codice amico su Germoglio è ${code(casa.scambi.posta.codice())}. Aggiungilo in Sposta, Scambi.`) === 'copiato') deps.notice('Codice copiato: incollalo dove vuoi'); },
  amico: async () => { const c = $('codice-altrui'); await casa.scambi.posta.amico(c.value); c.value = ''; deps.notice('Richiesta mandata'); },
  'accetta-amico': (b) => casa.scambi.posta.amico(b.dataset.chi), 'togli-amico': (b) => casa.scambi.posta.amico(b.dataset.chi, false),
  manda: async (b) => { await casa.scambi.posta.proponi(b.dataset.chi, view.id, view.tipo ?? 'dono'); view = { what: '' }; deps.notice('Proposta mandata'); },
  rispondi: (b) => { view = { what: 'rispondi', p: b.dataset.proposta }; },
  accetta: (b) => casa.scambi.posta.accetta(casa.scambi.posta.stato().proposte.find((p) => p.id === b.dataset.proposta)),
  annulla: (b) => casa.scambi.posta.annulla(casa.scambi.posta.stato().proposte.find((p) => p.id === b.dataset.proposta)),
};
async function pick(id) {
  if (casa.scambi.tocco.stato()) return casa.scambi.tocco.scegli(id);
  if (view.what !== 'rispondi') { view = { what: 'offri', id, tipo: 'dono' }; return; }
  await casa.scambi.posta.rispondi(casa.scambi.posta.stato().proposte.find((p) => p.id === view.p), id);
  view = { what: '' }; deps.notice('Risposta mandata');
}
/** @param d { state(), art(creatura), notice(testo), badge(n) } */
export function setupExchanges(d) {
  deps = d;
  $('scambi-corpo').onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const error = $('scambi').querySelector('.errore.fondo');
    error.textContent = ''; b.disabled = true;
    try { await (b.dataset.germoglio ? pick(b.dataset.germoglio) : run[b.dataset.azione]?.(b)); } catch (err) { error.textContent = err.message; }
    b.disabled = false;
    render();
  };
  $('scambi-corpo').onkeydown = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('scambi-corpo').querySelector(`[data-azione=${{ 'nome-scambi': 'nome', 'codice-scambio': 'entra' }[e.target.id] ?? 'amico'}]`).click(); } };
  $('chiudi-scambi').onclick = () => $('scambi').close();
  $('scambi').addEventListener('close', () => { if (casa.scambi?.tocco.stato()) casa.scambi.tocco.ferma(); casa.scambi?.guarda(false); });
  casa.scambi?.segui(() => { deps.badge(casa.scambi.attese()); render(); });
}
export function openExchanges(id = null) {
  view = id ? { what: 'offri', id, tipo: 'dono' } : { what: '' };
  $('scambi').querySelector('.errore.fondo').textContent = '';
  if (!$('scambi').open) $('scambi').showModal();
  $('scambi').scrollTop = 0;
  render(); casa.scambi?.guarda(true);
}
