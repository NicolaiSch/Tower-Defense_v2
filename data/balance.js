// Zentrale Balancing-Werte: Wirtschaft, Turmentwicklung, Grenzen, Skillkosten und Belohnungen.
export const BALANCE = {
  tick: 1 / 30,
  speeds: [1, 2, 3],
  tower: {
    maxLevel: 15, evolveLevel: 8,
    dmgPerLevel: 1.23, speedPerLevel: 0.02, rangePerLevel: 0.012, // Wirkung je Stufe
    evolveCost: 1.5,             // Aufschlag auf den Entwicklungsschritt (Stufe 8, Support Stufe 10)
    up: { damage: 0.08, speed: 0.05, range: 0.03 }, // Wirkung je Einzelrang; Rang höchstens = Turmstufe
    upCost: 0.28, upGrowth: 1.16, // Kosten Rang r→r+1 = Baukosten × upCost × upGrowth^r
    sellRefund: 0.75, maxDiscount: 0.2,
  },
  height: { range: 0.15 },       // Angriffsreichweite auf erhöhten Bauplätzen; der Auraradius bleibt unverändert
  // Verlangsamungen verschiedener Quellen verstärken sich bis zu dieser Höchstgrenze
  caps: { slow: 0.55, bossSlow: 0.3, critChance: 1, armorPen: 1, abilityCd: 0.6, speed: 4, vuln: 1.5, armor: 0.85, resist: 0.6 },
  // Krit-Chance über 100 % geht nicht verloren: Jeder überschüssige Prozentpunkt erhöht den kritischen Schaden um overflow Prozentpunkte.
  crit: { base: 0.05, damage: 0.6, overflow: 1 },
  // Festhalten (Einfrieren, Betäuben, Festhalten): danach Immunität. Kontrollresistenz kürzt Dauer, Rückstoß und Verlangsamung.
  cc: { immune: 2.8, immunePerSec: 1.5, bossImmune: 7, knockImmune: 3, bossKnockImmune: 7 },
  extraTargetDamage: 0.3,        // zusätzliche Ziele erhalten 30 % des Schadens
  areaTargets: { splash: 3, blast: 5, zone: 5, wave: 8 }, // so viele Gegner erfasst ein einzelner Flächentreffer höchstens (die nächsten zuerst)
  element: { weak: 0.25, resist: 0.15, resistHard: 0.3, traitResist: 0.3 }, // Schwäche; Resistenz bis Normal und ab Schwer; Eigenschaft "Resistenz"
  gold: { start: 250, perEntrance: 50, perArea: 0.05, areaCap: 90, perLevel: 1.2, waveBase: 25, wavePerWave: 5, early: 0.6 }, // keine Zinsen; early: Gold je übersprungener Sekunde Baupause
  crystal: { hp: 100 },
  skillCost: {
    general: { root: 2, A: [4, 6, 9], B: [6, 9], end: 24 },
    special: { root: 6, A: [5, 8, 11], B: [5, 8, 11], C: [5, 8, 11], mastery: 17, end: 40 },
    crystal: { root: 1, lane: [2, 3, 5], mastery: 11, end: 30 },
  },
  reward: { firstWin: 7, firstWinPerLevel: 0.22, repeatPerWave: 0.22, wave: 0.12, mini: 1, mid: 1.5, boss: 3, star2: 3, star3: 5, defeat: 0.6 },
};
// Fünf Schwierigkeitsgrade. hp: Gegnerleben in Level 1 und Level 100 (dazwischen gleichmäßig wachsend wie die Kraft der Skilltrees), sp: Skillpunkte, start: Startgold, pause: Baupause in s
export const DIFFICULTIES = [
  { id: 'anfaenger', name: 'Anfänger', hp: [1, 1], sp: 1, start: 1.1, pause: 16, traits: 0, text: 'Einfache Gegner und großzügige Baupausen. Ohne Skills schaffbar.' },
  { id: 'normal', name: 'Normal', hp: [1.35, 8], sp: 1.4, start: 1, pause: 14, traits: 1, text: 'Stärkere Gegner und erste Schilde.' },
  { id: 'schwer', name: 'Schwer', hp: [1.7, 24], sp: 1.9, start: 1, pause: 12, traits: 2, text: 'Deutlichere Resistenzen und heilende Gegner.' },
  { id: 'albtraum', name: 'Albtraum', hp: [2.1, 60], sp: 2.6, start: 0.95, pause: 11, traits: 3, text: 'Gegner mit mehreren besonderen Fähigkeiten.' },
  { id: 'weltuntergang', name: 'Weltuntergang', hp: [2.7, 130], sp: 3.6, start: 0.9, pause: 10, traits: 4, text: 'Besonders starke Wellen und komplexe Bossmechaniken.' },
];
export const difficultyHp = (d, L) => { const [a, b] = DIFFICULTIES[d].hp; return a * (b / a) ** Math.min(1, L / 100); };
// Gemessene Kraft einer Verteidigung nach eingesetzten Skillpunkten (Faktor auf das Gegnerleben, tools/campaign.mjs limits)
export const SKILL_POWER = [[0, 1.35], [80, 2.1], [200, 2.8], [400, 5], [550, 7.5], [900, 11.5], [1450, 25], [1800, 31], [2150, 55], [2900, 100], [4200, 440]];
export function skillPower(sp) { const i = SKILL_POWER.findIndex(([v]) => v >= sp); if (i < 0) return SKILL_POWER.at(-1)[1]; if (!i) return SKILL_POWER[0][1]; const [a, x] = SKILL_POWER[i - 1], [b, y] = SKILL_POWER[i]; return x * (y / x) ** ((sp - a) / (b - a)); }
/** Höchster Schwierigkeitsgrad, der zum Skillstand passt (mit etwas Reserve). */
export const suggestedDifficulty = (sp, L) => { let d = 0; for (let i = 1; i < DIFFICULTIES.length; i++) if (difficultyHp(i, L) * 1.25 <= skillPower(sp)) d = i; return d; };
