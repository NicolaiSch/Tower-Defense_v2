// Erzeugt Partiekonfigurationen für alle Spielmodi.
import { LEVEL_BY_ID } from '../../data/levels.js';
import { CHALLENGES, TIERS, ENDLESS_MAPS, RULES } from '../../data/modes.js';
import { TOWER_IDS, ELEMENTS } from '../../data/towers.js';
import { CALIBRATION } from '../../data/calibration.js';
import { Rng, hash } from '../core/util.js';

let seq = 0;
export const newRunId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;

export function campaignConfig(levelId, difficulty) {
  const l = LEVEL_BY_ID.get(levelId), b = l.bonus;
  return { mode: 'campaign', runId: newRunId(), cal: CALIBRATION[levelId] || 1, levelId, name: l.name, world: l.world, L: l.L, seed: l.seed, map: l.map, waves: l.waves, difficulty, boss: b === 'bossrush' ? 'every' : l.boss, bosses: b === 'bossrush' ? bossList(l.index) : null, allowed: l.allowed || null, tasks: l.tasks, rules: {} };
}
const bossList = (n) => (n === 10 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : Array.from({ length: 4 }, (_, i) => ((n - 1 + i * 3) % 10) + 1));

export function endlessConfig(mapId, difficulty) {
  const m = ENDLESS_MAPS.find((x) => x.id === mapId);
  return { mode: 'endless', runId: newRunId(), mapId, name: m.name, world: m.world, L: 4, seed: m.seed, map: m.map, waves: 0, bossEvery: 10, boss: true, difficulty, rules: {}, pauseMul: 0.7 };
}

export function randomConfig(seedText, difficulty) {
  const seed = hash('zufall', String(seedText).trim().toLowerCase()), r = new Rng(seed), ids = r.shuffle(Object.keys(RULES)).slice(0, r.int(1, 2)), rules = {};
  for (const id of ids) for (const [k, v] of Object.entries(RULES[id])) if (typeof v !== 'string') rules[k] = k.endsWith('Mul') && rules[k] ? rules[k] * v : v;
  const free = r.chance(0.5), size = r.int(0, 3), w = 13 + size * 3 + r.int(0, 2), h = 17 + size * 3 + r.int(0, 2);
  let allowed = null;
  if (rules.limitTypes) { const a = r.shuffle(ELEMENTS.slice()).slice(0, 3); allowed = TOWER_IDS.filter((t) => a.includes(t) || false).concat(r.shuffle(TOWER_IDS.slice(5)).slice(0, rules.limitTypes - 3)); }
  return { mode: 'random', runId: newRunId(), seedText: String(seedText).trim(), name: `Karte „${String(seedText).trim()}“`, world: r.int(1, 10), randomFoes: true, weather: true, ruleIds: ids, rules, allowed, L: 10 + size * 8, seed, waves: 12 + size, boss: true, difficulty, map: { type: free ? 'free' : 'path', w, h, len: r.int(48, 60 + size * 12), step: size > 1 ? 4 : 3, spawns: r.chance(0.3) ? 2 : 1, style: free ? r.pick(['scatter', 'walls', 'islands', 'rings']) : r.pick(['top', 'side', 'corner']), obst: r.range(0.04, 0.13) } };
}

export function challengeConfig(id, tier) {
  const c = CHALLENGES.find((x) => x.id === id), t = TIERS[tier - 1];
  return { mode: 'challenge', runId: newRunId(), cal: CALIBRATION[id] || 1, challengeId: id, tier, name: `${c.name} · ${t.name}`, world: c.world, L: c.L + t.L, seed: c.seed, map: c.map, waves: c.waves, difficulty: Math.min(3, tier - 1), tierHp: [1, 1.1, 1.25][tier - 1], boss: c.boss ? 'every' : true, bosses: c.boss ? [c.world, (c.world % 10) + 1, ((c.world + 2) % 10) + 1] : null, bossExtra: c.bossExtra || null, allowed: c.allowed || null, rules: c.rules || {}, tasks: [{ t: 'win' }] };
}
