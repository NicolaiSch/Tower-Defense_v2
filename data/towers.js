// Turmdefinitionen. Neue Türme: Eintrag hier, Skilldaten in data/skilltrees, Grafik in js/rendering/art-towers.js.
export const ELEMENTS = ['fire', 'ice', 'lightning', 'nature', 'wind'];
export const SUPPORTS = ['power', 'tempo', 'crit', 'range'];
export const TOWER_IDS = [...ELEMENTS, ...SUPPORTS];
export const TOWERS = {
  fire: { name: 'Feuerturm', evolved: 'Phönixfeste', element: 'fire', cost: 70, damage: 15, rate: 0.95, range: 2.8, projectile: 9, color: '#ff7a33', glow: '#ffc05a', symbol: '▲', attack: 'Feuerball', text: 'Kräftige Feuerbälle mit solidem Tempo.' },
  ice: { name: 'Eisturm', evolved: 'Gletscherspitze', element: 'ice', cost: 65, damage: 11, rate: 1.05, range: 2.7, projectile: 10, color: '#6fd3ff', glow: '#d6f6ff', symbol: '✱', attack: 'Eisstoß', text: 'Eisstöße, die später Gegner lähmen.' },
  lightning: { name: 'Blitzturm', evolved: 'Gewitterthron', element: 'lightning', cost: 85, damage: 20, rate: 0.8, range: 3.1, projectile: 0, color: '#c79bff', glow: '#f3e6ff', symbol: 'ϟ', attack: 'Blitz', text: 'Blitze treffen sofort und ohne Flugzeit.' },
  nature: { name: 'Naturturm', evolved: 'Weltenbaum', element: 'nature', cost: 60, damage: 11.5, rate: 1.1, range: 2.8, projectile: 11, color: '#7ed957', glow: '#dcff9e', symbol: '❖', attack: 'Dornenprojektil', text: 'Günstige Dornen mit gutem Tempo.' },
  wind: { name: 'Windturm', evolved: 'Orkanwarte', element: 'wind', cost: 70, damage: 6.6, rate: 2.1, range: 2.9, projectile: 14, color: '#8ff0d8', glow: '#eafff9', symbol: '≋', attack: 'Windstoß', text: 'Sehr schnelle, leichte Windstöße.' },
  power: { name: 'Kraftturm', evolved: 'Kriegsmonument', support: true, cost: 110, stat: 'damage', aura: 0.16, radius: 2.3, color: '#ff5d6c', glow: '#ffd0c9', symbol: '✚', attack: 'Schadensaura', text: 'Erhöht den Schaden naher Angriffstürme.' },
  tempo: { name: 'Tempoturm', evolved: 'Chronosphäre', support: true, cost: 110, stat: 'atkSpeed', aura: 0.13, radius: 2.3, color: '#ffd24a', glow: '#fff4c4', symbol: '»', attack: 'Tempoaura', text: 'Beschleunigt nahe Angriffstürme.' },
  crit: { name: 'Kritturm', evolved: 'Auge des Schicksals', support: true, cost: 110, stat: 'critChance', aura: 0.09, radius: 2.3, color: '#ff6fd0', glow: '#ffe0f6', symbol: '◎', attack: 'Kritaura', text: 'Erhöht die Krit-Chance naher Angriffstürme.' },
  range: { name: 'Reichweitenturm', evolved: 'Sternenwarte', support: true, cost: 100, stat: 'range', aura: 0.13, radius: 2.4, color: '#5f9bff', glow: '#dbe8ff', symbol: '⟡', attack: 'Reichweitenaura', text: 'Vergrößert die Reichweite naher Angriffstürme.' },
};
export const PRIORITIES = [
  { id: 'first', name: 'Erster', text: 'größter Fortschritt zum Kristall' },
  { id: 'strong', name: 'Stärkster', text: 'höchste aktuelle Lebenspunkte' },
  { id: 'weak', name: 'Schwächster', text: 'niedrigste aktuelle Lebenspunkte' },
  { id: 'near', name: 'Nächster', text: 'geringste Entfernung zum Turm' },
];
