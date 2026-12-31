// Kampagnenbericht: erwarteter Skillpunktefortschritt und Belastbarkeit je Schwierigkeitsgrad.
// node tools/campaign.mjs progress | limits | matrix | farm | gold | endless | all | bosses [SP]
import { playBot, spendSkills, orderFor } from './bot.mjs';
import { campaignConfig, endlessConfig, challengeConfig } from '../js/gameplay/modes.js';
import { LEVELS, LEVEL_BY_ID } from '../data/levels.js';
import { ENDLESS_MAPS, CHALLENGES } from '../data/modes.js';
import { BALANCE as B, DIFFICULTIES } from '../data/balance.js';
import { TREE_IDS, getTree } from '../js/skills/build.js';
import { TOWER_IDS } from '../data/towers.js';
import { bossRank, estimateDuration } from '../js/gameplay/waves.js';
import { Simulation } from '../js/gameplay/simulation.js';

const R = B.reward;
/** Skillpunkte eines Erstsiegs mit zweitem Stern. */
export function firstReward(l, d = 0) {
  const c = campaignConfig(l.id, d); let boss = 0; for (let w = 1; w <= l.waves; w++) { const r = bossRank(c, w); if (r) boss += { mini: R.mini, mid: R.mid, boss: R.boss }[r]; }
  return (l.waves * R.wave + boss + R.firstWin + R.firstWinPerLevel * l.L) * DIFFICULTIES[d].sp + (d ? 0 : R.star2);
}
export const repeatReward = (l, d = 0) => { const c = campaignConfig(l.id, d); let boss = 0; for (let w = 1; w <= l.waves; w++) { const r = bossRank(c, w); if (r) boss += { mini: R.mini, mid: R.mid, boss: R.boss }[r]; } return (l.waves * (R.wave + R.repeatPerWave * (1 + l.L / 50)) + boss * .5) * DIFFICULTIES[d].sp; };
/** Erwarteter Stand vor Level L auf Anfänger (Aufgaben pauschal mit 6 SP je Level). */
export const expectedSp = (L) => Math.round(5 + LEVELS.slice(0, L - 1).reduce((a, l) => a + firstReward(l) + 6, 0));
export const play = (id, d, sp, o = {}) => { const c = campaignConfig(id, d); c.runId = 'bot'; Object.assign(c, o); return playBot(c, spendSkills(sp, TOWER_IDS), { order: orderFor(c.allowed) }).s; };
const SAMPLE = ['w1-5', 'w1-10', 'w2-10', 'w3-7', 'w4-10', 'w5-5', 'w6-10', 'w7-5', 'w8-10', 'w9-9', 'w10-10'];
if (process.argv[1]?.endsWith('campaign.mjs')) {
  const mode = process.argv[2] || 'progress';
  if (mode === 'progress') { const cost = TREE_IDS.reduce((a, t) => a + getTree(t).total, 0); console.log('Alle Bäume zusammen:', cost, 'SP'); for (const L of [1, 2, 3, 6, 11, 21, 31, 51, 71, 91, 101]) console.log(`vor Level ${L}: ${expectedSp(L)} SP (${Math.round(expectedSp(L) / cost * 100)} %)`); for (const [d, D] of DIFFICULTIES.entries()) console.log(D.name, 'alle 100 Erstsiege:', Math.round(LEVELS.reduce((a, l) => a + firstReward(l, d), 0)), 'SP'); }
  if (mode === 'limits') for (const id of SAMPLE) { const L = LEVEL_BY_ID.get(id).L, sps = [0, expectedSp(L) >> 1, expectedSp(L), 1800, 4200]; console.log(id.padEnd(7), 'erwartet', String(expectedSp(L)).padStart(5), sps.map((sp) => { let lo = .3, hi = 2000; for (let i = 0; i < 10; i++) { const m = Math.sqrt(lo * hi); if (play(id, 0, sp, { tierHp: m }).phase === 'won') lo = m; else hi = m; } return `${sp} SP: ×${lo.toFixed(1)}`.padEnd(18); }).join('')); }
  if (mode === 'matrix') for (const id of SAMPLE) { const L = LEVEL_BY_ID.get(id).L; for (const [n, sp] of [['ohne', 0], ['früh', 150], ['erwartet', expectedSp(L)], ['stark', 2500], ['voll', 4200]]) console.log(id.padEnd(7), n.padEnd(9), String(sp).padStart(5), DIFFICULTIES.map((D, d) => { const s = play(id, d, sp); return `${D.name.slice(0, 6)}: ${s.phase === 'won' ? `ja ${Math.round(100 * s.hp / s.maxHp)}%` : `W${s.wave}`}`.padEnd(17); }).join('')); }
  if (mode === 'farm') for (const id of ['w1-1', 'w1-2', 'w1-5', 'w1-10', 'w3-1', 'w5-1', 'w5-10', 'w10-1', 'w10-10']) { const l = LEVEL_BY_ID.get(id), s = new Simulation(campaignConfig(id, 0)), m = estimateDuration(s) / 60; console.log(id.padEnd(7), `${m.toFixed(1)} min`, `Wiederholung ${repeatReward(l).toFixed(1)} SP`, `= ${(repeatReward(l) / m).toFixed(2)} SP/min`, `Erstsieg ${firstReward(l).toFixed(0)} SP`); }
  if (mode === 'gold') for (const id of ['w1-5', 'w4-10', 'w8-10']) console.log(id, [-100, -50, 0, 50, 150].map((g) => { const s = play(id, 0, 0, { gold: g }); return `${g >= 0 ? '+' : ''}${g}: ${s.phase === 'won' ? 'gewonnen, Kristall ' + Math.round(100 * s.hp / s.maxHp) + ' %' : 'verloren W' + s.wave}`; }).join(' | '));
  if (mode === 'all') { const bad = []; let n = 0; const run = (id, c) => { c.runId = 'bot'; const s = playBot(c, {}, { order: orderFor(c.allowed) }).s; n++; if (s.phase !== 'won') bad.push(`${id} (Welle ${s.wave})`); }; for (const l of LEVEL_BY_ID.values()) run(l.id, campaignConfig(l.id, 0)); for (const c of CHALLENGES) run(c.id, challengeConfig(c.id, 1)); console.log(`${n - bad.length} von ${n} Leveln und Prüfungen auf Anfänger bzw. Bronze ohne Skills gewonnen.`, bad.length ? 'Verloren: ' + bad.join(', ') : ''); }
  if (mode === 'bosses') {
    const plans = { gemischt: null, 'Feuer+Support': ['fire', 'fire', 'fire', 'support'], 'Blitz+Support': ['lightning', 'lightning', 'lightning', 'support'], 'Eis+Support': ['ice', 'ice', 'ice', 'support'], 'Erde+Support': ['earth', 'earth', 'earth', 'support'], 'ohne Support': ['fire', 'lightning', 'earth', 'ice'], 'Erde+Eis': ['earth', 'earth', 'ice'], 'Feuer+Blitz': ['fire', 'lightning'] };
    console.log('Weltboss'.padEnd(26) + Object.keys(plans).map((k) => k.padEnd(15)).join('')); for (let w = 1; w <= 10; w++) console.log(LEVEL_BY_ID.get(`w${w}-10`).name.padEnd(26) + Object.values(plans).map((order) => { const c = campaignConfig(`w${w}-10`, 0); c.runId = 'bot'; const s = playBot(c, spendSkills(Number(process.argv[3] || 0), TOWER_IDS), { order: order || orderFor(null) }).s; return (s.phase === 'won' ? `ja ${Math.round(100 * s.hp / s.maxHp)} %` : `Welle ${s.wave}/${c.waves}`).padEnd(15); }).join(''));
  }
  if (mode === 'endless') for (const m of ENDLESS_MAPS) for (const [sp, d] of [[0, 0], [800, 0], [4200, 0], [4200, 4]]) { const c = endlessConfig(m.id, d); c.runId = 'bot'; const s = playBot(c, spendSkills(sp, TOWER_IDS), { maxTicks: 30 * 60 * 150 }).s; console.log(m.id, sp, 'SP', DIFFICULTIES[d].name, 'Welle', s.wave); }
}
