// Le presentazioni: come ti chiami e quando compi gli anni. Il compleanno è facoltativo.
import { compleannoDa } from '/comune/compleanno.js';

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export const giornoMese = (n) => `${n.g === 1 ? 'primo' : n.g} ${MESI[n.m - 1]}`;
const scelte = (list, scelto, vuoto) => `<option value="">${vuoto}</option>${list.map(([v, t]) => `<option value="${v}" ${v === scelto ? 'selected' : ''}>${t}</option>`).join('')}`;

/**
 * nome: chiede anche il nome (testo di partenza, o null per non chiederlo). copia: offre di riaprire una copia. nascita: quella da correggere.
 * salva({ nome, nascita }) può lanciare: l'errore si legge qui. nascita è null se non l'ha detto.
 * Restituisce 'fatto', 'copia' o null se la finestra è stata chiusa.
 */
export function presentati({ titolo, testo, nome = null, copia = false, nascita = null, salva }) {
  return new Promise((done) => {
    const d = document.createElement('dialog');
    d.id = 'presentazioni'; d.setAttribute('aria-labelledby', 'presentazioni-titolo');
    const chiudi = (esito) => { if (d.open) d.close(); d.remove(); done(esito); };
    d.innerHTML = `<form novalidate><h2 id="presentazioni-titolo">${esc(titolo)}</h2><p>${esc(testo)}</p>
      ${nome === null ? '' : `<label for="primo-nome">Come ti chiami, giardiniere?</label><input id="primo-nome" maxlength="20" autocomplete="off" value="${esc(nome)}">`}
      <label for="primo-giorno">Quando compi gli anni?${nome === null ? '' : ' (facoltativo)'}</label><div class="riga unita"><select id="primo-giorno" aria-label="Giorno">${scelte(Array.from({ length: 31 }, (_, i) => [i + 1, i + 1]), nascita?.g, 'Giorno')}</select><select id="primo-mese" aria-label="Mese">${scelte(MESI.map((t, i) => [i + 1, t]), nascita?.m, 'Mese')}</select></div>
      <p class="nota">Quel giorno il giardino ti fa gli auguri, con un seme speciale. Resta sui tuoi dispositivi.</p><p class="errore" role="alert"></p>
      <div class="riga"><button class="si">${nome === null ? 'Salva' : 'Comincia'}</button>${copia ? '<button type="button" data-p="copia">Riapri una copia</button>' : nome === null ? '<button type="button" data-p="via">Lascia com\'è</button>' : ''}</div></form>`;
    d.addEventListener('submit', async (e) => {
      e.preventDefault(); const $ = (id) => d.querySelector(`#${id}`), b = d.querySelector('.si'), chi = $('primo-nome')?.value.trim() ?? '', g = $('primo-giorno').value, m = $('primo-mese').value;
      b.disabled = true;
      try {
        if (nome !== null && !chi) throw new Error('Scrivi il tuo nome da giardiniere');
        await salva({ nome: chi, nascita: nome !== null && !g && !m ? null : compleannoDa({ g, m }) }); chiudi('fatto');
      } catch (err) { d.querySelector('.errore').textContent = err.message; b.disabled = false; }
    });
    d.addEventListener('click', (e) => { const p = e.target.closest('button')?.dataset.p; if (p === 'copia') chiudi('copia'); if (p === 'via') chiudi(null); });
    d.addEventListener('cancel', (e) => { e.preventDefault(); chiudi(null); });
    document.body.append(d); d.showModal();
  });
}
