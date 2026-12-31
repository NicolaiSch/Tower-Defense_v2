// Universeller Supportturm: alle Werte seiner Aura, Spezialisierungen und Impulse.
// Reihenfolge der Entwicklung: Stufe 1 Grundboni · 2 Schwerpunkt · 3–9 Spezialisierung (wechselbar) · ab 10 endgültig.
export const SUPPORT = {
  base: { damage: 0.03, atkSpeed: 0.03, critChance: 0.01, range: 0.03 }, // auf allen Stufen aktiv
  baseGrowth: 0.04,            // Zuwachs der Grundboni je Stufe (Faktor)
  focusLevel: 2, specLevel: 3, lockLevel: 10, coreRadius: 1.5,
  switchCost: { base: 0.4, perLevel: 0.12 }, // Wechselpreis = Baukosten × (base + perLevel × Stufe)
  strengthUp: 0.03,            // Einzelverbesserung "Aurastärke" je Rang (Faktor auf Grund- und Spezialbonus)
  radiusPerLevel: 0.04, radiusUp: 0.04,
  outerRange: 1,               // Felder außerhalb der Aura, in denen "Ausläufer" wirkt
  beat: { power: 0.05, dur: 2, cd: 8 },     // nur mit erlerntem Skill "Grundtakt"
  pulse: { dur: 3, cd: 12, first: 3, strengthPerLevel: 0.08, durPerLevel: 0.15 }, // Stufen 11–15 verbessern den Impuls
};
// bonus: Stufe 3, step: je Stufe 4–9, master: einmalig auf Stufe 10, late: je Stufe 11–15
export const SPECS = {
  kraft: { name: 'Kraft', icon: 'sword2', stat: 'damage', focus: 0.02, bonus: 0.12, step: 0.019, master: 0.08, late: 0.024, pulse: { damage: 0.18 }, pulseName: 'Kraftimpuls', evolved: 'Kriegsmonument', color: '#ff5a4d', glow: '#ffd07a', symbol: '⚔', text: 'Mehr Angriffsschaden' },
  tempo: { name: 'Tempo', icon: 'clock', stat: 'atkSpeed', focus: 0.02, bonus: 0.11, step: 0.016, master: 0.07, late: 0.02, pulse: { atkSpeed: 0.16 }, pulseName: 'Zeitimpuls', evolved: 'Chronosphäre', color: '#23d3a0', glow: '#c9ffe9', symbol: '◷', text: 'Schnellere Angriffe' },
  krit: { name: 'Krit', icon: 'target', stat: 'critChance', focus: 0.01, bonus: 0.08, step: 0.012, master: 0.05, late: 0.013, pulse: { critChance: 0.08, critDamage: 0.3 }, pulseName: 'Präzisionsimpuls', evolved: 'Auge des Schicksals', color: '#a86bff', glow: '#ecdcff', symbol: '⌖', text: 'Höhere Krit-Chance' },
  reichweite: { name: 'Reichweite', icon: 'radar', stat: 'range', focus: 0.02, bonus: 0.09, step: 0.013, master: 0.05, late: 0.014, pulse: { range: 0.16 }, pulseName: 'Reichweitenimpuls', evolved: 'Sternenwarte', color: '#35bdf2', glow: '#d3f5ff', symbol: '◎', text: 'Größere Angriffsreichweite' },
};
export const SPEC_IDS = Object.keys(SPECS);
export const STAT_NAMES = { damage: 'Schaden', atkSpeed: 'Angriffstempo', critChance: 'Krit-Chance', range: 'Angriffsreichweite', critDamage: 'Krit-Schaden' };
