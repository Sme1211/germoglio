// I profili dei giocatori: un nickname, una password e tutti i dispositivi che vogliono.
// La password non si salva mai: resta solo un'impronta scrypt con il suo sale.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { GardenError, cleanName } from './garden.js';

const MIN_PASSWORD = 8;
const MAX_WRONG = 5;
const PAUSE = 10 * 60_000;
const same = (nick) => nick.normalize('NFKC').toLowerCase();
const print = (password, salt) => scryptSync(password.normalize('NFKC'), Buffer.from(salt, 'hex'), 32);

export class Profiles {
  constructor(garden) { this.garden = garden; this.wrong = new Map(); }
  get all() { return Object.values(this.garden.state.players); }
  find(nick) { const key = same(cleanName(nick, '')); return this.all.find((p) => same(p.nick) === key) ?? null; }

  /** Il primo profilo eredita quello che c'era prima dei profili: dispositivi, passi e Germogli. */
  create(nick, password) {
    const clean = cleanName(nick, '');
    if ([...clean].length < 2) throw new GardenError('Il nickname deve avere almeno 2 caratteri');
    if (this.find(clean)) throw new GardenError('Nickname già preso: se è il tuo, entra con la password', 409);
    const { state } = this.garden;
    const first = !this.all.length;
    const player = { id: this.garden.newId(), nick: clean, createdAt: this.garden.now() };
    this.setPassword(player, password);
    state.players[player.id] = player;
    if (first) {
      for (const d of Object.values(state.devices)) d.player ??= player.id;
      for (const c of Object.values(state.creatures)) c.by ??= player.id;
      if (state.people.casa) { state.people[player.id] = state.people.casa; delete state.people.casa; }
    }
    return player;
  }

  setPassword(player, password) {
    const text = typeof password === 'string' ? password : '';
    if ([...text].length < MIN_PASSWORD || text.length > 200) throw new GardenError(`La password deve avere almeno ${MIN_PASSWORD} caratteri`);
    const salt = randomBytes(16).toString('hex');
    player.pass = { salt, hash: print(text, salt).toString('hex') };
    this.wrong.delete(player.id);
  }

  /** Dopo cinque password sbagliate quel profilo si ferma dieci minuti. */
  enter(nick, password) {
    const player = this.find(nick);
    const no = () => new GardenError('Nickname o password sbagliati', 403);
    if (!player) throw no();
    const now = this.garden.now();
    let w = this.wrong.get(player.id);
    if (w && now >= w.until) w = null;
    if (w && w.n >= MAX_WRONG) throw new GardenError('Troppi tentativi: riprova fra dieci minuti', 429);
    const text = typeof password === 'string' ? password.slice(0, 200) : '';
    if (!timingSafeEqual(print(text, player.pass.salt), Buffer.from(player.pass.hash, 'hex'))) {
      this.wrong.set(player.id, { n: (w?.n ?? 0) + 1, until: now + PAUSE });
      throw no();
    }
    this.wrong.delete(player.id);
    return player;
  }
}
