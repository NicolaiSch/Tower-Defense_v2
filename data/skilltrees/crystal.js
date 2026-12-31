// Kleiner Skilltree des Elementarkristalls: drei Zweige mit je zwölf Knoten.
export default {
  special: [
    { id: 'lebenskraft', name: 'Lebenskraft', hue: 340, root: ['Festes Herz', { cHp: 10 }],
      A: ['Dichter Kristall', 'cHp', 8, 3], B: ['Wachsende Facetten', 'cHpPct', .04, .01], C: ['Trotz der Riesen', 'cBossGuard', .08, .02],
      M1: ['Unbeugsam', { cHp: 25, cHpPct: .08 }], END: ['Letzter Funke', { cLastSpark: 1 }] },
    { id: 'energieschild', name: 'Energieschild', hue: 200, root: ['Schutzhülle', { cAbsorb: .04 }],
      A: ['Dichte Hülle', 'cAbsorb', .025, .005], B: ['Schildladung', 'cShield', 5, 3], C: ['Siegesschild', 'cShieldKill', 5, 3],
      M1: ['Prisma', { cAbsorb: .06, cShield: 12 }], END: ['Vollkommene Abwehr', { cFirstHit: 1 }] },
    { id: 'regeneration', name: 'Regeneration', hue: 140, root: ['Sanftes Leuchten', { cRegen: .5 }],
      A: ['Heilendes Licht', 'cRegen', .3, .1], B: ['Atempause', 'cWaveHeal', 1, .5], C: ['Lebenswille', 'cLowRegen', .15, .05],
      M1: ['Quelle', { cRegen: .8, cWaveHeal: 2 }], END: ['Überfließendes Licht', { cOverheal: 1 }] },
  ],
};
