// Dauerhafte Aufgaben. Fortschritt stammt aus den Profilstatistiken; jede Aufgabe zahlt genau einmal aus.
const T = (id, kind, name, stat, goal, sp) => ({ id, kind, name, stat, goal, sp });
const steps = (id, kind, stat, list) => list.map(([goal, sp, name], i) => T(`${id}${i + 1}`, kind, name, stat, goal, sp));
export const TASK_KINDS = { kampf: 'Kampfaufgaben', turm: 'Turmaufgaben', verteidigung: 'Verteidigungsaufgaben', meilenstein: 'Langfristige Meilensteine' };
export const TASKS = [
  ...steps('kills', 'kampf', 'kills', [[100, 5, '100 Gegner besiegen'], [500, 10, '500 Gegner besiegen'], [2500, 20, '2.500 Gegner besiegen'], [10000, 40, '10.000 Gegner besiegen'], [50000, 90, '50.000 Gegner besiegen']]),
  ...steps('boss', 'kampf', 'bosses', [[1, 5, 'Einen Boss besiegen'], [10, 15, '10 Bosse besiegen'], [50, 40, '50 Bosse besiegen'], [200, 90, '200 Bosse besiegen']]),
  ...steps('crits', 'kampf', 'crits', [[250, 6, '250 kritische Treffer landen'], [5000, 25, '5.000 kritische Treffer landen'], [50000, 60, '50.000 kritische Treffer landen']]),
  T('armor1', 'kampf', '300 gepanzerte Gegner besiegen', 'armored', 300, 12),
  ...steps('built', 'turm', 'towers', [[25, 5, '25 Türme bauen'], [250, 15, '250 Türme bauen'], [2000, 45, '2.000 Türme bauen']]),
  T('lvl8', 'turm', 'Einen Turm zur weiterentwickelten Form bringen (Stufe 8)', 'maxLevel', 8, 6),
  T('lvl15', 'turm', 'Einen Turm auf Stufe 15 bringen', 'maxLevel', 15, 15),
  T('alltypes', 'turm', 'Alle neun Turmarten einmal bauen', 'typesBuilt', 9, 10),
  ...steps('upg', 'turm', 'upgrades', [[100, 6, '100 Aufwertungen kaufen'], [2000, 30, '2.000 Aufwertungen kaufen']]),
  ...steps('perfect', 'verteidigung', 'perfect', [[1, 6, 'Ein Level ohne Kristallschaden gewinnen'], [15, 25, '15 Level ohne Kristallschaden gewinnen'], [60, 70, '60 Level ohne Kristallschaden gewinnen']]),
  ...steps('waves', 'verteidigung', 'waves', [[50, 6, '50 Wellen abwehren'], [500, 25, '500 Wellen abwehren'], [3000, 80, '3.000 Wellen abwehren']]),
  T('gold1', 'verteidigung', '1.000 Gold durch Zinsen erhalten', 'interest', 1000, 12),
  ...steps('stars', 'meilenstein', 'stars', [[15, 10, '15 Sterne sammeln'], [75, 30, '75 Sterne sammeln'], [150, 60, '150 Sterne sammeln'], [300, 150, '300 Sterne sammeln']]),
  ...steps('levels', 'meilenstein', 'levels', [[10, 10, 'Die erste Welt abschließen'], [50, 50, '50 Hauptlevel abschließen'], [100, 150, 'Alle 100 Hauptlevel abschließen']]),
  ...steps('endless', 'meilenstein', 'endlessBest', [[20, 12, 'Im Endlosmodus Welle 20 erreichen'], [50, 40, 'Im Endlosmodus Welle 50 erreichen'], [100, 120, 'Im Endlosmodus Welle 100 erreichen']]),
  ...steps('chal', 'meilenstein', 'challenges', [[5, 15, '5 Herausforderungsstufen bestehen'], [30, 60, '30 Herausforderungsstufen bestehen'], [60, 150, 'Alle 60 Herausforderungsstufen bestehen']]),
  ...steps('skill', 'meilenstein', 'nodes', [[25, 5, '25 Skillknoten erlernen'], [250, 25, '250 Skillknoten erlernen'], [1000, 80, '1.000 Skillknoten erlernen']]),
  T('random', 'meilenstein', '10 Partien im Zufallsmodus gewinnen', 'randomWins', 10, 25),
];
