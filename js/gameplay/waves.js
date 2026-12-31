// Wellenaufbau. Reine Funktion: gleiche Konfiguration und Wellennummer ergeben dieselbe Welle.
import { Rng, hash, clamp } from '../core/util.js';
import { ENEMIES } from '../../data/enemies.js';
import { WORLDS } from '../../data/worlds.js';
import { DIFFICULTIES } from '../../data/balance.js';
import { ELEMENTS } from '../../data/towers.js';
import { ENDLESS_TRAITS } from '../../data/modes.js';
import { WAVES as W } from '../../data/waves.js';

const TIER_TRAITS = [[], ['schild'], ['schild', 'resistenz', 'heiler'], ['schild', 'resistenz', 'heiler', 'hast', 'haertung', 'regeneration'], ['schild', 'resistenz', 'heiler', 'hast', 'haertung', 'regeneration', 'standhaft', 'raserei', 'teilung']];
const PER_ENEMY = [0, 1, 1, 2, 3], SHARE = [0, 0.3, 0.45, 0.6, 0.8];

export function baseHp(cfg, w) {
  const d = DIFFICULTIES[cfg.difficulty], g = cfg.mode === 'endless' ? W.endlessGrowth : W.waveGrowth(cfg.L);
  let hp = W.levelHp(cfg.L) * g ** (w - 1) * d.hp * (cfg.rules?.hpMul || 1) * (cfg.tierHp || 1) * (cfg.routeMul || 1) * (cfg.cal || 1);
  if (cfg.mode === 'endless') hp *= 1 + Math.max(0, w - 30) * 0.02;
  return hp;
}
export function buildWave(cfg, w) {
  const rng = new Rng(hash(cfg.seed, 'wave', w)), world = cfg.randomFoes ? WORLDS[rng.int(0, 9)] : WORLDS[(cfg.world - 1 + (cfg.mode === 'endless' ? Math.floor((w - 1) / 20) : 0)) % 10];
  const R = cfg.rules || {}, d = DIFFICULTIES[cfg.difficulty], hp = baseHp(cfg, w), groups = [], endless = cfg.mode === 'endless';
  const last = cfg.waves && w === cfg.waves;
  const isBoss = cfg.bossEvery ? w % cfg.bossEvery === 0 : cfg.boss === 'every' ? true : cfg.boss && last;
  const goldBase = W.killGold(cfg.L, w) * (R.goldMul || 1), speed = (cfg.speed || 1) * (R.speedMul || 1);
  const traitsFor = () => {
    const pool = endless ? [...new Set([...TIER_TRAITS[d.traits], ...ENDLESS_TRAITS.slice(0, Math.floor((w - 1) / 20))])] : TIER_TRAITS[d.traits];
    const n = Math.max(PER_ENEMY[d.traits], endless ? Math.min(3, Math.floor((w - 1) / 20)) : 0), share = Math.max(SHARE[d.traits], endless ? Math.min(0.8, Math.floor((w - 1) / 20) * 0.25) : 0);
    if (!pool.length || w < 3 || !rng.chance(share)) return [];
    return rng.shuffle(pool.slice()).slice(0, n);
  };
  let at = 0;
  const push = (k, n, gap, extra = {}) => {
    const a = ENEMIES[k]; n = Math.max(1, Math.round(n * (a.boss ? 1 : R.countMul || 1)));
    groups.push({ k, n, gap, at, w: world.id, hp: hp * a.hp, speed, gold: (goldBase * a.gold) / (a.boss ? 1 : R.countMul || 1), tr: traitsFor(), res: rng.chance(0.6) ? world.el : rng.pick(ELEMENTS), name: world.foes[k], ...extra });
    at += n * gap + (extra.pause ?? 1.6);
  };
  const mix = { ...world.mix }; // Neue Gegnerarten erst nach und nach zeigen
  if (cfg.L < 3 && !endless) { delete mix.armor; delete mix.swarm; }
  if (w < 3) { delete mix.armor; delete mix.brute; delete mix.healer; delete mix.splitter; }
  if (cfg.L > 14 || (endless && w > 8)) mix.brute = (mix.brute || 0) + 0.6;
  const count = W.count(cfg.L, w), parts = isBoss ? 1 : clamp(1 + Math.floor(w / 3) + (rng.chance(0.4) ? 1 : 0), 1, 4);
  for (let i = 0; i < parts; i++) {
    const k = i === 0 && w <= 2 ? 'std' : rng.weighted(mix), a = ENEMIES[k];
    push(k, (count / parts) * (a.count || 1) * (isBoss ? 0.6 : 1), k === 'swarm' ? 0.3 : k === 'fast' ? 0.5 : k === 'brute' ? 1.8 : rng.range(0.6, 0.95));
  }
  if (isBoss) {
    const b = cfg.bosses ? cfg.bosses[(w - 1) % cfg.bosses.length] : endless ? ((cfg.world - 1 + Math.floor(w / 10) - 1) % 10) + 1 : cfg.randomFoes ? rng.int(1, 10) : cfg.world;
    const B = WORLDS[b - 1].boss, abil = [...B.abil, ...(cfg.bossExtra || [])];
    if (d.traits >= 4) { const more = ['sprint', 'kristallhaut', 'verjuengen'].filter((x) => !abil.includes(x)); abil.push(more[b % more.length]); }
    push('boss', 1, 1, { w: b, name: B.name, abil, tr: d.traits >= 2 ? ['resistenz'] : [], res: WORLDS[b - 1].el, hp: hp * ENEMIES.boss.hp * (R.bossHp || 1) * W.bossScale(cfg.L) * (cfg.boss === 'every' ? 0.75 : 1), gold: goldBase * ENEMIES.boss.gold * (R.bossGold || 1) });
  }
  return { groups, boss: isBoss, world: world.id, total: groups.reduce((a, g) => a + g.n, 0) };
}
