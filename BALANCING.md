# Balancing

Alle Zahlen stammen aus den mitgelieferten Simulationen und sind mit denselben Seeds reproduzierbar. Der „automatische Spieler“ (`tools/bot.mjs`) baut an Stellen mit guter Wegabdeckung und wertet gleichmäßig auf. Er spielt solide, nutzt aber weder Zielprioritäten noch Verkauf oder gezielte Elementschwächen.

| Befehl | Inhalt |
|---|---|
| `npm run simulate` | 13 Kampfszenarien, einzeln mit `node tools/simulate.mjs 4` |
| `node tools/campaign.mjs matrix` | Kampagne × Skillstand × Schwierigkeitsgrad |
| `node tools/campaign.mjs all` | Alle Level und Prüfungen ohne Skills |
| `node tools/campaign.mjs bosses 0` | Acht Turmstrategien gegen jeden Weltboss (Zahl = Skillpunkte) |
| `node tools/campaign.mjs progress` / `farm` / `gold` / `endless` | Fortschritt, Wiederholungen, Startgold, Endlosmodus |

## Entscheidungen und Begründung

- **Feuer** ist der Maßstab: 15 Schaden, 0,95 Angriffe/s, 70 Gold.
- **Blitz** trifft 2,2-mal pro Sekunde mit nur 7,4 Schaden. Rüstung bremst ihn 1,35-fach. Am stärksten gegen große Gruppen, schwächster Schaden pro Gold gegen Panzer.
- **Wasser/Eis** macht rund 25 % weniger Schaden als Feuer. Dafür liefert Frost die längste Kontrollzeit aller Zweige.
- **Erde** schlägt mit 50 Schaden zu, aber nur 0,36-mal pro Sekunde, und kostet 100 Gold. Rüstung wirkt nur halb: gegen Panzer fast doppelt so viel Schaden wie Feuer.
- **Support** bleibt voll additiv. Bei sechs unterstützten Türmen ist der Schaden pro Gold etwas geringer als bei weiteren Angriffstürmen. Der Vorteil entsteht bei wenig Platz und hohen Stufen.
- **Viele günstige gegen wenige starke Türme:** Hohe Stufen bringen mehr Schaden pro Sekunde und Gold, viele kleine Türme decken mehr Weg ab und erreichen einen ähnlichen Gesamtschaden.

### Skills

Ein erster Messlauf zeigte, dass voll ausgebaute Bäume die Verteidigung rund 850-mal so stark machten. Danach geändert:

1. Flächentreffer erfassen höchstens 3 (Streuschaden), 5 (Explosion, Boden) oder 8 Gegner (Wellen).
2. Prozentualer Lebensschaden deutlich gesenkt, zusätzliche Ziele erhalten 30 % statt 60 % Schaden.
3. Starke Spezialzweige um 15 bis 40 % gesenkt, schwache (Eisgefängnis, Zerbrechliches Eis, Schock, Felsbrecher) angehoben.
4. Gegnerleben der Schwierigkeitsgrade wächst jetzt exponentiell mit dem Level, passend zur gemessenen Skillkraft.

Kraft nach eingesetzten Skillpunkten (Faktor auf das Gegnerleben): 200 SP ≈ 2,8 · 400 ≈ 5 · 900 ≈ 11,5 · 1.800 ≈ 31 · 2.900 ≈ 100 · 4.200 ≈ 440.

### Kontrollgrenzen

- Verlangsamungen addieren sich bis 55 %, bei Bossen bis 30 %.
- Nach Einfrieren, Betäuben oder Festhalten folgt eine Immunität von mindestens 2,8 s und mindestens dem 1,5-Fachen der Haltezeit (Bosse mindestens 7 s). Auch viele voll ausgebaute Eis- und Erdtürme mit Tempo-Auren halten einen Gegner weniger als die Hälfte der Zeit fest. Ein Test prüft das.
- Rückstoß höchstens alle 3 s, bei Bossen alle 7 s.

