// I nomi delle feste che regalano un seme, senza i disegni: bastano a chi deve solo riconoscerli, come il postino.
// Stesso ordine di SEMI_FESTA in feste-semi.js: entra nell'impronta della busta (lo controlla test/feste.test.js).
export const FESTE_SEMI = ['valentino', 'carnevale', 'papa', 'mamma', 'ferragosto', 'immacolata', 'natale', 'capodanno', 'epifania', 'halloween', 'pasqua', 'compleanno'];
export const eSegnoFesta = (segno) => { const m = /^([a-z]+):[1-6]$/.exec(segno ?? ''); return Boolean(m && FESTE_SEMI.includes(m[1])); };
