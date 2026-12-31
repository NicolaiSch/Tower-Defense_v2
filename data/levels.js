// 100 Hauptlevel und 30 Bonuslevel. Einzelne Level lassen sich über OVERRIDES gezielt anpassen.
import { WORLDS } from './worlds.js';
import { ELEMENTS, SUPPORTS } from './towers.js';

// Größe je Levelposition: [Breite, Höhe]; große Karten erscheinen ab Welt 5.
const SIZES = [[12, 16], [12, 16], [13, 18], [14, 18], [16, 16], [14, 20], [18, 18], [20, 16], [16, 22], [18, 22]];
const BIG = { 5: [30, 30], 6: [32, 36], 7: [36, 36], 8: [40, 36], 9: [44, 44], 10: [50, 50] };
const el = (w, k) => ELEMENTS[(w + k) % 4];
// Aufgabenpaare je Position im Kapitel (2. Stern, 3. Stern)
const TASKS = [
  () => [{ t: 'crystal', n: 80 }, { t: 'noDamage' }],
  (w) => [{ t: 'use', type: el(w, 0), n: 3 }, { t: 'maxTypes', n: 3 }],
  () => [{ t: 'noSell' }, { t: 'noDamage' }],
  () => [{ t: 'noSupport' }, { t: 'noDamage' }],
  (w) => [{ t: 'level', n: w > 3 ? 12 : 8 }, { t: 'maxTowers', n: 8 + w }],
  () => [{ t: 'elements', n: 4 }, { t: 'noDamage' }],
  (w) => [{ t: 'noSell' }, { t: 'only', types: [el(w, 1), el(w, 3)] }],
  () => [{ t: 'crystal', n: 90 }, { t: 'maxTypes', n: 2 }],
  (w) => [{ t: 'use', type: SUPPORTS[0], n: 2 + (w > 5) }, { t: 'noDamage' }],
  () => [{ t: 'crystal', n: 70 }, { t: 'bossNoDamage' }],
];
// Boss am Levelende: Level 3 Miniboss, 5 Zwischenboss, 8 schwerer Miniboss (dazu einer zur Halbzeit), 10 Weltboss
const BOSS = { 3: 'mini', 5: 'mid', 8: 'mini2', 10: true };
// Wellenzahl je Levelposition: Einstieg kurz, Strategielevel länger, Weltboss am längsten. Der Zuschlag wächst mit der Welt.
const WAVES = [8, 8, 10, 10, 12, 14, 14, 13, 14, 18];
const OVERRIDES = { 'w1-1': { waves: 5, map: { len: 36, obst: .08 } }, 'w1-2': { waves: 6 }, 'w1-3': { waves: 7 }, 'w1-4': { waves: 8 }, 'w1-5': { waves: 9 }, 'w1-6': { waves: 10 }, 'w1-7': { waves: 11 }, 'w1-8': { waves: 11 }, 'w1-9': { waves: 12 }, 'w1-10': { waves: 15 } };

function make(w, i) {
  const W = WORLDS[w - 1], L = (w - 1) * 10 + i, big = i === 7 && BIG[w];
  let [mw, mh] = big || SIZES[i - 1];
  if (!big) { const g = Math.floor((w - 1) * 0.7); mw += g; mh += g; }
  const type = i === 10 ? (w % 2 ? 'path' : 'free') : i % 2 ? 'path' : 'free';
  const len = Math.min(big ? 120 : 90, 34 + i * 2 + w * 3 + (big ? 30 : 0));
  const id = `w${w}-${i}`, o = OVERRIDES[id] || {};
  const spawns = i === 10 || i < 4 ? 1 : (w + i) % 3 === 0 ? 2 : (big && w > 7 ? 3 : 1);
  const forks = type === 'path' && i !== 1 && (w + (i >> 1)) % 2 === 0 ? 1 : 0;
  return {
    id, world: w, index: i, L, name: W.levels[i - 1], boss: BOSS[i] || false, finale: i === 9, waves: o.waves || WAVES[i - 1] + Math.floor(w / (i === 10 ? 2.5 : 4)),
    map: { type, w: mw, h: mh, len: forks ? Math.round(len * .8) : len, spawns, forks, step: big ? 5 : mw >= 18 ? 4 : 3, style: W.layout[type], obst: type === 'free' ? .07 : .12, ...(o.map || {}) },
    tasks: [{ t: 'win' }, ...TASKS[i - 1](w)], seed: 1000 + L * 37,
  };
}
export const LEVELS = WORLDS.flatMap((W) => Array.from({ length: 10 }, (_, k) => make(W.id, k + 1)));

