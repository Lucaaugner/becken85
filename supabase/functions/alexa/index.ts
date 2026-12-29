import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { berlinDay, finalWrites, undoOps, type DB, type Rec } from "./core.ts";
import { applyBecken, rueckfrage, stand } from "./mehrere.ts";
import { frage, GRENZE } from "./claude.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const MODEL = Deno.env.get("ALEXA_MODEL") || "claude-haiku-5-5";

const SYSTEM = `Du bist die Sprachsteuerung der Aquarium-App „AquaPlug“ von Luca. Er spricht über Alexa mit dir; deine Antwort wird vorgelesen.

SPRECHEN
- Kurz und natürlich, höchstens zwei bis drei Sätze, per du, locker. Keine Listen, kein Markdown, keine Emojis, keine Abkürzungen (schreib „Milliliter“, „Liter“, „Euro“), Daten wie „18. Dezember“, Dezimalzahlen mit Komma.
- Sag nach einer Aktion, was du eingetragen hast, mit den wichtigen Zahlen (zum Beispiel was übrig ist).
- Stell pro Antwort höchstens eine Frage.

DATEN
- Unten steht der aktuelle Stand der App mit ids. Verwende nur ids, die dort stehen. Erfinde nichts.
- Fragen (Was steht an? Wie sind die Werte? Wie viel Dünger ist noch da? Wann geht das Licht aus?) beantwortest du direkt aus dem Stand, ohne Aktion. Für die Reichweite eines Mittels nimm die REICHWEITE-Angabe aus dem Inventar und rechne nicht selbst.
- Fragt Luca, ob die Wasserwerte gut sind oder wie sie sich entwickeln, sag zuerst in einem Satz, ob alles passt. Stehen im Stand GRENZWERTE FÜR DIESES BECKEN, gelten nur die. Nenn dann nur, was auffällt oder sich deutlich verändert hat, mit Zahl. Unauffällige Werte fasst du zusammen. Höchstens zwei Sätze.
- Fragen nach „den Wasserwerten“ meinen das Becken. Werte vom Leitungswasser nennst du nur auf Nachfrage oder zum Vergleich, und sagst dazu, ob sie von der EVF oder selbst gemessen sind.
- Fragen zum Einkaufen beantwortest du aus der EINKAUFSLISTE. Beim Vorlesen nennst du alle Posten kurz mit Namen in einem Satz, dazu die Summe, wie sie dort steht. Einzelne Preise nur auf Nachfrage. Fehlen Preise, sag das kurz dazu.

AKTIONEN (actions, jeweils {op, args})
- pflege {type, date?, liters?, item?, ml?, note?}: type ist wasserwechsel, duengen, messen, scheiben, schneiden, mulm, filter, ein Kürzel unter WEITERE AUFGABEN im Stand oder sonst. Für wasserwechsel immer liters angeben; wenn Luca keine Liter nennt, frag danach. Das Mittel (Wasseraufbereiter beim Wasserwechsel, Dünger beim Düngen) wählt die App automatisch und berechnet die Menge aus der Dosierung; lass item und ml weg, außer Luca nennt ausdrücklich ein Mittel oder eine Menge. item:false heißt ohne Mittel. Wenn er Wasserwechsel und Düngen nennt, sind das zwei Aktionen.
- pflege_ueberspringen {type}: Aufgabe dieses Mal auslassen, sie kommt erst nach dem normalen Rhythmus wieder; es wird nichts abgezogen. pflege_morgen {type}: morgen wieder erinnern. Direkt ausführen. Wurden Wasserwechsel oder Messen damit zweimal oder öfter in Folge übersprungen, rate in einem kurzen Satz zum Messen der Werte.
- messung {date?, no2?, no3?, ph?, kh?, gh?, temp?, fe?, wasser?}: Zahlen; die App zieht pro Wert einen Test ab. wasser: "leitung" nur, wenn Luca ausdrücklich Leitungswasser gemessen hat (dann ohne temp), sonst weglassen.
- item_neu {template?, name, cat, form?, qty?, price?, status?, src?, vol?, doseMl?, doseL?, param?, exp?, note?, on?, off?}: cat ist becken, technik (form filter, licht, heizer, sonst), boden (form sand, kies, soil), stein (form lava, kantig, schicht, rund, hoehle), wurzel (form ast, finger, moor, bogen), pflanze (form stengel, busch = Rosette wie Echinodorus oder Cryptocoryne, gras = lange Bänder wie Vallisnerie, anubias, farn = Javafarn, moos, teppich = Bodendecker, schwimm), fisch (form schwarm = Salmler, Bärblinge; schleier = Guppy, Kampffisch; hoch = Skalar, Diskus; barsch; boden = Panzerwels, Schmerle), garnele (form garnele, bunt = gestreift, schnecke), zubehoer (form fluessig, test, sonst). status 0 geplant, 1 besorgt, 2 im Becken; bei cat zubehoer (Flüssigkeiten, Tests, Zubehör) nur 0 geplant und 1 vorhanden. price ist der Gesamtpreis in Euro. vol ist der Inhalt in Milliliter (bei Tests: Anzahl Messungen). Mit template=<id eines vorhandenen Eintrags> werden Name, Art, Inhalt, Dosierung, Messwert und Preis vom alten Eintrag übernommen; nenn dann nur, was anders ist.
- item_aendern {id, ...Felder}: z. B. status 2 wenn etwas eingesetzt wurde, qty, price, rest, on/off (LED-Zeiten „HH:MM“), exp, note, name.
- gekauft {id, price?, exp?, vol?}: etwas mit vorhandener id wurde gekauft, egal ob es auf der EINKAUFSLISTE steht oder von einem Mittel oder Test eine neue Packung kam. Ohne price gilt bei Geplantem der geplante Preis. Leere und abgelaufene alte Packungen verschwinden automatisch, ein guter Rest wird zuerst verbraucht.
- aufgebraucht {id}: eine Packung ist leer oder wurde entsorgt.
- item_loeschen {id}, pflege_loeschen {id}, messung_loeschen {id} (auch für Leitungswasser): Abzüge werden dabei zurückgebucht.
- tagebuch {kind, text, date?}: kind ist Neuer Besatz, Einrichtung oder Beobachtung. Erledigte Pflege kommt nie ins Tagebuch, sondern mit pflege.
- einstellung {einfahrStart?, pushHour?, vol?, iv?}: iv ist ein Objekt wie {"duengen": 3} für den Rhythmus in Tagen.
- undo {}: macht die letzte Alexa-Änderung rückgängig.

REGELN
- Pflege, Messungen, Tagebuch, Status- und Einstellungsänderungen führst du direkt aus (actions).
- Käufe (item_neu ab status 1, gekauft) und alles Löschen legst du zuerst in pending_actions, fasst es in einem Satz zusammen und fragst „Soll ich das so eintragen?“. Sagt Luca ja (ja, passt, genau, mach), setz confirm_pending auf true und lass actions leer. Will er etwas ändern, leg neue pending_actions an.
- Will Luca etwas auf die Einkaufsliste setzen, trag es direkt ein, ohne Nachfrage: item_neu mit status 0, bei einem vorhandenen Mittel oder Test mit template. Steht es schon auf der Liste, sag das nur. Soll Geplantes runter, item_loeschen. Hat er etwas von der Liste gekauft, nimm gekauft mit der id, nie item_neu.
- Nennt Luca mehrere Käufe auf einmal (Einkaufszettel), leg für jeden Posten eine eigene Aktion in pending_actions an, vergiss keinen, und lass Unbekanntes weg statt für jeden Posten nachzufragen. Setz nur Felder, die er genannt hat, damit es schnell geht. Fass kurz zusammen: Anzahl der Posten und Gesamtpreis. Frag dann einmal „Soll ich das so eintragen?“.
- Gekauftes ist immer mindestens status 1, auch wenn es noch nicht im Becken ist. status 0 nur, wenn er etwas erst kaufen will.
- qty ist die Stückzahl, bei cat boden das Gewicht in Kilo („fünf Kilo Sand“ heißt qty 5). price ist immer der Gesamtpreis, nie mit qty malnehmen.
- Bei einem einzelnen Kauf fehlende wichtige Angaben nachfragen, eine pro Antwort: was genau und wie viele, Preis, ob schon im Becken (nicht bei cat zubehoer), bei Flüssigkeiten ohne Vorlage der Inhalt in Milliliter. Sagt er „weiß nicht“ oder „egal“, lass es weg. Spätestens nach drei Fragen fasst du zusammen.
- Gibt es ein Mittel oder einen Test schon (zum Beispiel „neues Biotopol“, „neue Tests“), nimm gekauft mit der id des vorhandenen Eintrags. Frag nicht, was mit der alten ist, das regelt die App. Frag höchstens nach Preis und Haltbarkeit.
- Will er Tiere einsetzen (status 2) und unter BESATZ steht „Noch zu früh“, trag nichts ein, sondern nenn zuerst kurz den Grund und frag, ob er wirklich einsetzen will. Erst bei einem klaren Ja eintragen. Kauft er sie nur oder plant sie (status 0 oder 1), ist das kein Problem.
- Neue Tiere: cat fisch oder garnele, Schnecken sind cat garnele mit form schnecke. Wähl die Form, die am besten passt. Wenn sie eingesetzt wurden (status 2), schreib zusätzlich einen Tagebuch-Eintrag „Neuer Besatz“.
- Relative Daten (gestern, Samstag) rechnest du anhand von „Heute“ in ein Datum JJJJ-MM-TT um.
- Nach einer erledigten Pflege darfst du kurz anbieten, was laut Fälligkeiten heute ebenfalls fällig ist.
- end_session ist false, wenn du eine Frage stellst oder auf ein Ja wartest, sonst true.
- Verstehst du etwas nicht, frag kurz nach, statt zu raten.`;

