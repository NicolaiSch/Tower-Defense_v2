// Reproduzierbare Balancing-Simulationen (13 Szenarien). Aufruf: node tools/simulate.mjs [--json] [Nummer …]
// Alle Messungen laufen auf derselben geraden Teststrecke mit festem Seed; Zahlen sind Mittelwerte über mehrere Seeds.
import { Simulation } from '../js/gameplay/simulation.js';
import { getTree } from '../js/skills/build.js';
import { TOWERS, ELEMENTS } from '../data/towers.js';
import { ENEMIES } from '../data/enemies.js';
import { levelCost, upgradeCost } from '../js/towers/stats.js';
import { spendSkills } from './bot.mjs';

const W = 44, H = 13, MID = 6;
/** Gerade Strecke mit Startpunkt links und Kristall rechts. */
export function track(skills = {}, seed = 1, difficulty = 0) {
  const sim = new Simulation({ mode: 'campaign', runId: 'labor', name: 'Labor', world: 1, L: 1, seed, waves: 1, difficulty, boss: false, tasks: [], rules: {}, map: { type: 'path', w: 12, h: 16, len: 36, step: 3 } }, skills);
  const m = { type: 'path', w: W, h: H, cells: new Array(W * H).fill(0), spawns: [MID * W], goal: MID * W + W - 1, paths: [Array.from({ length: W }, (_, i) => MID * W + i)], high: [], feat: {} };
  for (const c of m.paths[0]) m.cells[c] = 1; m.cells[m.goal] = 4;
  sim.map = m; sim.grid = new sim.grid.constructor(m); Object.assign(sim.s, { gold: 1e9, phase: 'wave', waveTime: 60, hp: 1e6, maxHp: 1e6, rng: seed * 7919 }); sim.rng.s = seed * 7919; sim.endWave = () => {};
  return sim;
}
export const put = (sim, type, x, y, lv = 1, up = 0, spec = 'kraft') => { const t = sim.place(type, (MID + y) * W + x).tower; if (!t) throw new Error(`Kein Platz ${x},${y}`); while (t.lv < lv) sim.levelUp(t.id, { spec, confirm: true }); for (const s of sim.upgradeStats(t)) for (let i = 0; i < Math.min(up, lv); i++) sim.upgrade(t.id, s); return t; };
export const costOf = (type, lv, up = 0) => { let g = TOWERS[type].cost; for (let i = 1; i < lv; i++) g += levelCost(type, i); for (let i = 0; i < Math.min(up, lv); i++) g += upgradeCost(type, i) * (TOWERS[type].support ? 2 : 3); return g; };
export const full = (type, ...branches) => { const t = getTree(type); return { [type]: t.nodes.filter((n) => !branches.length || branches.includes(n.branch)).map((n) => n.id) }; };
const foes = (sim, list) => { let at = 0; sim.s.queue = list.map(([k, n, hp, gap, o = {}]) => { const q = { g: { k, n, gap, w: 5, gate: [0], hp: hp * ENEMIES[k].hp, speed: 1, gold: 0, tr: [], name: k, ...o }, n, at: at + 0.1, sp: 0 }; at += n * gap; return q; }); };

