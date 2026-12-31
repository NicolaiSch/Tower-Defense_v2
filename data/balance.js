// Zentrale Balancing-Werte. Hier lassen sich Wirtschaft, Türme, Kosten und Belohnungen anpassen.
export const BALANCE = {
  tick: 1 / 30,
  speeds: [1, 2, 3],
  tower: {
    maxLevel: 15, evolveLevel: 8,
    dmgPerLevel: 1.23,          // Faktor je Stufe
    speedPerLevel: 0.02, rangePerLevel: 0.012,
    levelCost: 0.36, levelGrowth: 1.17, // Kosten Stufe n→n+1 = Baukosten × levelCost × levelGrowth^(n-1)
    up: { damage: 0.08, speed: 0.05, range: 0.03 }, // Wirkung je Einzelrang
    upCost: 0.28, upGrowth: 1.16, // Kosten Rang r→r+1 = Baukosten × upCost × upGrowth^r; Rang höchstens = Turmstufe
    auraPerLevel: 0.07, auraRadiusPerLevel: 0.04, auraUp: 0.05, auraRadiusUp: 0.05,
    sellRefund: 0.75, maxDiscount: 0.3,
  },
  aura: { sameTypeWeights: [1, 0.5, 0.25], coreRadius: 1.5 }, // stärkste volle Wirkung, zweite 50 %, dritte 25 %, weitere wirkungslos
  caps: { slow: 0.72, bossSlow: 0.4, critChance: 0.85, armorPen: 1, abilityCd: 0.6, speed: 4 },
  crit: { base: 0.05, damage: 0.6 },
  cc: { bossFactor: 0.3, bossImmune: 6, immune: 1.4, bossKnock: 0.25, bossKnockImmune: 7, knockImmune: 1.6 },
  gold: { start: 260, interest: 0.06, interestCapBase: 20, interestCapPerWave: 3, waveBase: 25, wavePerWave: 5, early: 0.6 },
  crystal: { hp: 100 },
  skillCost: {
    general: { root: 1, lane: [1, 1, 2, 3, 4], twig: [3, 4, 5], mastery: 11, end: 25 },
    special: { root: 6, lane: [2, 3, 3, 4, 5], twig: [3, 4, 5, 7], mastery: 13, end: 40 },
    crystal: { root: 1, lane: [2, 3, 5], mastery: 11, end: 30 },
  },
  reward: { firstWin: 7, firstWinPerLevel: 0.22, repeat: 0.3, wave: 0.12, boss: 2, star2: 3, star3: 5, defeat: 0.6 },
};

// Fünf Schwierigkeitsgrade: hp = Gegnerleben, sp = Skillpunktfaktor, pause = Baupause in Sekunden
export const DIFFICULTIES = [
  { id: 'anfaenger', name: 'Anfänger', hp: 1, sp: 1, gold: 1, pause: 24, traits: 0, text: 'Normale Gegner und großzügige Baupausen.' },
  { id: 'normal', name: 'Normal', hp: 1.35, sp: 1.4, gold: 1, pause: 19, traits: 1, text: 'Stärkere Gegner und erste Schilde.' },
  { id: 'schwer', name: 'Schwer', hp: 1.8, sp: 1.9, gold: 1, pause: 16, traits: 2, text: 'Elementresistenzen und heilende Gegner.' },
  { id: 'albtraum', name: 'Albtraum', hp: 2.5, sp: 2.6, gold: 1, pause: 13, traits: 3, text: 'Gegner mit mehreren besonderen Fähigkeiten.' },
  { id: 'weltuntergang', name: 'Weltuntergang', hp: 3.5, sp: 3.6, gold: 1, pause: 11, traits: 4, text: 'Besonders starke Wellen und komplexe Bossmechaniken.' },
];
