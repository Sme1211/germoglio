// Le parole che cambiano tra maschio e femmina. Dentro il gioco i nomi restano al maschile (sono chiavi).
const FEMALE = {
  Scalatore: 'Scalatrice', Notturno: 'Notturna', Sereno: 'Serena', Festoso: 'Festosa', Esploratore: 'Esploratrice',
  Lunatico: 'Lunatica', Pellegrino: 'Pellegrina', Messaggero: 'Messaggera', Astronomo: 'Astronoma', Sognatore: 'Sognatrice',
  Giardiniere: 'Giardiniera', Pantofolaio: 'Pantofolaia', 'Padrone di casa': 'Padrona di casa', Armonioso: 'Armoniosa',
  Morbidone: 'Morbidona', Dormiglione: 'Dormigliona', Spettinato: 'Spettinata',
  timido: 'timida', curioso: 'curiosa', pigro: 'pigra', spavaldo: 'spavalda', burlone: 'burlona', sognatore: 'sognatrice',
  brontolone: 'brontolona', goloso: 'golosa', vanitoso: 'vanitosa', saggio: 'saggia', pasticcione: 'pasticciona', adulto: 'adulta',
  Tranquillo: 'Tranquilla', Scatenato: 'Scatenata', 'Pieno di coccole': 'Piena di coccole', Orgoglioso: 'Orgogliosa', Beato: 'Beata',
  Curioso: 'Curiosa', Annoiato: 'Annoiata', Stanco: 'Stanca', Assonnato: 'Assonnata', Accaldato: 'Accaldata', Infreddolito: 'Infreddolita',
  Imbronciato: 'Imbronciata', Arrabbiato: 'Arrabbiata', Spaventato: 'Spaventata',
};
export const gendered = (word, sex) => (sex === 'femmina' && FEMALE[word]) || word;
