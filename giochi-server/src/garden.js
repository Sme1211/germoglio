// Il giardino sul server: le regole di tutti (comune/house.js) più i dispositivi che possono agire.
import { randomBytes, createHash } from 'node:crypto';
import { House, GardenError, GARDEN, cleanName } from '../comune/house.js';

export { GardenError, GARDEN, MAX_GROWING, localDay, cleanName } from '../comune/house.js';
const KINDS = ['orologio', 'telefono', 'tablet', 'pc', 'browser'];
const sha = (text) => createHash('sha256').update(text).digest('hex');

export class Garden extends House {
  addDevice(name, kind, player = null) {
    const token = randomBytes(24).toString('base64url');
    const id = this.newId();
    const type = KINDS.includes(kind) ? kind : 'browser';
    this.state.devices[id] = { id, name: cleanName(name, type), kind: type, player, hash: sha(token), createdAt: this.now(), days: {} };
    return { id, token };
  }
  deviceFor(token) {
    if (!token) return null;
    const hash = sha(token);
    return Object.values(this.state.devices).find((d) => d.hash && !d.di && d.hash === hash) ?? null;
  }
  removeDevice(id) {
    if (!this.state.devices[id]) throw new GardenError('Dispositivo sconosciuto', 404);
    // Se ne va anche l'orologio che parlava attraverso di lui.
    for (const gone of [id, `${id}-polso`]) {
      for (const c of Object.values(this.state.creatures)) if (c.place === gone) c.place = GARDEN;
      delete this.state.devices[gone];
    }
  }
  /** Il giardino da portare fuori casa: tutto tranne password, impronte dei token, i passi degli altri schermi e il compleanno degli altri. */
  copy(deviceId) {
    const { players, devices, ...rest } = this.state, mine = devices[deviceId]?.player;
    return {
      ...rest,
      players: Object.fromEntries(Object.values(players).map(({ id, nick, createdAt, nascita }) => [id, { id, nick, createdAt, ...(id === mine && nascita && { nascita }) }])),
      devices: Object.fromEntries(Object.values(devices).map(({ id, name, kind, player, createdAt, days, lastAction, di }) => [id, { id, name, kind, player, createdAt, ...(di && { di }), days: id === deviceId || di === deviceId ? days : {}, ...(id === deviceId && { lastAction }) }])),
    };
  }
}
