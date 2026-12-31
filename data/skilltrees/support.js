// Skilltree des universellen Supportturms. Allgemeine Zweige wirken bei jedem Supportturm ab Stufe 1.
// Spezialzweige wirken nur mit passender Spezialisierung ab Stufe 3, Impulse und Endfähigkeiten ab Stufe 10.
// Unterschied ähnlicher Zweige: "Schaden", "Tempo" und "Intelligenz" stärken Grundboni und Takt aller Supporttürme,
// die Spezialzweige nur Spezialbonus und Impuls ihrer Richtung.
import { branch } from './general.js';
export default {
  support: true,
  general: [
    branch('tempo', ['Grundtakt', 'Kräftiger Takt', 'Langer Takt', 'Rascher Rhythmus', 'Siegesrausch', 'Schnelle Rückkehr', 'Weltentakt'], [{ beat: 1 }, { beatPower: .04 }, { beatDur: 1 }, { rhythm: .18 }, { killHaste: .07 }, { abilityCd: .06 }, { beatEnd: 1 }]),
    branch('schaden', ['Zuspruch', 'Gemeinsame Kraft', 'Panzerbrecher', 'Banner der Stärke', 'Schulterschluss', 'Riesentöter', 'Reine Kraft'], [{ dmgAura: .012 }, { dmgAura: .018 }, { armorPen: .05 }, { dmgAura: .025 }, { coreBonus: .05 }, { vsBoss: .06 }, { trueDmg: .04 }]),
    branch('intelligenz', ['Klarer Blick', 'Geschulter Blick', 'Tiefer Schnitt', 'Schwachstelle', 'Festes Ziel', 'Große Beute', 'Doppelter Schnitt'], [{ critAura: .008 }, { critAura: .012 }, { critDamage: .08 }, { critPen: .1 }, { critControlled: .04 }, { critBoss: .035 }, { superCrit: .06 }]),
    { ...branch('flaeche', ['Ausdehnung', 'Weiter Kreis', 'Ausläufer', 'Leuchtfeuer', 'Große Wirkung', 'Gemeinsame Werkstatt', 'Lied der Elemente'], [{ auraRadius: .2 }, { auraRadius: .22 }, { outerAura: .5 }, { auraRadius: .28 }, { areaSize: .05 }, { auraDiscount: .04 }, { harmonyEnd: 1 }]), name: 'Auraabdeckung' },
    { ...branch('kontrolle', ['Zähe Luft', 'Schwere Glieder', 'Entblößt', 'Eiserne Fessel', 'Schildzehrer', 'Verdorrte Wunden', 'Zeitriss'], [{ enemySlow: .06 }, { enemySlow: .06 }, { enemyVuln: .07 }, { ccDuration: .1 }, { shieldDrain: .12 }, { healCut: .5 }, { timeEnd: 1 }]), name: 'Kontrollaura' },
  ],
  special: [
    { id: 'krit', spec: 'krit', name: 'Krit', hue: 272, nodes: { R: ['Präzisionsimpuls', { cPulse: 1, cPower: .008 }],
      A1: ['Ruhige Hand', { cPower: .008 }], A2: ['Vernichtung', { cDamage: .1 }], A3: ['Kristalllinse', { cPower: .012 }],
      B1: ['Geschärfter Impuls', { cPulsePower: .025 }], B2: ['Vernichtender Impuls', { cPulseDmg: .18 }], B3: ['Klarer Moment', { cPulsePower: .035 }],
      C1: ['Langer Fokus', { cPulseDur: .7 }], C2: ['Häufiger Fokus', { cPulseCd: .2 }], C3: ['Gnadenlose Schärfe', { cDamage: .14 }],
      M: ['Blutmond', { cPower: .01, critBleed: .08 }], END: ['Unfehlbar', { critEvery: 1 }] } },
    { id: 'reichweite', spec: 'reichweite', name: 'Reichweite', hue: 200, nodes: { R: ['Reichweitenimpuls', { rPulse: 1, rPower: .012 }],
      A1: ['Längerer Arm', { rPower: .012 }], A2: ['Fernschlag', { farDmg: .08 }], A3: ['Sternwarte', { rPower: .018 }],
      B1: ['Starker Weitblick', { rPulsePower: .04 }], B2: ['Ballistik', { farPen: .1 }], B3: ['Grenzenloser Weitblick', { rPulsePower: .06 }],
      C1: ['Langer Weitblick', { rPulseDur: .7 }], C2: ['Rascher Weitblick', { rPulseCd: .2 }], C3: ['Fernes Auge', { farCrit: .06 }],
      M: ['Hohe Warte', { rPower: .015, farDmg: .06 }], END: ['Markierte Beute', { farEnd: 1 }] } },
    { id: 'kraft', spec: 'kraft', name: 'Kraft', hue: 8, nodes: { R: ['Kraftimpuls', { kPulse: 1, kPower: .015 }],
      A1: ['Dichteres Kraftfeld', { kPower: .015 }], A2: ['Gnadenlos', { execute: .12 }], A3: ['Kriegskern', { kPower: .025 }],
      B1: ['Starker Impuls', { kPulsePower: .05 }], B2: ['Erstschlag', { healthy: .1 }], B3: ['Donnernder Impuls', { kPulsePower: .07 }],
      C1: ['Langer Impuls', { kPulseDur: .7 }], C2: ['Rascher Impuls', { kPulseCd: .2 }], C3: ['Schwelende Wut', { dotPower: .1 }],
      M: ['Titanenblut', { kPower: .02, kPulsePower: .05 }], END: ['Hammer des Bundes', { bigHit: 1 }] } },
    { id: 'tempospez', spec: 'tempo', name: 'Tempo-Spezialisierung', hue: 158, nodes: { R: ['Zeitimpuls', { tPulse: 1, tPower: .012 }],
      A1: ['Höherer Gang', { tPower: .012 }], A2: ['Doppelte Feder', { doubleShot: .04 }], A3: ['Schwungrad', { tPower: .02 }],
      B1: ['Starker Sprung', { tPulsePower: .04 }], B2: ['Bosshatz', { bossHaste: .08 }], B3: ['Zeitraffer', { tPulsePower: .06 }],
      C1: ['Langer Sprung', { tPulseDur: .7 }], C2: ['Häufiger Sprung', { tPulseCd: .2 }], C3: ['Kritischer Takt', { critHaste: .06 }],
      M: ['Gespannte Feder', { tPower: .015, tPulsePower: .04 }], END: ['Dreitakt', { tempoEnd: 1 }] } },
  ],
};
