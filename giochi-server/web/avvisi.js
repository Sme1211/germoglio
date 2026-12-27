// Dal profilo: quando i Germogli possono chiamare ad app chiusa, e il posto di cui seguire il tempo. Solo nell'app Android.
import { racconta } from '/comune/previsioni.js';
import { casa } from '/casa.js';

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DAY = 86_400_000;
export const haAvvisi = () => Boolean(casa.avvisi);

let trovati = null, dialog = null;
const ore = (k, v, min, max) => `<select data-scelta="${k}" aria-label="${k === 'da' ? 'Dalle' : 'Alle'}">${Array.from({ length: max - min + 1 }, (_, i) => `<option value="${min + i}" ${v === min + i ? 'selected' : ''}>${min + i}:00</option>`).join('')}</select>`;
function corpo() {
  const { avvisi: A, meteo: M } = casa, s = A.scelte(), luogo = M.luogo(), p = M.previsioni(), now = Date.now(), n = new Date(), oggi = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(), manca = s.attivi ? A.permessi() : [];
  return `<h3>Quando chiamano i Germogli</h3><label class="scatto"><input type="checkbox" data-scelta="attivi" ${s.attivi ? 'checked' : ''}><span>Possono chiamarmi quando l'app è chiusa</span></label>
    ${manca.length ? `<ul class="righe permessi">${manca.map((x) => `<li><span><small>${esc(x.testo)}</small></span><button data-a="permesso" data-id="${esc(x.k)}">Permetti</button></li>`).join('')}</ul>` : ''}
    ${s.attivi ? `<div class="riga ore"><span>Dalle</span>${ore('da', s.da, 6, 20)}<span>alle</span>${ore('a', s.a, 8, 23)}</div><label for="quanti">Quante volte al giorno, al massimo</label><select id="quanti" data-scelta="quanti">${[1, 2, 3, 4, 6, 8].map((x) => `<option ${s.quanti === x ? 'selected' : ''}>${x}</option>`).join('')}</select><div class="riga"><button data-a="prova">Fammi vedere un avviso</button></div>
    <p class="nota">Se hanno fame, sete, sonno, se si annoiano, se un temporale li spaventa. Dall'avviso li curi senza aprire il gioco. Dopo una visita aspettano due ore; se non passi, dal terzo giorno chiamano meno, e dopo una settimana smettono.</p>` : '<p class="nota">Sono spenti: nessuno ti chiama finché non lo decidi tu.</p>'}
    <h3>Il tempo fuori</h3>${luogo ? `<p>${p ? `${esc(racconta(p, { da: oggi, a: oggi + DAY }, now))}.` : `${esc(luogo)}: le previsioni arrivano appena c'è rete.`}</p><div class="riga"><button data-a="luogo-via">Togli questo posto</button></div>` : '<p>Scegli un posto e nel giardino farà il tempo che fa davvero. Senza, il giardino ha un tempo suo, di stagione.</p>'}
    <form class="riga unita"><input name="posto" placeholder="${luogo ? 'Un altro posto' : 'Il nome del paese o della città'}" aria-label="Il nome del paese o della città" maxlength="80" autocomplete="off"><button class="si">Cerca</button></form>
    ${trovati ? (trovati.length ? `<ul class="righe">${trovati.map((l, i) => `<li><span><b>${esc(l.nome)}</b><small>${esc(l.dove)}</small></span><button class="si" data-a="luogo" data-id="${i}">Questo</button></li>`).join('')}</ul>` : '<p>Non lo trovo. Prova con il comune più vicino.</p>') : ''}
    <p class="nota">Al servizio delle previsioni arrivano solo il nome che cerchi e le coordinate del posto scelto, arrotondate a una decina di chilometri, ogni tre ore circa. Mai la posizione del telefono. <a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>, licenza CC BY 4.0.</p>`;
}
const errore = (t = '') => { dialog.querySelector('.errore').textContent = t; };
/** Si rifà anche quando arrivano le previsioni o si torna dalle impostazioni di Android. */
export function rifaiAvvisi() { if (!dialog?.open) return; const t = dialog.scrollTop, scritto = dialog.querySelector('[name=posto]')?.value; dialog.querySelector('#avvisi-corpo').innerHTML = corpo(); if (scritto) dialog.querySelector('[name=posto]').value = scritto; dialog.scrollTop = t; }
export function apriAvvisi() { if (!haAvvisi()) return; dialog ??= prepara(); trovati = null; errore(); dialog.showModal(); rifaiAvvisi(); dialog.scrollTop = 0; }

function prepara() {
  const d = document.getElementById('avvisi'), pulito = () => { d.querySelector('[name=posto]').value = ''; };
  d.querySelector('#chiudi-avvisi').onclick = () => d.close();
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-a]'); if (!b) return; errore();
    try {
      if (b.dataset.a === 'permesso') casa.avvisi.permetti(b.dataset.id);
      if (b.dataset.a === 'prova') await casa.avvisi.prova();
      if (b.dataset.a === 'luogo') { casa.meteo.scegli(trovati[b.dataset.id]); trovati = null; pulito(); }
      if (b.dataset.a === 'luogo-via') casa.meteo.scegli(null);
    } catch (x) { errore(x.message); }
    rifaiAvvisi();
  });
  d.addEventListener('change', (e) => {
    const k = e.target.dataset.scelta; if (!k) return; const s = { ...casa.avvisi.scelte(), [k]: k === 'attivi' ? e.target.checked : Number(e.target.value) };
    errore(s.a > s.da ? '' : 'L\'ora di fine deve venire dopo quella di inizio'); if (s.a > s.da) casa.avvisi.cambia(s); rifaiAvvisi();
  });
  d.addEventListener('submit', async (e) => {
    e.preventDefault(); errore(); const nome = e.target.posto.value.trim(); if (nome.length < 2) return errore('Scrivi il nome del posto');
    try { trovati = await casa.meteo.cerca(nome); } catch (x) { return errore(x.message); }
    document.activeElement?.blur(); rifaiAvvisi();
  });
  return d;
}
