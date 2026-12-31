// Gegnerarchetypen. Welten geben ihnen Namen und Aussehen, Wellen kombinieren sie mit Eigenschaften.
export const ENEMIES = {
  std: { name: 'Standard', cat: 'Standard', hp: 1, speed: 0.95, armor: 0, gold: 1, dmg: 5, size: 0.62, text: 'Ausgewogene Werte.' },
  fast: { name: 'Läufer', cat: 'Schnell', hp: 0.55, speed: 1.75, armor: 0, gold: 0.8, dmg: 4, size: 0.52, text: 'Sehr schnell, aber zerbrechlich.' },
  armor: { name: 'Panzer', cat: 'Gepanzert', hp: 1.35, speed: 0.72, armor: 0.42, gold: 1.5, dmg: 8, size: 0.74, text: 'Rüstung senkt den meisten Schaden.' },
  swarm: { name: 'Schwarm', cat: 'Schnell', hp: 0.3, speed: 1.2, armor: 0, gold: 0.4, dmg: 2, size: 0.42, count: 2.2, text: 'Kommt in großer Zahl.' },
  healer: { name: 'Heiler', cat: 'Standard', hp: 1.15, speed: 0.88, armor: 0, gold: 1.7, dmg: 5, size: 0.62, count: 0.35, traits: ['heiler'], text: 'Heilt regelmäßig Verbündete.' },
  warder: { name: 'Schildträger', cat: 'Gepanzert', hp: 0.9, speed: 0.85, armor: 0.1, gold: 1.4, dmg: 6, size: 0.66, count: 0.6, traits: ['schild'], text: 'Trägt einen kräftigen Schild.' },
  splitter: { name: 'Teiler', cat: 'Standard', hp: 1.2, speed: 0.85, armor: 0, gold: 1.1, dmg: 6, size: 0.7, count: 0.7, traits: ['teilung'], text: 'Zerfällt beim Tod in zwei kleine Gegner.' },
  brute: { name: 'Koloss', cat: 'Gepanzert', hp: 3.6, speed: 0.6, armor: 0.2, gold: 3.4, dmg: 15, size: 0.92, count: 0.3, text: 'Langsam, zäh und gefährlich.' },
  boss: { name: 'Boss', cat: 'Boss', hp: 13, speed: 0.5, armor: 0.15, gold: 16, dmg: 45, size: 1.5, boss: true, text: 'Viele Lebenspunkte und besondere Fähigkeiten.' },
};

// Zusatzeigenschaften für höhere Schwierigkeitsgrade und den Endlosmodus
export const TRAITS = {
  schild: { name: 'Schild', symbol: '⬡', text: 'Schild in Höhe von 45 % des Lebens.' },
  resistenz: { name: 'Resistenz', symbol: '◈', text: '40 % weniger Schaden durch ein Element.' },
  heiler: { name: 'Heiler', symbol: '✚︎', text: 'Heilt alle 4 s Verbündete in der Nähe.' },
  regeneration: { name: 'Regeneration', symbol: '♥︎', text: 'Stellt 1,5 % Leben pro Sekunde wieder her.' },
  hast: { name: 'Hast', symbol: '»', text: '25 % schneller.' },
  standhaft: { name: 'Standhaft', symbol: '⚓︎', text: 'Kontrolleffekte wirken nur halb so lange.' },
  haertung: { name: 'Härtung', symbol: '▣', text: '20 % zusätzliche Rüstung.' },
  teilung: { name: 'Teilung', symbol: '⁂', text: 'Zerfällt beim Tod in zwei kleine Gegner.' },
  raserei: { name: 'Raserei', symbol: '!', text: 'Unter halbem Leben 50 % schneller.' },
};

// Bossfähigkeiten: cd = Abklingzeit in Sekunden
export const BOSS_ABILITIES = {
  beschwoeren: { name: 'Beschwörung', cd: 11, text: 'Ruft kleine Gegner herbei.' },
  verjuengen: { name: 'Verjüngung', cd: 13, text: 'Heilt sich um 5 % des Lebens.' },
  panzerphasen: { name: 'Panzerphasen', cd: 0, text: 'Wird bei 70 % und 35 % Leben kurzzeitig stark gepanzert.' },
  ascheregen: { name: 'Ascheregen', cd: 12, text: 'Verlangsamt Türme in der Nähe.' },
  eisbann: { name: 'Eisbann', cd: 13, text: 'Friert die zwei nächsten Türme ein.' },
  sprint: { name: 'Donnersprint', cd: 10, text: 'Rennt 2,5 s lang mit doppeltem Tempo.' },
  windsprung: { name: 'Windsprung', cd: 12, text: 'Springt zwei Felder vor.' },
  aufwind: { name: 'Aufwind', cd: 11, text: 'Beschleunigt alle Verbündeten.' },
  kristallhaut: { name: 'Kristallhaut', cd: 14, text: 'Erneuert einen Schild.' },
  gezeiten: { name: 'Gezeiten', cd: 12, text: 'Heilt und schützt Verbündete.' },
  schattenform: { name: 'Schattenform', cd: 12, text: 'Kann 2,5 s lang nicht anvisiert werden.' },
  zorn: { name: 'Zorn', cd: 0, text: 'Unter 40 % Leben 60 % schneller.' },
  magmabrut: { name: 'Magmabrut', cd: 0, text: 'Zerfällt beim Tod in brennende Brut.' },
  leere: { name: 'Riss der Leere', cd: 9, text: 'Wechselt zwischen Schild, Beschwörung und Turmlähmung.' },
};
