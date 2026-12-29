# AquaPlug: Designsprache

Leitbild: hell, ruhig und aufgeräumt wie Apple Home. Zuerst sieht man, was heute zu tun ist, alles andere ist höchstens zwei Tipps entfernt.

Der Name ist immer **AquaPlug**, in einem Wort mit großem A und P.

## Logo

Weißer Fisch über einem Kabel mit Stecker, auf orangem Verlauf (`#ff7a3d` oben, `#e54a14` unten). Das Kabel ist zugleich die Wasserwelle. Vorlage: `icons/icon-full.svg`.

- Form und Farben nicht ändern, keine Schrift ins Symbol setzen
- Ecken nur dort abrunden, wo das Gerät es nicht selbst macht (`icons/favicon.svg`)

## Grundsätze

1. **Hell.** Es gibt nur ein helles Design, keinen dunklen Modus.
2. **Eine Akzentfarbe.** Orange steht für das, was man antippen kann. Auf jeder Seite gibt es höchstens einen gefüllten orangen Hauptknopf.
3. **Farbe hat Bedeutung.** Grün ist in Ordnung, Orange-Gelb heißt bald, Rot heißt überfällig oder löschen. Farbe steht nie allein, es gibt immer auch Text dazu.
4. **Rückgängig statt Rückfrage.** Löschen und Statuswechsel passieren sofort, danach erscheint 8 Sekunden lang „Rückgängig“.
5. **Nichts Überflüssiges.** Keine Checklisten, Prozentbalken oder Erklärtexte, die nach der Einrichtung nicht mehr gebraucht werden.
6. **Kurze Texte.** Deutsch, per Du, Knöpfe sagen, was passiert („Sichern“, „Heute eingefüllt“).

## Farben

| Zweck | Wert |
|---|---|
| Hintergrund | `#f2f2f7` |
| Karten | `#ffffff` |
| Ruhige Flächen, Knöpfe | `#ececf1` |
| Text | `#1c1c1e` |
| Nebentext | `#6a6a70` |
| Trennlinien | `#e3e3e8` |
| Akzent | `#e8541f` |
| Gut (Text / Fläche) | `#248a3d` / `#34c759` |
| Bald (Text / Fläche) | `#a85100` / `#ff9f0a` |
| Schlecht (Text / Fläche) | `#d70015` / `#ff3b30` |

Füllstände: unter 20 % rot, unter 40 % gelb, sonst grün.

### Farben der Symbole

| Bereich | Wert |
|---|---|
| Wasser, Becken, Flüssigkeiten | `#0a84ff` |
| Filter, Scheiben | `#32ade6` |
| Licht | `#f0a000` |
| Pflanzen, Düngen, Schneiden | `#30a14e` |
| Tests, Messen | `#8e5bd8` |
| Bodengrund, Mulm | `#b08a4a` |
| Fische | `#ff5a2a` |
| Garnelen | `#e0447c` |

## Schrift

Systemschrift des Geräts (auf Apple-Geräten SF Pro), keine nachgeladene Schrift.

| Einsatz | Größe / Stärke |
|---|---|
| Abschnitt | 20 px / 700 |
| Zeilentitel | 15,5 px / 600 |
| Fließtext, Eingaben | 16 px / 400 |
| Nebentext | 13 px / 400 |

Eingabefelder nie kleiner als 16 px, sonst zoomt das iPhone hinein.

## Formen

- Karten: Radius 20 px, sehr weicher Schatten, kein Rahmen
- Fenster: Radius 28 px, am iPhone von unten mit 26 px oben
- Knöpfe: Radius 14 px, mindestens 44 px hoch
- Symbole: Linien-Icons (Lucide) in einem runden Feld von 38 px, dessen Fläche die Symbolfarbe zu 15 % zeigt
- Abstände in Karten: 14 px seitlich, Listenzeilen mindestens 60 px hoch

## Bausteine

