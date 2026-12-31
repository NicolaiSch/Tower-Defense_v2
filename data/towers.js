// Turmdefinitionen: vier Hauptturmarten und ein universeller Supportturm (Details in data/support.js).
// armorMod: Wie stark Rüstung diesen Angriff bremst. Leichte, schnelle Treffer leiden mehr, schwere Treffer weniger.
// levelCost/levelGrowth: Kosten Stufe n→n+1 = Baukosten × levelCost × levelGrowth^(n-1); der Schritt zur neuen Form kostet × evolveCost.
import { BALANCE } from './balance.js';
import { SUPPORT } from './support.js';
export const ELEMENTS = ['fire', 'lightning', 'ice', 'earth'];
export const SUPPORTS = ['support'];
export const TOWER_IDS = [...ELEMENTS, ...SUPPORTS];
export const TOWERS = {
  fire: { name: 'Feuerturm', short: 'Feuer', evolved: 'Phönixfeste', cost: 70, levelCost: 0.36, levelGrowth: 1.17, damage: 15, rate: 0.95, range: 2.8, armorMod: 1, projectile: 9, color: '#ff7a33', glow: '#ffc05a', symbol: '▲', attack: 'Feuerball', role: 'Ausgewogen', text: 'Mittlerer Schaden, mittleres Tempo. Entwickelt sich gegen Gruppen.' },
  lightning: { name: 'Blitzturm', short: 'Blitz', evolved: 'Gewitterthron', cost: 80, levelCost: 0.35, levelGrowth: 1.17, damage: 7.4, rate: 2.2, range: 3, armorMod: 1.35, projectile: 0, color: '#a88bff', glow: '#cfe6ff', symbol: 'ϟ', attack: 'Blitz', role: 'Schnell', text: 'Sehr schnelle, leichte Treffer ohne Flugzeit. Schwach gegen Rüstung.' },
  ice: { name: 'Wasser-/Eisturm', short: 'Wasser/Eis', evolved: 'Gletscherspitze', cost: 65, levelCost: 0.35, levelGrowth: 1.165, damage: 10.5, rate: 1, range: 2.8, armorMod: 1, projectile: 10, color: '#6fd3ff', glow: '#d6f6ff', symbol: '✱', attack: 'Eisstoß', role: 'Kontrolle', text: 'Wenig Schaden, dafür starke erlernbare Kontrolleffekte.' },
  earth: { name: 'Erdturm', short: 'Erde', evolved: 'Titanenfels', cost: 100, levelCost: 0.36, levelGrowth: 1.17, damage: 50, rate: 0.36, range: 3.1, armorMod: 0.5, projectile: 6.5, color: '#c08a4a', glow: '#ffc56b', symbol: '⬢', attack: 'Felsprojektil', role: 'Schwer', text: 'Langsame, wuchtige Treffer, die Rüstung gut durchschlagen.' },
  support: { name: 'Supportturm', short: 'Support', evolved: 'Supportturm', evolve: SUPPORT.lockLevel, support: true, cost: 90, levelCost: 0.36, levelGrowth: 1.17, radius: 2, color: '#e8c25f', glow: '#fff1c2', symbol: '✦', attack: 'Universelle Aura', role: 'Verstärkung', text: 'Stärkt Schaden, Tempo, Krit und Reichweite naher Angriffstürme. Ab Stufe 3 spezialisiert.' },
};
export const PRIORITIES = [
  { id: 'first', name: 'Erster', text: 'größter Fortschritt zum Kristall' },
  { id: 'strong', name: 'Stärkster', text: 'höchste aktuelle Lebenspunkte' },
  { id: 'weak', name: 'Schwächster', text: 'niedrigste aktuelle Lebenspunkte' },
  { id: 'near', name: 'Nächster', text: 'geringste Entfernung zum Turm' },
];
/** Stufe, ab der die weiterentwickelte Form erscheint. */
export const evolveLevel = (type) => TOWERS[type].evolve || BALANCE.tower.evolveLevel;
