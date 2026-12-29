// AquaPlug Widget: nur der Teil der gemeinsamen Regeln, den das Widget braucht (gleich wie core.ts beim Alexa-Dienst)
import { faellig, STANDARD } from "./becken.ts";
export type Rec = Record<string, any>;
export type DB = { items: Record<string, Rec>; werte: Record<string, Rec>; pflege: Record<string, Rec>; log: Record<string, Rec>; meta: Rec };

export const PARAMS: Record<string, string> = { no2: "Nitrit", no3: "Nitrat", ph: "pH", kh: "KH", gh: "GH", temp: "Temperatur", fe: "Eisen" };
export const berlinDay = (d = new Date()) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
export const dueList = (db: DB, today: string) => faellig(db.meta, Object.values(db.pflege), Object.values(db.werte), today);

// Die Adresse ist ohne Anmeldung lesbar: selbst vergebene Namen bleiben privat, nur Namen aus dieser Liste gehen raus
const OFFEN = [...Object.values(STANDARD).map((a) => a.l), "Filterdurchfluss prüfen", "Schläuche prüfen", "Verdunstetes Wasser nachfüllen", "CO₂-Flasche prüfen"];
export const offenerName = (k: string, l: string) => OFFEN.find((x) => x === l.replace(/ \([^()]*\)$/, "")) || (Object.prototype.hasOwnProperty.call(STANDARD, k) ? STANDARD[k].l : "Weitere Aufgabe");
// Das Kürzel kann ebenfalls aus einem eigenen Namen entstanden sein
export const offenesKuerzel = (k: string, n: number) => (Object.prototype.hasOwnProperty.call(STANDARD, k) ? k : "weitere" + n);
