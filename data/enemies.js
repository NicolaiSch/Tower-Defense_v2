// Gegnerarchetypen, Eigenschaften und Elementprofile. Bosse stehen in data/bosses.js.
// cr = Kontrollresistenz (0–1): kürzt Einfrieren, Betäuben, Festhalten, Rückstoß und Verlangsamung.
export const ENEMIES = {
  std: { name: 'Standard', cat: 'Standardgegner', hp: 1, speed: 0.95, armor: 0, cr: 0, gold: 1, dmg: 5, size: 0.62, text: 'Ausgewogene Werte.', tip: 'Jeder Angriffsturm ist geeignet. Mehrere günstige Türme früh am Weg reichen meist aus.' },
  fast: { name: 'Läufer', cat: 'Schneller Gegner', hp: 0.55, speed: 1.75, armor: 0, cr: 0, gold: 0.8, dmg: 4, size: 0.52, text: 'Sehr schnell, aber zerbrechlich.', tip: 'Blitztürme treffen ohne Flugzeit. Verlangsamung verlängert die Zeit im Feuer.' },
  armor: { name: 'Panzer', cat: 'Gepanzerter Gegner', hp: 1.35, speed: 0.72, armor: 0.42, cr: 0.2, gold: 1.5, dmg: 8, size: 0.74, text: 'Rüstung senkt den meisten Schaden.', tip: 'Erdtürme durchschlagen Rüstung. Leichte Blitztreffer verpuffen.' },
  swarm: { name: 'Schwarm', cat: 'Gegnergruppe', hp: 0.3, speed: 1.2, armor: 0, cr: 0, gold: 0.4, dmg: 2, size: 0.42, count: 2.2, text: 'Kommt in großer Zahl.', tip: 'Flächenschaden, Kettenblitze und schnelle Angriffe räumen Schwärme ab.' },
  healer: { name: 'Heiler', cat: 'Unterstützer', hp: 1.15, speed: 0.88, armor: 0, cr: 0.1, gold: 1.7, dmg: 5, size: 0.62, count: 0.35, traits: ['heiler'], text: 'Heilt regelmäßig Verbündete.', tip: 'Zuerst ausschalten. Die Zielpriorität „Schwächster“ oder „Nächster“ hilft dabei.' },
  warder: { name: 'Schildträger', cat: 'Schildgegner', hp: 0.9, speed: 0.85, armor: 0.1, cr: 0.15, gold: 1.4, dmg: 6, size: 0.66, count: 0.6, traits: ['schild'], text: 'Trägt einen kräftigen Schild.', tip: 'Schnelle Angriffe tragen den Schild ab, bevor schwere Treffer folgen.' },
  splitter: { name: 'Teiler', cat: 'Besonderer Gegner', hp: 1.2, speed: 0.85, armor: 0, cr: 0, gold: 1.1, dmg: 6, size: 0.7, count: 0.7, traits: ['teilung'], text: 'Zerfällt beim Tod in zwei kleine Gegner.', tip: 'Früh besiegen, damit die Bruchstücke noch einen langen Weg vor sich haben.' },
  brute: { name: 'Koloss', cat: 'Schwerer Gegner', hp: 3.6, speed: 0.6, armor: 0.2, cr: 0.4, gold: 3.4, dmg: 15, size: 0.92, count: 0.3, text: 'Langsam, zäh und gefährlich.', tip: 'Hoher Einzelschaden zählt. Die Zielpriorität „Stärkster“ bündelt die Angriffe.' },
  schatten: { name: 'Schattenkopie', cat: 'Beschworener Gegner', hp: 1, speed: 0.7, armor: 0, cr: 0.2, gold: 0, dmg: 5, size: 1, text: 'Zerbrechliches Abbild eines Bosses. Vergeht nach kurzer Zeit.', tip: 'Solange Kopien leben, ist das Original geschützt.' },
  mini: { name: 'Miniboss', cat: 'Miniboss', hp: 7, speed: 0.6, armor: 0.1, gold: 9, dmg: 22, size: 1.15, boss: true, rank: 1, text: 'Deutlich stärker als normale Gegner, mit einer besonderen Fähigkeit.' },
  mid: { name: 'Zwischenboss', cat: 'Zwischenboss', hp: 10, speed: 0.55, armor: 0.12, gold: 13, dmg: 32, size: 1.32, boss: true, rank: 2, text: 'Mehrere Fähigkeiten und zwei Kampfphasen.' },
  boss: { name: 'Weltboss', cat: 'Weltboss', hp: 14, speed: 0.5, armor: 0.12, gold: 18, dmg: 45, size: 1.5, boss: true, rank: 3, text: 'Vier Kampfphasen und eigene Mechaniken.' },
};
export const FOE_KINDS = ['std', 'fast', 'armor', 'swarm', 'healer', 'warder', 'splitter', 'brute'];
/** Elitevarianten normaler Gegner. */
export const ELITE = { hp: 2.4, gold: 2.6, dmg: 1.6, cr: 0.2, size: 1.22 };

