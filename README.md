# Elemental Defense

Tower-Defense-Browserspiel für Smartphone, Tablet und Desktop. HTML5, CSS und JavaScript (ES-Module), Canvas 2D, Web Audio. Keine Bibliotheken, kein Backend, kein Build-Schritt.

**Umfang:** 9 Turmarten mit je 15 Stufen · 2.232 Turm-Skillknoten plus 36 für den Kristall · 100 Kampagnenlevel in 10 Welten · 30 Bonuslevel · Endlos-, Zufalls- und Herausforderungsmodus (60 Stufen) · 5 Schwierigkeitsgrade · mehrere Profile.

## Lokal starten

ES-Module laufen nicht per Doppelklick auf `index.html`. Es braucht einen einfachen Webserver:

```bash
node tools/serve.mjs          # http://localhost:8080
# oder
python3 -m http.server 8080
```

## Auf GitHub Pages veröffentlichen

1. Den **Inhalt** dieses Ordners in das Repository hochladen, sodass `index.html` ganz oben liegt. Das Paket hat weniger als 100 Dateien und passt damit in einen Upload über die GitHub-Webseite („Add file“ → „Upload files“, alle Dateien und Ordner hineinziehen).
2. **Settings → Pages → Deploy from a branch**, Branch `main`, Ordner `/ (root)`, speichern.
3. Nach ein bis zwei Minuten läuft das Spiel unter `https://<konto>.github.io/<repository>/`.

Alle Pfade sind relativ, ein Unterpfad ist deshalb kein Problem. Auf dem Smartphone lässt sich die Seite über „Zum Startbildschirm hinzufügen“ wie eine App installieren und danach auch ohne Netz spielen.

## Tests und Werkzeuge

Benötigt Node.js 22 oder neuer, keine Installation von Paketen.

| Befehl | Zweck |
|---|---|
| `npm test` | Alle automatischen Tests (`node --test`) |
| `npm run balance` | Reserve des automatischen Spielers je Level |
| `node tools/calibrate.mjs` | Gegnerleben je Karte neu abstimmen, schreibt `data/calibration.js` |
| `npm run svg` | Alle Turm- und Gegnergrafiken als SVG-Dateien ausgeben |

Die Tests prüfen unter anderem für **jeden Effekt jedes Turms**, dass er den Spielverlauf tatsächlich verändert.

## Projektstruktur

```
data/            Spieldaten, ohne Logik
  balance.js       Wirtschaft, Turmwerte, Skillkosten, Belohnungen, Schwierigkeiten
  waves.js         Wellenstärke und Kampfgold
  calibration.js   automatisch erzeugter Ausgleich je Karte
  towers.js  enemies.js  worlds.js  levels.js  modes.js  tasks.js  objectives.js
  skilltrees/      eine Datei je Turm, crystal.js, general.js (gemeinsame Zweige)
js/
  core/            Spielschleife mit festen Schritten, Zufall, Hilfen
  pathfinding/     Raster, Flussfeld, Kartengenerator
  gameplay/        Simulation, Kampf, Wellen, Modi, Belohnungen (ohne DOM)
  towers/  enemies/  skills/
  rendering/       Renderer, Landschaften, SVG-Grafiken, Zwischenspeicher
  audio/           prozedurale Musik und Effekte
  storage/         Profile und Spielstände
  ui/              Bildschirme, Skillkarte, Partie-Oberfläche
tests/  tools/
```

Die Simulation kennt weder Canvas noch DOM. Ihr Zustand ist reines JSON; dadurch lässt sich eine Partie exakt speichern und fortsetzen.

## Spielregeln im Überblick

- **Stufen:** 1 bis 15, ab Stufe 8 weiterentwickelte Form. Kosten steigen je Stufe um 17 %.
- **Einzelverbesserungen:** Schaden +8 %, Tempo +5 %, Reichweite +3 % je Rang; höchstens so viele Ränge wie Turmstufen.
- **Gleiche Auren:** stärkste 100 %, zweite 50 %, dritte 25 %, weitere 0 %. Verschiedene Auren addieren sich. Supporttürme verstärken andere Supporttürme nur durch „Netz der Macht“, „Vernetzter Blick“ und „Netz der Ferne“, und zwar einmalig aus den Grundwerten.
- **Verkauf:** 75 % aller tatsächlich gezahlten Kosten.
- **Zinsen:** 6 % nach jeder Welle, höchstens 20 + 3 × Wellennummer.
- **Kontrolle:** Nach jedem Festhalten folgt eine Immunität. Bei Bossen wirken Festhalten zu 30 % und Rückstoß zu 25 %, Verlangsamung höchstens 40 %.
- **Skillpunkte** werden am Partieende verbucht, je Partie genau einmal.

## Skillknoten ergänzen

Ein Zweig in `data/skilltrees/<turm>.js` besteht aus Wurzel, Pfaden, Meisterschaften und Endfähigkeit:

```js
{ id: 'verbrennung', name: 'Verbrennung',
  root: ['Entzünden', { burn: 1, burnDmg: .15, burnDur: 3 }],   // schaltet die Fähigkeit frei
  A: ['Heißere Flammen', 'burnDmg', .02, .005],                 // Name, Effekt, Startwert, Zuwachs je Knoten
  // B, C, D, E, F ebenso
  M1: ['Phosphorherz', { burnDmg: .08, burnDur: 1 }], M2: [...],
  END: ['Ewige Flamme', { burnEnd: 1 }] }
```

Zahl, Position und Verbindungen der Knoten stehen als `LAYOUTS` und `CROSS` in `js/skills/build.js`, die Kosten in `data/balance.js`. Ein **neuer Effekt** braucht einen Eintrag in `js/skills/effects.js` und seine Auswertung in `js/gameplay/combat.js` (oder `js/towers/stats.js`). `npm test` meldet doppelte IDs, fehlende Verweise, unerreichbare Knoten und wirkungslose Effekte.

Knoten-IDs (`fire.verbrennung.A1`) stehen in den Spielständen. Bestehende IDs daher nicht umbenennen.

## Türme ergänzen

1. Eintrag in `data/towers.js` und Aufnahme in `ELEMENTS` oder `SUPPORTS`.
2. Datei in `data/skilltrees/` und Import in `js/skills/build.js` (dort auch die Grundfarbe in `hues`).
3. Grafik als Funktion in `BODY` in `js/rendering/art-towers.js`, Farbe in `EL_COLOR` im Renderer.
4. Für Elementtürme eine Trefferfunktion in `ON_HIT` in `js/gameplay/combat.js`.

Level, Welten, Bosse, Prüfungen und Aufgaben sind reine Dateneinträge. Einzelne Level lassen sich über `OVERRIDES` in `data/levels.js` anpassen.

## Bekannte Einschränkungen

- Spielstände liegen nur im `localStorage` dieses Browsers. Beim Löschen der Websitedaten gehen sie verloren. Ein Profil lässt sich im Profilbildschirm als Datei sichern und wieder einlesen. Laufende Partien sind in der Sicherung nicht enthalten.
- Je Profil und Spielmodus gibt es eine laufende Partie.
- Das Balancing wurde mit einem automatischen Spieler abgestimmt, nicht mit vielen Testpersonen. Werte in `data/balance.js` und `data/waves.js` sind bewusst leicht änderbar.
- Karten der Level werden aus festen Seeds erzeugt, nicht von Hand gezeichnet.
- Beim Wechsel der App oder des Tabs pausiert die Partie automatisch.
- Getestet mit Chromium in Smartphone- und Desktopgröße. Safari und Firefox sowie echte Geräte wurden noch nicht geprüft.
