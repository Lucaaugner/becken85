// AquaPlug Alexa: reine Logik (gleiche Regeln wie die App), ohne Netzwerk
import { aufgaben, faellig, grenze, laeuft, liter } from "./becken.ts";
export type Rec = Record<string, any>;
export type DB = { items: Record<string, Rec>; werte: Record<string, Rec>; pflege: Record<string, Rec>; log: Record<string, Rec>; meta: Rec };
export type Change = { t: "items" | "werte" | "pflege" | "log" | "meta"; id: string; prev: Rec | null; next: Rec | null };

export const CATS: Record<string, { l: string; col: string; forms: Record<string, string> | null }> = {
  becken: { l: "Becken", col: "#7d8f95", forms: null },
  technik: { l: "Technik", col: "#5d6b70", forms: { filter: "Filter", licht: "Beleuchtung", heizer: "Heizer", sonst: "Sonstiges" } },
  boden: { l: "Bodengrund", col: "#e8dcc0", forms: { sand: "Sand", kies: "Kies", soil: "Soil" } },
  stein: { l: "Steine", col: "#4a3d3a", forms: { lava: "Lavastein", kantig: "Kantiger Fels", schicht: "Schiefer", rund: "Kiesel", hoehle: "Höhle" } },
  wurzel: { l: "Wurzeln", col: "#7a5638", forms: { ast: "Verzweigt", finger: "Fingerwurzel", moor: "Moorwurzel", bogen: "Bogen" } },
  pflanze: { l: "Pflanzen", col: "#4f9e3a", forms: { stengel: "Stängelpflanze", busch: "Rosette", gras: "Langes Gras", anubias: "Anubias", farn: "Farn", moos: "Moos", teppich: "Bodendecker", schwimm: "Schwimmpflanze" } },
  fisch: { l: "Fische", col: "#ff4a1c", forms: { schwarm: "Schwarmfisch", schleier: "Schleierflosse", hoch: "Hochrückig", barsch: "Barsch", boden: "Bodenfisch" } },
  garnele: { l: "Garnelen und Schnecken", col: "#2f6bff", forms: { garnele: "Garnele", bunt: "Gestreifte Garnele", schnecke: "Schnecke" } },
  zubehoer: { l: "Zubehör & Pflege", col: "#9aa7ab", forms: { fluessig: "Flüssigkeit", test: "Wassertest", sonst: "Sonstiges" } },
};
export const TASKS: Record<string, { l: string; iv: number; prod?: boolean; rx?: RegExp }> = {
  wasserwechsel: { l: "Wasserwechsel", iv: 7, prod: true, rx: /aufbereit|biotopol|conditioner|safe|toxivec/i },
  duengen: { l: "Düngen", iv: 7, prod: true, rx: /d[üu]ng|nutri|tropica|ferti|flora/i },
  messen: { l: "Wasserwerte messen", iv: 7 },
  scheiben: { l: "Scheiben putzen", iv: 7 },
  schneiden: { l: "Pflanzen schneiden", iv: 14 },
  mulm: { l: "Mulm absaugen", iv: 14 },
  filter: { l: "Filter reinigen", iv: 30 },
  sonst: { l: "Sonstiges", iv: 0, prod: true },
};
// Passende Farbe je Form, gleich wie in der App
export const FCOL: Record<string, Record<string, string>> = {
  boden: { sand: "#e8dcc0", kies: "#b9a88c", soil: "#4a382c" },
  stein: { lava: "#4a3d3a", kantig: "#7f8a92", schicht: "#5f6a78", rund: "#b5a58c", hoehle: "#8b7d6e" },
  wurzel: { ast: "#7a5638", finger: "#8a6442", moor: "#5a3d29", bogen: "#74513a" },
  pflanze: { stengel: "#4f9e3a", busch: "#5aa83c", gras: "#6bb044", anubias: "#2f7d3b", farn: "#3f8f4a", moos: "#4c8a35", teppich: "#62b33f", schwimm: "#7abf4a" },
  fisch: { schwarm: "#ff4a1c", schleier: "#3d7bff", hoch: "#d9c9a0", barsch: "#e08a2a", boden: "#b08a5e" },
  garnele: { garnele: "#2f6bff", bunt: "#d8322a", schnecke: "#c98a3a" },
};
export const PARAMS: Record<string, string> = { no2: "Nitrit", no3: "Nitrat", ph: "pH", kh: "KH", gh: "GH", temp: "Temperatur", fe: "Eisen" };
const STL = ["geplant", "besorgt", "im Becken"];
// Flüssigkeiten, Tests und Zubehör kennen nur geplant (0) und vorhanden (1); alte Einträge mit 2 gelten als vorhanden
const stText = (i: Rec) => i.cat === "zubehoer" ? (+i.status ? "vorhanden" : "geplant") : i.cat === "becken" && +i.status === 2 ? "aufgestellt" : STL[+i.status || 0];
const stMax = (cat: string) => cat === "zubehoer" ? 1 : 2;
const offen = (i: Rec) => { const r = restOf(i); return r != null && r > 0 && r < +i.vol; };
// Reihenfolge bei gleichen Produkten: nicht leer, vorhanden, angebrochen, am wenigsten Rest
const zuerst = ([, a]: [string, Rec], [, b]: [string, Rec]) => (+((restOf(b) ?? 1) > 0) - +((restOf(a) ?? 1) > 0)) || (+(+b.status >= 1) - +(+a.status >= 1)) || (+offen(b) - +offen(a)) || ((restOf(a) ?? 0) - (restOf(b) ?? 0));
// Neueste zuerst, am selben Tag die zuletzt eingetragene
const neueste = (a: Rec, b: Rec) => a.date === b.date ? (b.created || 0) - (a.created || 0) : a.date < b.date ? 1 : -1;
// Pflege gehört nicht ins Tagebuch, sonst läuft die Erinnerung weiter
const LOGKINDS = ["Neuer Besatz", "Einrichtung", "Beobachtung"];

