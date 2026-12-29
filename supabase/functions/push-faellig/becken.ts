// AquaPlug: gemeinsame Regeln für Aufgaben, Termine, Füllmenge und Grenzwerte.
// Dieselbe Datei liegt bei alexa, push-faellig und widget, die App hat dieselben Regeln in index.html. Der Test prüft beides.
// Fehlt meta.becken, gilt alles wie vor dem Einrichten.
type R = Record<string, any>;
// ab: Tag, an dem die Aufgabe dazukam. Nie Erledigtes zählt frühestens ab dann
export type Aufgabe = { l: string; iv: number; ab?: string };
export const STANDARD: Record<string, Aufgabe> = {
  wasserwechsel: { l: "Wasserwechsel", iv: 7 }, duengen: { l: "Düngen", iv: 7 }, messen: { l: "Wasserwerte messen", iv: 7 },
  scheiben: { l: "Scheiben putzen", iv: 7 }, schneiden: { l: "Pflanzen schneiden", iv: 14 }, mulm: { l: "Mulm absaugen", iv: 14 }, filter: { l: "Filter reinigen", iv: 30 },
};
const obj = (v: unknown): R => (v && typeof v === "object" && !Array.isArray(v) ? v as R : {});
const eigen = (o: R, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const tag = (s: unknown): string | null => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
const tage = (v: unknown) => (v === undefined || v === null || v === "" || !isFinite(+v) ? null : Math.max(0, Math.min(3650, Math.round(+v))));
const pd = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const dayDiff = (a: string, b: string) => Math.round((pd(b) - pd(a)) / 864e5);

// Alle bekannten Aufgaben, auch abgeschaltete, damit alte Einträge ihren Namen behalten. „sonst“ gehört nicht dazu, es hat keinen Termin
export function aufgaben(meta: R): Record<string, Aufgabe> {
  const b = obj(meta.becken).aufgaben, out: Record<string, Aufgabe> = {}, iv = obj(meta.iv), da = obj(b), eingerichtet = Object.keys(da).length > 0;
  for (const [k, s] of Object.entries(STANDARD)) out[k] = { l: s.l, iv: eingerichtet ? 0 : s.iv };
  for (const [k, v] of Object.entries(da)) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(k) || k === "sonst" || !v || typeof v !== "object") continue;
    const s = eigen(STANDARD, k) ? STANDARD[k] : null;
    out[k] = { l: String(v.l || s?.l || "Aufgabe").replace(/\s+/g, " ").trim().slice(0, 60), iv: v.an === false ? 0 : tage(v.iv) ?? s?.iv ?? 0, ...(tag(v.ab) && { ab: v.ab }) };
  }
  // Der in der App oder über Alexa geänderte Rhythmus geht vor, schaltet aber nichts ein, was beim Becken aus ist
  for (const k of Object.keys(out)) { const n = eigen(iv, k) ? tage(iv[k]) : null; if (n !== null && !(eingerichtet && (!eigen(da, k) || da[k]?.an === false))) out[k].iv = n; }
  return out;
}

// Ab wann nie Erledigtes zählt: Einfülldatum, bei schon laufenden Becken der spätere Tag des Einrichtens
export function beginn(meta: R): string | null {
  return [tag(meta.einfahrStart), tag(obj(meta.becken).start)].filter(Boolean).sort().pop() || null;
}

export function faellig(meta: R, pflege: R[], werte: R[], today: string) {
  const start = beginn(meta), ein = tag(meta.einfahrStart);
  if (!start) return [];
  return Object.entries(aufgaben(meta)).filter(([, a]) => a.iv > 0).map(([k, { l, iv, ab: neu }]) => {
    let ds = pflege.filter((p) => p.type === k && !p.skip).map((p) => p.date);
    if (k === "messen") ds = ds.concat(werte.map((w) => w.date));
    const last: string | null = ds.filter(Boolean).sort().pop() || null;
    // Übersprungene zählen für den Termin, aber nicht als erledigt
    const sk = pflege.filter((p) => p.type === k && p.skip && (!last || p.date > last));
    const ab = sk.map((p) => p.ab || p.date).concat(last || [], last ? ein || [] : neu && neu > start ? neu : start).sort().pop();
    let left = iv - dayDiff(ab, today);
    const sp = tag(eigen(obj(meta.later), k) ? meta.later[k] : null);
    if (sp && sp > today) left = Math.max(left, dayDiff(today, sp));
    return { k, l, last, iv, left, sk: sk.length };
  }).sort((a, b) => a.left - b.left);
}

// Füllmenge in Litern. Ist ein Becken eingerichtet, aber keine Menge bekannt, gibt es keine: dann darf keine Dosis berechnet werden
export const liter = (meta: R): number | null => (+meta.vol > 0 ? +meta.vol : meta.becken ? null : 65);
export const laeuft = (meta: R) => obj(meta.becken).stand === "laeuft";

// Eigene Grenzwerte: {ok, wa} je Wert, null heißt bewusst ohne, undefined heißt wie bisher
export function grenze(meta: R, k: string): { ok: number[]; wa: number[] } | null | undefined {
  const g = obj(obj(meta.becken).grenzen);
  if (!eigen(g, k)) return undefined;
  if (g[k] === null) return null;
  const paar = (x: unknown) => Array.isArray(x) && x.length === 2 && x.every((n) => typeof n === "number" && isFinite(n)) && x[0] <= x[1];
  return paar(g[k]?.ok) && paar(g[k]?.wa) ? { ok: g[k].ok, wa: g[k].wa } : undefined;
}

// Mehrere Becken: Angaben weiterer Becken stehen in meta als „kennung:feld“, ihre Einträge tragen die Kennung in bk.
// Ohne Kennung ist es das erste Becken. Vorräte (Zubehör) und die Angaben in KONTO gelten für alle
const KONTO = ["pushHour", "leitung"];
export const bkListe = (m: R): string[] => [""].concat(Object.keys(m).filter((k) => /^[a-z0-9]{6,24}:becken$/.test(k) && m[k] && typeof m[k] === "object").map((k) => k.slice(0, -7)).sort());
export function bkMeta(m: R, id: string): R {
  const o: R = {};
  for (const [k, v] of Object.entries(m)) {
    const i = k.indexOf(":");
    if (i < 0) { if (!id || KONTO.includes(k)) o[k] = v; } else if (id && k.slice(0, i) === id) o[k.slice(i + 1)] = v;
  }
  return o;
}
export const bkFeld = (id: string, k: string) => (!id || KONTO.includes(k) ? k : id + ":" + k);
export const bkPasst = (d: R, id: string, ids: string[]) => d.cat === "zubehoer" || (ids.includes(d.bk) ? d.bk : "") === id;
export const bkName = (m: R, id: string) => String(obj(m[bkFeld(id, "becken")]).name || "").trim() || (id ? "Becken " + (bkListe(m).indexOf(id) + 1) : "Mein Becken");
