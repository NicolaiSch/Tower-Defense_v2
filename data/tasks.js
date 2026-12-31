// Dauerhafte Aufgaben. Fortschritt stammt aus den Profilstatistiken; jede Aufgabe zahlt genau einmal aus.
const TEXT = {
  kills: 'Zählt jeden besiegten Gegner in allen Spielmodi.', bosses: 'Zählt Minibosse, Zwischenbosse und Weltbosse.', crits: 'Zählt kritische Haupttreffer deiner Türme.', armored: 'Zählt besiegte Gegner mit Rüstung.', elites: 'Elitegegner tragen einen goldenen Kranz.', worldBosses: 'Weltbosse warten in jedem zehnten Level.',
  towers: 'Zählt jeden gebauten Turm.', maxLevel: 'Türme steigen innerhalb einer Partie mit Gold auf.', typesBuilt: 'Feuer, Blitz, Wasser/Eis, Erde und Support.', upgrades: 'Zählt Stufenaufstiege und Einzelverbesserungen.', perfect: 'Der Kristall darf keinen Lebenspunkt verlieren.', waves: 'Zählt jede überstandene Welle.',
  stars: 'Sterne gibt es für Levelsiege und Levelaufgaben.', levels: 'Zählt gewonnene Hauptlevel.', endlessBest: 'Es zählt die beste einzelne Partie.', challenges: 'Jede Herausforderung hat drei Stufen.', nodes: 'Zählt Knoten aller Skilltrees.', randomWins: 'Seed und Schwierigkeit sind frei wählbar.', bestiary: 'Besiegte Gegner erscheinen mit allen Werten im Bestiarium.',
};
const T = (id, kind, name, stat, goal, sp) => ({ id, kind, name, stat, goal, sp, text: TEXT[stat] });
const steps = (id, kind, stat, list) => list.map(([goal, sp, name], i) => T(`${id}${i + 1}`, kind, name, stat, goal, sp));
export const TASK_KINDS = { kampf: 'Kampfaufgaben', turm: 'Turmaufgaben', verteidigung: 'Verteidigungsaufgaben', meilenstein: 'Langfristige Meilensteine' };
export const TASKS = [
  ...steps('kills', 'kampf', 'kills', [[100, 5, '100 Gegner besiegen'], [500, 10, '500 Gegner besiegen'], [2500, 20, '2.500 Gegner besiegen'], [10000, 40, '10.000 Gegner besiegen'], [50000, 90, '50.000 Gegner besiegen']]),
  ...steps('boss', 'kampf', 'bosses', [[1, 5, 'Einen Boss besiegen'], [10, 15, '10 Bosse besiegen'], [50, 40, '50 Bosse besiegen'], [200, 90, '200 Bosse besiegen']]),
  ...steps('crits', 'kampf', 'crits', [[250, 6, '250 kritische Treffer landen'], [5000, 25, '5.000 kritische Treffer landen'], [50000, 60, '50.000 kritische Treffer landen']]),
  ...steps('elite', 'kampf', 'elites', [[25, 8, '25 Elitegegner besiegen'], [400, 30, '400 Elitegegner besiegen']]),
  T('worldboss', 'kampf', '10 Weltbosse besiegen', 'worldBosses', 10, 20),
  T('armor1', 'kampf', '300 gepanzerte Gegner besiegen', 'armored', 300, 12),
  ...steps('built', 'turm', 'towers', [[25, 5, '25 Türme bauen'], [250, 15, '250 Türme bauen'], [2000, 45, '2.000 Türme bauen']]),
  T('lvl8', 'turm', 'Einen Turm zur weiterentwickelten Form bringen (Stufe 8)', 'maxLevel', 8, 6),
  T('lvl15', 'turm', 'Einen Turm auf Stufe 15 bringen', 'maxLevel', 15, 15),
  T('alltypes', 'turm', 'Alle fünf Turmarten einmal bauen', 'typesBuilt', 5, 10),
  ...steps('upg', 'turm', 'upgrades', [[100, 6, '100 Aufwertungen kaufen'], [2000, 30, '2.000 Aufwertungen kaufen']]),
  ...steps('perfect', 'verteidigung', 'perfect', [[1, 6, 'Ein Level ohne Kristallschaden gewinnen'], [15, 25, '15 Level ohne Kristallschaden gewinnen'], [60, 70, '60 Level ohne Kristallschaden gewinnen']]),
  ...steps('waves', 'verteidigung', 'waves', [[50, 6, '50 Wellen abwehren'], [500, 25, '500 Wellen abwehren'], [3000, 80, '3.000 Wellen abwehren']]),
  ...steps('stars', 'meilenstein', 'stars', [[15, 10, '15 Sterne sammeln'], [75, 30, '75 Sterne sammeln'], [150, 60, '150 Sterne sammeln'], [300, 150, '300 Sterne sammeln']]),
  ...steps('levels', 'meilenstein', 'levels', [[10, 10, 'Die erste Welt abschließen'], [50, 50, '50 Hauptlevel abschließen'], [100, 150, 'Alle 100 Hauptlevel abschließen']]),
  ...steps('endless', 'meilenstein', 'endlessBest', [[20, 12, 'Im Endlosmodus Welle 20 erreichen'], [50, 40, 'Im Endlosmodus Welle 50 erreichen'], [100, 120, 'Im Endlosmodus Welle 100 erreichen']]),
  ...steps('chal', 'meilenstein', 'challenges', [[5, 15, '5 Herausforderungsstufen bestehen'], [30, 60, '30 Herausforderungsstufen bestehen'], [60, 150, 'Alle 60 Herausforderungsstufen bestehen']]),
  ...steps('skill', 'meilenstein', 'nodes', [[15, 5, '15 Skillknoten erlernen'], [100, 25, '100 Skillknoten erlernen'], [300, 80, '300 Skillknoten erlernen']]),
  T('bestiary', 'meilenstein', '40 verschiedene Gegner im Bestiarium entdecken', 'bestiary', 40, 25),
  T('random', 'meilenstein', '10 Partien im Zufallsmodus gewinnen', 'randomWins', 10, 25),
];
