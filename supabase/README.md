# Dienste und Datenbank

- `functions/`: Alexa, Push und Widget. `becken.ts` ist in allen drei Ordnern dieselbe Datei; wer sie ändert, kopiert sie in alle drei und passt den gleichen Teil in `index.html` an.
- `migrations/`: `bestand` beschreibt, was live schon da ist, und ist nur für leere Projekte. `meta_aendern` ist neu.
- Prüfen: `node --experimental-strip-types supabase/tests/beispiele.mjs`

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