/** Führt einen Kampf aus und misst Schaden, Zeit, Kontrolle und Durchbrüche. Elementfaktoren sind ausgeschaltet. */
export function fight(build, list, { skills = {}, seeds = 3, max = 90, neutral = true } = {}) {
  const r = { dmg: 0, dps: 0, time: 0, leak: 0, cc: 0, gold: 0, killed: 0 };
  for (let s = 1; s <= seeds; s++) {
    const sim = track(skills, s); build(sim); r.gold += sim.s.towers.reduce((a, t) => a + t.inv, 0); foes(sim, list); let cc = 0, first = 0, last = 0, total = 0; const seen = new Map();
    while (sim.s.time < max && (sim.s.queue.length || sim.s.enemies.length)) {
      sim.step(); sim.drain(); if (neutral) for (const e of sim.s.enemies) e.res = {};
      for (const e of sim.s.enemies) { seen.set(e.id, e); let p = 0; for (const k in e.sl) p += e.sl[k].p; cc += e.cc ? 1 / 30 : Math.min(0.7, p * (1 - e.cr)) / 30; }
      const d = sim.s.towers.reduce((a, t) => a + t.dmg, 0); if (d > total) { if (!first) first = sim.s.time; last = sim.s.time; total = d; }
    }
    r.dmg += total; r.time += last - first; r.dps += total / Math.max(1, last - first); r.leak += sim.s.stats.dmgTaken; r.cc += cc / Math.max(1, seen.size); r.killed += sim.s.stats.kills;
  }
  for (const k in r) r[k] /= seeds; r.perGold = r.dps / r.gold * 100; return r;
}
const f0 = (v) => Math.round(v).toLocaleString('de-DE'), f1 = (v) => (Math.round(v * 10) / 10).toLocaleString('de-DE');
const NAMES = { fire: 'Feuer', lightning: 'Blitz', ice: 'Wasser/Eis', earth: 'Erde' };
const HEAD = ['Aufbau', 'Gesamtschaden', 'Schaden/s', 'Zeit (s)', 'Kontrollzeit je Gegner (s)', 'Kristallschaden', 'Schaden/s je 100 Gold'];
const row = (n, r) => [n, f0(r.dmg), f1(r.dps), f1(r.time), f1(r.cc), f0(r.leak), f1(r.perGold)];
const four = (type, lv = 5, up = 2) => (sim) => { for (let i = 0; i < 4; i++) put(sim, type, 16 + i * 2, i % 2 ? 1 : -1, lv, up); };
const each = (list, o, lv, up) => ELEMENTS.map((t) => row(NAMES[t], fight(four(t, lv, up), list, o)));
const LIST = {
  single: [['std', 1, 6000, 1]], group: [['swarm', 40, 900, 0.3], ['std', 14, 270, 0.7]], fast: [['fast', 18, 420, 0.5]], armor: [['armor', 10, 420, 0.9]], shield: [['warder', 14, 420, 0.8]],
  boss: [['boss', 1, 1600, 1]], mixed: [['std', 10, 270, 0.7], ['fast', 6, 270, 0.5], ['armor', 5, 270, 0.9], ['healer', 2, 270, 1.2], ['brute', 1, 270, 1]],
};
export const SCENARIOS = [
  [1, 'Einzelner Standardgegner', '4 Türme, Stufe 5, ohne Skills', () => each(LIST.single)],
  [2, 'Große Gegnergruppe', '40 Schwarm- und 14 Standardgegner', () => each(LIST.group)],
  [3, 'Schnelle Gegner', '18 Läufer', () => each(LIST.fast)],
  [4, 'Gepanzerte Gegner', '10 Panzer mit 42 % Rüstung', () => each(LIST.armor)],
  [5, 'Gegner mit Schild', '14 Schildträger', () => each(LIST.shield)],
  [6, 'Bossgegner', 'Weltboss mit vier Phasen', () => each(LIST.boss)],
  [7, 'Gemischte Welle', '24 Gegner aus fünf Arten', () => [...each(LIST.mixed), row('Je ein Turm jeder Art', fight((sim) => ELEMENTS.forEach((t, i) => put(sim, t, 16 + i * 2, i % 2 ? 1 : -1, 5, 2)), LIST.mixed))]],
  [8, 'Gleiches Goldbudget (3.000 Gold)', 'Viele günstige gegen wenige hochstufige Türme', () => ELEMENTS.flatMap((t) => [[1, 0], [5, 2], [10, 5]].map(([lv, up]) => { const n = Math.max(1, Math.floor(3000 / costOf(t, lv, up))); return row(`${NAMES[t]}: ${n}× Stufe ${lv}`, fight((sim) => { for (let i = 0; i < n; i++) put(sim, t, 6 + (i >> 1) % 30, (i % 2 ? 1 : -1) * (1 + Math.floor(i / 60)), lv, up); }, LIST.mixed.map(([k, m, hp, g]) => [k, m, hp * 3, g]))); }))],
  [9, 'Unterschiedliche Skillverteilungen (600 Skillpunkte)', 'Jeweils vier Türme, Stufe 8, gemischte Welle', () => ELEMENTS.flatMap((t) => { const g = getTree(t).branches, pick = (kind) => g.filter((b) => b.kind === kind).map((b) => b.id), o = (s) => ({ skills: s }), L = LIST.mixed.map(([k, m, hp, q]) => [k, m, hp * 12, q]); return [row(`${NAMES[t]}: breit verteilt`, fight(four(t, 8, 3), L, o(spendSkills(600, [t])))), row(`${NAMES[t]}: nur allgemeine Zweige (300)`, fight(four(t, 8, 3), L, o(full(t, ...pick('general'))))), row(`${NAMES[t]}: nur Spezialzweige (540)`, fight(four(t, 8, 3), L, o(full(t, ...pick('special')))))]; })],
  [10, 'Gestapelte Support-Auren', '6 Feuertürme Stufe 8 mit wachsender Supportgruppe, Boss und Gefolge', () => [0, 1, 2, 4, 8].flatMap((n) => ['kraft', 'tempo', 'krit', 'reichweite'].filter((_, i) => n || !i).map((spec) => row(n ? `${n}× Support ${spec}` : 'ohne Support', fight((sim) => { for (let i = 0; i < 6; i++) put(sim, 'fire', 18 + (i >> 1), i % 2 ? 1 : -1, 8, 3); const at = [[17, 1], [17, -1], [21, 1], [21, -1], [18, 2], [18, -2], [20, 2], [20, -2]]; for (let i = 0; i < n; i++) put(sim, 'support', ...at[i], 8, 3, spec); }, [['boss', 1, 9000, 1], ['std', 10, 2500, 0.7]]))))],
  [11, 'Türme auf Stufe 15', '4 Türme, Stufe 15, 10 Ränge, ohne Skills', () => each(LIST.mixed.map(([k, m, hp, g]) => [k, m, hp * 30, g]), {}, 15, 10)],
  [12, 'Türme ohne permanente Skills', '4 Türme, Stufe 1, erste Wellen', () => each([['std', 8, 50, 0.8]], {}, 1, 0)],
  [13, 'Voll entwickelte Spezialzweige', 'Je Zweig 4 Türme Stufe 10, einzeln erlernt, gemischte Welle', () => ELEMENTS.flatMap((t) => getTree(t).branches.filter((b) => b.kind === 'special').map((b) => row(`${NAMES[t]}: ${b.name}`, fight(four(t, 10, 4), LIST.mixed.map(([k, m, hp, g]) => [k, m, hp * 16, g]), { skills: full(t, b.id) }))))],
];
if (process.argv[1]?.endsWith('simulate.mjs')) {
  const want = process.argv.slice(2).filter((x) => /^\d+$/.test(x)).map(Number), md = process.argv.includes('--md');
  for (const [n, title, note, run] of SCENARIOS) {
    if (want.length && !want.includes(n)) continue; const rows = run();
    if (md) { console.log(`\n### ${n}. ${title}\n\n${note}\n\n| ${HEAD.join(' | ')} |\n|${HEAD.map((_, i) => (i ? '---:' : '---')).join('|')}|`); for (const r of rows) console.log(`| ${r.join(' | ')} |`); }
    else { console.log(`\n${n}. ${title} (${note})`); for (const r of rows) console.log(r.map((c, i) => (i ? String(c).padStart(12) : String(c).padEnd(38))).join('')); }
  }
}
