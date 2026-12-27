// Su Android vero (emulatore): il tempo fuori, le domande dell'orologio e i Germogli che chiamano ad app chiusa.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import http from 'node:http';
import { promisify } from 'node:util';

const later = promisify(execFile);

export async function provaAvvisi({ shell, js, until, has, click, wait, step, shot, start, APP, disconnect }) {
  const notes = () => shell('dumpsys', 'notification', '--noredact'), shown = () => /&quot;shown&quot;:\{&quot;id&quot;:&quot;([^&]+)/.exec(shell('run-as', APP, 'cat', 'shared_prefs/richiami.xml'))?.[1];
  /** L'avviso di un Germoglio come lo vede Android; null se non c'è. */
  const call = () => { const text = notes(), m = new RegExp(`NotificationRecord\\([^\\n]*${APP}[^\\n]* id=0 tag=richiamo`).exec(text); return m ? text.slice(m.index, m.index + 9000).split(/\n\s+NotificationRecord\(/)[0] : null; };
  /** Un tasto toccato nell'avviso: nell'emulatore lo preme un ricevitore che c'è solo nell'APK di prova. */
  const tap = (azione) => shell('am', 'broadcast', '-n', `${APP}/.telefono.TrialReceiver`, '--es', 'a', `com.sme1211.germoglio.RISPONDE.${azione}`, '--es', 'd', shown());
  const during = async (test, what, times = 30) => { for (let i = 0; i < times; i++) { if (test()) return; await wait(500); } shot('errore'); console.log(notes().split('\n').filter((l) => l.includes(APP)).slice(0, 12).join('\n')); throw new Error(`Non succede: ${what}`); };
  /** Come fa Android quando gli serve memoria: l'app sparisce, gli avvisi in programma restano. */
  const close = async () => { shell('input', 'keyevent', 'KEYCODE_HOME'); await wait(1500); disconnect(); let alive = ''; for (let i = 0; i < 8; i++) { shell('am', 'kill', APP); await wait(1500); try { alive = shell('pidof', APP); } catch { alive = ''; } if (!alive) break; } console.log(alive ? 'il processo è rimasto vivo' : 'processo chiuso'); };
  const apri = async () => { await js("document.querySelectorAll('dialog[open]').forEach((d) => d.close())"); await js('Germoglio.indietro()'); await click('#apri-abbina'); await click('[data-avvisi]'); await until("document.querySelector('#avvisi').open", 'la pagina degli avvisi'); };

  step('il tempo fuori: si sceglie un posto, e le coordinate escono arrotondate');
  const skies = [], cielo = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'), t0 = Math.floor(Date.now() / 3600_000) * 3600, ore = Array.from({ length: 48 }, (_, i) => t0 + i * 3600), giorni = [0, 1].map((g) => (Math.floor(Date.now() / 864e5) + g) * 86_400); skies.push(q.url); r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(u.pathname === '/v1/search' ? { results: [{ id: 1, name: 'Borgo Prova', latitude: 41.8967, longitude: 12.4822, admin2: 'Provincia finta', country: 'Italia' }] } : { hourly: { time: ore, temperature_2m: ore.map(() => 12), weather_code: ore.map((_, i) => (i < 6 ? 95 : 1)), wind_speed_10m: ore.map(() => 5) }, daily: { time: giorni, weather_code: [95, 1], temperature_2m_max: [15, 14], temperature_2m_min: [8, 7], precipitation_probability_max: [90, 5] } })); }).listen(8084, '0.0.0.0');
  await apri(); await js("(document.querySelector('#avvisi [name=posto]').value = 'borgo prova', document.querySelector('#avvisi form').requestSubmit())"); await click('#avvisi [data-a=luogo]'); await until("Nativo.leggi('meteo').includes('hourly')", 'arrivano le previsioni');
  assert.ok(skies.some((u) => /latitude=41\.9&longitude=12\.5&/.test(u)), `coordinate non arrotondate: ${skies}`); await until("/temporale/i.test(document.querySelector('#avvisi-corpo').innerText)", 'le previsioni si leggono'); await wait(300); shot('n1-avvisi');

  step('gli avvisi: spenti, poi accesi da chi gioca');
  assert.equal(await js("JSON.parse(Nativo.leggi('richiami') || '{}').scelte?.attivi ?? false"), false, 'di partenza sono spenti'); assert.equal(call(), null);
  shell('pm', 'grant', APP, 'android.permission.POST_NOTIFICATIONS'); await click('#avvisi [data-scelta=attivi]'); await click('#avvisi [data-a=prova]'); await during(call, 'l\'avviso di prova'); shot('n2-accesi'); await js("document.querySelector('#avvisi').close()");
  await close(); shell('cmd', 'statusbar', 'expand-notifications'); await wait(1500); shot('n3-chiama'); shell('cmd', 'statusbar', 'collapse'); await wait(700);
  tap('carezza'); await during(() => /è content[oa]/.test(call() ?? ''), 'la coccola ad app chiusa', 90); await start(); await wait(1500); assert.equal(call(), null, 'aperto il giardino, l\'avviso se ne va');
  shell('input', 'keyevent', 'KEYCODE_HOME'); await wait(2500); assert.match(shell('dumpsys', 'alarm'), new RegExp(`${APP}[\\s\\S]*CHIAMA`), 'la prossima chiamata è in programma');
  await js("Nativo.richiami(JSON.stringify([{ id: 'vero', at: Date.now() + 5000, fino: Date.now() + 3600000, tipo: 'fame', chi: [], titolo: 'Qualcuno ha fame', testo: 'Prova', azioni: [], ritratto: '' }]))"); await close(); await during(() => /Qualcuno ha fame/.test(call() ?? ''), 'chiama da solo, con l\'app chiusa', 240); await start();

  step('orologio: le domande via Bluetooth, con il giardino aperto e con l\'app chiusa');
  // Nell'emulatore l'orologio non c'è: un ricevitore presente solo nell'APK di prova fa le stesse domande.
  const wrist = async (m, p, b) => { const t = Date.now(), { stdout: out } = await later('adb', ['shell', 'am', 'broadcast', '--receiver-foreground', '-n', `${APP}/.telefono.TrialReceiver`, '--es', 'm', m, '--es', 'p', `'${p}'`, ...(b ? ['--es', 'b', `'${encodeURIComponent(JSON.stringify(b))}'`] : [])]), r = /result=(\d+), data="(.*)"/.exec(out); if (!r) throw new Error(`Orologio, ${p}: ${out}`); const text = decodeURIComponent(r[2]); console.log(`${m} ${p}: ${r[1]}, ${text.length} caratteri, ${Date.now() - t} ms`); return { status: Number(r[1]), body: text.startsWith('<') ? text : JSON.parse(text) }; };
  const good = async (...a) => { const r = await wrist(...a); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
  const { id: me } = await good('POST', '/api/abbina', {}); assert.match(me, /-polso$/);
  const seed = (await good('POST', '/api/semi', { nome: 'Polsino' })).creature.id; await has('Polsino'); await close();
  await good('POST', `/api/germogli/${seed}/luogo`, { dove: 'con-me' });
  await good('POST', '/api/passi', { giorni: [{ date: shell('date', '+%F'), steps: 4321, floors: 3 }] });
  const mine = (await good('GET', '/api/stato')).creatures.find((c) => c.id === seed); assert.deepEqual([mine.place.id, mine.today.steps], [me, 4321]);
  assert.match(await good('GET', `/api/germogli/${seed}/disegno?umore=felice&addosso=&sonno=0`), /^<svg/);
  assert.equal((await good('POST', '/api/ritorno', { azioni: [{ n: 1, k: 'gioco', id: seed, gioco: 'corda', punti: 7, at: Date.now() }] })).ricevute, 1);
  for (const p of ['/api/altro', '/api/parla', '/api/oggi']) assert.equal((await wrist('POST', p, {})).status, 404, p);
  await start(); assert.equal(await js(`JSON.parse(Nativo.leggi('giardino')).stato.creatures['${seed}'].place`), me, 'il giardino sa chi è al polso');
  await good('POST', `/api/germogli/${seed}/luogo`, { dove: 'giardino' }); await wait(500); shot('n4-orologio'); cielo.close();
}
