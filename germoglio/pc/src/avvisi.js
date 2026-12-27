// Quando un Germoglio si fa sentire. Principio del gioco: mai punizioni, mai insistenza.
// Al massimo un avviso di cura al giorno, mai di notte; una crescita si racconta appena succede.
import { CARE_LIMIT, STAGES } from '../gioco/comune/growth.js';
import { localDay } from '../gioco/comune/house.js';

export const FROM = 16, TO = 21;
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`);

/**
 * @param creatures le creature come le vedono gli schermi (House.view)
 * @param memory quello ricordato dalla volta prima: { fasi: { id: numero }, cura: 'AAAA-MM-GG' }
 * @returns { avvisi: [{ titolo, testo }], memoria }
 */
export function notices(creatures, memory, now = Date.now()) {
  const was = memory?.fasi ?? null, today = localDay(now), hour = new Date(now).getHours();
  const memoria = { fasi: Object.fromEntries(creatures.map((c) => [c.id, c.stage])), cura: memory?.cura ?? null };
  const avvisi = [];
  // La prima volta si guarda e basta: non si annuncia quello che c'era già.
  if (was) for (const c of creatures) {
    if (c.stage <= (was[c.id] ?? c.stage)) continue;
    const o = c.sex === 'femmina' ? 'a' : 'o';
    avvisi.push({ titolo: `${c.name} è cresciut${o}`, testo: c.stage === 3 ? `È adult${o}: ${c.kind}.` : `Adesso è un ${STAGES[c.stage]}.` });
  }
  if (hour >= FROM && hour < TO && memoria.cura !== today) {
    const thirsty = creatures.filter((c) => c.today.water === CARE_LIMIT.acqua).map((c) => c.name);
    const cuddly = creatures.filter((c) => c.today.pets === CARE_LIMIT.carezza).map((c) => c.name);
    const [who, wish] = thirsty.length ? [thirsty, 'un po\' d\'acqua'] : [cuddly, 'una carezza'];
    if (who.length) {
      const names = who.length > 3 ? `${who.slice(0, 3).join(', ')} e altri` : list(who);
      avvisi.push({ titolo: 'Dal giardino', testo: `${names} ${who.length > 1 ? 'gradirebbero' : 'gradirebbe'} ${wish}.` });
      memoria.cura = today;
    }
  }
  return { avvisi, memoria };
}
