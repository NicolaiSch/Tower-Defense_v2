// Gleicht Karten aus und schreibt data/calibration.js. Maßstab: Der automatische Spieler gewinnt jedes Level auf
// Anfänger OHNE dauerhafte Skills mit einer kleinen Reserve. Aufruf nach Änderungen an Türmen, Karten oder Wirtschaft:
// node tools/calibrate.mjs
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { playBot, orderFor } from './bot.mjs';
import { campaignConfig, challengeConfig } from '../js/gameplay/modes.js';
import { LEVEL_BY_ID } from '../data/levels.js';
import { CHALLENGES } from '../data/modes.js';

/** Reserve: So viel mehr Gegnerleben würde der automatische Spieler noch verkraften. */
export const reserve = (L) => (L < 4 ? 2.4 - L * 0.2 : L < 12 ? 1.6 : 1.35);
const jobs = [...[...LEVEL_BY_ID.values()].map((l) => [l.id, l.L]), ...CHALLENGES.map((c) => [c.id, c.L])];
const make = (id) => (id.startsWith('c-') ? challengeConfig(id, 1) : campaignConfig(id, 0));
function calibrate(id, L) {
  let lo = 0.04, hi = 30; const order = orderFor(make(id).allowed);
  for (let i = 0; i < 9; i++) { const m = Math.sqrt(lo * hi), c = make(id); c.runId = 'bot'; c.cal = m; if (playBot(c, {}, { order }).s.phase === 'won') lo = m; else hi = m; }
  return Math.round(Math.max(0.05, lo / reserve(L)) * 100) / 100;
}
if (!isMainThread) { for (const [id, L] of workerData) parentPort.postMessage([id, calibrate(id, L)]); }
else {
  const n = Math.max(1, availableParallelism()), out = {};
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, bad) => { const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % n === k) }); w.on('message', ([id, v]) => { out[id] = v; }); w.on('error', bad); w.on('exit', ok); })));
  const sorted = Object.fromEntries(jobs.map(([id]) => [id, out[id]]));
  writeFileSync(new URL('../data/calibration.js', import.meta.url), '// Automatisch erzeugt von tools/calibrate.mjs: Faktor auf das Gegnerleben je Level.\nexport const CALIBRATION = ' + JSON.stringify(sorted, null, 1).replace(/\n /g, '\n  ') + ';\n');
  console.log(Object.entries(sorted).map(([k, v]) => k + ':' + v).join(' '));
}
