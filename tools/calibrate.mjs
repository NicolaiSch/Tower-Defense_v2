// Gleicht Schwankungen durch unterschiedliche Karten aus und schreibt data/calibration.js.
// Nach Änderungen an Türmen, Skills, Karten oder Wirtschaft erneut ausführen: node tools/calibrate.mjs
import { writeFileSync } from 'node:fs';
import { playBot, spendSkills } from './bot.mjs';
import { campaignConfig, challengeConfig } from '../js/gameplay/modes.js';
import { LEVEL_BY_ID } from '../data/levels.js';
import { CHALLENGES } from '../data/modes.js';
import { ELEMENTS } from '../data/towers.js';
const expectedSp = (L) => Math.round(13.5 * L + 0.11 * L * L);
const target = (L) => (L < 4 ? 3 - L * 0.25 : L < 12 ? 2 : 1.75); // so viel Reserve soll der automatische Spieler auf Anfänger haben
const MAIN = ['fire', 'nature', 'lightning', 'ice', 'power', 'wind'];
const out = {};
const calibrate = (id, L, mk) => {
  const allowed = mk().allowed, pool = allowed ? allowed.slice(0, 6) : MAIN, order = allowed ? allowed.flatMap((t) => (ELEMENTS.includes(t) ? [t, t, t] : [t])) : undefined;
  const skills = spendSkills(expectedSp(Math.max(0, L - 1)), pool);
  let lo = 0.03, hi = 60;
  for (let i = 0; i < 9; i++) { const m = Math.sqrt(lo * hi), c = mk(); c.runId = 'bot'; c.cal = m; if (playBot(c, skills, { order }).s.phase === 'won') lo = m; else hi = m; }
  out[id] = Math.round(Math.min(8, Math.max(0.12, lo / target(L))) * 100) / 100;
};
for (const l of LEVEL_BY_ID.values()) calibrate(l.id, l.L, () => campaignConfig(l.id, 0));
for (const c of CHALLENGES) calibrate(c.id, c.L, () => challengeConfig(c.id, 1));
writeFileSync(new URL('../data/calibration.js', import.meta.url), '// Automatisch erzeugt von tools/calibrate.mjs: Faktor auf das Gegnerleben je Level.\nexport const CALIBRATION = ' + JSON.stringify(out, null, 1).replace(/\n /g, '\n  ') + ';\n');
console.log(Object.entries(out).map(([k, v]) => k + ':' + v).join(' '));
