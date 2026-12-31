// Stellschrauben für Wellenstärke, Wellenarten und Kampfgold.
export const WAVES = {
  levelHp: (L) => 95 * (1 + L * 0.005),
  waveGrowth: (L, n) => 1 + 1.55 / (Math.max(6, n || 10) + 2),   // längere Level wachsen je Welle langsamer
  endlessGrowth: 1.13,
  count: (L, w) => 6 + w * 0.75 + L * 0.04,
  bossScale: (L) => 0.8 + Math.min(L, 60) * 0.004,
  killGold: (L, w) => 5 + w * 1.0 + L * 0.05,
  // Kurze Wege geben Türmen weniger Zeit. Dafür haben Gegner dort weniger Leben.
  routeFactor: (len) => Math.min(1.1, Math.max(0.42, len / 45)),
};
// Wellenarten: sichtbarer Name und taktischer Hinweis
export const WAVE_KINDS = {
  standard: { name: 'Standardwelle', text: 'Ausgewogene Gegner.' },
  schnell: { name: 'Schneller Angriff', text: 'Läufer mit hohem Tempo.' },
  gepanzert: { name: 'Gepanzerte Welle', text: 'Rüstung schwächt leichte Treffer.' },
  gruppe: { name: 'Große Gegnergruppe', text: 'Viele schwache Gegner auf einmal.' },
  schild: { name: 'Schildwelle', text: 'Schilde müssen zuerst fallen.' },
  heiler: { name: 'Heilende Gruppe', text: 'Heiler halten ihre Gruppe am Leben.' },
  elite: { name: 'Elitewelle', text: 'Wenige, deutlich stärkere Gegner.' },
  misch: { name: 'Gemischte Welle', text: 'Mehrere Gegnerarten ergänzen sich.' },
  mini: { name: 'Minibosswelle', text: 'Ein Miniboss führt die Gruppe an.' },
  mid: { name: 'Zwischenbosswelle', text: 'Ein Zwischenboss mit zwei Kampfphasen.' },
  boss: { name: 'Weltbosswelle', text: 'Der Weltboss erscheint.' },
};
