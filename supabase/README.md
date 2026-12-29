# Dienste und Datenbank

- `functions/`: Alexa, Push und Widget. `becken.ts` ist in allen drei Ordnern dieselbe Datei; wer sie ändert, kopiert sie in alle drei und passt den gleichen Teil in `index.html` an.
- `migrations/`: `bestand` beschreibt, was live schon da ist, und ist nur für leere Projekte. `meta_aendern` ist neu.
- Prüfen: `node --experimental-strip-types supabase/tests/beispiele.mjs` und `supabase/tests/mehrere.mjs`

## Reihenfolge beim Livegang

1. `meta_aendern` in der Datenbank anlegen
2. alexa, push-faellig, widget veröffentlichen
3. App veröffentlichen (merge nach `main`)

Fehlt `meta.becken`, rechnet alles wie bisher.

## Neue Felder in `meta`

`becken: {v, name, stand: geplant|neu|laeuft, start, aufgaben: {kürzel: {l, iv, an, ab, eig}}, grenzen: {wert: {ok, wa} | null}}`

- Sind Aufgaben eingetragen, gelten nur diese. `iv` in `meta` geht beim Rhythmus vor.
- `start`: ab wann nie Erledigtes zählt, für Becken, die schon länger laufen.
- Ist `becken` da, aber `vol` nicht, wird keine Dosis vorgeschlagen.
- `ab` bei einer Aufgabe: Tag, an dem sie dazukam. Nie Erledigtes zählt frühestens ab dann. `eig`: Zahl kommt von Hand, neue Vorschläge ersetzen sie nicht.
- Nur für die App: `mass {b, t, h}` in cm, `look`, `pflanzen`, `boden`, `co2`, `garnelen`, `ohneFilter`. Die Filterart steht als `art` beim Filter im Inventar.

## Mehrere Becken

Keine neue Tabelle, damit Sicherung, Zurückholen und Backup-Datei ohne Änderung alles enthalten.

- Das erste Becken steht wie bisher direkt in `meta`, seine Einträge haben keine Kennung.
- Weitere Becken: Felder in `meta` heißen `kennung:becken`, `kennung:vol`, `kennung:later` und so weiter. Es gibt das Becken, solange `kennung:becken` ein Objekt ist. Einträge in `items`, `werte`, `pflege`, `log` tragen `bk: kennung`.
- Für alle Becken gemeinsam: `pushHour`, `leitung` und alles im Inventar mit `cat: zubehoer` (Mittel, Tests, Zubehör).
- Einträge mit unbekannter Kennung zeigt das erste Becken, damit nichts unsichtbar wird. Das erste Becken lässt sich nicht löschen.
- Alexa (`mehrere.ts`) trägt nichts ein, solange unklar ist, welches Becken gemeint ist. Der Widget-Dienst nennt nur „Becken 2“, nie den Namen.
- Livegang: zuerst die drei Dienste, dann die App. Vorher keine weiteren Becken anlegen, alte Dienste würden sie mischen.