export const berlinDay = (d = new Date()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const isDate = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const pd = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
export const dayDiff = (a: string, b: string) => Math.round((pd(b) - pd(a)) / 864e5);
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const r1 = (v: number) => Math.round(v * 10) / 10;
const n = (v: unknown) => (v === "" || v === null || v === undefined || isNaN(+v!) ? null : +v!);

export const isLiq = (i: Rec) => i && i.cat === "zubehoer" && (i.form === "fluessig" || (!i.form && !/test|koffer|set/i.test(i.name || "")));
export const isReag = (i: Rec) => i && i.cat === "zubehoer" && i.form === "test" && !!i.param;
export const restOf = (i: Rec) => { if (!i || i.vol === "" || i.vol == null || !(+i.vol > 0)) return null; return i.rest === "" || i.rest == null ? +i.vol : +i.rest; };
export const doseFor = (i: Rec, liters: number | null) => (i && liters != null && +i.doseMl > 0 && +i.doseL > 0 ? Math.round(+i.doseMl / +i.doseL * liters * 2) / 2 : null);
const volL = (db: DB) => liter(db.meta);
const wwL = (db: DB) => { const v = volL(db); return v == null ? null : Math.round(v * 0.3); };
// Aufgaben mit Termin, je nach Becken auch eigene
const mitTermin = (db: DB, k: unknown): k is string => typeof k === "string" && Object.prototype.hasOwnProperty.call(aufgaben(db.meta), k);
const addDay = (s: string, n: number) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);

export const dueList = (db: DB, today: string) => faellig(db.meta, Object.values(db.pflege), Object.values(db.werte), today);

// Nur bei eingerichtetem Becken: eigene Aufgaben und Grenzwerte, sonst bleibt der Text wie bisher
function beckenText(db: DB) {
  if (!db.meta.becken) return "";
  const eigene = Object.entries(aufgaben(db.meta)).filter(([k]) => !TASKS[k]).map(([k, a]) => `${k} = ${a.l}`);
  const gr = Object.keys(PARAMS).map((k) => { const g = grenze(db.meta, k); return g === undefined ? "" : g ? `${PARAMS[k]} gut von ${g.ok[0]} bis ${g.ok[1]}, noch vertretbar von ${g.wa[0]} bis ${g.wa[1]}` : `${PARAMS[k]} nicht bewerten`; }).filter(Boolean);
  return (eigene.length ? "\nWEITERE AUFGABEN (type für pflege = Name): " + eigene.join("; ") : "") + (gr.length ? "\nGRENZWERTE FÜR DIESES BECKEN: " + gr.join("; ") : "");
}

