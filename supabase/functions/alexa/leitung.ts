// Leitungswasser für Alexa: liegt in meta.leitung (wie in der App) und zählt nie als Beckenmessung
import { apply, PARAMS, type Change, type DB, type Rec } from "./core.ts";

const LPAR = Object.keys(PARAMS).filter((k) => k !== "temp");
const da = (v: unknown) => v !== "" && v !== null && v !== undefined;

export function leitungText(db: DB) {
  const ls = Object.entries((db.meta.leitung || {}) as Record<string, Rec>).sort((a, b) => (a[1].date === b[1].date ? (b[1].created || 0) - (a[1].created || 0) : a[1].date < b[1].date ? 1 : -1)).slice(0, 4);
  const wert = (w: Rec, k: string) => `${PARAMS[k]} ${(w.kl || []).includes(k) ? "unter " : ""}${w[k]}`;
  return "\n\nLEITUNGSWASSER, nicht das Becken (id | Datum | Quelle | Werte):\n" +
    (ls.length ? ls.map(([id, w]) => `${id} | ${w.date} | ${w.quelle === "evf" ? "Analyse der EVF" : "selbst gemessen"} | ${LPAR.filter((k) => da(w[k])).map((k) => wert(w, k)).join(", ")}`).join("\n") : "keine");
}

// Wie apply aus core.ts, leitet Leitungswasser aber nach meta.leitung um. Tests werden normal abgezogen und zurückgebucht.
export function applyAlle(db: DB, acts: Rec[], today: string) {
  const out = { changes: [] as Change[], said: [] as string[], errors: [] as string[] };
  for (const a of acts) {
    const g: Rec = a.args || {}, alt: Record<string, Rec> = db.meta.leitung || {};
    const neu = a.op === "messung" && g.wasser === "leitung", weg = a.op === "messung_loeschen" && !!alt[g.id];
    if (weg) db.werte[g.id] = alt[g.id];
    const r = apply(db, [neu ? { op: "messung", args: { ...g, temp: null } } : a], today);
    out.said.push(...r.said); out.errors.push(...r.errors);
    if (!neu && !weg) { out.changes.push(...r.changes); continue; }
    const c = r.changes.find((x) => x.t === "werte");
    if (weg) delete db.werte[g.id];
    if (!c) continue;
    delete db.werte[c.id];
    const leitung = { ...alt };
    if (c.next) leitung[c.id] = { ...c.next, quelle: "selbst" }; else delete leitung[c.id];
    const prev = { ...db.meta }, next = { ...db.meta, leitung };
    db.meta = next;
    out.changes.push(...r.changes.filter((x) => x !== c), { t: "meta", id: "meta", prev, next });
  }
  return out;
}