## Skillpunkte: erwartete Entwicklung

Alle Bäume zusammen kosten 4.416 SP (je Turm 840, Kristall 216). Annahme: jedes Level einmal auf Anfänger mit zweitem Stern, dazu Aufgaben mit durchschnittlich 6 SP je Level.

```
Alle Bäume zusammen: 4416 SP
vor Level 1: 5 SP (0 %)
vor Level 2: 22 SP (0 %)
vor Level 3: 39 SP (1 %)
vor Level 6: 95 SP (2 %)
vor Level 11: 197 SP (4 %)
vor Level 21: 414 SP (9 %)
vor Level 31: 653 SP (15 %)
vor Level 51: 1200 SP (27 %)
vor Level 71: 1835 SP (42 %)
vor Level 91: 2560 SP (58 %)
vor Level 101: 2956 SP (67 %)
Anfänger alle 100 Erstsiege: 2351 SP
Normal alle 100 Erstsiege: 2871 SP
Schwer alle 100 Erstsiege: 3897 SP
Albtraum alle 100 Erstsiege: 5332 SP
Weltuntergang alle 100 Erstsiege: 7383 SP
```

Eine erste Fähigkeit (6 SP) ist nach dem ersten Level bezahlbar, eine Endfähigkeit nach der ersten Welt. Für volle Bäume braucht es höhere Schwierigkeitsgrade oder den Endlosmodus.

### Lohnen sich kurze Level?

```
w1-1    3.6 min Wiederholung 1.7 SP = 0.48 SP/min Erstsieg 11 SP
w1-2    3.2 min Wiederholung 2.1 SP = 0.65 SP/min Erstsieg 11 SP
w1-5    8.3 min Wiederholung 4.0 SP = 0.48 SP/min Erstsieg 14 SP
w1-10   14.3 min Wiederholung 7.8 SP = 0.54 SP/min Erstsieg 18 SP
w3-1    7.5 min Wiederholung 3.5 SP = 0.46 SP/min Erstsieg 16 SP
w5-1    8.8 min Wiederholung 4.7 SP = 0.53 SP/min Erstsieg 20 SP
w5-10   21.4 min Wiederholung 13.2 SP = 0.62 SP/min Erstsieg 27 SP
w10-1   11.1 min Wiederholung 7.4 SP = 0.67 SP/min Erstsieg 31 SP
w10-10  21.6 min Wiederholung 19.2 SP = 0.89 SP/min Erstsieg 39 SP
```

Wiederholungen zahlen je Welle und steigen mit dem Level. Kurze Level bringen pro Minute ähnlich viel wie lange, neue Level ein Vielfaches.

## Kampagne

`node tools/campaign.mjs all`: 150 von 150 Leveln und Prüfungen auf Anfänger bzw. Bronze ohne Skills gewonnen.

**ja %** = gewonnen mit so viel Kristallleben, **W** = verloren in dieser Welle.