// Kompakter Text-Stand für Claude
// Gründe gegen neue Tiere (gleiche Regeln wie in der App)
export function zuFrueh(db: DB, today: string): string[] {
  const g: string[] = [], ein = db.meta.einfahrStart, z = (v: unknown) => String(v).replace(".", ",");
  const v = Object.values(db.werte).filter((w) => w.no2 !== "" && w.no2 != null).sort((a, b) => (a.date === b.date ? (a.created || 0) - (b.created || 0) : a.date < b.date ? -1 : 1));
  const l = v[v.length - 1], p = v[v.length - 2];
  if (laeuft(db.meta)) { /* läuft schon länger, das Einfülldatum spielt keine Rolle */ }
  else if (!ein) g.push("Es ist noch kein Einfülldatum eingetragen.");
  else { const d = dayDiff(ein, today); if (d < 21) g.push(`Das Becken läuft erst ${d} ${d === 1 ? "Tag" : "Tage"}, üblich sind mindestens 3 Wochen.`); }
  if (!l) g.push("Nitrit wurde noch nie gemessen.");
  else if (+l.no2 > 0.05) g.push(`Nitrit lag zuletzt bei ${z(l.no2)} mg/l.`);
  else {
    const n = dayDiff(l.date, today);
    if (n > 7) g.push(`Die letzte Nitrit-Messung ist ${n} Tage her.`);
    if (!p || +p.no2 > 0.05) g.push("Nitrit war erst einmal bei 0.");
  }
  return g;
}

// Eine Zeile Inventar. Bei gemeinsamen Vorräten steht die Reichweite je Becken dabei
export function inventarZeile(db: DB, id: string, i: Rec, je: [string, DB][] = [["", db]]) {
  const d: string[] = [];
  if (i.cat === "boden") { if (+i.qty > 1) d.push(`${i.qty} kg`); }
  else if (+i.qty > 1 || ["fisch", "garnele"].includes(i.cat)) d.push(`${i.qty || 1} Stück`);
  if (i.price !== "" && i.price != null) d.push(`Preis gesamt ${i.price} €`);
  if (Array.isArray(i.buys) && i.buys.length) d.push(`${i.buys.length}× nachgekauft`);
  const r = restOf(i);
  if (r != null) d.push(`${isReag(i) ? "noch " + r1(r) + " von " + i.vol + " Messungen" : r1(r) + " von " + i.vol + " ml"}`);
  if (+i.doseMl > 0) {
    d.push(`Dosis ${i.doseMl} ml je ${i.doseL} l`);
    for (const [name, x] of je) {
      const ww = TASKS.wasserwechsel.rx!.test(i.name || ""), L = ww ? wwL(x) : volL(x), ds = doseFor(i, L);
      if (ds && r != null) d.push(`REICHWEITE${name}: ${ds} ml pro ${ww ? "Wasserwechsel mit " + L + " l" : "Dosis fürs ganze Becken (" + L + " l)"}, reicht noch für etwa ${Math.floor(r / ds)} Mal`);
    }
  }
  const pk = packs(db, i);
  if (pk.length > 1) d.push(pk[0][0] === id ? `wird zuerst verbraucht, zusammen ${vorrat(db, i)}` : "Reserve");
  if (i.param) d.push(`misst ${PARAMS[i.param] || i.param}`);
  if (i.exp) d.push(`haltbar bis ${i.exp}`);
  if (i.form === "licht") d.push(i.on && i.off ? `an ${i.on}–${i.off}` : "keine Zeiten");
  if (i.since) d.push(`seit ${i.since}`);
  if (i.src && i.src !== "neu") d.push(i.src === "uebernommen" ? "übernommen" : i.src);
  if (i.note) d.push(`Notiz: ${i.note}`);
  return `${id} | ${i.name} | ${i.cat}${i.form ? "/" + i.form : ""} | ${stText(i)} | ${d.join(", ")}`;
}