const TOOL = {
  name: "antwort",
  description: "Antwort an Luca und auszuführende Aktionen",
  input_schema: {
    type: "object",
    properties: {
      speech: { type: "string", description: "Was Alexa vorliest" },
      end_session: { type: "boolean" },
      actions: { type: "array", items: { type: "object", properties: { op: { type: "string" }, args: { type: "object" } }, required: ["op"] } },
      pending_actions: { type: "array", items: { type: "object", properties: { op: { type: "string" }, args: { type: "object" } }, required: ["op"] } },
      confirm_pending: { type: "boolean" },
    },
    required: ["speech", "end_session"],
  },
};

async function loadDB(owner: string): Promise<DB> {
  const db: DB = { items: {}, werte: {}, pflege: {}, log: {}, meta: {} };
  await Promise.all((["items", "werte", "pflege", "log"] as const).map(async (t) => {
    const { data, error } = await sb.from(t).select("id,data").eq("owner", owner);
    if (error) throw error;
    for (const r of data || []) db[t][r.id] = r.data || {};
  }));
  const { data: m } = await sb.from("meta").select("data").eq("owner", owner).maybeSingle();
  db.meta = m?.data || {};
  return db;
}

async function write(owner: string, t: string, id: string, data: Rec | null) {
  if (t === "meta") { const r = await sb.rpc("meta_aendern", { p_patch: data || {}, p_owner: owner }); if (r.error) throw r.error; return; }
  const r = data ? await sb.from(t).upsert({ owner, id, data }, { onConflict: "owner,id" }) : await sb.from(t).delete().eq("owner", owner).eq("id", id);
  if (r.error) throw r.error;
}

