# Elemental Defense

Tower-Defense-Browserspiel im dunklen Fantasy-Stil für Smartphone, Tablet und Desktop. HTML5, CSS, JavaScript (ES-Module), Canvas 2D, Web Audio. Keine Bibliotheken, kein Backend, kein Build-Schritt. Aktuelle Version: siehe `data/version.js` und [CHANGELOG.md](CHANGELOG.md).

**Umfang:** 4 Angriffsturmarten und 1 Supportturm mit je 15 Stufen · 415 Turm-Skillknoten (83 je Turm) plus 36 für den Kristall · 100 Kampagnenlevel in 10 Welten · 30 Bonuslevel · Endlos-, Zufalls- und Herausforderungsmodus · 10 Weltbosse, 10 Zwischenbosse, 10 Minibosse · Bestiarium mit 111 Einträgen.

## Lokal starten

ES-Module laufen nicht per Doppelklick auf `index.html`. Es braucht einen einfachen Webserver:

```bash
node tools/serve.mjs          # http://localhost:8080
python3 -m http.server 8080   # Alternative
```

## Auf GitHub Pages veröffentlichen

1. Den **Inhalt** dieses Ordners in das Repository hochladen, sodass `index.html` ganz oben liegt. Das Paket hat weniger als 100 Dateien und passt in einen Upload („Add file“ → „Upload files“).
2. **Settings → Pages → Deploy from a branch**, Branch `main`, Ordner `/ (root)`.
3. Nach ein bis zwei Minuten läuft das Spiel unter `https://<konto>.github.io/<repository>/`.

Alle Pfade sind relativ. Nach einem Update zeigt der Browser die neue Version beim nächsten Laden mit Netz.

## Tests und Werkzeuge

Node.js 22 oder neuer, keine Paketinstallation.

| Befehl | Zweck |
|---|---|
| `npm test` | Alle automatischen Tests |
| `npm run simulate` | 13 Balancing-Szenarien |
| `npm run balance` | Kampagne × Skillstand × Schwierigkeit |
| `npm run calibrate` | Gegnerleben je Karte neu abstimmen, schreibt `data/calibration.js` |
| `npm run changelog` | `CHANGELOG.md` aus `data/version.js` erzeugen |
| `npm run svg` | Alle Grafiken als SVG-Dateien ausgeben |

Ergebnisse und Begründungen stehen in [BALANCING.md](BALANCING.md), der Umsetzungsstand in [CHECKLISTE.md](CHECKLISTE.md).

## Projektstruktur

```
data/            Spieldaten ohne Logik
  version.js       Spielversion und Texte für „Was ist neu?“
  balance.js       Wirtschaft, Grenzen, Skillkosten, Belohnungen, Schwierigkeitsgrade
  towers.js support.js            Turmwerte, Kosten, Supportturm
  enemies.js bosses.js bestiary.js Gegner, Elementprofile, Bosse, Umgebungseffekte, Texte
  waves.js calibration.js          Wellenstärke, Wellenarten, Ausgleich je Karte
  worlds.js levels.js modes.js tasks.js objectives.js
  skilltrees/      eine Datei je Turm, crystal.js, general.js
js/core pathfinding gameplay towers enemies skills    Simulation ohne DOM
js/rendering audio storage ui main.js                 Darstellung, Ton, Speicherung, Oberfläche
css/             main, skilltree, fantasy-ui, mobile
tests/  tools/
```

Der Simulationszustand ist reines JSON, deshalb lässt sich eine Partie exakt speichern und fortsetzen.

## Regeln

- **Stufen:** 1 bis 15. Ab Stufe 8 weiterentwickelte Form (Support ab 10); dieser Schritt kostet das 1,5-Fache.
- **Einzelverbesserungen:** Schaden +8 %, Tempo +5 %, Reichweite +3 % je Rang. Höchstens so viele Ränge wie Turmstufen.
- **Verkauf:** 75 % aller gezahlten Bau-, Aufwertungs- und Wechselkosten.
- **Gold:** nur durch besiegte Gegner und abgeschlossene Wellen, dazu ein kleiner Bonus für früh gestartete Wellen. Keine Zinsen.
- **Startgold:** Grundbetrag + Eingänge und Wege + Kartengröße + Level, mal Faktor des Schwierigkeitsgrads (`Simulation.startGold`).
- **Schadensreihenfolge:** Rüstung → Elementresistenz oder -schwäche → Verwundbarkeit → Schutzwirkungen → Energieschild → Leben. Jede Stufe wirkt genau einmal.
- **Höhenplätze:** +15 % Angriffsreichweite, kein Einfluss auf Auren.
- **Krit-Chance über 100 %:** Jeder überschüssige Prozentpunkt erhöht den kritischen Schaden um einen Prozentpunkt.
- **Bosse:** Phasen gehen nie zurück. Fähigkeiten mit Abklingzeit werden vorher angekündigt. Umgebungsfelder schwächen Türme höchstens auf 60 % Tempo und verschwinden nach 5 bis 6 s.

### Supportturm