// teil: ein Becken von mehreren. Vorräte und Einkaufsliste stehen dann gesammelt in mehrere.ts
export function context(db: DB, today: string, teil = false) {
  const wd = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", weekday: "long" }).format(new Date(pd(today) + 12 * 3600e3));
  const L: string[] = [`${teil ? "" : `Heute: ${wd}, ${today}. `}${volL(db) == null ? "Füllmenge des Beckens unbekannt: nenne keine Dosis fürs ganze Becken, sondern bitte darum, die Liter zu sagen (einstellung mit vol)" : `Wasser im Becken netto: ${volL(db)} Liter`}. Wasser eingefüllt am: ${db.meta.einfahrStart || "noch nicht eingetragen"}.${teil ? "" : ` Benachrichtigung täglich um ${db.meta.pushHour ?? 18} Uhr.`}${beckenText(db)}`];
  L.push("\nINVENTAR (id | Name | Kategorie/Art | Status | Details):");
  for (const [id, i] of Object.entries(db.items)) {
    if (i.weg || (teil && i.cat === "zubehoer")) continue;
    L.push(inventarZeile(db, id, i));
  }
  if (!teil) L.push("\nEINKAUFSLISTE (id | Name | Grund | Preis gesamt):\n" + einkaufText(db, today));
  const due = dueList(db, today);
  L.push("\nFÄLLIGKEITEN (left = Tage bis fällig, negativ = überfällig):");
  L.push(due.length ? due.map((d) => `${d.k} (${d.l}): left ${d.left}, zuletzt erledigt ${d.last || "nie"}, alle ${d.iv} Tage${d.sk ? `, seitdem ${d.sk}× übersprungen` : ""}`).join("\n") : "Noch keine Erinnerungen (kein Wasser eingetragen).");
  const g = zuFrueh(db, today);
  L.push("\nBESATZ: " + (g.length ? "Noch zu früh für neue Tiere, weil: " + g.join(" ") : "Becken ist eingefahren, neue Tiere sind möglich."));
  const ws = Object.entries(db.werte).sort((a, b) => neueste(a[1], b[1])).slice(0, 4);
  L.push("\nLETZTE MESSUNGEN (id | Datum | Werte):");
  L.push(ws.length ? ws.map(([id, w]) => `${id} | ${w.date} | ` + Object.keys(PARAMS).filter((k) => w[k] !== "" && w[k] != null).map((k) => `${PARAMS[k]} ${w[k]}`).join(", ")).join("\n") : "keine");
  const ps = Object.entries(db.pflege).sort((a, b) => neueste(a[1], b[1])).slice(0, 8);
  L.push("\nLETZTE PFLEGE (id | Datum | Aufgabe | Details):");
  L.push(ps.length ? ps.map(([id, p]) => `${id} | ${p.date} | ${p.type}${p.skip ? " ÜBERSPRUNGEN" : ""} | ${p.liters ? p.liters + " l" : ""}${+p.ml > 0 ? " " + p.ml + " ml " + (db.items[p.item]?.name || "") : ""}${p.note ? " " + p.note : ""}`).join("\n") : "keine");
  return L.join("\n");
}

function setRec(db: DB, ch: Change[], t: Change["t"], id: string, next: Rec | null) {
  if (t === "meta") { ch.push({ t, id: "meta", prev: { ...db.meta }, next }); db.meta = next || {}; return; }
  const col = db[t] as Record<string, Rec>;
  // nur der erste Vorher-Stand zählt fürs Rückgängigmachen
  ch.push({ t, id, prev: col[id] ? JSON.parse(JSON.stringify(col[id])) : null, next });
  if (next) col[id] = next; else delete col[id];
}

// Nur was wirklich da ist, Geplantes wird nie verbraucht
function pickProduct(db: DB, type: string) {
  const t = TASKS[type];
  if (!t || !t.rx) return null;
  const c = Object.entries(db.items).filter(([, i]) => !i.weg && +i.status >= 1 && isLiq(i) && t.rx!.test(i.name || ""))
    .sort(zuerst);
  return c.length ? c[0][0] : null;
}

