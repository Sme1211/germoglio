// Le canzoni di Ninna nanna: melodie tradizionali o di autori morti da più di un secolo, quindi libere, più una nostra.
// Scrittura: NOTA/durata, in unità "beat" (senza durata vale 1; r è una pausa). chords: un accordo ogni "bar" unità.
export const SONGS = [
  { key: 'brahms', name: 'Ninna nanna di Brahms', beat: 0.58, bar: 3, pickup: 1, shift: 0,
    notes: 'E4/.5 E4/.5 | G4/1.5 E4/.5 E4 | G4/2 E4/.5 G4/.5 | C5 B4/1.5 A4/.5 | A4 G4 D4/.5 E4/.5 | F4 D4 D4/.5 E4/.5 | F4/2 D4/.5 F4/.5 | B4/.5 A4/.5 G4 B4 | C5/2 C4/.5 C4/.5 | C5/2 A4/.5 F4/.5 | G4/2 E4/.5 C4/.5 | F4 G4 A4 | G4/2 C4/.5 C4/.5 | C5/2 A4/.5 F4/.5 | G4/2 E4/.5 C4/.5 | F4 E4 D4 | C4/3',
    chords: 'C C C G G G G C F C F C F C G C' },
  { key: 'stellina', name: 'Brilla brilla stellina', beat: 0.5, bar: 2, shift: 3,
    notes: 'C4 C4 G4 G4 A4 A4 G4/2 | F4 F4 E4 E4 D4 D4 C4/2 | G4 G4 F4 F4 E4 E4 D4/2 | G4 G4 F4 F4 E4 E4 D4/2 | C4 C4 G4 G4 A4 A4 G4/2 | F4 F4 E4 E4 D4 D4 C4/2',
    chords: 'C C F C F C G C C F C G C F C G C C F C F C G C' },
  { key: 'astro', name: 'Astro del ciel', beat: 0.36, bar: 6, shift: 0,
    notes: 'G4/1.5 A4/.5 G4 E4/3 | G4/1.5 A4/.5 G4 E4/3 | D5/2 D5 B4/3 | C5/2 C5 G4/3 | A4/2 A4 C5/1.5 B4/.5 A4 | G4/1.5 A4/.5 G4 E4/3 | A4/2 A4 C5/1.5 B4/.5 A4 | G4/1.5 A4/.5 G4 E4/3 | D5/2 D5 F5/1.5 D5/.5 B4 | C5/3 E5/3 | C5 G4 E4 G4/1.5 F4/.5 D4 | C4/6',
    chords: 'C C G C F C F C G C C C' },
  { key: 'martino', name: 'Fra Martino campanaro', beat: 0.46, bar: 4, shift: 5,
    notes: 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4/2 | E4 F4 G4/2 | G4/.5 A4/.5 G4/.5 F4/.5 E4 C4 | G4/.5 A4/.5 G4/.5 F4/.5 E4 C4 | C4 G3 C4/2 | C4 G3 C4/2 | C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4/2 | E4 F4 G4/2 | G4/.5 A4/.5 G4/.5 F4/.5 E4 C4 | G4/.5 A4/.5 G4/.5 F4/.5 E4 C4 | C4 G3 C4/2 | C4 G3 C4/2',
    chords: 'C C C C C C C C C C C C C C C C' },
  { key: 'luna', name: 'Al chiaro di luna', beat: 0.42, bar: 4, shift: 5,
    notes: 'C4 C4 C4 D4 | E4/2 D4/2 | C4 E4 D4 D4 | C4/4 | C4 C4 C4 D4 | E4/2 D4/2 | C4 E4 D4 D4 | C4/4 | D4 D4 D4 D4 | A3/2 A3/2 | D4 C4 B3 A3 | G3/4 | C4 C4 C4 D4 | E4/2 D4/2 | C4 E4 D4 D4 | C4/4',
    chords: 'C G C C C G C C G D D G C G C C' },
  { key: 'elisa', name: 'Per Elisa', beat: 0.2, bar: 6, pickup: 2, shift: 0,
    notes: 'E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4/2 r C4 E4 A4 | B4/2 r E4 G#4 B4 | C5/2 r E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4/2 r C4 E4 A4 | B4/2 r E4 C5 B4 | A4/4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4/2 r C4 E4 A4 | B4/2 r E4 G#4 B4 | C5/2 r E4 E5 D#5 | E5 D#5 E5 B4 D5 C5 | A4/2 r C4 E4 A4 | B4/2 r E4 C5 B4 | A4/6',
    chords: '- Am E Am - Am E Am - Am E Am - Am E Am' },
  { key: 'gioia', name: 'Inno alla gioia', beat: 0.5, bar: 4, shift: 0,
    notes: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4/1.5 D4/.5 D4/2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4/1.5 C4/.5 C4/2 | D4 D4 E4 C4 | D4 E4/.5 F4/.5 E4 C4 | D4 E4/.5 F4/.5 E4 D4 | C4 D4 G3/2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4/1.5 C4/.5 C4/2',
    chords: 'C G C G C G C C G G G G C G C C' },
  { key: 'giardino', name: 'La ninna del giardino', beat: 0.56, bar: 3, shift: 0,
    notes: 'G4/2 E4 | G4/2 E4 | A4 G4 E4 | D4/3 | F4/2 D4 | F4/2 D4 | G4 F4 D4 | C4/3 | E4 G4 C5 | B4/2 A4 | G4/2 E4 | F4/3 | D4 F4 A4 | G4/2 E4 | D4/2 D4 | C4/3',
    chords: 'C C C G G G G C C G C F G C G C' },
];
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => { const [, k, sharp, o] = /^([A-G])(#?)(\d)$/.exec(n); return STEPS[k] + (sharp ? 1 : 0) + 12 * (Number(o) + 1); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const CHORDS = { C: [48, 52, 55], F: [53, 57, 60], G: [43, 50, 55], D: [50, 54, 57], Am: [45, 52, 57], E: [40, 52, 56] };

/**
 * La canzone pronta da suonare: { notes, bass, taps, length }, con i tempi in secondi.
 * taps: quando si dondola, sulle note che portano il tempo e mai troppo vicine tra loro.
 */
export function songOf({ notes, beat, bar, pickup = 0, shift, chords }) {
  const out = [], taps = [];
  let at = 0;
  for (const token of notes.split(/[\s|]+/)) {
    const [name, len = '1'] = token.split('/'), beats = Number(len);
    if (name !== 'r') {
      out.push({ at: at * beat, long: beats * beat, hz: hz(midi(name) + shift) });
      const inBar = (((at - pickup) % bar) + bar) % bar, strong = at >= pickup && (inBar === 0 || (beats * beat >= 0.45 && Number.isInteger(inBar)));
      if (strong && at * beat - (taps.at(-1)?.at ?? -9) >= 0.85) taps.push({ at: at * beat, hz: hz(midi(name) + shift) });
    }
    at += beats;
  }
  const bass = chords.split(' ').flatMap((c, i) => (c === '-' ? [] : CHORDS[c].map((m, j) => ({ at: (pickup + (i + j / 3) * bar) * beat, long: 0.9, hz: hz(m + shift) }))));
  return { notes: out, bass, taps, length: at * beat };
}
