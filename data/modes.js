// Endlosmodus, Zufallsmodus und Herausforderungen.
export const ENDLESS_MAPS = [
  { id: 'e-hain', name: 'Hain der Ausdauer', world: 1, seed: 71, map: { type: 'path', w: 14, h: 18, len: 60, step: 3, spawns: 1, obst: .1 } },
  { id: 'e-ruinen', name: 'Offene Ruinen', world: 2, seed: 72, map: { type: 'free', w: 14, h: 18, spawns: 1, style: 'scatter', obst: .07 } },
  { id: 'e-gipfel', name: 'Ewiger Gipfel', world: 3, seed: 73, map: { type: 'path', w: 20, h: 20, len: 80, step: 4, spawns: 2, obst: .12 } },
  { id: 'e-inseln', name: 'Treibende Inseln', world: 5, seed: 74, map: { type: 'free', w: 20, h: 20, spawns: 2, style: 'islands', obst: .05 } },
  { id: 'e-grotte', name: 'Kristallgrotte', world: 6, seed: 75, map: { type: 'free', w: 26, h: 26, spawns: 2, style: 'rings', obst: .06 } },
  { id: 'e-leere', name: 'Rand der Leere', world: 10, seed: 76, map: { type: 'path', w: 50, h: 50, len: 150, step: 6, spawns: 3, obst: .1 } },
];
// Neue Gegnereigenschaften alle 20 Wellen im Endlosmodus
export const ENDLESS_TRAITS = ['schild', 'regeneration', 'resistenz', 'hast', 'haertung', 'standhaft', 'raserei'];

// Wetter: Faktoren je Element auf Schaden, dazu optional Reichweite (range) und Angriffstempo (speed)
export const WEATHER = {
  klar: { name: 'Klarer Himmel', symbol: '☾', text: 'Keine Veränderung.' },
  regen: { name: 'Starkregen', symbol: '☂︎', text: 'Feuer −20 %, Blitz +20 % Schaden.', dmg: { fire: .8, lightning: 1.2 } },
  schnee: { name: 'Schneesturm', symbol: '✱', text: 'Eis +25 % Schaden, Natur −15 %.', dmg: { ice: 1.25, nature: .85 } },
  hitze: { name: 'Hitzewelle', symbol: '☀︎', text: 'Feuer +25 % Schaden, Eis −20 %.', dmg: { fire: 1.25, ice: .8 } },
  sturm: { name: 'Sturmböen', symbol: '≋', text: 'Wind +25 % Schaden, alle Türme −5 % Reichweite.', dmg: { wind: 1.25 }, range: .95 },
  nebel: { name: 'Dichter Nebel', symbol: '▒', text: 'Alle Türme −15 % Reichweite.', range: .85 },
  bluete: { name: 'Blütezeit', symbol: '❖︎', text: 'Natur +25 % Schaden.', dmg: { nature: 1.25 } },
  polarlicht: { name: 'Polarlicht', symbol: '✧', text: 'Alle Türme greifen 12 % schneller an.', speed: 1.12 },
};
// Sonderregeln: Felder werden in die Partiekonfiguration übernommen
export const RULES = {
  bosse: { name: 'Titanenzeit', text: 'Bosse haben 60 % mehr Leben, geben aber doppelt Gold.', bossHp: 1.6, bossGold: 2 },
  auswahl: { name: 'Knappe Mittel', text: 'Nur fünf Turmarten stehen zur Verfügung.', limitTypes: 5 },
  hast: { name: 'Eilmarsch', text: 'Gegner sind 20 % schneller, haben aber 15 % weniger Leben.', speedMul: 1.2, hpMul: .85 },
  reich: { name: 'Goldader', text: '30 % mehr Gold, Gegner haben 25 % mehr Leben.', goldMul: 1.3, hpMul: 1.25 },
  zinslos: { name: 'Leere Truhen', text: 'Keine Zinsen, dafür 150 Startgold mehr.', noInterest: true, startGold: 150 },
  glas: { name: 'Gläserner Kristall', text: 'Der Kristall hat nur halb so viel Leben.', crystalMul: .5 },
  wenige: { name: 'Baumeisterverbot', text: 'Höchstens 14 Türme gleichzeitig.', maxTowers: 14 },
  schwarm: { name: 'Schwarmzeit', text: '40 % mehr Gegner mit je 25 % weniger Leben.', countMul: 1.4, hpMul: .75 },
};