// Packungen: gleiche Mittel und Tests gehören zusammen, die leerste wird zuerst verbraucht (gleich wie in der App)
export const grp = (i: Rec) => isReag(i) ? "t|" + i.param : isLiq(i) ? "l|" + (i.name || "").trim().toLowerCase() : "";
const packs = (db: DB, i: Rec) => { const g = grp(i); return g ? Object.entries(db.items).filter(([, x]) => !x.weg && +x.status >= 1 && grp(x) === g).sort(zuerst) : []; };
function leerWeg(db: DB, ch: Change[], i: Rec, today: string) {
  const g = packs(db, i);
  if (g.some(([, x]) => (restOf(x) ?? 1) > 0)) for (const [k, x] of g) if (restOf(x) === 0) setRec(db, ch, "items", k, { ...x, weg: today });
}
function verbrauch(db: DB, ch: Change[], id: string, m: number, today: string) {
  const used: Record<string, number> = {}, a = db.items[id];
  for (const [k, x] of [[id, a] as [string, Rec], ...packs(db, a).filter(([k]) => k !== id)]) {
    if (m < 0.001) break;
    const r = restOf(x);
    if (r == null) break;
    if (r <= 0) continue;
    const t = r1(Math.min(r, m));
    used[k] = t; m -= t;
    setRec(db, ch, "items", k, { ...x, rest: r1(r - t) });
  }
  leerWeg(db, ch, a, today);
  return used;
}
function zurueck(db: DB, ch: Change[], used: Record<string, number>) {
  for (const [k, m] of Object.entries(used || {})) {
    const it = db.items[k], r = restOf(it);
    if (!it || r == null) continue;
    const { weg: _w, ...o } = it;
    setRec(db, ch, "items", k, { ...o, rest: Math.min(+it.vol, r1(r + (+m || 0))) });
  }
}
// Einkaufsliste (gleich wie in der App): Geplantes plus alles, was fast leer oder abgelaufen ist und keinen Ersatz hat. Pro Mittel oder Test nur ein Eintrag
const wenig = (i: Rec) => { const r = restOf(i); return r != null && r / +i.vol < 0.2; };
const abgelaufen = (i: Rec, today: string) => isDate(i.exp) && dayDiff(today, i.exp) < 0;
export const ekPreis = (i: Rec) => n(+i.status >= 1 && n(i.kpreis) != null ? i.kpreis : i.price);
export function einkauf(db: DB, today: string) {
  const its = Object.entries(db.items).filter(([, i]) => !i.weg), plan = its.filter(([, i]) => !+i.status), da = new Set(plan.map(([, i]) => grp(i)).filter(Boolean));
  const nach = its.filter(([id, i]) => i.cat === "zubehoer" && +i.status >= 1 && (wenig(i) || abgelaufen(i, today)) && !packs(db, i).some(([k, x]) => k !== id && !wenig(x) && !abgelaufen(x, today)))
    .sort(zuerst).filter(([, i]) => { const g = grp(i); if (!g) return true; if (da.has(g)) return false; da.add(g); return true; });
  const alle = nach.concat(plan), preise = alle.map(([, i]) => ekPreis(i));
  return { alle, sum: Math.round(preise.reduce((a: number, p) => a + (p || 0), 0) * 100) / 100, ohne: preise.filter((p) => p == null).length };
}
export function einkaufText(db: DB, today: string, zusatz = (_i: Rec) => "") {
  const e = einkauf(db, today);
  if (!e.alle.length) return "leer";
  return `${e.alle.length} ${e.alle.length === 1 ? "Sache" : "Sachen"}, zusammen etwa ${Math.round(e.sum)} Euro${e.ohne ? `, bei ${e.ohne} fehlt der Preis` : ""}\n` + e.alle.map(([id, i]) => {
    const p = ekPreis(i), q = +i.qty || 1, da = +i.status >= 1;
    return `${id} | ${!da && q > 1 ? q + (i.cat === "boden" ? " kg " : " × ") : ""}${i.name} | ${da ? (abgelaufen(i, today) ? "abgelaufen" : (restOf(i) ?? 0) > 0 ? "fast leer" : "leer") : "geplant"} | ${p == null ? "kein Preis" : "etwa " + p + " €"}${zusatz(i)}`;
  }).join("\n");
}
const vorrat = (db: DB, i: Rec) => r1(packs(db, i).reduce((a, [, x]) => a + (restOf(x) ?? 0), 0));

const ITEM_FIELDS = ["name", "cat", "form", "status", "since", "qty", "price", "src", "color", "vol", "rest", "doseMl", "doseL", "param", "exp", "note", "on", "off", "link", "kpreis"];

