// Mehrere Becken für Alexa: jede Aktion läuft nur gegen das gemeinte Becken. Mit einem Becken bleibt alles wie bisher
import { bkFeld, bkListe, bkMeta, bkName, bkPasst } from "./becken.ts";
import { CATS, context, einkaufText, inventarZeile, type Change, type DB, type Rec } from "./core.ts";
import { applyAlle, leitungText } from "./leitung.ts";

const ARTEN = ["items", "werte", "pflege", "log"] as const;
export function sicht(db: DB, id: string): DB {
  const ids = bkListe(db.meta), o: DB = { items: {}, werte: {}, pflege: {}, log: {}, meta: bkMeta(db.meta, id) };
  for (const t of ARTEN) for (const [k, d] of Object.entries(db[t])) if (bkPasst(d, id, ids)) o[t][k] = d;
  return o;
}

export function stand(db: DB, today: string) {
  const ids = bkListe(db.meta);
  if (ids.length < 2) return context(db, today) + leitungText(db);
  const je = ids.map((id, n) => [n + 1, bkName(db.meta, id), sicht(db, id)] as [number, string, DB]);
  const wd = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", weekday: "long" }).format(new Date(today + "T12:00:00Z"));
  const nr = (i: Rec) => ids.includes(i.bk) ? ids.indexOf(i.bk) : 0;
  return `Heute: ${wd}, ${today}. Benachrichtigung täglich um ${db.meta.pushHour ?? 18} Uhr.

ES GIBT MEHRERE BECKEN: ${je.map(([n, l]) => `${n} = ${l}`).join(", ")}
- Schreib bei pflege, pflege_ueberspringen, pflege_morgen, messung, tagebuch, einstellung und item_neu immer becken mit der Nummer in args, zum Beispiel {"type": "duengen", "becken": 2}. Das gilt auch für pending_actions.
- Ist nicht klar, welches Becken gemeint ist, frag kurz danach und trag noch nichts ein. Sagt Luca „beide“ oder „alle“, leg je Becken eine Aktion an.
- Nenn in der Antwort das Becken beim Namen. Bei „Was steht an?“ geh alle Becken durch.
- Flüssigkeiten, Tests und Zubehör sind ein gemeinsamer Vorrat für alle Becken und brauchen kein becken.

VORRAT FÜR ALLE BECKEN (id | Name | Kategorie/Art | Status | Details):
${Object.entries(db.items).filter(([, i]) => !i.weg && i.cat === "zubehoer").map(([id, i]) => inventarZeile(db, id, i, je.map(([n, , x]) => [" Becken " + n, x]))).join("\n") || "leer"}

EINKAUFSLISTE ALLER BECKEN (id | Name | Grund | Preis gesamt):
${einkaufText(db, today, (i) => i.cat === "zubehoer" ? "" : " | für Becken " + (nr(i) + 1))}
${je.map(([n, l, x]) => `\n===== BECKEN ${n}: ${l} =====\n${context(x, today, true)}`).join("\n")}${leitungText(db)}`;
}

// Kennung des gemeinten Beckens, null heißt unklar
function welches(db: DB, a: Rec, ids: string[]): string | null {
  const g: Rec = a.args || {}, op = String(a.op || "");
  const von = (d: Rec | undefined) => (d && ids.includes(d.bk) ? d.bk : "");
  if (op === "pflege_loeschen") return von(db.pflege[g.id]);
  if (op === "messung_loeschen") return von(db.werte[g.id]);
  if (op !== "item_neu" && (op.startsWith("item_") || ["gekauft", "neue_packung", "nachfuellen", "aufgebraucht"].includes(op))) return von(db.items[g.id]);
  if (op === "item_neu") { const v = db.items[g.template], cat = CATS[g.cat] ? g.cat : v ? v.cat : "zubehoer"; if (cat === "zubehoer") return ""; }
  if (op === "messung" && g.wasser === "leitung") return "";
  if (op === "einstellung" && Object.keys(g).every((k) => k === "pushHour" || k === "becken")) return "";
  const w = String(g.becken ?? "").trim().toLowerCase();
  if (/^\d+$/.test(w)) return ids[+w - 1] ?? null;
  const treffer = w ? ids.filter((id) => bkName(db.meta, id).toLowerCase() === w) : [];
  return treffer.length === 1 ? treffer[0] : null;
}

// Fehlt bei einer Aktion das Becken, wird gar nichts eingetragen, sondern nachgefragt
export function rueckfrage(db: DB, acts: Rec[]): string {
  const ids = bkListe(db.meta);
  if (ids.length < 2 || !acts.some((a) => a.op !== "undo" && welches(db, a, ids) === null)) return "";
  const n = ids.map((id) => bkName(db.meta, id));
  return `Für welches Becken meinst du das: ${n.slice(0, -1).join(", ")} oder ${n[n.length - 1]}?`;
}

export function applyBecken(db: DB, acts: Rec[], today: string) {
  const ids = bkListe(db.meta);
  if (ids.length < 2) return applyAlle(db, acts, today);
  const out = { changes: [] as Change[], said: [] as string[], errors: [] as string[] };
  for (const a of acts) {
    const id = welches(db, a, ids);
    if (id === null) { out.errors.push(`${a.op}: Becken unklar`); continue; }
    const r = applyAlle(sicht(db, id), [a], today);
    out.said.push(...r.said); out.errors.push(...r.errors);
    for (const c of r.changes) {
      if (c.t === "meta") {
        const prev = { ...db.meta }, next = { ...db.meta }, alt = c.prev || {}, neu = c.next || {};
        for (const k of new Set([...Object.keys(alt), ...Object.keys(neu)])) if (JSON.stringify(alt[k]) !== JSON.stringify(neu[k])) next[bkFeld(id, k)] = neu[k] ?? null;
        db.meta = next;
        out.changes.push({ t: "meta", id: "meta", prev, next });
        continue;
      }
      let next = c.next;
      if (next) { const { bk: _b, ...o } = next; next = id && !(c.t === "items" && o.cat === "zubehoer") ? { ...o, bk: id } : o; db[c.t][c.id] = next; } else delete db[c.t][c.id];
      out.changes.push({ ...c, next });
    }
  }
  return out;
}
