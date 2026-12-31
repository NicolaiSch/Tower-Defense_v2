// Abrechnung am Partieende: Skillpunkte, Sterne, Statistiken und Aufgaben. Jede runId wird genau einmal abgerechnet.
import { BALANCE as B, DIFFICULTIES } from '../../data/balance.js';
import { LEVELS, LEVEL_BY_ID } from '../../data/levels.js';
import { TASKS } from '../../data/tasks.js';
import { TIERS } from '../../data/modes.js';

export const starCount = (mask) => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
export const totalStars = (p) => Object.values(p.stars).reduce((a, m) => a + starCount(m), 0);
export function isUnlocked(p, id) {
  const l = LEVEL_BY_ID.get(id); if (!l) return false;
  if (l.bonus) return totalStars(p) >= l.stars;
  const i = LEVELS.indexOf(l); return i === 0 || !!(p.stars[LEVELS[i - 1].id] & 1);
}
export const nextLevel = (p) => LEVELS.find((l) => !(p.stars[l.id] & 1)) || null;
export const worldUnlocked = (p, w) => w === 1 || !!(p.stars[`w${w - 1}-10`] & 1);

/** Berechnet die Belohnung, ohne das Profil zu verändern. */
export function computeReward(p, cfg, s, objectives = []) {
  const d = DIFFICULTIES[cfg.difficulty], R = B.reward, lines = [], won = s.phase === 'won', L = cfg.L;
  const add = (label, v) => { v = Math.round(v); if (v > 0) lines.push({ label, sp: v }); };
  let mask = 0; const q = s.stats, done = cfg.mode === 'campaign' && !!p.cleared[`${cfg.levelId}:${cfg.difficulty}`];
  const lose = won ? 1 : R.defeat, scale = cfg.mode === 'endless' ? 3 * (1 + q.waves / 40) : 1;
  add(`${q.waves} Wellen abgewehrt`, q.waves * R.wave * d.sp * lose * scale);
  // Bosse zahlen nach Kategorie; bereits auf diesem Grad gewonnene Level zahlen die Hälfte
  add(`${q.bosses} ${q.bosses === 1 ? 'Boss' : 'Bosse'} besiegt`, (q.minis * R.mini + q.mids * R.mid + q.worldBosses * R.boss) * d.sp * (done ? 0.5 : 1));
  if (cfg.mode === 'campaign' && won) {
    // Wiederholungen zahlen je Welle und Levelstärke, damit kurze Level nicht zum Sammeln einladen
    add(done ? 'Wiederholter Sieg' : `Erster Sieg auf ${d.name}`, done ? q.waves * R.repeatPerWave * (1 + L / 50) * d.sp : (R.firstWin + R.firstWinPerLevel * L) * d.sp);
    const old = p.stars[cfg.levelId] || 0;
    objectives.forEach((o, i) => { if (!o.done) return; mask |= 1 << i; if (i && !(old & (1 << i))) add(`${i + 1}. Stern: Aufgabe erfüllt`, i === 1 ? R.star2 : R.star3); });
  }
  if (cfg.mode === 'random' && won) add('Zufallskarte gewonnen', (8 + L * 0.2) * d.sp);
  if (cfg.mode === 'challenge' && won) { const k = `${cfg.challengeId}:${cfg.tier}`; if (!p.challenges[k]) add(`${TIERS[cfg.tier - 1].name}-Prüfung bestanden (einmalig)`, TIERS[cfg.tier - 1].sp); }
  return { lines, sp: lines.reduce((a, l) => a + l.sp, 0), mask, won };
}

/** Verbucht eine Partie. Bereits abgerechnete Partien liefern `null`. */
export function settleRun(p, cfg, s, objectives = []) {
  if (p.settled.includes(cfg.runId)) return null;
  const r = computeReward(p, cfg, s, objectives), st = p.stats, q = s.stats;
  p.settled.push(cfg.runId); if (p.settled.length > 400) p.settled.shift();
  p.sp += r.sp; p.spEarned += r.sp;
  st.kills += q.kills; st.bosses += q.bosses; st.crits += q.crits; st.armored += q.armored; st.towers += q.towers; st.upgrades += q.upgrades; st.waves += q.waves; st.elites += q.elites; st.worldBosses += q.worldBosses; st.games++;
  st.maxLevel = Math.max(st.maxLevel, q.maxLevel);
  for (const t of Object.keys(q.built)) if (!st.types.includes(t)) st.types.push(t);
  Object.assign(p.bestiary, s.seen);
  if (r.won) st.wins++;
  if (r.won && q.dmgTaken === 0) st.perfect++;
  if (cfg.mode === 'campaign' && r.won) { r.newStars = starCount((p.stars[cfg.levelId] || 0) | r.mask) - starCount(p.stars[cfg.levelId] || 0); p.stars[cfg.levelId] = (p.stars[cfg.levelId] || 0) | r.mask; p.cleared[`${cfg.levelId}:${cfg.difficulty}`] = 1; }
  if (cfg.mode === 'random' && r.won) st.randomWins++;
  if (cfg.mode === 'challenge' && r.won) p.challenges[`${cfg.challengeId}:${cfg.tier}`] = 1;
  if (cfg.mode === 'endless') {
    const k = `${cfg.mapId}:${cfg.difficulty}`; r.record = q.waves > (p.records[k]?.waves || 0);
    if (r.record) p.records[k] = { waves: q.waves, kills: q.kills, date: new Date().toISOString().slice(0, 10) };
    st.endlessBest = Math.max(st.endlessBest, q.waves);
  }
  return r;
}

/* ---------- Aufgaben ---------- */
export function taskValue(p, t) {
  const s = p.stats;
  if (t.stat === 'typesBuilt') return s.types.length;
  if (t.stat === 'stars') return totalStars(p);
  if (t.stat === 'levels') return LEVELS.filter((l) => p.stars[l.id] & 1).length;
  if (t.stat === 'bestiary') return Object.keys(p.bestiary).length;
  if (t.stat === 'challenges') return Object.keys(p.challenges).length;
  if (t.stat === 'nodes') return Object.values(p.skills).reduce((a, l) => a + l.length, 0);
  return Math.floor(s[t.stat] || 0);
}
export const taskReady = (p, t) => !p.tasks[t.id] && taskValue(p, t) >= t.goal;
export const readyTasks = (p) => TASKS.filter((t) => taskReady(p, t));
/** Zahlt eine Aufgabe aus; jede Aufgabe genau einmal. */
export function claimTask(p, id) {
  const t = TASKS.find((x) => x.id === id); if (!t || !taskReady(p, t)) return 0;
  p.tasks[id] = 1; p.sp += t.sp; p.spEarned += t.sp; return t.sp;
}
