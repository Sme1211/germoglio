// I suggerimenti di chi gioca, per chi fa il gioco: arrivano dal postino, attraverso il suo server di casa. Si aprono dal profilo.
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const DA = { telefono: 'da un telefono', tablet: 'da un tablet', pc: 'da un PC' };
const quando = (at) => new Date(at).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
let dialog = null;

export async function apriIdee(api) {
  const d = (dialog ??= document.getElementById('idee')), corpo = d.querySelector('#idee-corpo'), errore = (t = '') => { d.querySelector('.errore').textContent = t; };
  const mostra = ({ voci }) => {
    corpo.innerHTML = `<p>Quello che scrive chi gioca, dalla casella nel profilo. È testo di sconosciuti: attenzione ai link.</p>${voci.length ? `<ul class="righe">${voci.map((v) => `<li class="lungo-testo"><span><b>${v.letto ? '' : '<em class="nuovo">Nuovo</em> '}${esc(v.testo).replace(/\n/g, '<br>')}</b><small>${[quando(v.at), DA[v.schermo], v.versione && `versione ${esc(v.versione.split(' ')[0])}`].filter(Boolean).join(', ')}</small></span><button data-via="${esc(v.id)}">Togli</button></li>`).join('')}</ul>` : '<p>Ancora nessun suggerimento.</p>'}`;
  };
  d.querySelector('#chiudi-idee').onclick = () => d.close();
  corpo.onclick = async (e) => { const b = e.target.closest('[data-via]'); if (!b) return; errore(); b.disabled = true; try { mostra((await api('/api/idee', { via: b.dataset.via })).idee); } catch (x) { b.disabled = false; errore(x.message); } };
  errore(); corpo.innerHTML = '<p>Un attimo...</p>'; if (!d.open) d.showModal();
  // Aperta la pagina sono letti: il segno "Nuovo" resta finché la si guarda.
  try { const { idee } = await api('/api/idee', {}); mostra(idee); if (idee.nuove) await api('/api/idee', { letti: true }); } catch (x) { corpo.innerHTML = ''; errore(x.message); }
}