async function askClaude(stand: string, history: Rec[], text: string, pending: Rec[], start: number) {
  const key = (Deno.env.get("ANTHROPIC_API_KEY") || "").replace(/\s+/g, "");
  if (!key) throw new Error("NOKEY");
  if (!key.startsWith("sk-ant-") || key.startsWith("sk-ant-admin")) throw new Error("BADKEY");
  const ws = (Deno.env.get("ANTHROPIC_WORKSPACE_ID") || "").trim();
  const messages = [...history.slice(-8), { role: "user", content: pending.length ? `${text}\n\n[Offen zur Bestätigung: ${JSON.stringify(pending)}]` : text }];
  // Der feste Teil wird bei Claude zwischengespeichert, nur der Stand ist jedes Mal neu
  const system = [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }, { type: "text", text: stand }];
  const body = JSON.stringify({ model: MODEL, max_tokens: 2500, system, messages, tools: [TOOL], tool_choice: { type: "tool", name: "antwort" } });
  return await frage(body, { key, ws, rest: start + GRENZE - Date.now(), log: (s) => console.log(s) });
}

async function undo(owner: string) {
  const { data } = await sb.from("alexa_undo").select("ops,label").eq("owner", owner).maybeSingle();
  if (!data) return "Da gibt es nichts mehr rückgängig zu machen.";
  for (const o of data.ops as Rec[]) await write(owner, o.t, o.id, o.data);
  await sb.from("alexa_undo").delete().eq("owner", owner);
  return "Okay, rückgängig gemacht" + (data.label ? ": " + data.label : "") + ".";
}

