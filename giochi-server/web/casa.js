// Il filo tra la pagina e la casa dei Germogli. Qui è il server di casa, via rete; l'app del telefono
// mette al suo posto app/casa.js, che ha le stesse funzioni ma tiene il giardino dentro di sé.
let token = null;
try { token = localStorage.getItem('germoglio-token'); } catch { /* memoria non disponibile */ }
let lost = () => {}, lock = null, mio = null, flusso = null, ascolta = () => {};
function setToken(value) {
  const altro = value !== token; token = value; if (!value) mio = null;
  if (altro) ascolta();
  try { if (value) localStorage.setItem('germoglio-token', value); else localStorage.removeItem('germoglio-token'); } catch { /* resta valido finché la pagina è aperta */ }
}
const auth = () => (token ? { authorization: `Bearer ${token}` } : {});

export const casa = {
  /** true quando la pagina vive dentro l'app e può portare un Germoglio con sé. */
  portatile: false,
  schermo: 'browser',
  /** Cosa fare quando l'abbinamento non vale più. */
  suPerso(run) { lost = run; },
  abbinato: () => Boolean(token),
  async api(path, body) {
    let res;
    try { res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', ...auth() }, body: JSON.stringify(body) }); } catch { throw new Error('Il server non risponde'); }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) { setToken(null); lost(); }
    if (!res.ok) throw new Error(data.errore ?? 'Qualcosa non ha funzionato');
    if (data.token) setToken(data.token);
    return data;
  },
  esci() { setToken(null); casa.tieni(null); },
  /** Il seme che si ha in mano finché non si pianta: resta anche se la pagina si chiude mentre si pensa al nome. */
  mano() { try { return JSON.parse(localStorage.getItem('germoglio-mano')); } catch { return null; } },
  tieni(mano) { try { if (mano) localStorage.setItem('germoglio-mano', JSON.stringify(mano)); else localStorage.removeItem('germoglio-mano'); } catch { /* resta finché la pagina è aperta */ } },
  /** Chi sei su questo schermo: null senza abbinamento, senza player se manca ancora il nickname. */
  async io() {
    if (!token) return null;
    const res = await fetch('/api/io', { headers: auth() }).catch(() => null);
    if (res?.status === 401) { setToken(null); lost(); return null; }
    return res?.ok ? (mio = await res.json()) : undefined;
  },
  /** Il compleanno di chi gioca, se l'ha detto. */
  nascita: () => mio?.player?.nascita ?? null,
  async diNascita(n, cambia = false) { const r = await casa.api('/api/nascita', { ...n, cambia }); if (mio?.player) mio.player.nascita = r.nascita; },
  async collezione() {
    const res = await fetch('/api/collezione', { headers: auth() });
    if (!res.ok) throw new Error();
    return res.json();
  },
  /**
   * Riceve lo stato a ogni novità; onProblem(testo) quando manca il collegamento, onProblem(null) quando torna.
   * Niente EventSource: non sa dire chi è, e il server parla solo con chi conosce. Il server manda un segno di vita ogni 25 secondi.
   */
  segui(onState, onProblem) {
    ascolta = async () => {
      flusso?.abort();
      if (!token) { onProblem(null); return onState({ creatures: [] }); }
      const io = flusso = new AbortController();
      while (!io.signal.aborted) {
        const giro = new AbortController(), basta = () => giro.abort(); io.signal.addEventListener('abort', basta);
        let muto = setTimeout(basta, 60_000);
        try {
          const res = await fetch('/api/eventi', { headers: auth(), signal: giro.signal });
          if (res.status === 401 && !io.signal.aborted) { setToken(null); return lost(); }
          if (!res.ok) throw new Error();
          const lettore = res.body.pipeThrough(new TextDecoderStream()).getReader();
          for (let testo = ''; ;) {
            const { done, value } = await lettore.read(); if (done || io.signal.aborted) break;
            clearTimeout(muto); muto = setTimeout(basta, 60_000);
            const pezzi = (testo + value).split('\n\n'); testo = pezzi.pop();
            for (const p of pezzi) { const riga = p.split('\n').find((r) => r.startsWith('data: ')); if (riga) { onProblem(null); onState(JSON.parse(riga.slice(6))); } }
          }
        } catch { /* si riprova */ } finally { clearTimeout(muto); io.signal.removeEventListener('abort', basta); }
        if (io.signal.aborted) return;
        onProblem('Senza collegamento al server, riprovo da solo');
        await new Promise((ok) => setTimeout(ok, 3000));
      }
    };
    ascolta();
  },
  /** Un file da tenere: il browser lo mette tra gli scaricati. Restituisce cosa dire, o niente. */
  async salvaFile(nome, bytes) { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([bytes])); a.href = url; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); return `${nome}: è tra i file scaricati`; },
  /** Durante una meditazione lo schermo non si spegne, se il browser lo permette. */
  sveglio(si) { if (si) navigator.wakeLock?.request('screen').then((l) => { lock = l; }, () => {}); else { lock?.release(); lock = null; } },
  /** Pagine in più che solo l'app possiede. */
  avvio() {},
};