```
w1-5    ohne          0 Anfäng: ja 42%   Normal: W9       Schwer: W5       Albtra: W4       Weltun: W4       
w1-5    früh        150 Anfäng: ja 100%  Normal: ja 100%  Schwer: W8       Albtra: W6       Weltun: W5       
w1-5    erwartet     75 Anfäng: ja 87%   Normal: ja 72%   Schwer: W7       Albtra: W5       Weltun: W4       
w1-5    stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w1-5    voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w1-10   ohne          0 Anfäng: ja 100%  Normal: W6       Schwer: W4       Albtra: W3       Weltun: W3       
w1-10   früh        150 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 49%   Albtra: W5       Weltun: W3       
w1-10   erwartet    173 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 65%   Albtra: W5       Weltun: W3       
w1-10   stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w1-10   voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w2-10   ohne          0 Anfäng: ja 100%  Normal: W4       Schwer: W3       Albtra: W3       Weltun: W3       
w2-10   früh        150 Anfäng: ja 100%  Normal: ja 86%   Schwer: W3       Albtra: W3       Weltun: W3       
w2-10   erwartet    387 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: W5       Weltun: W3       
w2-10   stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w2-10   voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w3-7    ohne          0 Anfäng: ja 94%   Normal: W3       Schwer: W3       Albtra: W3       Weltun: W3       
w3-7    früh        150 Anfäng: ja 100%  Normal: W13      Schwer: W4       Albtra: W3       Weltun: W3       
w3-7    erwartet    551 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: W5       Weltun: W3       
w3-7    stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w3-7    voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w4-10   ohne          0 Anfäng: ja 87%   Normal: W3       Schwer: W3       Albtra: W3       Weltun: W3       
w4-10   früh        150 Anfäng: ja 100%  Normal: W4       Schwer: W3       Albtra: W3       Weltun: W3       
w4-10   erwartet    884 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: W5       Weltun: W4       
w4-10   stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w4-10   voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w5-5    ohne          0 Anfäng: ja 100%  Normal: W3       Schwer: W3       Albtra: W3       Weltun: W3       
w5-5    früh        150 Anfäng: ja 100%  Normal: W4       Schwer: W3       Albtra: W3       Weltun: W3       
w5-5    erwartet   1023 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 35%   Albtra: W6       Weltun: W3       
w5-5    stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w5-5    voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w6-10   ohne          0 Anfäng: ja 95%   Normal: W3       Schwer: W3       Albtra: W3       Weltun: W3       
w6-10   früh        150 Anfäng: ja 100%  Normal: W3       Schwer: W3       Albtra: W3       Weltun: W3       
w6-10   erwartet   1471 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 22%   Albtra: W7       Weltun: W4       
w6-10   stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 35%   
w6-10   voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w7-5    ohne          0 Anfäng: ja 100%  Normal: W3       Schwer: W2       Albtra: W2       Weltun: W2       
w7-5    früh        150 Anfäng: ja 100%  Normal: W3       Schwer: W2       Albtra: W2       Weltun: W2       
w7-5    erwartet   1631 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: W4       Weltun: W3       
w7-5    stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 20%   Weltun: W5       
w7-5    voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w8-10   ohne          0 Anfäng: ja 98%   Normal: W3       Schwer: W2       Albtra: W2       Weltun: W2       
w8-10   früh        150 Anfäng: ja 100%  Normal: W2       Schwer: W2       Albtra: W2       Weltun: W2       
w8-10   erwartet   2146 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 74%   Weltun: W3       
w8-10   stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: W7       
w8-10   voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w9-9    ohne          0 Anfäng: ja 89%   Normal: W2       Schwer: W2       Albtra: W2       Weltun: W2       
w9-9    früh        150 Anfäng: ja 100%  Normal: W2       Schwer: W2       Albtra: W2       Weltun: W2       
w9-9    erwartet   2480 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: W3       Weltun: W2       
w9-9    stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: W3       Weltun: W2       
w9-9    voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 100%  
w10-10  ohne          0 Anfäng: ja 95%   Normal: W2       Schwer: W2       Albtra: W2       Weltun: W2       
w10-10  früh        150 Anfäng: ja 100%  Normal: W2       Schwer: W2       Albtra: W2       Weltun: W2       
w10-10  erwartet   2911 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 3%    Weltun: W2       
w10-10  stark      2500 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: W3       Weltun: W2       
w10-10  voll       4200 Anfäng: ja 100%  Normal: ja 100%  Schwer: ja 100%  Albtra: ja 100%  Weltun: ja 5%    
```

### Weltbosse ohne Skills, Anfänger