const E = ['fire', 'ice', 'lightning', 'nature', 'wind'];
const P = (type, w, h, len, extra = {}) => ({ type, w, h, len, step: 3, spawns: 1, obst: .1, ...extra });
export const CHALLENGE_KINDS = { turm: { name: 'Turmprüfung', text: 'Vorgegebene Turmauswahl.' }, kristall: { name: 'Kristallprüfung', text: 'Sehr wenige Kristall-Lebenspunkte.' }, boss: { name: 'Bossprüfung', text: 'Bosse mit zusätzlichen Fähigkeiten.' }, taktik: { name: 'Taktikprüfung', text: 'Besondere Kartenregeln.' } };
export const CHALLENGES = [
  { id: 'c-turm-1', kind: 'turm', name: 'Reines Feuer', world: 2, L: 8, waves: 10, allowed: ['fire'], map: P('path', 14, 18, 54) },
  { id: 'c-turm-2', kind: 'turm', name: 'Frost und Dorn', world: 3, L: 18, waves: 11, allowed: ['ice', 'nature'], map: P('free', 14, 18, 0) },
  { id: 'c-turm-3', kind: 'turm', name: 'Himmelsmächte', world: 4, L: 30, waves: 12, allowed: ['lightning', 'wind', 'tempo'], map: P('path', 16, 18, 58) },
  { id: 'c-turm-4', kind: 'turm', name: 'Ohne Hilfe', world: 5, L: 45, waves: 13, allowed: E, map: P('free', 16, 20, 0, { style: 'islands' }) },
  { id: 'c-turm-5', kind: 'turm', name: 'Starke Freunde', world: 7, L: 62, waves: 14, allowed: ['wind', 'power', 'tempo', 'crit', 'range'], map: P('path', 18, 20, 66) },
  { id: 'c-kristall-1', kind: 'kristall', name: 'Gesprungenes Glas', world: 1, L: 10, waves: 10, rules: { crystalMul: .2 }, map: P('path', 13, 17, 54) },
  { id: 'c-kristall-2', kind: 'kristall', name: 'Flackerndes Licht', world: 3, L: 22, waves: 11, rules: { crystalMul: .15 }, map: P('free', 14, 18, 0) },
  { id: 'c-kristall-3', kind: 'kristall', name: 'Ein Atemzug', world: 5, L: 36, waves: 12, rules: { crystalMul: .1 }, map: P('path', 16, 20, 60, { spawns: 2 }) },
  { id: 'c-kristall-4', kind: 'kristall', name: 'Seidener Faden', world: 8, L: 52, waves: 13, rules: { crystalMul: .08 }, map: P('free', 16, 22, 0, { style: 'walls' }) },
  { id: 'c-kristall-5', kind: 'kristall', name: 'Letzter Schimmer', world: 10, L: 74, waves: 14, rules: { crystalMul: .05 }, map: P('path', 18, 22, 70, { spawns: 2 }) },
  { id: 'c-boss-1', kind: 'boss', name: 'Unruhiger Wächter', world: 1, L: 12, waves: 5, boss: true, bossExtra: ['sprint'], map: P('path', 14, 18, 60) },
  { id: 'c-boss-2', kind: 'boss', name: 'Eis im Sturm', world: 3, L: 26, waves: 5, boss: true, bossExtra: ['windsprung'], map: P('free', 16, 18, 0) },
  { id: 'c-boss-3', kind: 'boss', name: 'Donner und Schatten', world: 4, L: 42, waves: 6, boss: true, bossExtra: ['schattenform'], map: P('path', 16, 20, 66) },
  { id: 'c-boss-4', kind: 'boss', name: 'Kristallener Zorn', world: 6, L: 58, waves: 6, boss: true, bossExtra: ['zorn', 'gezeiten'], map: P('path', 18, 20, 70) },
  { id: 'c-boss-5', kind: 'boss', name: 'Kaiser der Leere', world: 9, L: 80, waves: 7, boss: true, bossExtra: ['leere', 'eisbann'], map: P('free', 20, 22, 0, { style: 'rings' }) },
  { id: 'c-taktik-1', kind: 'taktik', name: 'Zwölf Fundamente', world: 1, L: 14, waves: 10, map: P('path', 14, 17, 58, { pads: 12 }) },
  { id: 'c-taktik-2', kind: 'taktik', name: 'Alles ist endgültig', world: 2, L: 24, waves: 11, rules: { noSell: true, noInterest: true }, map: P('free', 14, 18, 0) },
  { id: 'c-taktik-3', kind: 'taktik', name: 'Acht Türme', world: 4, L: 34, waves: 12, rules: { maxTowers: 8 }, map: P('path', 14, 18, 60) },
  { id: 'c-taktik-4', kind: 'taktik', name: 'Eilmarsch', world: 5, L: 50, waves: 13, rules: { speedMul: 1.45, hpMul: .8 }, map: P('path', 18, 20, 72) },
  { id: 'c-taktik-5', kind: 'taktik', name: 'Drei Tore', world: 10, L: 70, waves: 14, map: P('free', 22, 22, 0, { spawns: 3, style: 'islands' }) },
].map((c, i) => ({ seed: 9000 + i * 53, ...c }));
export const TIERS = [ { id: 1, name: 'Bronze', hp: 1, L: 0, sp: 12 }, { id: 2, name: 'Silber', hp: 1.5, L: 6, sp: 20 }, { id: 3, name: 'Gold', hp: 2.3, L: 12, sp: 32 } ];
