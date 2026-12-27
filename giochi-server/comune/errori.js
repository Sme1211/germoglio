// Le due cose che servono a tutti i pezzi del gioco: un errore previsto, con il testo da mostrare, e un nome pulito.
export class GardenError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function cleanName(value, fallback) {
  const name = String(value ?? '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim();
  return [...name].slice(0, 20).join('') || fallback;
}