const BONUS_NAMES = {
  element: ['Prüfung der Flamme', 'Frost und Fels', 'Prüfung des Donners', 'Prüfung des Felsens', 'Blitz und Eis', 'Glut und Stein', 'Eis und Sturm', 'Donner und Flamme', 'Fels und Frost', 'Drei Kräfte'],
  bossrush: ['Zwei Riesen', 'Alte Bekannte', 'Kälte und Asche', 'Bestienjagd', 'Parade der Tyrannen', 'Drachensturm', 'Aus der Tiefe', 'Schattenhof', 'Krater der Könige', 'Alle zehn'],
  labyrinth: ['Enge Wege', 'Der Irrgarten', 'Sackgassen', 'Zwölf Steine', 'Mauern im Nebel', 'Der doppelte Eingang', 'Verwinkelte Gruft', 'Letzte Bauplätze', 'Gläsernes Labyrinth', 'Das große Labyrinth'],
};
const COMBOS = [['fire'], ['ice', 'earth'], ['lightning'], ['earth'], ['lightning', 'ice'], ['fire', 'earth'], ['ice', 'lightning'], ['lightning', 'fire'], ['earth', 'ice'], ['fire', 'lightning', 'ice']];
export const BONUS_KINDS = { element: { name: 'Elementprüfung', text: 'Nur bestimmte Elementtürme sind erlaubt.' }, bossrush: { name: 'Bossansturm', text: 'Mehrere Bosse nacheinander.' }, labyrinth: { name: 'Labyrinthprüfung', text: 'Begrenzte Bauflächen und verwinkelte Wege.' } };
export const BONUS_LEVELS = Array.from({ length: 10 }, (_, k) => ['element', 'bossrush', 'labyrinth'].map((kind, j) => {
  const n = k + 1, L = 6 + k * 10 + j, g = Math.floor(k * 0.8);
  return {
    id: `b-${kind}-${n}`, bonus: kind, world: n, L, index: n, name: BONUS_NAMES[kind][k], stars: 8 + (k * 3 + j) * 8, seed: 5000 + k * 97 + j * 13,
    waves: kind === 'bossrush' ? Math.min(10, 3 + Math.ceil(k * .8)) : 10 + Math.floor(k / 2), boss: kind === 'bossrush' ? 'every' : false,
    allowed: kind === 'element' ? [...COMBOS[k], ...SUPPORTS] : null,
    map: kind === 'labyrinth' ? { type: k % 2 ? 'free' : 'path', w: 15 + g, h: 17 + g, len: 62 + k * 4, step: 2, style: 'walls', obst: .1, pads: 26 + k * 2, spawns: k >= 5 ? 2 : 1 } : { type: j ? 'path' : k % 2 ? 'path' : 'free', w: 14 + g, h: 18 + g, len: 50 + k * 4, step: 3, style: WORLDS[k].layout[k % 2 || j ? 'path' : 'free'], obst: .1, spawns: 1 },
    tasks: [{ t: 'win' }, { t: 'crystal', n: 75 }, { t: 'noDamage' }],
  };
})).flat();
export const LEVEL_BY_ID = new Map([...LEVELS, ...BONUS_LEVELS].map((l) => [l.id, l]));
