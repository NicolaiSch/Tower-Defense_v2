// Fünf allgemeine Zweige je Turm. Aufbau und Werte sind gemeinsam, Namen und Schwerpunkte kommen vom Turm.
// Pfadangabe: [Name, Effekt, Startwert, Schrittweite, (Nebeneffekt, Wert)]; der Nebeneffekt liegt auf Knoten 3 und 5.
export const GENERAL_INFO = {
  tempo: { name: 'Tempo', hue: 190 }, schaden: { name: 'Schaden', hue: 5 }, intelligenz: { name: 'Intelligenz', hue: 280 },
  flaeche: { name: 'Fläche', hue: 35 }, kontrolle: { name: 'Kontrolle', hue: 215 },
};

/** @param {{names:Record<string,string[]>, focus?:Record<string,number>, baseDamage:number, support?:boolean}} o */
export function generalBranches(o) {
  const m = o.support ? 0.45 : 1, f = o.focus || {}, F = (b) => (f[b] || 1) * m, sup = o.support;
  const mk = (id, spec) => {
    const [root, A, B, C, D, E, M, END] = o.names[id];
    return { id, kind: 'general', ...GENERAL_INFO[id], root: [root, spec.root], A: [A, ...spec.A], B: [B, ...spec.B], C: [C, ...spec.C], D: [D, ...spec.D], E: [E, ...spec.E], M: [M, spec.M], END: [END, spec.END] };
  };
  const t = F('tempo'), d = F('schaden'), i = F('intelligenz'), a = F('flaeche'), c = F('kontrolle'), fl = o.baseDamage * 0.03 * d;
  return [
    mk('tempo', { root: { atkSpeed: .04 * t }, A: ['atkSpeed', .03 * t, .005 * t], B: ['rushSpeed', .05 * t, .01 * t, 'atkSpeed', .01 * t], C: ['killHaste', .04 * t, .01 * t, 'doubleShot', .01 * t], D: ['doubleShot', .02 * t, .005 * t], E: ['bossHaste', .06 * t, .02 * t], M: { atkSpeed: .08 * t, doubleShot: .03 * t }, END: { tempoEnd: 1 } }),
    mk('schaden', { root: { damage: .05 * d }, A: ['damage', .04 * d, .005 * d], B: ['flatDamage', fl, fl * .25, 'healthy', .05 * d], C: ['armorPen', .04 * d, .01 * d, 'damage', .01 * d], D: ['execute', .08 * d, .02 * d], E: ['vsBoss', .06 * d, .02 * d], M: { damage: .1 * d, vsBoss: .05 * d }, END: { bigHit: 1 } }),
    mk('intelligenz', { root: { critChance: .03 * i }, A: ['critChance', .015 * i, .0025 * i], B: ['critDamage', .08 * i, .02 * i], C: ['critHaste', .04 * i, .01 * i, 'critChance', .005 * i], D: ['critControlled', .04 * i, .01 * i], E: ['critPen', .1 * i, .05 * i], M: { critChance: .04 * i, critDamage: .2 * i }, END: { superCrit: .25 * m } }),
    mk('flaeche', { root: { splashDamage: .12 * a, splashRadius: .8 }, A: ['splashDamage', .03 * a, .005 * a], B: sup ? ['auraRadius', .06, .015] : ['areaSize', .04 * a, .01 * a], C: ['extraTarget', .04 * a, .01 * a, 'splashDamage', .02 * a], D: ['crowd', .012 * a, .004 * a], E: ['areaPower', .06 * a, .02 * a], M: sup ? { auraRadius: .15, splashDamage: .08 * a } : { areaSize: .1 * a, splashDamage: .08 * a }, END: { extraShots: sup ? 1 : 2 } }),
    mk('kontrolle', { root: { hitSlow: .06 * c, hitSlowDur: 1.5 }, A: ['hitSlow', .015 * c, .0025 * c], B: ['hitSlowDur', .15 * c, .05 * c, 'hitSlow', .01 * c], C: ['vsControlled', .04 * c, .01 * c], D: ['stunChance', .015 * c, .005 * c], E: ['ccDuration', .08 * c, .02 * c], M: { hitSlow: .04 * c, stunChance: .02 * c }, END: { controlEnd: .15 * (sup ? .6 : 1) } }),
  ];
}