```
Weltboss                  gemischt       Feuer+Support  Blitz+Support  Eis+Support    Erde+Support   ohne Support   Erde+Eis       Feuer+Blitz    
Thron der Wurzeln         ja 100 %       ja 100 %       ja 100 %       ja 77 %        ja 90 %        ja 100 %       ja 95 %        ja 100 %       
Herz der Ruinen           ja 100 %       ja 55 %        ja 95 %        ja 85 %        ja 80 %        ja 100 %       ja 74 %        ja 100 %       
Palast der Königin        ja 100 %       ja 100 %       ja 92 %        Welle 4/19     ja 80 %        ja 100 %       ja 91 %        ja 100 %       
Lager der Bestie          ja 87 %        ja 87 %        ja 44 %        Welle 9/19     ja 100 %       ja 100 %       ja 100 %       ja 92 %        
Krone des Tyrannen        ja 81 %        ja 57 %        ja 100 %       Welle 5/20     ja 49 %        ja 90 %        ja 54 %        ja 100 %       
Nest des Kristalldrachen  ja 95 %        ja 90 %        ja 53 %        ja 26 %        ja 85 %        ja 95 %        ja 100 %       ja 100 %       
Saal des Wächters         ja 87 %        ja 87 %        ja 87 %        Welle 3/20     ja 90 %        ja 100 %       ja 95 %        ja 100 %       
Hof des Fürsten           ja 98 %        ja 100 %       ja 100 %       Welle 5/21     ja 28 %        ja 100 %       ja 55 %        ja 100 %       
Krater des Kaisers        ja 100 %       ja 95 %        ja 100 %       ja 100 %       ja 100 %       ja 100 %       ja 100 %       ja 100 %       
Thron der Leere           ja 95 %        ja 70 %        ja 100 %       ja 90 %        ja 70 %        ja 100 %       ja 100 %       ja 100 %       
```

### Abweichendes Startgold, ohne Skills

```
w1-5 -100: gewonnen, Kristall 28 % | -50: gewonnen, Kristall 42 % | +0: gewonnen, Kristall 42 % | +50: gewonnen, Kristall 87 % | +150: gewonnen, Kristall 87 %
w4-10 -100: gewonnen, Kristall 67 % | -50: gewonnen, Kristall 72 % | +0: gewonnen, Kristall 87 % | +50: gewonnen, Kristall 95 % | +150: gewonnen, Kristall 100 %
w8-10 -100: gewonnen, Kristall 87 % | -50: gewonnen, Kristall 98 % | +0: gewonnen, Kristall 98 % | +50: gewonnen, Kristall 99 % | +150: gewonnen, Kristall 100 %
```

## Verbleibende Risiken

- Der automatische Spieler ist kein Mensch. Wer Prioritäten und Schwächen nutzt, kommt weiter; wer schlecht baut, scheitert früher. Echte Spielrunden fehlen noch.
- Reines Wasser/Eis mit Support verliert ohne Skills gegen fünf der zehn Weltbosse. Mit 150 SP gewinnt es überall.
- Verbrennung, Schock und Blitzsturm liegen als Einzelzweig unter den stärksten Zweigen ihres Turms.
- Weltuntergang im letzten Level ist auch mit fast vollen Bäumen knapp (5 % Kristallleben im Test).
- Mit vollen Bäumen dauern Endlospartien über hundert Wellen. Diese Partien wurden nur stichprobenartig simuliert.

## Kampfszenarien

Vier gleiche Türme auf einer geraden Strecke, Mittel aus drei Seeds, Elementfaktoren ausgeschaltet. „Verhinderte Kristallschäden“ lassen sich aus der Spalte Kristallschaden ablesen: weniger ist besser.

### 1. Einzelner Standardgegner

4 Türme, Stufe 5, ohne Skills

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 1.131 | 97,5 | 11,6 | 0 | 5 | 7,5 |
| Blitz | 1.450 | 113 | 12,8 | 0 | 5 | 7,7 |
| Wasser/Eis | 903 | 73,8 | 12,2 | 0 | 5 | 6,2 |
| Erde | 1.620 | 150,4 | 10,8 | 0 | 5 | 8,1 |

