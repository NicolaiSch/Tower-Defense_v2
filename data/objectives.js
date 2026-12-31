// Aufgabentypen für Sterne. `check` erhält den Partiezustand nach einem Sieg.
import { TOWERS, ELEMENTS } from './towers.js';
const names = (l) => l.map((t) => TOWERS[t].name).join(', ');
const built = (s) => Object.keys(s.stats.built);
export const OBJECTIVES = {
  win: { text: () => 'Level erfolgreich abschließen', check: (s) => s.phase === 'won' },
  noDamage: { text: () => 'Kristall ohne Schaden schützen', check: (s) => s.stats.dmgTaken === 0 },
  crystal: { text: (o) => `Mit mindestens ${o.n} % Kristallleben gewinnen`, check: (s, o) => s.hp >= s.maxHp * o.n / 100 },
  bossNoDamage: { text: () => 'Den Boss besiegen, ohne dass er den Kristall beschädigt', check: (s) => s.stats.bossDamage === 0 && s.stats.bosses > 0 },
  use: { text: (o) => `Mindestens ${o.n}× ${TOWERS[o.type].name} bauen`, check: (s, o) => (s.stats.built[o.type] || 0) >= o.n },
  only: { text: (o) => `Nur diese Angriffstürme bauen: ${names(o.types)}`, check: (s, o) => built(s).every((t) => TOWERS[t].support || o.types.includes(t)) },
  noSupport: { text: () => 'Keine Supporttürme bauen', check: (s) => built(s).every((t) => !TOWERS[t].support) },
  noSell: { text: () => 'Keinen Turm verkaufen', check: (s) => s.stats.sold === 0 },
  elements: { text: (o) => `Mindestens ${o.n} verschiedene Elementtürme bauen`, check: (s, o) => built(s).filter((t) => ELEMENTS.includes(t)).length >= o.n },
  maxTypes: { text: (o) => `Höchstens ${o.n} Turmarten bauen`, check: (s, o) => built(s).length <= o.n },
  maxTowers: { text: (o) => `Nie mehr als ${o.n} Türme gleichzeitig besitzen`, check: (s, o) => s.stats.maxTowers <= o.n },
  level: { text: (o) => `Einen Turm auf Stufe ${o.n} bringen`, check: (s, o) => s.stats.maxLevel >= o.n },
};
export const objectiveText = (o) => OBJECTIVES[o.t].text(o);
export const checkObjective = (state, o) => state.phase === 'won' && OBJECTIVES[o.t].check(state, o);
