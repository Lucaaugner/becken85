// Mehrere Becken durch App, Alexa, Push und Widget rechnen. Start: node --experimental-strip-types supabase/tests/mehrere.mjs
import assert from 'node:assert/strict';
import { app, dienste } from './laden.mjs';
const T = '2026-12-29', O = new URL('../functions/', import.meta.url), { alexa: A, push: P, widget: W, mehrere: M, regeln: B } = await dienste(O), X = app(new URL('../../index.html', import.meta.url), T);
const g = 'mb1garnelen00', q = 'mb2quarant000', gleich = (a, b, l) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), l);
const auf = { wasserwechsel: { iv: 7 }, duengen: { iv: 7 }, filter: { l: 'Filterdurchfluss prüfen', iv: 30 }, eigene: { l: 'Oma anrufen', iv: 3 } };
const neu = () => structuredClone({
  meta: { vol: 65, einfahrStart: '2026-09-01', pushHour: 18, leitung: { l1: { date: '2026-12-01', no3: 10 } }, becken: { name: 'Wohnzimmer', aufgaben: { ...auf, eigene: undefined } },
    [g + ':becken']: { v: 1, name: 'Garnelen', stand: 'laeuft', start: '2026-12-20', aufgaben: auf }, [g + ':vol']: 20, [g + ':later']: { filter: '2026-12-31' }, [q + ':becken']: null, 'x:y': 1 },
  items: { d: { name: 'Easy Dünger', cat: 'zubehoer', form: 'fluessig', status: 1, vol: 500, rest: 500, doseMl: 10, doseL: 40 }, no: { name: 'Nitrit Test', cat: 'zubehoer', form: 'test', param: 'no2', status: 1, vol: 50, rest: 4 },
    f1: { name: 'Neon', cat: 'fisch', status: 2, qty: 10 }, g1: { name: 'Red Fire', cat: 'garnele', status: 2, qty: 20, bk: g }, g2: { name: 'Moos', cat: 'pflanze', status: 0, qty: 1, price: 5, bk: g }, w: { name: 'Waise', cat: 'stein', status: 2, bk: q } },
  pflege: { a: { type: 'wasserwechsel', date: '2026-12-28' }, b: { type: 'wasserwechsel', date: '2026-12-15', bk: g } }, werte: { m: { date: '2026-12-20', no2: 0 }, n: { date: '2026-12-21', no2: 1, bk: g } }, log: {} });
let db = neu();
// gleiche Aufteilung in App und Diensten
gleich(X.bkListe(db.meta), ['', g]); gleich(B.bkListe(db.meta), ['', g]);
for (const id of ['', g]) { gleich(X.bkMeta(db.meta, id), B.bkMeta(db.meta, id)); assert.equal(X.bkName(db.meta, id), B.bkName(db.meta, id));
  const v = M.sicht(db, id); X.stand(v); gleich(X.dueList(), A.dueList(v, T), 'fällig ' + id);
  for (const t of ['items', 'werte', 'pflege']) for (const d of Object.values(db[t])) assert.equal(X.bkPasst(d, id, ['', g]), B.bkPasst(d, id, ['', g])); }