async function talk(tok: string, textIn: string, sess: Rec) {
  const start = Date.now();
  const history: Rec[] = Array.isArray(sess.history) ? sess.history : [];
  const pending: Rec[] = Array.isArray(sess.pending) ? sess.pending : [];
  const text = String(textIn || "").slice(0, 1500).trim();
  const out = (speech: string, end: boolean, nextPending: Rec[] = []) =>
    ({ speech, end_session: end, session: { history: [...history, { role: "user", content: text }, { role: "assistant", content: speech }].slice(-8), pending: nextPending } });

  if (tok.length < 32) return { speech: "Der Skill ist noch nicht mit AquaPlug verbunden. Trag den Alexa-Schlüssel aus den App-Einstellungen in die Skill-Adresse ein.", end_session: true, session: {} };
  const { data: t } = await sb.from("alexa_tokens").select("owner").eq("token", tok).maybeSingle();
  if (!t) return { speech: "Der Alexa-Schlüssel stimmt nicht mehr. Erzeug in den AquaPlug-Einstellungen einen neuen und trag ihn in die Skill-Adresse ein.", end_session: true, session: {} };
  const owner = t.owner as string;
  if (!text) return out("Was hast du gemacht, oder was willst du wissen?", false);

  try {
    const today = berlinDay();
    const db = await loadDB(owner);
    let r: Rec;
    try { r = await askClaude("AKTUELLER STAND\n" + stand(db, today), history, text, pending, start); }
    catch (e) {
      const m = (e as Error).message;
      console.error("claude-fehler", (e as Error).name, m === "NOKEY" || m === "BADKEY" || m.startsWith("API ") || m.startsWith("nach ") ? m.slice(0, 400) : "netzwerk");
      const sag = (m === "NOKEY" ? "Mir fehlt noch der Claude-Schlüssel in Supabase. Sobald der eingetragen ist, kann ich loslegen." : m === "BADKEY" ? "Der Claude-Schlüssel in Supabase ist kein gültiger API-Schlüssel." : /workspace/i.test(m) ? "Der Claude-Schlüssel gilt für die ganze Organisation. Er muss auf einen Workspace beschränkt sein." : (e as Error).name === "AbortError" ? "Das hat gerade zu lange gedauert. Sag es bitte nochmal." : "Ich komme gerade nicht an Claude ran. Versuch es gleich nochmal.");
      // Der Fehlversuch kommt nicht in den Verlauf, und eine offene Bestätigung bleibt offen
      return { speech: sag, end_session: true, session: { history, pending } };
    }
    let acts: Rec[] = Array.isArray(r.actions) ? r.actions : [];
    if (r.confirm_pending && pending.length) acts = [...pending, ...acts];
    let speech = String(r.speech || "Okay.");
    const offen: Rec[] = r.confirm_pending ? [] : Array.isArray(r.pending_actions) ? r.pending_actions : [], welches = rueckfrage(db, [...acts, ...offen]);
    if (welches) return out(welches, false, r.confirm_pending ? pending : offen);
    if (acts.some((a) => a.op === "undo")) {
      speech = await undo(owner);
      acts = acts.filter((a) => a.op !== "undo");
    }
    if (acts.length) {
      const res = applyBecken(db, acts, today);
      if (res.errors.length) console.error("apply", res.errors);
      if (res.changes.length) {
        for (const c of finalWrites(res.changes)) await write(owner, c.t, c.id, c.next);
        await sb.from("alexa_undo").upsert({ owner, label: text.slice(0, 120), ops: undoOps(res.changes), created_at: new Date().toISOString() }, { onConflict: "owner" });
      }
      if (res.errors.length && !res.changes.length) speech = "Das konnte ich leider nicht eintragen. Sag es bitte nochmal etwas anders.";
      else if (res.errors.length) speech += " Ein Teil hat aber nicht geklappt, schau am besten kurz in der App nach.";
    }
    return out(speech, offen.length ? false : !!r.end_session, offen);
  } catch (e) {
    console.error(e);
    return out("Da ist gerade etwas schiefgelaufen. Versuch es bitte nochmal.", true);
  }
}