- **Navigation:** Übersicht, Pflege, Wasser, Inventar, Verlauf. iPhone und iPad hochkant unten, iPad quer und PC links.
- **Kopfzeile:** großer Titel, rechts Zahnrad (Einstellungen) und Plus (Neues eintragen).
- **Liste:** Symbol, Titel, Nebentext, rechts Status, Haken oder Pfeil.
- **Aufgabe:** Kreis antippen heißt erledigt, Zeile antippen öffnet Erledigt, Überspringen und (wenn fällig) Morgen erinnern. Übersprungenes steht im Verlauf grau.
- **Becken wechseln:** Der Name oben ist in der Übersicht der Titel, sonst die kleine Zeile darunter. Antippen öffnet die Liste mit fälligen Aufgaben und „Neues Becken“. Vorräte sind für alle Becken gemeinsam. Hat ein anderes Becken etwas fällig, steht es unten in der Übersicht.
- **Becken einrichten:** eine Frage pro Seite, ein oranger Knopf unten, danach Vorschläge mit Grund. Jede Zahl ist änderbar, Neues und Geändertes steht orange dabei. Ein Look ändert nie still eine Aufgabe, die App fragt nach.
- **Diagramm:** Mit dem Finger drüberfahren zeigt oben in einer dunklen Pille Wert und Datum des nächsten Punkts.
- **Messung:** eine Zeile pro Datum mit Bewertung, antippen klappt alle Werte auf. Fünf sichtbar, der Rest auf Knopfdruck.
- **Leitungswasser:** eigener Umschalter unter Wasser, EVF-Analyse und eigene Messung nebeneinander, ohne Bewertung. Zählt nie als Beckenmessung. Im Becken-Diagramm eine blaue gestrichelte Linie „Leitung“.
- **Formauswahl:** waagerechte Reihe mit 3D-Vorschaubildern in der gewählten Farbe, Auswahl mit orangem Rand.
- **Packungen:** Füllstände stehen nur im Inventar. „Neu gekauft“ legt eine neue Packung mit eigenem Preis und eigener Haltbarkeit an. Leer heißt weg, mit Rest bleiben beide, die leerste wird zuerst verbraucht. Aufgebrauchtes steht grau im Verlauf und lässt sich zurückholen.
- **Einkaufen:** Umschalter im Inventar, „Vorhanden“ und „Einkaufen“. Oben Anzahl und Summe, darunter Nachkaufen und Geplant. Kreis antippen heißt gekauft (Preis bestätigen), Zeile antippen ändert Preis und Shop-Link. Das Plus setzt dort etwas auf die Liste. In der Übersicht steht nur eine Zeile.
- **Rückfrage:** nur, wenn es Tieren schaden kann oder viele Daten betrifft (zu früher Besatz, Stand zurückholen). Sonst gilt Rückgängig.
- **Neue Version:** dunkle Pille oben mit „Jetzt laden“, nie automatisch neu laden.
- **Kachel:** Gerät mit Zustand, zwei nebeneinander.
- **Fenster:** jede Eingabe öffnet ein Fenster mit „Abbrechen“, Titel und „Sichern“.
- **Menü:** Auswahl am angetippten Element, mit Symbol und Haken bei der aktuellen Wahl.
- **Meldung:** dunkle Pille unten, einzige dunkle Fläche der App.

## 3D-Becken

Heller, bläulich-grauer Hintergrund mit Verlauf und weichem Schatten statt Boden. Geplantes ist durchscheinend, Eingesetztes voll sichtbar. Das Licht im Modell folgt den eingestellten LED-Zeiten.

**Ein Baukasten für alles.** Jede Form entsteht aus denselben Bausteinen (Blatt, Rohr, Brocken, Rumpf, Flosse) und demselben Material. Neue Formen nur daraus bauen, keine fertigen Modelle einfügen.

- **Stil:** natürliche Umrisse, leicht vereinfacht, matt. Keine Fotos als Oberfläche.
- **Farbe:** Man wählt eine Farbe, der Rest leitet sich ab. Pflanzen unten dunkel, Spitzen heller. Tiere mit dunklem Rücken und hellem Bauch. Steine und Holz unten dunkler.
- **Augen:** heller Ring, dunkle Pupille, kleiner Lichtpunkt, bei allen Fischen gleich.
- **Bewegung:** ruhig. Pflanzen wiegen in der Strömung, Bodentiere machen Pausen, Fische weichen Steinen aus. Bei „Bewegung reduzieren“ steht alles still.
- **Wasser:** nach unten und hinten bläulicher, Lichtflecken und Strahlen nur bei eingeschaltetem Licht.
- **Grenzen:** Nichts ragt durch Glas, Boden oder Wasseroberfläche.
- **Neutral benennen:** Formen heißen nach ihrer Gestalt („Schwarmfisch“), nicht nach einer Art, damit jede Art hineinpasst.

| Kategorie | Formen |
|---|---|
| Bodengrund | Sand, Kies, Soil |
| Steine | Lavastein, Kantiger Fels, Schiefer, Kiesel, Höhle |
| Wurzeln | Verzweigt, Fingerwurzel, Moorwurzel, Bogen |
| Pflanzen | Stängelpflanze, Rosette, Langes Gras, Anubias, Farn, Moos, Bodendecker, Schwimmpflanze |
| Fische | Schwarmfisch, Schleierflosse, Hochrückig, Barsch, Bodenfisch |
| Garnelen und Schnecken | Garnele, Gestreifte Garnele, Schnecke |

## Status

- Pflanzen, Steine, Sand, Technik, Tiere: geplant, besorgt, im Becken
- Flüssigkeiten, Tests, Zubehör: geplant, vorhanden
- Becken: geplant, besorgt, aufgestellt
- Bodengrund: Menge in kg, sonst Stückzahl. Der Preis ist immer der Gesamtpreis.

## Gemeinsame Regeln (App, Alexa, Push, Widget)

- **Erinnerungen** starten mit dem Einfülldatum. Was noch nie erledigt wurde, zählt ab diesem Tag.
- **Fast leer** heißt unter 20 %. Eine abgelaufene Packung zählt nicht als Reserve.
- **Einkaufsliste** ist alles Geplante, dazu Mittel und Tests, die fast leer oder abgelaufen sind und keinen Ersatz haben. Pro Mittel oder Test ein Eintrag. Beim Nachkauf verschwindet eine abgelaufene Packung.
- **Geplantes** wird nie verbraucht oder für die Pflege vorgeschlagen.
- **Eingefahren** heißt mindestens 3 Wochen und Nitrit zweimal hintereinander bei 0.
- **Pflege** wird nur unter Pflege eingetragen, nicht als Notiz, sonst läuft die Erinnerung weiter.
