// Wellenaufbau. Reine Funktion: gleiche Konfiguration und Wellennummer ergeben dieselbe Welle, auch in der Vorschau.
import { Rng, hash, clamp } from '../core/util.js';
import { ENEMIES, ELITE, elementProfile } from '../../data/enemies.js';
import { bossInfo, bossAbilities } from '../../data/bosses.js';
import { WORLDS } from '../../data/worlds.js';
import { BALANCE as B, DIFFICULTIES, difficultyHp } from '../../data/balance.js';
import { ELEMENTS } from '../../data/towers.js';
import { ENDLESS_TRAITS } from '../../data/modes.js';
import { WAVES as W, WAVE_KINDS } from '../../data/waves.js';

const TIER_TRAITS = [[], ['schild'], ['schild', 'resistenz', 'heiler'], ['schild', 'resistenz', 'heiler', 'hast', 'haertung', 'regeneration'], ['schild', 'resistenz', 'heiler', 'hast', 'haertung', 'regeneration', 'standhaft', 'raserei', 'teilung']];
const PER_ENEMY = [0, 1, 1, 2, 3], SHARE = [0, 0.3, 0.45, 0.6, 0.8];
const ELITE_TRAITS = ['schild', 'haertung', 'hast', 'regeneration', 'standhaft'];