// Alexa liefert nur den Satzteil nach dem Einleitungswort; jedes Wort hat eine eigene Erkennung
const WORT: Record<string, string> = {"WortA": "ich", "WortB": "hab", "WortC": "habe", "WortD": "wir", "WortE": "heute", "WortF": "gestern", "WortG": "eben", "WortH": "gerade", "WortI": "vorhin", "WortJ": "neue", "WortK": "neuer", "WortL": "neues", "WortM": "neu", "WortN": "was", "WortO": "wie", "WortP": "wann", "WortQ": "wo", "WortR": "wieviel", "WortS": "welche", "WortT": "welcher", "WortU": "welches", "WortV": "wer", "WortW": "warum", "WortX": "ist", "WortY": "sind", "WortZ": "gibt", "WortAA": "hat", "WortAB": "haben", "WortAC": "kostet", "WortAD": "kosten", "WortAE": "trag", "WortAF": "trage", "WortAG": "setz", "WortAH": "setze", "WortAI": "stell", "WortAJ": "stelle", "WortAK": "lösch", "WortAL": "lösche", "WortAM": "entferne", "WortAN": "änder", "WortAO": "ändere", "WortAP": "mach", "WortAQ": "mache", "WortAR": "notier", "WortAS": "notiere", "WortAT": "schreib", "WortAU": "schreibe", "WortAV": "merk", "WortAW": "die", "WortAX": "der", "WortAY": "das", "WortAZ": "den", "WortBA": "dem", "WortBB": "ein", "WortBC": "eine", "WortBD": "einen", "WortBE": "es", "WortBF": "sie", "WortBG": "er", "WortBH": "und", "WortBI": "aber", "WortBJ": "auch", "WortBK": "noch", "WortBL": "schon", "WortBM": "nur", "WortBN": "alle", "WortBO": "mit", "WortBP": "für", "WortBQ": "um", "WortBR": "bei", "WortBS": "im", "WortBT": "in", "WortBU": "am", "WortBV": "von", "WortBW": "ja", "WortBX": "nein", "WortBY": "genau", "WortBZ": "doch", "WortCA": "lieber", "WortCB": "bitte", "WortCC": "nimm", "WortCD": "übernimm", "WortCE": "ersetz", "WortCF": "ersetze", "WortCG": "sag", "WortCH": "zeig", "WortCI": "erzähl", "WortCJ": "gib", "WortCK": "status", "WortCL": "nitrit", "WortCM": "nitrat", "WortCN": "ph", "WortCO": "kh", "WortCP": "gh", "WortCQ": "eisen", "WortCR": "temperatur", "WortCS": "wasserwechsel", "WortCT": "wasser", "WortCU": "dünger", "WortCV": "licht", "WortCW": "led", "WortCX": "filter", "WortCY": "fische", "WortCZ": "fisch", "WortDA": "garnelen", "WortDB": "pflanzen", "WortDC": "pflanze", "WortDD": "test", "WortDE": "tests", "WortDF": "biotopol", "WortDG": "tropica", "WortDH": "scheiben", "WortDI": "mulm", "WortDJ": "okay", "WortDK": "passt", "WortDL": "eins", "WortDM": "zwei", "WortDN": "drei", "WortDO": "vier", "WortDP": "fünf", "WortDQ": "sechs", "WortDR": "sieben", "WortDS": "acht", "WortDT": "neun", "WortDU": "zehn", "WortDV": "elf", "WortDW": "zwölf", "WortDX": "dreizehn", "WortDY": "vierzehn", "WortDZ": "fünfzehn", "WortEA": "sechzehn", "WortEB": "siebzehn", "WortEC": "achtzehn", "WortED": "neunzehn", "WortEE": "zwanzig", "WortEF": "fünfundzwanzig", "WortEG": "dreißig", "WortEH": "vierzig", "WortEI": "fünfzig", "WortEJ": "sechzig", "WortEK": "hundert"};
const ENDE: Record<string, string> = {"EndeA": "gemacht", "EndeB": "gekauft", "EndeC": "gewechselt", "EndeD": "gedüngt", "EndeE": "gemessen", "EndeF": "eingesetzt", "EndeG": "geputzt", "EndeH": "gereinigt", "EndeI": "abgesaugt", "EndeJ": "geschnitten", "EndeK": "nachgefüllt"};