// Zusatzeigenschaften für höhere Schwierigkeitsgrade, Elitegegner und den Endlosmodus
export const TRAITS = {
  schild: { name: 'Schild', symbol: '⬡', text: 'Schild in Höhe von 45 % des Lebens.' },
  resistenz: { name: 'Resistenz', symbol: '◈', text: '30 % weniger Schaden durch ein zusätzliches Element.' },
  heiler: { name: 'Heiler', symbol: '✚︎', text: 'Heilt alle 4 s Verbündete in der Nähe.' },
  regeneration: { name: 'Regeneration', symbol: '♥︎', text: 'Stellt 1,5 % Leben pro Sekunde wieder her.' },
  hast: { name: 'Hast', symbol: '»', text: '25 % schneller.' },
  standhaft: { name: 'Standhaft', symbol: '⚓︎', text: '35 % zusätzliche Kontrollresistenz.' },
  haertung: { name: 'Härtung', symbol: '▣', text: '20 % zusätzliche Rüstung.' },
  teilung: { name: 'Teilung', symbol: '⁂', text: 'Zerfällt beim Tod in zwei kleine Gegner.' },
  raserei: { name: 'Raserei', symbol: '!', text: 'Unter halbem Leben 50 % schneller.' },
};

// Elementprofil je Welt: [Resistenz, Schwäche]. Kein Gegner widersteht allen vier Elementen.
const PROFILE = [null, ['earth', 'fire'], ['fire', 'ice'], ['ice', 'fire'], ['lightning', 'earth'], ['earth', 'lightning'], ['lightning', 'earth'], ['ice', 'lightning'], ['ice', 'fire'], ['fire', 'ice']];
// Im Reich der Leere hat jede Gegnerart ihr eigenes Profil.
const VOID = { std: ['fire', 'ice'], fast: [null, 'lightning'], armor: ['lightning', 'earth'], swarm: [null, 'fire'], healer: ['earth', 'lightning'], warder: ['ice', 'fire'], splitter: ['earth', 'fire'], brute: ['fire', 'earth'], mini: ['ice', 'lightning'], mid: ['lightning', 'ice'], boss: [null, null] };
/** Resistenz und Schwäche einer Gegnerart. Leichte Gegner (Läufer, Schwärme) haben nur eine Schwäche. */
export function elementProfile(w, kind) {
  const p = w === 10 ? VOID[kind] || [null, null] : PROFILE[w]; if (!p || kind === 'schatten') return { res: null, weak: null };
  return { res: kind === 'fast' || kind === 'swarm' ? null : p[0], weak: p[1] };
}
/** Kontrollresistenz normaler Gegner; Frostgipfel-Bewohner widerstehen Kontrolle stärker. */
export const controlResist = (w, kind) => Math.min(0.8, (ENEMIES[kind].cr || 0) + (w === 3 ? 0.2 : 0));