export function baseHp(cfg, w) {
  const g = cfg.mode === 'endless' ? W.endlessGrowth : W.waveGrowth(cfg.L, cfg.waves);
  let hp = W.levelHp(cfg.L) * g ** (w - 1) * difficultyHp(cfg.difficulty, cfg.L) * (cfg.rules?.hpMul || 1) * (cfg.tierHp || 1) * (cfg.routeMul || 1) * (cfg.cal || 1);
  if (cfg.mode === 'endless') hp *= 1 + Math.max(0, w - 30) * 0.02;
  return hp;
}
/** Kategorie des Bosses einer Welle: null, 'mini', 'mid' oder 'boss'. */
export function bossRank(cfg, w) {
  const last = cfg.waves && w === cfg.waves, half = cfg.waves && w === Math.floor(cfg.waves / 2);
  if (cfg.boss === 'every') return w % 3 === 1 ? 'mini' : w % 3 === 2 ? 'mid' : 'boss';
  if (cfg.bossEvery) return w % cfg.bossEvery === 0 ? 'boss' : w > 10 && w % cfg.bossEvery === 5 ? (w % 20 === 5 ? 'mid' : 'mini') : null;
  if (!cfg.boss) return null;
  if (last) return cfg.boss === true ? 'boss' : cfg.boss === 'mini2' ? 'mini' : cfg.boss;
  return half && (cfg.boss === true || cfg.boss === 'mini2') && cfg.waves >= 8 ? 'mini' : null;
}
export function buildWave(cfg, w) {
  const rng = new Rng(hash(cfg.seed, 'wave', w)), world = cfg.randomFoes ? WORLDS[rng.int(0, 9)] : WORLDS[(cfg.world - 1 + (cfg.mode === 'endless' ? Math.floor((w - 1) / 20) : 0)) % 10];
  const R = cfg.rules || {}, d = DIFFICULTIES[cfg.difficulty], hp = baseHp(cfg, w), groups = [], endless = cfg.mode === 'endless', stage = endless ? Math.floor((w - 1) / 20) : 0;
  const rank = bossRank(cfg, w), gates = cfg.map.spawns || 1;
  const goldBase = W.killGold(cfg.L, w) * (R.goldMul || 1), speed = (cfg.speed || 1) * (R.speedMul || 1);
  const traitsFor = () => {
    const pool = endless ? [...new Set([...TIER_TRAITS[d.traits], ...ENDLESS_TRAITS.slice(0, stage)])] : TIER_TRAITS[d.traits];
    const n = Math.max(PER_ENEMY[d.traits], Math.min(3, stage)), share = Math.max(SHARE[d.traits], Math.min(0.8, stage * 0.25));
    if (!pool.length || w < 3 || !rng.chance(share)) return [];
    return rng.shuffle(pool.slice()).slice(0, n);
  };
  let at = 0;
  const push = (k, n, gap, extra = {}) => {
    const a = ENEMIES[k], el = extra.elite, one = a.boss || el; n = Math.max(1, Math.round(n * (one ? 1 : R.countMul || 1)));
    const wd = extra.w || world.id, weak = elementProfile(wd, k).weak, tr = traitsFor();
    if (el) { const more = ELITE_TRAITS.filter((x) => !tr.includes(x)); tr.push(more[rng.int(0, more.length - 1)]); }
    // Bei mehreren Eingängen kommt eine Gruppe entweder geschlossen durch ein Tor oder verteilt sich auf alle.
    const gate = gates < 2 ? [0] : one || rng.chance(0.55) ? [rng.int(0, gates - 1)] : Array.from({ length: gates }, (_, i) => i);
    groups.push({ k, n, gap, at, w: world.id, gate, hp: hp * a.hp * (el ? ELITE.hp : 1), speed, gold: (goldBase * a.gold * (el ? ELITE.gold : 1)) / (one ? 1 : R.countMul || 1), dmgMul: el ? ELITE.dmg : 1, tr, res: tr.includes('resistenz') ? rng.pick(ELEMENTS.filter((x) => x !== weak)) : null, name: (el ? 'Elite: ' : '') + (WORLDS[wd - 1].foes[k] || a.name), ...extra });
    at += n * gap + (extra.pause ?? 1.4);
  };
  const GAP = { swarm: 0.3, fast: 0.5, brute: 1.8, healer: 1.2, armor: 0.95 }, mass = W.count(cfg.L, w) * (rank ? 0.55 : 1);
  /** Anteil der Wellenstärke als Gruppe einer Gegnerart. */
  const part = (k, share, o = {}) => push(k, Math.max(1, mass * share * (ENEMIES[k].count || 1)), GAP[k] || rng.range(0.6, 0.9), o);
  const advanced = cfg.L >= 15 || (endless && w > 8), m = world.mix, kinds = { standard: 3 };
  if (w >= 3) { kinds.schnell = m.fast || 0.5; kinds.gruppe = cfg.L >= 3 || endless ? m.swarm || 0.5 : 0; }
  if (w >= 4) { kinds.gepanzert = cfg.L >= 3 || endless ? m.armor || 0.5 : 0; kinds.schild = d.traits >= 1 || cfg.L >= 12 ? (m.warder || 0) + 0.7 : 0; kinds.heiler = d.traits >= 2 || cfg.L >= 20 || m.healer ? (m.healer || 0) + 0.5 : 0; }
  if (w >= 5) { kinds.elite = cfg.L >= 4 || endless ? 1.4 : 0; kinds.misch = 3; }
  const kind = rank || (cfg.finale && w === cfg.waves ? 'elite' : rng.weighted(kinds));
  if (kind === 'standard') { part('std', 0.65); if (w >= 3) part(rng.chance(0.5) ? 'fast' : 'std', 0.4); else part('std', 0.35); if (advanced && w >= 5) part('brute', 0.35); }
  else if (kind === 'schnell') { part('fast', 0.7); part('fast', 0.5); part('std', 0.25); }
  else if (kind === 'gepanzert') { part('armor', 0.45); part('std', 0.25); if (advanced) part('brute', 0.4); else part('armor', 0.15); }
  else if (kind === 'gruppe') { part('swarm', 0.6); part(m.splitter ? 'splitter' : 'std', 0.35); part('swarm', 0.4); }
  else if (kind === 'schild') { part('warder', 0.7); part('std', 0.35); part('warder', 0.4); }
  else if (kind === 'heiler') { part('std', 0.45); part('healer', 0.5); part(rng.chance(0.5) ? 'armor' : 'std', 0.35); }
  else if (kind === 'elite') { part('std', 0.35); const k = rng.pick(['std', 'fast', 'armor', 'warder'].filter((x) => x === 'std' || m[x])); push(k, clamp(1 + Math.floor(w / 5), 1, 5), 1.6, { elite: 1 }); part('fast', 0.3); }
  else {
    const mix = { ...m }; if (cfg.L < 3) { delete mix.armor; delete mix.swarm; } if (advanced) mix.brute = (mix.brute || 0) + 0.6;
    const n = rank ? 2 : clamp(2 + Math.floor(w / 6), 3, 4); for (let i = 0; i < n; i++) part(rng.weighted(mix), 1.05 / n);
  }
  if (rank) {
    const b = cfg.bosses ? cfg.bosses[(w - 1) % cfg.bosses.length] : endless ? ((cfg.world - 1 + Math.floor(w / 10) - 1 + 10) % 10) + 1 : cfg.randomFoes ? rng.int(1, 10) : cfg.world, I = bossInfo(rank, b), extra = [...(cfg.bossExtra || [])];
    if (d.traits >= 4) { const own = [...bossAbilities(rank, b), ...extra]; extra.push(['sprint', 'schild', 'verjuengen', 'panzer'].filter((x) => !own.includes(x))[b % 2]); }
    push(rank, 1, 1, { w: b, name: I.name, extra, tr: d.traits >= 3 ? ['resistenz'] : [], res: elementProfile(b, rank).res || 'fire', hp: hp * ENEMIES[rank].hp * (R.bossHp || 1) * W.bossScale(cfg.L) * (cfg.boss === 'every' ? 0.75 : 1) * (cfg.boss === 'mini2' && w === cfg.waves ? 1.35 : 1), gold: goldBase * ENEMIES[rank].gold * (R.bossGold || 1) });
  }
  return { n: w, kind, label: WAVE_KINDS[kind].name, text: WAVE_KINDS[kind].text, groups, boss: !!rank, rank, world: world.id, gates: [...new Set(groups.flatMap((g) => g.gate))].sort(), total: groups.reduce((a, g) => a + g.n, 0), span: at };
}
/** Geschätzte Spieldauer in Sekunden bei 1×: Baupausen, Spawnzeit, Weg der letzten Gruppe und Bosskämpfe. */
export function estimateDuration(sim) {
  const cfg = sim.cfg; if (!cfg.waves) return 0;
  const len = Math.max(...sim.map.spawns.map((x) => sim.grid.dist[x])), pause = sim.pauseTime(); let t = pause * 0.5;
  for (let w = 1; w <= cfg.waves; w++) { const p = buildWave(cfg, w); t += pause + Math.max(...p.groups.map((g) => g.at + g.n * g.gap + (len * (p.boss && ENEMIES[g.k].boss ? 0.62 : 0.55)) / (ENEMIES[g.k].speed * g.speed))); }
  return t;
}
