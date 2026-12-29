import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { aufgaben, bkListe, bkMeta, bkName, bkPasst, faellig } from "./becken.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-key",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

const berlinDay = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const berlinHour = () => +(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date()).find((p) => p.type === "hour")?.value ?? "-1");
const pd = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
const dayDiff = (a: string, b: string) => Math.round((pd(b) - pd(a)) / 864e5);
const num = (v: number) => (Math.round(v * 10) / 10).toLocaleString("de-DE");

let VAPID: { pub: string; priv: string; cron: string } | null = null;
async function keys() {
  if (VAPID) return VAPID;
  let { data, error } = await sb.from("push_keys").select("*").eq("id", 1).single();
  if (error) throw error;
  if (!data.public_key) {
    const k = webpush.generateVAPIDKeys();
    await sb.from("push_keys").update({ public_key: k.publicKey, private_key: k.privateKey }).eq("id", 1).is("public_key", null);
    ({ data } = await sb.from("push_keys").select("*").eq("id", 1).single());
  }
  VAPID = { pub: data.public_key, priv: data.private_key, cron: data.cron_key };
  webpush.setVapidDetails("https://lucaaugner.github.io/becken85/", VAPID.pub, VAPID.priv);
  return VAPID;
}

async function rows(table: string, owner: string) {
  const { data, error } = await sb.from(table).select("data").eq("owner", owner);
  if (error) throw error;
  return (data || []).map((r: { data: Record<string, unknown> }) => r.data || {});
}

// gleiche Logik wie in der App
async function summary(owner: string) {
  const [metaRows, pflege, werte, items] = await Promise.all([rows("meta", owner), rows("pflege", owner), rows("werte", owner), rows("items", owner)]);
  return alleBecken(metaRows[0] || {}, pflege, werte, items, berlinDay());
}

const nachricht = (tasks: number, all: string[]) => all.length ? { title: tasks ? `AquaPlug: ${tasks} ${tasks === 1 ? "Aufgabe" : "Aufgaben"} fällig` : "AquaPlug: Vorräte prüfen", body: all.join(" · ") } : null;

// Bei mehreren Becken steht der Name vor den Aufgaben, die gemeinsamen Vorräte kommen einmal am Schluss
export function alleBecken(meta: any, pflege: any[], werte: any[], items: any[], today: string) {
  const ids = bkListe(meta);
  if (ids.length < 2) return zusammen(meta, pflege, werte, items, today);
  let tasks = 0;
  const all: string[] = [];
  for (const id of ids) {
    const t = teile(bkMeta(meta, id), pflege.filter((p) => bkPasst(p, id, ids)), werte.filter((w) => bkPasst(w, id, ids)), [], today);
    tasks += t.lines.length;
    if (t.lines.length) all.push(`${bkName(meta, id).replace(/ · /g, " ")}: ${t.lines.join(", ")}`);
  }
  return nachricht(tasks, all.concat(teile({}, [], [], items, today).extra));
}
export function zusammen(meta: any, pflege: any[], werte: any[], items: any[], today: string) {
  const { lines, extra } = teile(meta, pflege, werte, items, today);
  return nachricht(lines.length, lines.concat(extra));
}

