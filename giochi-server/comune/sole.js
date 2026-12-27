// Alba e tramonto di un giorno, in un posto. È l'equazione del sorgere del sole: sbaglia di un paio di minuti, e qui bastano.
const RAD = Math.PI / 180, DAY = 864e5, MIN = 60_000, ZERO = Date.UTC(2000, 0, 1, 12), sin = (x) => Math.sin(x * RAD);
/** Senza un posto scelto: la latitudine dell'Italia di mezzo e il meridiano del fuso orario di questo schermo. */
function qui(d) { const inverno = Math.max(new Date(d.getFullYear(), 0, 1).getTimezoneOffset(), new Date(d.getFullYear(), 6, 1).getTimezoneOffset()); return { lat: 42.5, lon: -inverno / 4 }; }

/** dove: { lat, lon }. Restituisce { sorge, tramonta } in millisecondi, per il giorno di calendario di at. */
export function sole(at, dove) {
  const d = new Date(at), { lat, lon } = Number.isFinite(dove?.lat) && Number.isFinite(dove?.lon) ? dove : qui(d), n = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12) - ZERO) / DAY) - lon / 360;
  const m = 357.5291 + 0.98560028 * n, l = m + 1.9148 * sin(m) + 0.02 * sin(2 * m) + 0.0003 * sin(3 * m) + 282.9372, mezzo = n + 0.0053 * sin(m) - 0.0069 * sin(2 * l);
  const decl = Math.asin(sin(l) * sin(23.4397)) / RAD, cos = (sin(-0.833) - sin(lat) * sin(decl)) / (Math.cos(lat * RAD) * Math.cos(decl * RAD)), meta = Math.acos(Math.max(-1, Math.min(1, cos))) / RAD / 360;
  return { sorge: ZERO + (mezzo - meta) * DAY, tramonta: ZERO + (mezzo + meta) * DAY };
}
/** Fuori c'è luce: tra l'alba e il tramonto. */
export const chiaro = (at, dove) => { const s = sole(at, dove), t = Number(at); return t >= s.sorge && t < s.tramonta; };
/** L'ora come la vede il giardino. L'aria si tinge un po' prima dell'alba e resta tinta un po' dopo il tramonto. */
export function momento(at, dove) {
  const { sorge, tramonta } = sole(at, dove), t = Number(at);
  if (t < sorge - 40 * MIN || t >= tramonta + 40 * MIN) return 'notte';
  return t < sorge + 80 * MIN ? 'alba' : t < tramonta - 70 * MIN ? 'giorno' : 'sera';
}