| Stufe | Wirkung |
|---|---|
| 1 | Vier Grundboni, bleiben immer aktiv |
| 2 | Vorläufiger Schwerpunkt, kostenlos änderbar |
| 3 | Pflichtauswahl: Kraft, Tempo, Krit oder Reichweite |
| 4–9 | Spezialbonus wächst; Wechsel kostet Baukosten × (0,4 + 0,12 × Stufe) |
| 10 | Endgültig nach Bestätigung, neue Form, Impulse möglich |
| 11–15 | Spezialbonus und Impulse wachsen weiter |

Alle Auren addieren sich ohne Abschwächung. Supporttürme verstärken einander nicht. Impulse, zusätzlicher Krit-Schaden und Endfähigkeiten brauchen den passenden Skill.

## Inhalte ändern

**Turm:** `data/towers.js` (Werte, `cost`, `levelCost`, `levelGrowth`, `armorMod`). Danach `npm run calibrate`.

**Skillknoten:** In `data/skilltrees/<turm>.js` steht je Knoten `Schlüssel: ['Name', { effekt: wert }]`. Der Aufbau ist fest: allgemein `R → A1–A3 → END` und `R → B1–B2 → END`, speziell `R → A/B/C 1–3 → M → END`. Kosten stehen zentral in `balance.js`.

**Neue Fähigkeit:** Effekt mit Einheit und Text in `js/skills/effects.js` eintragen, in `js/gameplay/combat.js` auswerten, einem Knoten zuweisen. Die Tests melden Schlüssel ohne Wirkung und ohne Knoten.

**Level:** `OVERRIDES` in `data/levels.js`, z. B. `'w3-4': { waves: 14, map: { len: 60, forks: 1, spawns: 2, high: 6 } }`. Kartenfelder: `type` (`path`/`free`), `w`, `h`, `len`, `spawns`, `forks`, `style`, `obst`, `pads`, `high`.

**Boss:** `data/bosses.js`. Phasen sind `[Lebensschwelle, [Fähigkeiten]]`. Neue Fähigkeiten brauchen einen Eintrag in `BOSS_ABILITIES` und eine Funktion in `js/enemies/enemies.js`.

**Neue Version:** `VERSION` und `RELEASES` in `data/version.js`, Version in `package.json`, Cache-Name in `sw.js` und `js/main.js`, dann `npm run changelog`. Ein Test prüft, dass alles zusammenpasst.

## Speicherformat

`localStorage`, Präfix `ed2:`, jeder Eintrag mit Prüfsumme.

| Schlüssel | Inhalt |
|---|---|
| `index` | Profilliste und zuletzt genutztes Profil |
| `p:<id>` / `p:<id>:bak` | Profil und vorheriger Stand |
| `p:<id>:v1`, `:v2` | unverändertes Original vor einer Umstellung |
| `run:<id>:<modus>` | laufende Partie je Spielmodus |

Profilformat 3, Partieformat 3, beide unabhängig von der Spielversion. Wer die Websitedaten im Browser löscht, löscht auch die Spielstände. Profile lassen sich als Datei sichern.

## Migration alter Spielstände

Umstellung beim ersten Laden, genau einmal. Sterne, Fortschritt, Aufgaben, Rekorde, Einstellungen und Kristall-Skills bleiben unverändert.

| Alt | Neu |
|---|---|
| Feuer, Blitz | gleich, alle Zweige |
| Eis | Wasser/Eis, alle Zweige |
| Natur: allgemeine Zweige | Erde: allgemeine Zweige |
| Natur: Wurzelfalle / Dornenfeld | Erde: Erdspalte / Erdbeben |
| Natur: Gift, Wucherung | erstattet |
| Wind: alles | erstattet |
| Kraft-, Tempo-, Krit-, Reichweitenturm: allgemeine Zweige | Support: allgemeine Zweige, einmal übernommen |
| Kraftimpuls / Zeitimpuls / Präzision / Reichweitenimpuls | Support: Kraft / Tempo / Krit / Reichweite |
| übrige alte Support-Spezialzweige | erstattet |

Ablauf: Erlernte Fähigkeiten zuerst, dann erlernte Endfähigkeiten samt Weg dorthin, dann Verbesserungen bis zur früher im Zweig gezahlten Punktzahl. Der Rest wird frei. Übernommene Knotenkosten plus freie Punkte ergeben immer genau die früher gezahlten Punkte.

**Laufende Partien** alter Versionen lassen sich nicht fortsetzen, weil Karten, Wege, Gegner und Türme neu sind. Sie werden einmalig mit den Skillpunkten ihrer abgewehrten Wellen und besiegten Bosse abgerechnet. Das Spiel erklärt das vor dem ersten Start.

## Bekannte Einschränkungen

- Automatisch geprüft in Chromium (Desktop und simuliertes Smartphone). Safari, Firefox und echte Geräte sind ungetestet.
- Balancing beruht auf einem automatischen Spieler, siehe BALANCING.md.
- Musik und Effekte sind prozedural erzeugt und wurden nicht durch Hörproben abgestimmt.