export function apply(db: DB, actions: Rec[], today: string) {
  const ch: Change[] = [], said: string[] = [], errors: string[] = [];
  for (const a of actions || []) {
    const op = a.op, g = a.args || {};
    try {
      if (op === "pflege") {
        const type: string = mitTermin(db, g.type) ? g.type : "sonst";
        const date = isDate(g.date) ? g.date : today;
        const liters = type === "wasserwechsel" ? (n(g.liters) ?? wwL(db) ?? "") : "";
        let item = "";
        let ml = 0;
        if (TASKS[type]?.prod && g.item !== false && g.item !== "") {
          item = typeof g.item === "string" && db.items[g.item] ? g.item : (pickProduct(db, type) || "");
          const it = db.items[item];
          ml = n(g.ml) ?? (it ? doseFor(it, type === "wasserwechsel" ? n(liters) : volL(db)) ?? 0 : 0);
          if (it && !ml && n(g.ml) == null && +it.doseMl > 0 && volL(db) == null) said.push("Füllmenge fehlt, keine Dosis berechnet");
        }
        const o: Rec = { date, type, created: Date.now(), note: String(g.note || ""), liters, item, ml, deducted: 0 };
        const it = db.items[item];
        if (it && ml > 0 && restOf(it) != null) {
          o.used = verbrauch(db, ch, item, ml, today);
          o.deducted = r1(Object.values(o.used as Record<string, number>).reduce((a, v) => a + v, 0));
          said.push(`${it.name}: insgesamt ${vorrat(db, it)} ml übrig`);
        }
        setRec(db, ch, "pflege", uid(), o);
      } else if (op === "pflege_ueberspringen") {
        if (!mitTermin(db, g.type)) throw new Error("Aufgabe unbekannt");
        const left = dueList(db, today).find((d) => d.k === g.type)?.left ?? 0, ab = left > 0 ? addDay(today, left) : today;
        setRec(db, ch, "pflege", uid(), { date: today, type: g.type, created: Date.now(), skip: true, ab, note: "", liters: "", item: "", ml: 0, deducted: 0 });
        const d = dueList(db, today).find((x) => x.k === g.type);
        if (d) said.push(`${d.l}: übersprungen, wieder in ${d.left} Tagen`);
      } else if (op === "pflege_morgen") {
        if (!mitTermin(db, g.type)) throw new Error("Aufgabe unbekannt");
        setRec(db, ch, "meta", "meta", { ...db.meta, later: { ...(db.meta.later || {}), [g.type]: addDay(today, 1) } });
      } else if (op === "pflege_loeschen") {
        const p = db.pflege[g.id];
        if (!p) throw new Error("Pflege-Eintrag nicht gefunden");
        zurueck(db, ch, p.used || (+p.deducted > 0 ? { [p.item]: +p.deducted } : {}));
        setRec(db, ch, "pflege", g.id, null);
      } else if (op === "messung") {
        const o: Rec = { date: isDate(g.date) ? g.date : today, created: Date.now(), used: {} };
        let any = false;
        for (const k of Object.keys(PARAMS)) { const v = n(g[k]); o[k] = v == null ? "" : v; if (v != null) any = true; }
        if (!any) throw new Error("Keine Messwerte");
        for (const k of Object.keys(PARAMS)) {
          if (o[k] === "") continue;
          const t = Object.entries(db.items).filter(([, i]) => !i.weg && isReag(i) && i.param === k && +i.status >= 1 && (restOf(i) ?? 0) > 0).sort(zuerst)[0];
          if (t) { Object.assign(o.used, verbrauch(db, ch, t[0], 1, today)); const r = vorrat(db, t[1]); if (r <= 5) said.push(`${t[1].name}: nur noch ${r} ${r === 1 ? "Test" : "Tests"}`); }
        }
        setRec(db, ch, "werte", uid(), o);
      } else if (op === "messung_loeschen") {
        const w = db.werte[g.id];
        if (!w) throw new Error("Messung nicht gefunden");
        zurueck(db, ch, w.used as Record<string, number>);
        setRec(db, ch, "werte", g.id, null);
      } else if (op === "item_neu") {
        const tpl = g.template && db.items[g.template] ? db.items[g.template] : null;
        const cat = CATS[g.cat] ? g.cat : tpl ? tpl.cat : "zubehoer";
        const base: Rec = { name: "", cat, status: 1, qty: 1, price: "", src: "neu", color: CATS[cat].col, size: 1, rot: 0, x: 0, z: 0, note: "", form: CATS[cat].forms ? Object.keys(CATS[cat].forms!)[0] : "", since: "", vol: "", rest: "", doseMl: "", doseL: "", on: "", off: "", exp: "", param: "" };
        if (["stein", "wurzel", "pflanze"].includes(cat)) { base.x = +((Math.random() - 0.5) * 24).toFixed(1); base.z = +((Math.random() - 0.5) * 10 - 3).toFixed(1); }
        if (tpl) for (const k of ["name", "cat", "form", "price", "src", "color", "size", "qty", "vol", "doseMl", "doseL", "param", "on", "off", "link"]) if (tpl[k] !== undefined) base[k] = tpl[k];
        if (tpl) base.rest = tpl.vol ?? "";
        for (const k of ITEM_FIELDS) if (g[k] !== undefined && g[k] !== null) base[k] = g[k];
        if (!base.name) throw new Error("Name fehlt");
        if (base.cat !== "zubehoer") { base.exp = ""; }
        if (base.form && CATS[base.cat].forms && !CATS[base.cat].forms![base.form]) base.form = Object.keys(CATS[base.cat].forms!)[0];
        if (!CATS[base.cat].forms) base.form = "";
        if (!tpl && !g.color && FCOL[base.cat]?.[base.form]) base.color = FCOL[base.cat][base.form];
        base.status = Math.max(0, Math.min(stMax(base.cat), +base.status || 0));
        base.qty = Math.max(1, Math.round(+base.qty || 1));
        if (base.vol !== "" && (base.rest === "" || base.rest == null)) base.rest = base.vol;
        if (base.status === 2 && !isDate(base.since)) base.since = today;
        if (base.status !== 2) base.since = "";
        setRec(db, ch, "items", uid(), base);
      } else if (op === "item_aendern") {
        const it = db.items[g.id];
        if (!it) throw new Error("Eintrag nicht gefunden");
        const nx: Rec = { ...it };
        for (const k of ITEM_FIELDS) if (g[k] !== undefined && g[k] !== null && k !== "cat") nx[k] = g[k];
        if (g.status !== undefined) { nx.status = Math.max(0, Math.min(stMax(nx.cat), +g.status || 0)); nx.since = nx.status === 2 ? (isDate(g.since) ? g.since : it.since || today) : nx.cat === "zubehoer" && nx.status ? it.since || "" : ""; }
        if (nx.vol !== "" && nx.rest !== "" && +nx.rest > +nx.vol) nx.rest = nx.vol;
        setRec(db, ch, "items", g.id, nx);
      } else if (op === "gekauft" || op === "neue_packung" || op === "nachfuellen") {
        const it = db.items[g.id];
        if (!it) throw new Error("Eintrag nicht gefunden");
        const da = +it.status >= 1, zub = it.cat === "zubehoer", exp = isDate(g.exp) ? g.exp : "", preis = n(g.price);
        if (!da && !grp(it)) {
          setRec(db, ch, "items", g.id, { ...it, status: 1, price: preis ?? it.price ?? "", since: zub ? today : "", ...(zub ? { exp } : {}) });
        } else if (da && !zub) throw new Error("Ist schon da");
        else {
          // Mehrere geplante Packungen werden einzelne Einträge, der Gesamtpreis wird aufgeteilt
          const vol = n(g.vol) ?? it.vol ?? "", p = preis ?? (da ? null : n(it.price)), alt: [string, Rec][] = grp(it) ? packs(db, it) : [[g.id, it]];
          const m = da ? 1 : Math.max(1, +it.qty || 1), teil = p == null ? 0 : Math.floor(p * 100 / m + 1e-6) / 100, r = restOf(it), ids = Array.from({ length: m }, (_, k) => k || da ? uid() : g.id);
          ids.forEach((id, k) => setRec(db, ch, "items", id, { name: it.name, cat: it.cat, form: it.form || "", status: 1, qty: 1, price: p == null ? "" : k ? teil : Math.round((p - teil * (m - 1)) * 100) / 100, src: "neu", color: it.color, size: 1, rot: 0, x: 0, z: 0, note: /geschätzt/.test(it.note || "") ? "" : it.note || "", link: it.link || "", since: today, vol, rest: vol, doseMl: it.doseMl ?? "", doseL: it.doseL ?? "", on: "", off: "", exp, param: it.param || "" }));
          // Ersetzte abgelaufene Packungen kommen weg, sonst würden sie zuerst verbraucht
          for (const [k, x] of alt) if (!grp(it) || abgelaufen(x, today)) setRec(db, ch, "items", k, { ...x, weg: today });
          if (da) said.push(db.items[g.id].weg || !r ? `${it.name}: alte Packung entfernt` : `${it.name}: alte Packung mit ${r1(r)} bleibt und wird zuerst verbraucht`);
          leerWeg(db, ch, db.items[ids[0]], today);
        }
      } else if (op === "aufgebraucht") {
        const it = db.items[g.id];
        if (!it) throw new Error("Eintrag nicht gefunden");
        setRec(db, ch, "items", g.id, { ...it, weg: today });
      } else if (op === "item_loeschen") {
        if (!db.items[g.id]) throw new Error("Eintrag nicht gefunden");
        setRec(db, ch, "items", g.id, null);
      } else if (op === "tagebuch") {
        if (!g.text) throw new Error("Text fehlt");
        setRec(db, ch, "log", uid(), { date: isDate(g.date) ? g.date : today, kind: LOGKINDS.includes(g.kind) ? g.kind : "Beobachtung", text: String(g.text), created: Date.now() });
      } else if (op === "einstellung") {
        const m: Rec = { ...db.meta };
        if (isDate(g.einfahrStart) && g.einfahrStart > today) throw new Error("Einfülldatum liegt in der Zukunft");
        if (g.einfahrStart !== undefined) m.einfahrStart = isDate(g.einfahrStart) ? g.einfahrStart : null;
        if (n(g.pushHour) != null) m.pushHour = Math.max(6, Math.min(22, Math.round(+g.pushHour)));
        if (n(g.vol) != null && +g.vol > 0) m.vol = Math.round(+g.vol);
        if (g.iv && typeof g.iv === "object") { m.iv = { ...(m.iv || {}) }; for (const [k, v] of Object.entries(g.iv)) if (mitTermin(db, k) && n(v) != null) m.iv[k] = Math.max(0, Math.round(+v!)); }
        setRec(db, ch, "meta", "meta", m);
      } else throw new Error("Unbekannte Aktion " + op);
    } catch (e) {
      errors.push(`${op}: ${(e as Error).message}`);
    }
  }
  return { changes: ch, said, errors };
}

