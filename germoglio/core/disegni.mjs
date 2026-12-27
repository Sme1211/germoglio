// Rifà i 60 disegni con cui i test controllano che l'orologio li capisca: node germoglio/core/disegni.mjs
// Va lanciato quando cambia la struttura di giochi-server/comune/draw.js. Al polso i disegni sono a tinte piatte: luce spenta.
import { writeFileSync } from 'node:fs';
import { drawGermoglio } from '../../giochi-server/comune/draw.js';
import { MUTATIONS, newGenome } from '../../giochi-server/comune/genome.js';
import { AXES, LOOKS } from '../../giochi-server/comune/growth.js';
import { MOODS } from '../../giochi-server/comune/mood.js';
import { WEARS } from '../../giochi-server/comune/names.js';

const moods = Object.keys(MOODS), looks = Object.keys(LOOKS);
// Le fasi girano 0, 1, 2, 3: i primi tre e quelli di posto 3, 7, 11 servono anche alle schermate di prova.
// Dal posto 20 ci sono tutte le mutazioni: sono loro a usare sfumature e bagliori, che per caso non capiterebbero mai.
const dna = (i) => ({ ...newGenome(`polso-${i}`), ...(i >= 20 && i < 20 + MUTATIONS.length * 2 ? { mutation: MUTATIONS[(i - 20) % MUTATIONS.length] } : {}) });
const all = Array.from({ length: 60 }, (_, i) => drawGermoglio(dna(i), { stage: i === 8 ? 3 : i % 4, axes: i % 4 === 3 ? [AXES[i % 6]] : [], look: i % 5 === 4 ? looks[i % looks.length] : 'normale', mood: moods[i % moods.length], wear: i % 6 === 5 ? WEARS[i % WEARS.length] : null, sleep: i % 9 === 8 && i !== 8, luce: null }));
if (all.some((d) => d.includes('\n'))) throw new Error('un disegno va su più righe');
writeFileSync(new URL('src/test/resources/disegni/tutti.txt', import.meta.url), `${all.join('\n')}\n`);
console.log(`${all.length} disegni`);
