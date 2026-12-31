// Fünf allgemeine Zweige der Angriffstürme: je sieben Knoten, jeder mit eigener, spürbarer Wirkung.
// Hauptpfad R → A1 → A2 → A3 → END, Nebenpfad R → B1 → B2 → END. Namen und Schwerpunkte kommen vom Turm.
export const GENERAL_INFO = {
  tempo: { name: 'Tempo', hue: 190 }, schaden: { name: 'Schaden', hue: 5 }, intelligenz: { name: 'Intelligenz', hue: 280 },
  flaeche: { name: 'Flächenschaden', hue: 35 }, kontrolle: { name: 'Kontrolle', hue: 215 },
};
const KEYS = ['R', 'A1', 'A2', 'A3', 'B1', 'B2', 'END'];
export const branch = (id, names, fx) => ({ id, kind: 'general', ...GENERAL_INFO[id], nodes: Object.fromEntries(KEYS.map((k, i) => [k, [names[i], fx[i]]])) });
/** @param {{names:Record<string,string[]>, focus?:Record<string,number>, baseDamage:number}} o */
export function generalBranches(o) {
  const F = (b) => o.focus?.[b] || 1, t = F('tempo'), d = F('schaden'), i = F('intelligenz'), a = F('flaeche'), c = F('kontrolle'), N = o.names;
  return [
    branch('tempo', N.tempo, [{ atkSpeed: .05 * t }, { atkSpeed: .08 * t }, { rushSpeed: .22 * t }, { killHaste: .16 * t }, { doubleShot: .06 * t }, { bossHaste: .15 * t }, { tempoEnd: 1 }]),
    branch('schaden', N.schaden, [{ damage: .06 * d }, { damage: .1 * d }, { flatDamage: o.baseDamage * .08 * d }, { armorPen: .2 * d }, { execute: .18 * d }, { vsBoss: .16 * d }, { bigHit: 1 }]),
    branch('intelligenz', N.intelligenz, [{ critChance: .04 * i }, { critChance: .06 * i }, { critDamage: .3 * i }, { critHaste: .16 * i }, { critControlled: .1 * i }, { critPen: .3 * i }, { superCrit: .2 }]),
    branch('flaeche', N.flaeche, [{ splashDamage: .1 * a, splashRadius: .85 }, { splashDamage: .1 * a }, { areaSize: .15 * a }, { extraTarget: .18 * a }, { crowd: .025 * a }, { areaPower: .13 * a }, { extraShots: 2 }]),
    branch('kontrolle', N.kontrolle, [{ hitSlow: .07 * c, hitSlowDur: o.slowDur || 1.5 }, { hitSlow: .07 * c }, { hitSlowDur: 1 * c }, { vsControlled: .13 * c }, { stunChance: .03 * c }, { ccDuration: .2 * c }, { controlEnd: .12 }]),
  ];
}