### 2. Große Gegnergruppe

40 Schwarm- und 14 Standardgegner

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 5.450 | 149,3 | 36,5 | 0 | 124 | 11,4 |
| Blitz | 6.388 | 174,5 | 36,6 | 0 | 110 | 11,9 |
| Wasser/Eis | 4.047 | 113 | 35,8 | 0 | 134 | 9,5 |
| Erde | 6.225 | 172,1 | 36,2 | 0 | 112 | 9,3 |

### 3. Schnelle Gegner

18 Läufer

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 2.143 | 146,4 | 14,6 | 0 | 60 | 11,2 |
| Blitz | 2.535 | 163,2 | 15,5 | 0 | 55 | 11,1 |
| Wasser/Eis | 1.547 | 103,9 | 14,9 | 0 | 64 | 8,7 |
| Erde | 2.637 | 190,6 | 13,8 | 0 | 36 | 10,2 |

### 4. Gepanzerte Gegner

10 Panzer mit 42 % Rüstung

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 1.782 | 73,2 | 24,3 | 0 | 72 | 5,6 |
| Blitz | 1.531 | 61,6 | 24,9 | 0 | 72 | 4,2 |
| Wasser/Eis | 1.310 | 53,6 | 24,4 | 0 | 72 | 4,5 |
| Erde | 3.085 | 132,8 | 23,2 | 0 | 56 | 7,1 |

### 5. Gegner mit Schild

14 Schildträger

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 2.833 | 119,2 | 23,8 | 0 | 72 | 9,1 |
| Blitz | 3.261 | 131,8 | 24,7 | 0 | 70 | 9 |
| Wasser/Eis | 2.154 | 90 | 23,9 | 0 | 78 | 7,5 |
| Erde | 3.690 | 152,5 | 24,2 | 0 | 68 | 8,2 |

### 6. Bossgegner

Weltboss mit vier Phasen

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 1.846 | 88,3 | 20,9 | 0 | 45 | 6,8 |
| Blitz | 2.173 | 101,4 | 21,4 | 0 | 45 | 6,9 |
| Wasser/Eis | 1.319 | 65,4 | 20,2 | 0 | 45 | 5,5 |
| Erde | 2.770 | 126,1 | 22 | 0 | 45 | 6,8 |

### 7. Gemischte Welle

24 Gegner aus fünf Arten

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 4.677 | 126,7 | 36,9 | 0 | 86 | 9,7 |
| Blitz | 5.234 | 139,1 | 37,6 | 0 | 69 | 9,4 |
| Wasser/Eis | 3.871 | 92,8 | 41,7 | 0 | 107 | 7,8 |
| Erde | 5.594 | 156,4 | 35,8 | 0 | 56 | 8,4 |
| Je ein Turm jeder Art | 4.840 | 127,4 | 38 | 0 | 84 | 8,7 |

### 8. Gleiches Goldbudget (3.000 Gold)

Viele günstige gegen wenige hochstufige Türme

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer: 42× Stufe 1 | 15.835 | 318,7 | 49,7 | 0 | 77 | 10,8 |
| Feuer: 9× Stufe 5 | 9.610 | 279,6 | 34,4 | 0 | 114 | 9,5 |
| Feuer: 3× Stufe 10 | 14.552 | 480,9 | 30,3 | 0 | 70 | 16,6 |
| Blitz: 37× Stufe 1 | 14.670 | 302,4 | 48,5 | 0 | 88 | 10,2 |
| Blitz: 8× Stufe 5 | 9.413 | 277,7 | 33,9 | 0 | 111 | 9,4 |
| Blitz: 2× Stufe 10 | 10.555 | 352,6 | 29,9 | 0 | 105 | 16,2 |
| Wasser/Eis: 46× Stufe 1 | 13.476 | 234,6 | 57,4 | 0 | 101 | 7,8 |
| Wasser/Eis: 10× Stufe 5 | 7.999 | 229,9 | 34,8 | 0 | 121 | 7,7 |
| Wasser/Eis: 3× Stufe 10 | 11.149 | 357,3 | 31,2 | 0 | 111 | 13,6 |
| Erde: 30× Stufe 1 | 15.440 | 366,3 | 42,2 | 0 | 81 | 12,2 |
| Erde: 6× Stufe 5 | 9.189 | 279,3 | 32,9 | 0 | 116 | 10 |
| Erde: 2× Stufe 10 | 11.950 | 409,2 | 29,2 | 0 | 89 | 14,8 |

