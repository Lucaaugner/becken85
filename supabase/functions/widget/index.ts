// AquaPlug Widget: öffentliche Lese-Adresse ohne Anmeldung.
// Gibt NUR Aufgaben mit Fälligkeit, die letzten Wasserwerte und die Lichtzeiten aus. Kein Name, keine Preise, Notizen, Fotos oder Kennungen.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { berlinDay, dueList, offenerName, offenesKuerzel, PARAMS, type DB, type Rec } from "./core.ts";
import { bkListe, bkMeta, bkPasst, grenze } from "./becken.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const addDay = (s: string, n: number) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const head = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" };

export function auszug(db: DB, today: string) {
  const aufgaben = dueList(db, today).map((d, n) => ({ k: offenesKuerzel(d.k, n), l: offenerName(d.k, d.l), am: d.left <= -1000 ? null : addDay(today, d.left) }));
  const ws = Object.values(db.werte).filter((w) => w.date).sort((a, b) => (a.date === b.date ? (b.created || 0) - (a.created || 0) : a.date < b.date ? 1 : -1));
  const werte: Rec[] = [];
  for (const k of Object.keys(PARAMS)) {
    const w = ws.find((x) => x[k] !== "" && x[k] != null && isFinite(+x[k]));
    // ok nur bei eigenen Grenzwerten des Beckens, null heißt ohne Bewertung
    const g = grenze(db.meta, k);
    if (w) werte.push({ k, v: +w[k], am: w.date, ...(g === undefined ? {} : { ok: g && g.ok }) });
  }
  const led = Object.values(db.items).find((i) => !i.weg && i.cat === "technik" && i.form === "licht" && +i.status === 2);
  const zeit = (s: unknown) => (typeof s === "string" && /^\d{2}:\d{2}$/.test(s) ? s : null);
  return { aufgaben, werte, licht: led && zeit(led.on) && zeit(led.off) ? { an: zeit(led.on), aus: zeit(led.off) } : null };
}

// Mehrere Becken: Aufgaben aller Becken mit „Becken 2:“ davor, weil Namen privat bleiben. Werte und Licht zeigen das erste Becken
export function alleBecken(db: DB, today: string) {
  const ids = bkListe(db.meta);
  if (ids.length < 2) return auszug(db, today);
  const teil = (o: Record<string, Rec>, id: string) => Object.fromEntries(Object.entries(o).filter(([, d]) => bkPasst(d, id, ids)));
  const je = ids.map((id) => auszug({ items: teil(db.items, id), werte: teil(db.werte, id), pflege: teil(db.pflege, id), log: {}, meta: bkMeta(db.meta, id) }, today));
  const aufgaben = je.flatMap((x, n) => x.aufgaben.map((a) => ({ ...a, k: n ? a.k + "_" + (n + 1) : a.k, l: `Becken ${n + 1}: ${a.l}` }))).sort((a, b) => ((a.am || "") < (b.am || "") ? -1 : (a.am || "") > (b.am || "") ? 1 : 0));
  return { ...je[0], aufgaben };
}

Deno.serve(async (req) => {
  if (req.method !== "GET") return new Response("{}", { status: 405, headers: head });
  try {
    const { data: m, error } = await sb.from("meta").select("owner,data").limit(1).maybeSingle();
    if (error) throw error;
    const db: DB = { items: {}, werte: {}, pflege: {}, log: {}, meta: m?.data || {} };
    if (m) {
      for (const t of ["items", "werte", "pflege"] as const) {
        const { data, error: e } = await sb.from(t).select("id,data").eq("owner", m.owner);
        if (e) throw e;
        for (const r of data || []) db[t][r.id] = r.data;
      }
    }
    return new Response(JSON.stringify(alleBecken(db, berlinDay())), { headers: head });
  } catch (e) {
    console.error(e);
    return new Response("{}", { status: 500, headers: head });
  }
});