function teile(meta: any, pflege: any[], werte: any[], items: any[], today: string) {
  // Reihenfolge wie in der Aufgabenliste. Aufgabennamen sind frei wählbar, das Trennzeichen der Nachricht darf nicht darin vorkommen
  const folge = Object.keys(aufgaben(meta));
  const lines = faellig(meta, pflege, werte, today).filter((d) => d.left <= 0).sort((a, b) => folge.indexOf(a.k) - folge.indexOf(b.k)).map(({ l, left }) => `${l.replace(/ · /g, " ")} (${left === 0 ? "heute" : `${-left} ${left === -1 ? "Tag" : "Tage"} überfällig`})`);
  const extra: string[] = [];
  const da = items.filter((i) => !i.weg), rest = (i: any) => i.rest === "" || i.rest == null ? +i.vol : +i.rest;
  const abgelaufen = (i: any) => !!i.exp && /^\d{4}-\d{2}-\d{2}$/.test(i.exp) && dayDiff(today, i.exp) < 0;
  const grp = (i: any) => i.form === "test" ? "t|" + (i.param || i.name) : "l|" + (i.name || "").trim().toLowerCase();
  // Eine abgelaufene Packung zählt nicht als Reserve
  const reserve = (i: any) => da.some((x) => x !== i && x.cat === "zubehoer" && +x.status >= 1 && +x.vol > 0 && grp(x) === grp(i) && rest(x) / +x.vol >= 0.2 && !abgelaufen(x));
  for (const i of da) {
    if (i.cat !== "zubehoer" || !(+i.status >= 1) || !(+i.vol > 0)) continue;
    const r = rest(i);
    const unit = i.form === "test" ? (r === 1 ? "Test" : "Tests") : "ml";
    if (r / +i.vol < 0.2 && !reserve(i)) extra.push(r > 0 ? `${i.name} fast leer (${num(r)} ${unit})` : `${i.name} leer`);
    if (abgelaufen(i)) extra.push(`${i.name} abgelaufen`);
  }
  return { lines, extra };
}

async function sendTo(owner: string, msg: { title: string; body: string }) {
  const { data } = await sb.from("push_subs").select("endpoint,sub").eq("owner", owner);
  let sent = 0;
  for (const s of data || []) {
    try {
      await webpush.sendNotification(s.sub, JSON.stringify({ ...msg, url: "https://lucaaugner.github.io/becken85/" }), { TTL: 6 * 3600 });
      sent++;
    } catch (e: any) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) await sb.from("push_subs").delete().eq("owner", owner).eq("endpoint", s.endpoint);
      else console.error("push", e?.statusCode, e?.body || e?.message);
    }
  }
  return sent;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const k = await keys();
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const action = body.action || "key";
    if (action === "key") return json({ publicKey: k.pub });

    if (action === "cron") {
      if (req.headers.get("x-cron-key") !== k.cron) return json({ error: "forbidden" }, 403);
      const hour = berlinHour();
      const { data: subs } = await sb.from("push_subs").select("owner");
      const owners = [...new Set((subs || []).map((s: any) => s.owner))];
      const out: Record<string, unknown> = {};
      for (const o of owners) {
        const m: any = (await rows("meta", o))[0] || {};
        const want = m.pushHour === undefined || m.pushHour === null || m.pushHour === "" ? 18 : +m.pushHour;
        if (want !== hour && !body.force) { out[o] = "nicht jetzt"; continue; }
        const msg = await summary(o);
        out[o] = msg ? await sendTo(o, msg) : "nichts fällig";
      }
      return json({ hour, out });
    }

    if (action === "preview") {
      if (req.headers.get("x-cron-key") !== k.cron) return json({ error: "forbidden" }, 403);
      const { data: ms } = await sb.from("meta").select("owner");
      const out: Record<string, unknown> = {};
      for (const m of ms || []) out[m.owner] = await summary(m.owner);
      return json({ hour: berlinHour(), day: berlinDay(), out });
    }

    if (action === "test") {
      const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u, error } = await sb.auth.getUser(token);
      if (error || !u?.user) return json({ error: "Nicht angemeldet" }, 401);
      const msg = await summary(u.user.id);
      const sent = await sendTo(u.user.id, msg
        ? { title: "Test · " + msg.title, body: msg.body }
        : { title: "AquaPlug: Test", body: "Benachrichtigungen funktionieren. Gerade ist nichts fällig." });
      return json({ sent });
    }
    return json({ error: "unbekannt" }, 400);
  } catch (e: any) {
    console.error(e);
    return json({ error: e?.message || String(e) }, 500);
  }
});
