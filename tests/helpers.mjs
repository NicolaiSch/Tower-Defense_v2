import { Simulation } from '../js/gameplay/simulation.js';
export const LINE = (n = 24) => ({ type: 'path', w: n, h: 9 });
/** Simulation auf einer geraden Teststrecke (Zeile 4) mit wenig Fremdeinfluss. */
export function lab({ type = 'path', w = 24, h = 9, skills = {}, cfg = {} } = {}) {
  const c = { mode: 'campaign', runId: 't', levelId: 'w1-1', name: 'T', world: 1, L: 1, seed: 5, map: { type: 'free', w, h, obst: 0 }, waves: 3, difficulty: 0, rules: {}, tasks: [], ...cfg };
  const sim = new Simulation(c, skills), y = 4;
  const cells = new Array(w * h).fill(0), path = Array.from({ length: w }, (_, x) => y * w + x);
  if (type === 'path') path.forEach((p) => { cells[p] = 1; });
  cells[path[0]] = 3; cells[path[w - 1]] = 4;
  const map = { type, w, h, cells, spawns: [path[0]], goal: path[w - 1], paths: type === 'path' ? [path] : undefined };
  sim.map = map; sim.grid = new sim.grid.constructor(map); sim.s.gold = 1e6; sim.dirty = true; sim.refresh();
  sim.cfg.speed = 1; return sim;
}
export function foe(sim, x = 6, o = {}) {
  const e = sim.spawn({ k: o.k || 'std', w: o.w || 1, hp: o.hp ?? 1000, speed: o.speed ?? 1, gold: o.gold ?? 1, tr: o.tr || [], res: o.res, elite: o.elite }, 4 * sim.grid.w + x);
  e.armor = o.armor ?? 0; if (!o.real) { e.res = o.table || {}; if (!e.boss) e.cr = 0; } return e; // ohne `real` neutral, damit Tests nur eine Regel prüfen
}
export const cell = (sim, x, y) => y * sim.grid.w + x;
export const steps = (sim, n) => { for (let i = 0; i < n; i++) sim.step(); };
export const sec = (sim, s) => steps(sim, Math.round(s * 30));
export function mem() { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; }