### 9. Unterschiedliche Skillverteilungen (600 Skillpunkte)

Jeweils vier Türme, Stufe 8, gemischte Welle

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer: breit verteilt | 91.008 | 2.494,5 | 36,5 | 1,8 | 0 | 103,2 |
| Feuer: nur allgemeine Zweige (300) | 90.049 | 2.070,4 | 43,5 | 2,2 | 8 | 85,7 |
| Feuer: nur Spezialzweige (540) | 90.103 | 2.317,2 | 38,9 | 2,4 | 0 | 95,9 |
| Blitz: breit verteilt | 87.127 | 2.418,8 | 36 | 0,9 | 0 | 89,1 |
| Blitz: nur allgemeine Zweige (300) | 89.466 | 2.222,6 | 40,3 | 1,7 | 0 | 81,8 |
| Blitz: nur Spezialzweige (540) | 90.980 | 2.421 | 37,6 | 1,4 | 0 | 89,1 |
| Wasser/Eis: breit verteilt | 88.654 | 2.602,6 | 34,1 | 2,9 | 0 | 119 |
| Wasser/Eis: nur allgemeine Zweige (300) | 81.450 | 1.689,7 | 48,3 | 3,3 | 43 | 77,2 |
| Wasser/Eis: nur Spezialzweige (540) | 89.819 | 2.198,7 | 40,9 | 4,5 | 0 | 100,5 |
| Erde: breit verteilt | 90.470 | 2.585 | 35 | 3 | 0 | 74,8 |
| Erde: nur allgemeine Zweige (300) | 89.053 | 2.261,7 | 39,4 | 1,7 | 0 | 65,4 |
| Erde: nur Spezialzweige (540) | 91.098 | 2.332,8 | 39,1 | 4,1 | 0 | 67,5 |

### 10. Gestapelte Support-Auren

6 Feuertürme Stufe 8 mit wachsender Supportgruppe, Boss und Gefolge

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| ohne Support | 13.270 | 545,3 | 24,3 | 0 | 85 | 15 |
| 1× Support kraft | 14.582 | 597,6 | 24,4 | 0 | 85 | 14 |
| 1× Support tempo | 14.460 | 592,6 | 24,4 | 0 | 85 | 13,9 |
| 1× Support krit | 13.866 | 568,3 | 24,4 | 0 | 85 | 13,3 |
| 1× Support reichweite | 14.065 | 565,6 | 24,9 | 0 | 85 | 13,2 |
| 2× Support kraft | 17.573 | 693,7 | 25,3 | 0 | 85 | 14,1 |
| 2× Support tempo | 16.791 | 662,8 | 25,3 | 0 | 85 | 13,5 |
| 2× Support krit | 16.009 | 631,9 | 25,3 | 0 | 85 | 12,8 |
| 2× Support reichweite | 16.474 | 628 | 26,2 | 0 | 85 | 12,8 |
| 4× Support kraft | 22.115 | 852,8 | 25,9 | 0 | 80 | 13,7 |
| 4× Support tempo | 20.837 | 791,3 | 26,3 | 0 | 80 | 12,7 |
| 4× Support krit | 19.151 | 738,5 | 25,9 | 0 | 85 | 11,9 |
| 4× Support reichweite | 19.100 | 657,9 | 29 | 0 | 80 | 10,6 |
| 8× Support kraft | 30.849 | 1.149,6 | 26,8 | 0 | 65 | 13,1 |
| 8× Support tempo | 29.213 | 1.079,3 | 27,1 | 0 | 70 | 12,3 |
| 8× Support krit | 25.526 | 951,3 | 26,8 | 0 | 75 | 10,8 |
| 8× Support reichweite | 24.261 | 779,3 | 31,1 | 0 | 75 | 8,9 |