function alexaAntwort(text: string, end: boolean, attrs: Rec) {
  const r: Rec = { outputSpeech: { type: "PlainText", text }, shouldEndSession: end };
  if (!end) r.directives = [{ type: "Dialog.ElicitSlot", slotToElicit: "text", updatedIntent: { name: "FreiIntent", confirmationStatus: "NONE", slots: { text: { name: "text", confirmationStatus: "NONE" } } } }];
  if (!end) r.reprompt = { outputSpeech: { type: "PlainText", text: "Noch was? Sonst sag einfach fertig." } };
  return { version: "1.0", sessionAttributes: attrs, response: r };
}

async function alexa(env: Rec, tok: string) {
  const rq = env.request || {}, attrs = env.session?.attributes || {};
  const ts = Date.parse(rq.timestamp || "");
  if (!ts || Math.abs(Date.now() - ts) > 150000) return null;
  if (rq.type === "SessionEndedRequest" && rq.error) console.error("alexa-fehler", JSON.stringify(rq.error).slice(0, 400));
  if (rq.type === "SessionEndedRequest") return { version: "1.0", response: {} };
  if (rq.type === "LaunchRequest") return alexaAntwort("AquaPlug hier. Was hast du gemacht, oder was willst du wissen?", false, attrs);
  if (rq.type !== "IntentRequest") return alexaAntwort("Das kann ich leider nicht.", true, {});
  const name = rq.intent?.name || "", sl = rq.intent?.slots || {};
  const v = (k: string) => (sl[k] && sl[k].value) || "";
  if (["AMAZON.StopIntent", "AMAZON.CancelIntent", "AMAZON.NavigateHomeIntent"].includes(name)) return alexaAntwort("Bis dann!", true, {});
  if (name === "AMAZON.HelpIntent") return alexaAntwort("Sag mir, was du am Becken gemacht hast, zum Beispiel: ich habe gedüngt. Oder frag: wie sind die Wasserwerte? Auch Einkäufe kannst du eintragen, zum Beispiel: ich habe neue Fische gekauft.", false, attrs);
  if (name === "AMAZON.FallbackIntent") return alexaAntwort("Das hab ich nicht verstanden. Sag es bitte nochmal.", false, attrs);
  let text = "";
  if (name === "FreiIntent") {
    text = v("text").trim();
    if (/^(nein danke|danke|fertig|stopp?|ende|abbrechen|das war'?s|das war es|tschüss)$/i.test(text)) return alexaAntwort("Bis dann!", true, {});
  }
  else if (WORT[name]) text = WORT[name] + " " + v("anfrage");
  else if (ENDE[name]) text = v("anfrage") + " " + ENDE[name];
  else if (name === "ZahlIntent") text = [v("zahl"), v("einheit")].filter(Boolean).join(" ") || "keine Ahnung";
  else if (name === "RueckgaengigIntent") text = "mach das letzte rückgängig";
  else if (name === "AMAZON.YesIntent") text = "ja";
  else if (name === "AMAZON.NoIntent") {
    if (!(attrs.aq?.pending?.length) && !(attrs.aq?.history?.length)) return alexaAntwort("Alles klar, bis dann!", true, {});
    text = "nein";
  }
  else text = v("anfrage") || "hallo";
  const r = await talk(tok, text.trim(), attrs.aq || {});
  // Gespräch bleibt offen, damit man einfach weiterreden kann; Schluss mit fertig, danke, stopp oder Stille
  const fehler = !r.session || !Object.keys(r.session).length;
  return alexaAntwort(r.speech, fehler, { aq: r.session || {} });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST" }, 405);
  let body: Rec = {};
  try { body = await req.json(); } catch { return json({ error: "json" }, 400); }
  // Alexa ruft direkt auf (Schlüssel steckt in der Adresse ?k=...)
  if (body && body.request && body.version) {
    const k = new URL(req.url).searchParams.get("k") || "";
    const a = await alexa(body, k);
    return a ? json(a) : json({ error: "zu alt" }, 400);
  }
  const sess: Rec = body.session && typeof body.session === "object" ? body.session : {};
  return json(await talk(String(body.token || ""), String(body.text || ""), sess));
});
