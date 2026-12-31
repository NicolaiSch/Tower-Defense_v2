// Bosse: Fähigkeiten, Umgebungseffekte, Mini-, Zwischen- und Weltbosse.
// cd = Abklingzeit in s (0 = dauerhaft, solange die Phase aktiv ist), warn = Vorankündigung in s.
export const BOSS_ABILITIES = {
  beschwoeren: { name: 'Beschwörung', cd: 12, warn: 1.2, text: 'Ruft drei kleine Gegner herbei.' },
  verjuengen: { name: 'Verjüngung', cd: 14, warn: 1.5, text: 'Heilt sich um 4 % des Lebens.' },
  panzer: { name: 'Panzerung', cd: 15, warn: 1, text: 'Erhält für 4 s zusätzlich 40 % Rüstung.' },
  schild: { name: 'Schutzschild', cd: 15, warn: 1, text: 'Erneuert einen Schild von 7 % des Lebens.' },
  wurzeln: { name: 'Wurzelgeflecht', cd: 14, warn: 1.5, text: 'Wurzeln umschlingen ein Gebiet: Türme darin greifen langsamer an, freie Felder sind kurz unbebaubar.' },
  asche: { name: 'Aschefläche', cd: 13, warn: 1.5, text: 'Heiße Asche verlangsamt Türme in einem Gebiet.' },
  eisbann: { name: 'Eisbann', cd: 13, warn: 1.5, text: 'Raureif verlangsamt Türme in einem Gebiet.' },
  sprint: { name: 'Donnersprint', cd: 11, warn: 1, text: 'Rennt 2,5 s lang mit doppeltem Tempo.' },
  stoerfeld: { name: 'Störfeld', cd: 13, warn: 1.5, text: 'Ein elektrisches Feld verlangsamt Türme in einem Gebiet.' },
  boen: { name: 'Wechselnde Böen', cd: 9, warn: 0.8, text: 'Wechselt zwischen sehr schnellem und langsamem Schritt.' },
  windfeld: { name: 'Windfeld', cd: 13, warn: 1.2, text: 'Gegner im Windfeld laufen 35 % schneller.' },
  aufwind: { name: 'Aufwind', cd: 12, warn: 1, text: 'Beschleunigt Verbündete in der Nähe.' },
  wandlung: { name: 'Wandlung', cd: 11, warn: 1, text: 'Wechselt sichtbar zwischen Resistenz und Schwäche.' },
  wasserfeld: { name: 'Wasserfeld', cd: 14, warn: 1.2, text: 'Gegner im Wasserfeld erleiden 30 % weniger Schaden.' },
  gezeiten: { name: 'Gezeiten', cd: 13, warn: 1.5, text: 'Heilt nahe Verbündete und gibt ihnen Schilde.' },
  kopien: { name: 'Schattenkopien', cd: 16, warn: 1.2, text: 'Erschafft zwei Kopien. Solange sie leben, erleidet das Original 40 % weniger Schaden.' },
  verhuellen: { name: 'Verhüllung', cd: 14, warn: 1, text: 'Kann 2 s lang nicht anvisiert werden.' },
  lava: { name: 'Lavafläche', cd: 13, warn: 1.8, text: 'Lava schwächt den Schaden von Türmen in einem Gebiet.' },
  leerefeld: { name: 'Feld der Leere', cd: 13, warn: 1.8, text: 'Türme im Feld greifen langsamer und schwächer an.' },
  zorn: { name: 'Zorn', cd: 0, warn: 0, text: 'Läuft 40 % schneller.' },
  magmabrut: { name: 'Magmabrut', cd: 0, warn: 0, text: 'Zerfällt beim Tod in brennende Brut.' },
  seelenband: { name: 'Seelenband', cd: 0, warn: 0, text: 'Erleidet 40 % weniger Schaden, solange andere Gegner in seiner Nähe sind.' },
};
// Zeitlich begrenzte Umgebungseffekte. Türme werden nie vollständig abgeschaltet.
export const HAZARDS = {
  wurzel: { name: 'Wurzelgeflecht', r: 1.7, dur: 6, speed: 0.75, noBuild: true, color: '#8a6a3c' },
  asche: { name: 'Aschefläche', r: 1.8, dur: 6, speed: 0.65, color: '#8d8078' },
  frost: { name: 'Raureif', r: 1.8, dur: 5, speed: 0.6, color: '#aee4ff' },
  stoer: { name: 'Störfeld', r: 1.9, dur: 5, speed: 0.65, color: '#b79cff' },
  wind: { name: 'Windfeld', r: 2.2, dur: 6, foeSpeed: 1.35, color: '#a9f0df' },
  wasser: { name: 'Wasserfeld', r: 2, dur: 6, guard: 0.3, color: '#4cc6e0' },
  lava: { name: 'Lavafläche', r: 1.9, dur: 6, dmg: 0.65, color: '#ff6a24' },
  leere: { name: 'Feld der Leere', r: 2.1, dur: 5, speed: 0.75, dmg: 0.85, color: '#9a7bff' },
};
// Weltbosse: Phasen als [Schwelle, neu hinzukommende Fähigkeiten]. cr = individuelle Kontrollresistenz.
export const WORLD_BOSSES = [
  { name: 'Uralter Wurzelwächter', cr: 0.5, armor: 0.12, phases: [[1, ['beschwoeren']], [0.75, ['wurzeln']], [0.5, ['panzer']], [0.25, ['verjuengen']]], lore: 'Er pflanzte einst den ersten Baum des Waldes und bewachte ihn tausend Winter lang. Seit der Splitter in seine Wurzeln fiel, hält er jeden Wanderer für einen Holzfäller.', tip: 'Feuer brennt ihn gut herunter. Halte Goldreserven bereit, denn Wurzeln sperren kurzzeitig Bauplätze.' },
  { name: 'Aschenkoloss', cr: 0.6, armor: 0.22, phases: [[1, ['asche']], [0.7, ['schild']], [0.45, ['panzer']], [0.25, ['zorn']]], lore: 'Aus der Schlacke erloschener Öfen setzte er sich selbst zusammen. Er sucht das Werkstück, für das er geschmiedet wurde, und zerdrückt alles, was es nicht ist.', tip: 'Verteile die Türme, damit eine Aschefläche nicht alle erfasst. Wasser/Eis trifft seine Schwäche.' },
  { name: 'Eiskönigin', cr: 0.65, armor: 0.08, phases: [[1, ['eisbann']], [0.75, ['schild']], [0.5, ['beschwoeren']], [0.25, ['verjuengen']]], lore: 'Früher legte sie den Winter jedes Jahr schlafen. Nun trägt sie einen Splitter im Herzen und fürchtet, mit dem Frühling selbst zu schmelzen.', tip: 'Verlangsamung wirkt kaum. Setze auf Schaden, am besten auf Feuer.' },
  { name: 'Donnerbestie', cr: 0.8, armor: 0.05, phases: [[1, ['sprint']], [0.75, ['stoerfeld']], [0.5, ['aufwind']], [0.25, ['zorn']]], lore: 'Sie jagt dem eigenen Donner nach und holt ihn nie ein. Wer ihr im Weg steht, wird nicht angegriffen, sondern überrannt.', tip: 'Baue Türme über die ganze Weglänge verteilt. Ihre Sprints überwinden einzelne Stellungen schnell.' },
  { name: 'Windtyrant', cr: 0.6, armor: 0.05, phases: [[1, ['boen']], [0.75, ['windfeld']], [0.5, ['aufwind']], [0.25, ['beschwoeren']]], lore: 'Er riss Inseln aus dem Meer, um dem Himmel näher zu sein. Seine Krone besteht aus Segeln der Schiffe, die ihn zurückholen wollten.', tip: 'Nutze seine langsamen Phasen. Flächenschaden hält das beschleunigte Gefolge zurück.' },
  { name: 'Kristalldrache', cr: 0.6, armor: 0.18, phases: [[1, ['schild']], [0.75, ['wandlung']], [0.5, ['beschwoeren']], [0.25, ['panzer']]], lore: 'Älter als der große Kristall und bis vor Kurzem in tiefem Schlaf. Der Splitter in seinem Bauch schickt ihm Träume, die nicht seine sind.', tip: 'Verschiedene Elemente bauen: Seine Abwehr wechselt, und die Anzeige nennt das passende Element.' },
  { name: 'Tiefenwächter', cr: 0.55, armor: 0.12, phases: [[1, ['wasserfeld']], [0.75, ['gezeiten']], [0.5, ['panzer']], [0.25, ['verjuengen']]], lore: 'Die Bewohner der Stadt baten ihn, eine Tür zu bewachen, und nahmen die Antwort auf das Warum mit in die Tiefe. Er wacht noch immer.', tip: 'Besiege sein Gefolge zuerst, bevor er es heilt. Blitz trifft seine Schwäche.' },
  { name: 'Schattenfürst', cr: 0.6, armor: 0.05, phases: [[1, ['kopien']], [0.75, ['wandlung']], [0.5, ['verhuellen']], [0.25, ['beschwoeren']]], lore: 'Er sammelt verlorene Schatten, damit er nicht allein ist, wenn sich die Tür öffnet. Keiner von ihnen hat ihn je beim Namen genannt.', tip: 'Die Zielpriorität „Schwächster“ räumt Kopien ab, danach lohnt sich „Stärkster“.' },
  { name: 'Magmakaiser', cr: 0.65, armor: 0.28, phases: [[1, ['lava']], [0.75, ['panzer']], [0.5, ['magmabrut', 'schild']], [0.25, ['zorn']]], lore: 'Seine Mauern zeigen nach innen. Er bewacht nicht seinen Thron, sondern den Krater darunter, und hält jeden Fremden für einen Boten der Dunkelheit.', tip: 'Schwere Erdtreffer durchdringen seine Rüstung, Wasser/Eis trifft seine Schwäche.' },
  { name: 'Herrscher der Leere', cr: 0.7, armor: 0.12, phases: [[1, ['schild', 'wandlung']], [0.75, ['leerefeld']], [0.5, ['beschwoeren', 'kopien']], [0.25, ['seelenband', 'zorn']]], lore: 'Er klopfte an den Kristall, weil er wissen wollte, was Wärme ist. Dass er ihn zerbrach, hat er erst am Klang gemerkt.', tip: 'In der letzten Phase schützt ihn sein Gefolge. Halte Flächenschaden bereit und baue mehrere Elemente.' },
];
export const MINI_BOSSES = [
  { name: 'Dornenalpha', cr: 0.3, abil: ['beschwoeren'], lore: 'Führt die Dornenhasen des Waldes und hat jedem einzelnen das Beißen beigebracht.' },
  { name: 'Funkenmutter', cr: 0.3, abil: ['asche'], lore: 'Aus ihrem Fell fallen die Funken, aus denen neue Funkenhunde werden.' },
  { name: 'Raureifjäger', cr: 0.45, abil: ['eisbann'], lore: 'Seine Spuren frieren hinter ihm zu, damit ihm niemand folgt.' },
  { name: 'Donnerhorn', cr: 0.4, abil: ['sprint'], lore: 'Rammt seit Jahren dieselbe Klippe und ist überzeugt, dass sie bald nachgibt.' },
  { name: 'Böenreiter', cr: 0.3, abil: ['aufwind'], lore: 'Reitet jeden Sturm bis zum Ende und wartet dann am Strand auf den nächsten.' },
  { name: 'Prismenwächter', cr: 0.35, abil: ['schild'], lore: 'Bricht Licht, Waffen und gelegentlich Versprechen.' },
  { name: 'Gezeitenrufer', cr: 0.3, abil: ['gezeiten'], lore: 'Seine Muschel ruft die Flut. Die Flut kommt immer, manchmal nur später.' },
  { name: 'Nebelschleicher', cr: 0.35, abil: ['verhuellen'], lore: 'Niemand hat ihn je kommen sehen. Darauf legt er großen Wert.' },
  { name: 'Schlackenfürst', cr: 0.4, abil: ['panzer'], lore: 'Trägt jede Rüstung, die je in der Festung zerbrach, gleichzeitig.' },
  { name: 'Echo der Leere', cr: 0.4, abil: ['wandlung'], lore: 'Wiederholt den letzten Klang, den der Kristall vor dem Zerspringen machte.' },
];
export const MID_BOSSES = [
  { name: 'Der alte Moosbart', cr: 0.4, phases: [[1, ['wurzeln']], [0.5, ['verjuengen']]], lore: 'So lange still gestanden, dass eine Lichtung um ihn herum gewachsen ist.' },
  { name: 'Der Ofenmeister', cr: 0.45, phases: [[1, ['asche']], [0.5, ['panzer']]], lore: 'Heizt Öfen, in denen seit hundert Jahren nichts mehr geschmiedet wurde.' },
  { name: 'Die Reifrichterin', cr: 0.55, phases: [[1, ['schild']], [0.5, ['eisbann']]], lore: 'Ihr Urteil steht fest, ihr Eis auch.' },
  { name: 'Der Klippenwächter', cr: 0.55, phases: [[1, ['stoerfeld']], [0.5, ['sprint']]], lore: 'Zählt jeden Blitz und schreibt die Zahl in den Fels.' },
  { name: 'Der Segelkönig', cr: 0.45, phases: [[1, ['windfeld']], [0.5, ['boen']]], lore: 'Befehligt eine Flotte, die nur noch aus Segeln besteht.' },
  { name: 'Die Geodenmutter', cr: 0.45, phases: [[1, ['beschwoeren']], [0.5, ['wandlung']]], lore: 'In ihrem Panzer reifen Kristalle, die eines Tages laufen lernen.' },
  { name: 'Der ertrunkene Kapitän', cr: 0.45, phases: [[1, ['wasserfeld']], [0.5, ['beschwoeren']]], lore: 'Ging mit seinem Schiff unter und hat den Befehl zum Auftauchen nie gegeben.' },
  { name: 'Der Grabfürst', cr: 0.45, phases: [[1, ['verhuellen']], [0.5, ['kopien']]], lore: 'Bewacht ein Grab, das leer ist. Er liegt schließlich nicht darin.' },
  { name: 'Der Kettenschmied', cr: 0.5, phases: [[1, ['panzer']], [0.5, ['lava']]], lore: 'Schmiedet die Ketten, mit denen der Krater verschlossen bleiben soll.' },
  { name: 'Der Sternenfresser', cr: 0.55, phases: [[1, ['leerefeld']], [0.5, ['schild']]], lore: 'Der Nachthimmel über dem Reich ist leer. Das hier ist der Grund.' },
];
/** Einheitliche Beschreibung eines Bosses: Kategorie mini, mid oder boss und Welt 1–10. */
export function bossInfo(kind, w) {
  const b = (kind === 'boss' ? WORLD_BOSSES : kind === 'mid' ? MID_BOSSES : MINI_BOSSES)[w - 1];
  return { ...b, phases: b.phases || [[1, b.abil]], tip: b.tip || 'Der Boss ist langsam. Bündle Türme mit hohem Einzelschaden an langen Wegstücken.' };
}
export const bossAbilities = (kind, w) => bossInfo(kind, w).phases.flatMap((p) => p[1]);