gleich(Object.keys(M.sicht(db, '').items), ['d', 'no', 'f1', 'w']); gleich(Object.keys(M.sicht(db, g).items), ['d', 'no', 'g1', 'g2']);
gleich(Object.keys(B.bkMeta(db.meta, g)).sort(), ['becken', 'later', 'leitung', 'pushHour', 'vol']);
// Alexa: jede Aktion trifft nur ihr Becken
const kopie = structuredClone(db), tu = (...acts) => M.applyBecken(db, acts, T);
let r = tu({ op: 'pflege', args: { type: 'duengen', becken: 2 } }, { op: 'pflege', args: { type: 'duengen', becken: 'wohnzimmer' } }); assert.equal(r.errors.length, 0);
const n = Object.values(db.pflege).filter(p => p.type === 'duengen'); gleich(n.map(p => [p.bk ?? '', p.ml]), [[g, 5], ['', 16.5]]); assert.equal(db.items.d.rest, 478.5); assert(!('bk' in db.items.d));
tu({ op: 'einstellung', args: { becken: 2, vol: 25, pushHour: 20 } }, { op: 'einstellung', args: { becken: 1, vol: 70 } }, { op: 'pflege_morgen', args: { type: 'wasserwechsel', becken: 2 } });
gleich([db.meta.vol, db.meta[g + ':vol'], db.meta.pushHour, db.meta[g + ':later']], [70, 25, 20, { filter: '2026-12-31', wasserwechsel: '2026-12-30' }]); assert(!(g + ':pushHour' in db.meta));
r = tu({ op: 'messung', args: { becken: 2, no2: 0 } }, { op: 'messung', args: { wasser: 'leitung', no3: 12 } }, { op: 'item_neu', args: { name: 'Blasenschnecke', cat: 'garnele', becken: 2 } }, { op: 'item_neu', args: { name: 'Kescher', cat: 'zubehoer' } }, { op: 'item_aendern', args: { id: 'g1', qty: 25 } }, { op: 'pflege_loeschen', args: { id: 'b' } });
assert.equal(r.errors.length, 0, r.errors.join()); assert.equal(Object.keys(db.meta.leitung).length, 2); assert.equal(db.items.g1.bk, g); assert.equal(db.items.g1.qty, 25); assert(!db.pflege.b);
assert.equal(Object.values(db.items).find(i => i.name === 'Blasenschnecke').bk, g); assert(!Object.values(db.items).find(i => i.name === 'Kescher').bk);
// Speichern und Rückgängig ergeben genau den alten Stand
db = neu(); r = tu({ op: 'pflege', args: { type: 'duengen', becken: 2 } }, { op: 'einstellung', args: { becken: 2, vol: 25 } }, { op: 'messung', args: { becken: 1, no2: 0 } });
const spiel = (z, ops) => { for (const o of ops) o.t === 'meta' ? Object.assign(z.meta, o.data) : o.data ? z[o.t][o.id] = o.data : delete z[o.t][o.id]; return z; };
const z = spiel(neu(), A.finalWrites(r.changes).map(c => ({ ...c, data: c.next }))); gleich(z, db); gleich(spiel(z, A.undoOps(r.changes)), kopie);
// unklar: nichts eintragen, nachfragen
db = neu(); for (const a of [{ op: 'pflege', args: { type: 'duengen' } }, { op: 'messung', args: { no2: 0, becken: 7 } }, { op: 'tagebuch', args: { text: 'x', becken: 'Keller' } }]) { assert.equal(M.rueckfrage(db, [a]), 'Für welches Becken meinst du das: Wohnzimmer oder Garnelen?'); assert.equal(tu(a).changes.length, 0); }
for (const a of [{ op: 'gekauft', args: { id: 'd' } }, { op: 'einstellung', args: { pushHour: 9 } }, { op: 'undo' }, { op: 'item_loeschen', args: { id: 'g1' } }]) assert.equal(M.rueckfrage(db, [a]), '');
gleich(db, neu()); const s = M.stand(db, T); assert.equal(s.split('EINKAUFSLISTE').length, 2); assert.equal(s.split('Easy Dünger').length, 2); assert(s.includes('Moos | geplant | etwa 5 € | für Becken 2')); assert(/REICHWEITE Becken 1: 16.5 ml.*REICHWEITE Becken 2: 5 ml/.test(s)); assert.equal(s.split('LEITUNGSWASSER').length, 2);
// Push und Widget
const w = Object.values, p = P.alleBecken(db.meta, w(db.pflege), w(db.werte), w(db.items), T); console.log(p.title + '\n' + p.body);
assert.equal(+p.title.match(/\d+/)[0], ['', g].reduce((a, id) => a + A.dueList(M.sicht(db, id), T).filter(d => d.left <= 0).length, 0)); assert.equal(p.body.split('Nitrit Test').length, 2);
const wi = W.alleBecken(db, T); assert(!/Garnelen|Wohnzimmer|Oma/.test(JSON.stringify(wi))); assert.equal(wi.aufgaben.length, 7); assert.equal(new Set(wi.aufgaben.map(a => a.k)).size, 7); assert.equal(wi.werte[0].v, 0); console.log(wi.aufgaben.map(a => a.l + ' ' + a.am).join('\n'));
// Ein Becken: Wort für Wort wie bisher
const e = neu(); for (const k of Object.keys(e.meta)) if (k.includes(':')) delete e.meta[k]; for (const t of ['items', 'werte', 'pflege']) for (const k in e[t]) if (e[t][k].bk) delete e[t][k];
gleich(W.alleBecken(e, T), W.auszug(e, T)); gleich(P.alleBecken(e.meta, w(e.pflege), w(e.werte), w(e.items), T), P.zusammen(e.meta, w(e.pflege), w(e.werte), w(e.items), T)); assert(M.stand(e, T).startsWith('Heute: Dienstag, 2026-12-29. Wasser')); assert(!M.stand(e, T).includes('MEHRERE'));
if (process.env.ALT) { const a = await import(process.env.ALT + '/alexa/core.ts'), l = await import(process.env.ALT + '/alexa/leitung.ts'); assert.equal(M.stand(e, T), a.context(e, T) + l.leitungText(e)); console.log('OK Alexa-Text wie vorher'); }
console.log('OK Mehrere Becken: App, Alexa, Push und Widget teilen gleich auf');