// Einstellungen: nur geänderte Felder, damit gleichzeitige Änderungen aus der App erhalten bleiben. null heißt entfernt
export function metaPatch(alt: Rec, neu: Rec): Rec {
  const p: Rec = {};
  for (const k of new Set([...Object.keys(alt), ...Object.keys(neu)])) if (JSON.stringify(alt[k]) !== JSON.stringify(neu[k])) p[k] = neu[k] ?? null;
  return p;
}
const metaEnden = (ch: Change[]) => { const m = ch.filter((c) => c.t === "meta"); return [m[0].prev || {}, m[m.length - 1].next || {}]; };
// Für Rückgängig: pro Datensatz der älteste Vorher-Stand
export function undoOps(ch: Change[]) {
  const seen = new Set<string>(), ops: { t: string; id: string; data: Rec | null }[] = [];
  for (const c of ch) {
    const k = c.t + "/" + c.id;
    if (seen.has(k)) continue;
    seen.add(k);
    if (c.t === "meta") { const [a, b] = metaEnden(ch); ops.push({ t: c.t, id: c.id, data: metaPatch(b, a) }); }
    else ops.push({ t: c.t, id: c.id, data: c.prev });
  }
  return ops;
}
// Für das Speichern: pro Datensatz der letzte Stand
export function finalWrites(ch: Change[]) {
  const last = new Map<string, Change>();
  for (const c of ch) last.set(c.t + "/" + c.id, c);
  return [...last.values()].map((c) => { if (c.t !== "meta") return c; const [a, b] = metaEnden(ch); return { ...c, next: metaPatch(a, b) }; });
}
