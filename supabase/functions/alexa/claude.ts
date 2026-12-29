// Anfrage an Claude mit Zeitgrenze. Alexa wartet höchstens 8 Sekunden auf die Antwort.
import type { Rec } from "./core.ts";

export const GRENZE = 7000; // ms ab Eingang der Alexa-Anfrage
export const ZWEITE = 2800; // ms ohne Antwort, dann läuft eine zweite gleiche Anfrage mit, die schnellere zählt

type Opt = { key: string; ws?: string; rest: number; zweite?: number; fetch?: typeof fetch; log?: (s: string) => void };

// Welche Anmeldung zuletzt geklappt hat, damit nicht jede Anfrage erst die falsche probiert
let anmeldung = 0;

async function einmal(body: string, o: Opt, signal: AbortSignal): Promise<Rec> {
  const arten: Record<string, string>[] = [
    { "authorization": "Bearer " + o.key, "anthropic-version": "2026-10-21" },
    { "x-api-key": o.key, "anthropic-version": "2023-06-01" },
  ];
  const erste = anmeldung;
  let fehler = "";
  for (const i of [erste, 1 - erste]) {
    const h = arten[i];
    const r = await (o.fetch || fetch)("https://api.anthropic.com/v1/messages", { method: "POST", signal, headers: { ...h, "content-type": "application/json", ...(o.ws ? { "anthropic-workspace-id": o.ws } : {}) }, body });
    const j = await r.json();
    if (r.ok) {
      anmeldung = i;
      const tu = (j.content || []).find((c: Rec) => c.type === "tool_use");
      if (!tu || j.stop_reason === "max_tokens") throw new Error("keine Antwort");
      return { input: tu.input, out: j.usage?.output_tokens };
    }
    fehler += `[${h["anthropic-version"]}: ${r.status} ${j?.error?.message || ""}] `;
    if (r.status !== 401 && r.status !== 400) break;
  }
  throw new Error("API " + fehler + "(Länge " + o.key.length + ")");
}

// Eintragen passiert erst nach der Antwort, deshalb kann die zweite Anfrage nichts doppelt speichern
export function frage(body: string, o: Opt): Promise<Rec> {
  const t0 = Date.now(), ctl = new AbortController();
  return new Promise<Rec>((ja, nein) => {
    let offen = 0, zwei = false, fertig = false;
    const ende = (f: () => void) => { if (fertig) return; fertig = true; clearTimeout(t1); clearTimeout(t2); ctl.abort(); f(); };
    const start = (nr: number) => {
      offen++;
      einmal(body, o, ctl.signal).then(
        (r) => ende(() => { o.log?.(`claude ${Date.now() - t0} ms, Anfrage ${nr}${zwei ? " von 2" : ""}, ${r.out} Token`); ja(r.input); }),
        (e) => {
          if (fertig) return;
          offen--;
          const m = String((e as Error).message);
          // Falscher Schlüssel oder falsche Anfrage: eine zweite hilft nicht
          if (/^API .*: 4(?!29)\d\d /.test(m) || (zwei && !offen)) return ende(() => nein(e));
          if (!zwei) zweite();
        },
      );
    };
    const zweite = () => { if (fertig || zwei) return; zwei = true; clearTimeout(t1); start(2); };
    const t1 = setTimeout(zweite, o.zweite ?? ZWEITE);
    const t2 = setTimeout(() => ende(() => { const e = new Error(`nach ${Date.now() - t0} ms abgebrochen, ${zwei ? 2 : 1} Anfragen`); e.name = "AbortError"; nein(e); }), Math.max(0, o.rest));
    start(1);
  });
}