### 11. Türme auf Stufe 15

4 Türme, Stufe 15, 10 Ränge, ohne Skills

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 121.063 | 2.556 | 47,4 | 0 | 99 | 25,1 |
| Blitz | 133.474 | 2.961,7 | 45,1 | 0 | 90 | 25,8 |
| Wasser/Eis | 94.422 | 1.992 | 47,4 | 0 | 126 | 21,8 |
| Erde | 152.707 | 3.730,6 | 40,9 | 0 | 68 | 25,7 |

### 12. Türme ohne permanente Skills

4 Türme, Stufe 1, erste Wellen

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer | 400 | 30,7 | 13 | 0 | 0 | 11 |
| Blitz | 400 | 35,2 | 11,4 | 0 | 0 | 11 |
| Wasser/Eis | 400 | 26,6 | 15 | 0 | 0 | 10,2 |
| Erde | 400 | 35,8 | 11,2 | 0 | 0 | 9 |

### 13. Voll entwickelte Spezialzweige

Je Zweig 4 Türme Stufe 10, einzeln erlernt, gemischte Welle

| Aufbau | Gesamtschaden | Schaden/s | Zeit (s) | Kontrollzeit je Gegner (s) | Kristallschaden | Schaden/s je 100 Gold |
|---|---:|---:|---:|---:|---:|---:|
| Feuer: Verbrennung | 84.241 | 1.633,6 | 51,6 | 0 | 101 | 47,4 |
| Feuer: Feuerexplosion | 93.217 | 2.020,2 | 46,1 | 0,7 | 108 | 58,7 |
| Feuer: Glutpfad | 98.820 | 2.000,4 | 49,4 | 3,4 | 96 | 58,1 |
| Feuer: Inferno | 89.707 | 1.821,4 | 49,3 | 2,1 | 85 | 52,9 |
| Blitz: Kettenblitz | 108.116 | 2.331,8 | 46,4 | 1,3 | 55 | 60,3 |
| Blitz: Überladung | 111.864 | 2.926 | 38,2 | 0,2 | 26 | 75,7 |
| Blitz: Schock | 54.313 | 1.105,7 | 49,1 | 2,1 | 108 | 28,6 |
| Blitz: Blitzsturm | 66.450 | 1.401,9 | 47,4 | 0,4 | 129 | 36,3 |
| Wasser/Eis: Frost | 30.459 | 554,3 | 54,9 | 13,7 | 100 | 17,9 |
| Wasser/Eis: Eisgefängnis | 40.602 | 788,5 | 51,5 | 2,6 | 123 | 25,5 |
| Wasser/Eis: Frostsplitter | 74.542 | 1.649,2 | 45,2 | 3,1 | 127 | 53,3 |
| Wasser/Eis: Zerbrechliches Eis | 35.902 | 758,9 | 47,3 | 0,7 | 123 | 24,5 |
| Erde: Felsbrecher | 66.074 | 1.751 | 37,7 | 0,2 | 89 | 35,6 |
| Erde: Erschütterung | 121.863 | 2.450,5 | 49,7 | 3,2 | 10 | 49,8 |
| Erde: Erdspalte | 73.146 | 1.446,5 | 50,6 | 3,5 | 100 | 29,4 |
| Erde: Erdbeben | 121.820 | 2.298,5 | 53 | 5,1 | 24 | 46,7 |
