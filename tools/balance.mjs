// Balancing-Bericht: Wie viel Gegnerleben verkraftet der automatische Spieler je Level? node tools/balance.mjs [Level …]
import { playBot, spendSkills } from './bot.mjs';
import { campaignConfig } from '../js/gameplay/modes.js';
import { LEVEL_BY_ID } from '../data/levels.js';
export const expectedSp = (L) => Math.round(13.5 * L + 0.11 * L * L);
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['w1-1', 'w1-2', 'w1-3', 'w1-5', 'w1-8', 'w1-10', 'w2-5', 'w2-10', 'w3-4', 'w3-10', 'w4-5', 'w4-10', 'w5-5', 'w5-10', 'w6-6', 'w6-10', 'w7-10', 'w8-5', 'w8-10', 'w9-10', 'w10-3', 'w10-9', 'w10-10'];
for (const id of ids) {
  const l = LEVEL_BY_ID.get(id), run = (m, sp) => { const c = campaignConfig(id, 0); c.runId = 'bot'; c.tierHp = m; return playBot(c, spendSkills(sp, ['fire', 'nature', 'lightning', 'ice', 'power', 'wind'])); };
  const limit = (sp) => { let lo = 0.1, hi = 40; for (let i = 0; i < 8; i++) { const m = Math.sqrt(lo * hi); if (run(m, sp).s.phase === 'won') lo = m; else hi = m; } return lo; };
  const s = run(1, expectedSp(l.L - 1)), a = limit(expectedSp(l.L - 1)), b = limit(0);
  console.log(id.padEnd(7), l.map.type.padEnd(5), 'SP', String(expectedSp(l.L - 1)).padStart(5), '| Reserve mit Skills', a.toFixed(2), '| ohne', b.toFixed(2), '|', s.s.phase, 'HP', Math.round(s.s.hp), 'W', s.s.stats.waves + '/' + l.waves, 'Türme', s.s.towers.length, 'max', s.s.stats.maxLevel, 'min', Math.round(s.s.time / 60));
}
