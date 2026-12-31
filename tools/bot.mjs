// Automatischer Spieler für Balancing und Tests: baut an Stellen mit guter Wegabdeckung und wertet gleichmäßig auf.
import { Simulation } from '../js/gameplay/simulation.js';
import { getTree } from '../js/skills/build.js';
import { CENTER } from '../js/skills/build.js';
import { TOWERS } from '../data/towers.js';

/** Verteilt Skillpunkte reihum auf die angegebenen Bäume, immer der günstigste verfügbare Knoten. */
export function spendSkills(sp, ids) {
  const skills = Object.fromEntries(ids.map((i) => [i, []])); let i = 0, idle = 0;
  while (idle < ids.length) {
    const id = ids[i++ % ids.length], t = getTree(id), own = new Set(skills[id]);
    const n = t.nodes.filter((x) => !own.has(x.id) && x.cost <= sp && [...t.adj.get(x.id)].some((l) => l === CENTER || own.has(l))).sort((a, b) => a.cost - b.cost)[0];
    if (!n) { idle++; continue; } idle = 0; skills[id].push(n.id); sp -= n.cost;
  }
  return skills;
}
export const BOT_ORDER = ['fire', 'lightning', 'earth', 'ice', 'support', 'fire', 'earth', 'support', 'lightning', 'fire', 'support', 'earth', 'ice', 'lightning'];
/** Baureihenfolge bei eingeschränkter Turmauswahl: drei Angriffstürme je Supportturm. */
export const orderFor = (allowed) => (allowed ? allowed.flatMap((t) => (TOWERS[t].support ? [t] : [t, t, t])) : BOT_ORDER);
export const BOT_SPECS = ['kraft', 'tempo'];
export function playBot(cfg, skills = {}, { maxTicks = 30 * 60 * 40, order = BOT_ORDER, onTick } = {}) {
  const sim = new Simulation(cfg, skills), seq = order.filter((t) => sim.allowed.includes(t)); let bi = 0;
  const score = (cell, r) => { const [x, y] = sim.grid.xy(cell); let n = 0; for (const rt of sim.routes()) for (const c of rt) { const [a, b] = sim.grid.xy(c); if ((a - x) ** 2 + (b - y) ** 2 <= r * r) n++; } return n; };
  const act = () => {
    for (let guard = 0; guard < 30; guard++) {
      const s = sim.s, want = 4 + s.wave * 0.9, n = s.towers.length, cap = sim.R.maxTowers || 99;
      if (n < want && n < cap && bi >= 0) {
        const type = seq[bi % seq.length]; if (s.gold < TOWERS[type].cost) return;
        let best = -1, bs = 0; const sup = TOWERS[type].support;
        const onRoute = new Set(sim.routes().flat()); // laufende Route frei lassen, sonst weichen Gegner den eigenen Türmen aus
        for (let c = 0; c < sim.grid.cells.length; c++) {
          if (!sim.grid.buildable(c) || onRoute.has(c)) continue;
          const [x, y] = sim.grid.xy(c);
          const v = sup ? s.towers.filter((t) => !TOWERS[t.type].support && Math.hypot(t.x - x - .5, t.y - y - .5) <= 2).length : score(c, 2.6);
          if (v > bs && sim.canPlace(type, c).ok) { bs = v; best = c; }
        }
        if (best < 0) { bi = -1; continue; }
        if (!sim.place(type, best).ok) return; bi++; continue;
      }
      const t = s.towers.filter((x) => x.lv < 15).sort((a, b) => a.lv - b.lv || b.dmg - a.dmg)[0];
      if (!t) return;
      if (t.lv > 2 && t.up.damage < t.lv - 2) { if (!sim.upgrade(t.id, 'damage').ok) return; continue; }
      if (!sim.levelUp(t.id, { spec: BOT_SPECS[t.id % 2], confirm: true }).ok) return;
    }
  };
  while (!sim.over && sim.s.tick < maxTicks) { if (sim.s.tick % 45 === 0) act(); sim.step(); sim.drain(); onTick?.(sim); if (sim.s.phase === 'break' && sim.s.countdown > 1 && sim.s.wave > 0) sim.s.countdown = 1; }
  return sim;
}
