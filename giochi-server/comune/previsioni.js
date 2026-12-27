// Il tempo vero, anche quello dei prossimi giorni: legge la risposta di Open-Meteo e la racconta in italiano.
// Qui niente rete: la chiede la parte Android (Weather.kt), solo se la persona ha scelto un posto.
const HOUR = 3600_000, DAY = 24 * HOUR;
const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const oraDetta = (ms) => { const d = new Date(ms); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
function giornoDetto(ms, now) {
  const d = new Date(ms), n = new Date(now), mezzanotte = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  return { '-1': 'ieri', 0: 'oggi', 1: 'domani', 2: 'dopodomani' }[Math.round((mezzanotte(d) - mezzanotte(n)) / DAY)] ?? `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;
}
/** Da qui in su il vento si fa notare, se per il resto è bello: chilometri all'ora. */
const VENTO = 38;
/** I codici del tempo dell'Organizzazione meteorologica mondiale: [codice, cielo del giardino, come si dice]. */
const CODICI = new Map([
  [0, 'sole', 'sereno'], [1, 'sole', 'quasi sereno'], [2, 'nuvole', 'poco nuvoloso'], [3, 'nuvole', 'coperto'], [45, 'nebbia', 'nebbia'], [48, 'nebbia', 'nebbia gelata'],
  [51, 'pioggia', 'pioviggine'], [53, 'pioggia', 'pioviggine'], [55, 'pioggia', 'pioviggine fitta'], [56, 'pioggia', 'pioviggine che gela'], [57, 'pioggia', 'pioviggine che gela'],
  [61, 'pioggia', 'pioggia leggera'], [63, 'pioggia', 'pioggia'], [65, 'pioggia', 'pioggia forte'], [66, 'pioggia', 'pioggia che gela'], [67, 'pioggia', 'pioggia che gela'],
  [71, 'neve', 'neve leggera'], [73, 'neve', 'neve'], [75, 'neve', 'neve fitta'], [77, 'neve', 'nevischio'],
  [80, 'pioggia', 'rovesci'], [81, 'pioggia', 'rovesci'], [82, 'pioggia', 'rovesci forti'], [85, 'neve', 'rovesci di neve'], [86, 'neve', 'rovesci di neve'],
  [95, 'temporale', 'temporale'], [96, 'temporale', 'temporale con grandine'], [97, 'temporale', 'temporale forte'], [99, 'temporale', 'temporale con grandine'],
].map(([k, ...v]) => [k, v]));
const BAGNATO = ['pioggia', 'temporale', 'neve'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const cielo = (code, vento) => { const [c] = CODICI.get(code) ?? ['nuvole']; return vento >= VENTO && (c === 'sole' || c === 'nuvole') ? 'vento' : c; };
const detto = (code) => CODICI.get(code)?.[1] ?? 'tempo incerto';

/** file: { at, luogo: { nome }, dati: la risposta di Open-Meteo }. Restituisce null se non è utilizzabile. */
export function leggi(file) {
  const h = file?.dati?.hourly, d = file?.dati?.daily, n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  if (!Number.isFinite(file?.at) || !Array.isArray(h?.time) || !Array.isArray(h.weather_code)) return null;
  const ore = h.time.map((t, i) => ({ at: t * 1000, code: h.weather_code[i], condition: cielo(h.weather_code[i], n(h.wind_speed_10m?.[i]) ?? 0), temp: n(h.temperature_2m?.[i]) })).filter((x) => n(x.code) !== null);
  const giorni = (d?.time ?? []).map((t, i) => ({ at: t * 1000, code: n(d.weather_code?.[i]), max: n(d.temperature_2m_max?.[i]), min: n(d.temperature_2m_min?.[i]), pioggia: n(d.precipitation_probability_max?.[i]) })).filter((x) => x.code !== null);
  return ore.length ? { at: file.at, luogo: String(file.luogo?.nome ?? ''), ore, giorni } : null;
}
/** Che tempo dovrebbe fare in quel momento: { condition, temp }, o null se le previsioni non ci arrivano. */
export function previsto(p, at) { const x = p?.ore.findLast((o) => o.at <= at); return x && at - x.at < HOUR ? { condition: x.condition, temp: x.temp } : null; }

/** Le ore bagnate di un giorno: "Pioggia dalle 14 alle 18". */
function bagnate(p, da, a) {
  const out = [];
  for (const o of p.ore.filter((x) => x.at >= da && x.at < a && BAGNATO.includes(x.condition))) { const last = out.at(-1); if (last && last.a === o.at && last.condition === o.condition) last.a += HOUR; else out.push({ condition: o.condition, da: o.at, a: o.at + HOUR }); }
  return out.slice(0, 3).map((x) => `${x.condition} dalle ${oraDetta(x.da)} alle ${x.a === a ? '24' : oraDetta(x.a)}`);
}
const gradi = (g) => (g.min === null || g.max === null ? '' : `, fra ${Math.round(g.min)} e ${Math.round(g.max)} gradi`);
/** Risponde a "che tempo fa": da e a sono i giorni chiesti, nome come si chiamano. */
export function racconta(p, { da, a, nome }, now) {
  const giorni = p.giorni.filter((g) => g.at + DAY / 2 > da && g.at + DAY / 2 < a), dove = p.luogo ? ` a ${p.luogo}` : '';
  if (!giorni.length) { const last = p.giorni.at(-1); return last ? `Le previsioni arrivano fino a ${giornoDetto(last.at, now)}: più in là non voglio inventarle` : 'Le previsioni che ho sono vecchie: riprovo appena c\'è rete'; }
  const vecchie = now - p.at > 18 * HOUR ? `. Sono previsioni prese ${giornoDetto(p.at, now)} alle ${oraDetta(p.at)}` : '';
  if (giorni.length > 1) return `${cap(nome ?? 'i prossimi giorni')}${dove}: ${giorni.map((g) => `${giornoDetto(g.at, now)} ${detto(g.code)}${gradi(g)}`).join('. ')}${vecchie}`;
  const [g] = giorni, oggi = giornoDetto(g.at, now) === 'oggi', ora = oggi ? p.ore.findLast((o) => o.at <= now) : null, acqua = bagnate(p, oggi ? now - HOUR : da, a);
  const parti = [ora && now - ora.at < HOUR ? `Adesso${dove}: ${detto(ora.code)}${ora.temp === null ? '' : `, ${Math.round(ora.temp)} gradi`}. Oggi ${detto(g.code)}${gradi(g)}` : `${cap(giornoDetto(g.at, now))}${dove}: ${detto(g.code)}${gradi(g)}`];
  parti.push(acqua.length ? cap(acqua.join(', ')) : g.pioggia >= 30 ? `Probabilità di pioggia ${g.pioggia} per cento` : 'Niente pioggia in vista');
  return parti.join('. ') + vecchie;
}
