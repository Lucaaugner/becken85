// Beispielbecken durch alle vier Teile rechnen. Start: node --experimental-strip-types supabase/tests/beispiele.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { app, dienste } from './laden.mjs';
const O = new URL('../functions/', import.meta.url), HEUTE = '2026-12-29', html = new URL('../../index.html', import.meta.url);
const { alexa: A, push: P, widget: W } = await dienste(O), X = app(html, HEUTE);
const les = d => fs.readFileSync(new URL(d + '/becken.ts', O), 'utf8');
assert.equal(les('alexa'), les('push-faellig')); assert.equal(les('alexa'), les('widget'));

const a = (iv, l, an) => ({ iv, ...(l && { l }), ...(an === false && { an }) }), std = { wasserwechsel: a(7), duengen: a(7), messen: a(7), scheiben: a(7), schneiden: a(14), mulm: a(14), filter: a(30) };
const nur = (...k) => Object.fromEntries(k.map(x => [x, std[x]]));
export const BECKEN = {
  'ohne Einrichten (heute)': {},
  'eingerichtet wie heute': { vol: 65, becken: { v: 1, aufgaben: std } },
  'Garnelen 30 l, Schwammfilter': { vol: 27, becken: { v: 1, aufgaben: { ...std, filter: a(30, 'Filterdurchfluss prüfen') }, grenzen: { ph: { ok: [6.5, 8.5], wa: [6.5, 8.5] }, no3: { ok: [0, 35], wa: [0, 50] } } } },
  'Bienengarnelen mit Soil': { vol: 32, becken: { v: 1, aufgaben: { ...nur('wasserwechsel', 'duengen', 'messen', 'scheiben', 'schneiden'), filter: a(30, 'Filterdurchfluss prüfen') }, grenzen: { kh: { ok: [0, 3], wa: [0, 3] } } } },
  'offen, Außenfilter, CO2': { vol: 66, becken: { v: 1, aufgaben: { ...std, filter: a(90), schlauch_a: a(90, 'Schläuche prüfen'), nachfuellen: a(7, 'Verdunstetes Wasser nachfüllen'), co2: a(30, 'CO₂-Flasche prüfen') } } },
  '240 l, zwei Filter': { vol: 204, iv: { filter_b: 45 }, becken: { v: 1, aufgaben: { ...std, filter: a(90, 'Filter reinigen (außen)'), filter_b: a(30, 'Filter reinigen (innen)') } } },
  'Aufzucht ohne Pflanzen': { vol: 21, becken: { v: 1, aufgaben: { ...nur('wasserwechsel', 'messen', 'scheiben', 'filter'), mulm: a(14, '', false) }, grenzen: { fe: null } } },
  'ohne Filter, ohne Füllmenge': { becken: { v: 1, aufgaben: nur('wasserwechsel', 'messen') } },
  'läuft seit 2 Jahren': { einfahrStart: '2024-12-29', vol: 100, becken: { v: 1, stand: 'laeuft', start: '2026-12-25', aufgaben: std } },
  'läuft, Datum unbekannt': { einfahrStart: null, vol: 100, becken: { v: 1, stand: 'laeuft', start: '2026-12-20', aufgaben: std } },
  'noch geplant': { einfahrStart: null, vol: 100, becken: { v: 1, stand: 'geplant', aufgaben: std } },
  'neue Aufgabe beim laufenden Becken': { einfahrStart: '2026-09-01', vol: 65, becken: { v: 1, stand: 'laeuft', aufgaben: { ...std, filter: a(90), schlauch: { ...a(90, 'Schläuche prüfen'), ab: '2026-12-28' }, co2: { ...a(30, 'CO₂-Flasche prüfen'), ab: 'gestern' } } } },
  'kaputte Angaben': { einfahrStart: '2026-10-01', iv: { mulm: 'abc', filter: -5 }, becken: { v: 1, start: 'morgen', aufgaben: { 'Böse Taste': a(3), constructor: a(5, 'Eigene · Aufgabe'), co2: null, filter: { iv: 'x' }, mulm: { iv: 1e9 } }, grenzen: { ph: { ok: [9, 1] }, kh: 'x' } } },
};
let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647, tag = n => new Date(Date.parse(HEUTE) - n * 864e5).toISOString().slice(0, 10);
let n = 0;
for (const [name, m] of Object.entries(BECKEN)) for (let i = 0; i < 150; i++) {
  const keys = [...Object.keys(std), ...Object.keys(m.becken?.aufgaben || {}), 'alt_weg'], pflege = {}, werte = {};
  if (i) for (let j = 0; j < r() * 25; j++) { const d = tag(Math.floor(r() * 60)), skip = r() < .2; pflege['p' + j] = { type: keys[Math.floor(r() * keys.length)], date: d, ...(skip && { skip, ab: r() < .5 ? d : tag(-Math.floor(r() * 5)) }) }; }
  if (i) for (let j = 0; j < r() * 5; j++) werte['w' + j] = { date: tag(Math.floor(r() * 40)), no2: 0 };
  const meta = { einfahrStart: tag(Math.floor(r() * 90)), ...(r() < .3 && { later: { mulm: tag(-1), co2: tag(-2) } }), ...m }, db = { meta, pflege, werte, items: {}, log: {} };
  const kurz = L => L.map(d => `${d.k}|${d.l}|${d.left}|${d.sk}|${d.last}|${d.iv}`);
  const al = A.dueList(db, HEUTE); X.stand(db);
  const ap = (meta.einfahrStart || meta.becken?.start) ? X.dueList() : [];
  assert.deepEqual(kurz([...ap]), kurz(al), name);
  const due = al.filter(d => d.left <= 0), p = P.zusammen(meta, Object.values(pflege), Object.values(werte), [], HEUTE);
  assert.equal(p ? p.body.split(' · ').length : 0, due.length, name);
  for (const d of due) assert(p.body.includes(`${d.l.replace(/ · /g, ' ')} (${d.left === 0 ? 'heute' : -d.left + ' '}`), name);
  const w = W.auszug(db, HEUTE).aufgaben; assert.deepEqual(w.map(x => x.am), al.map(d => new Date(Date.parse(HEUTE) + d.left * 864e5).toISOString().slice(0, 10)), name);
  assert(!JSON.stringify(w).includes('Eigene'), 'Eigener Name im öffentlichen Widget');
  n++;
}
console.log(`OK ${n} Fälle mit ${Object.keys(BECKEN).length} Beispielbecken: App, Alexa, Push und Widget gleich`);

const due = m => A.dueList({ meta: m, pflege: {}, werte: {}, items: {}, log: {} }, HEUTE), alt = BECKEN['läuft seit 2 Jahren'];
assert.equal(P.zusammen(alt, [], [], [], HEUTE), null); assert.equal(due(BECKEN['noch geplant']).length, 0); assert.equal(due(BECKEN['läuft, Datum unbekannt']).length, 7);
// Ein altes Datum bleibt gültig, wenn es wirklich eingetragen wurde
assert.equal(A.dueList({ meta: alt, pflege: { a: { type: 'filter', date: '2026-12-05' } }, werte: {}, items: {}, log: {} }, HEUTE).find(d => d.k === 'filter').left, 6);
console.log('OK Startdatum: laufendes Becken ohne Verspätung, geplantes ohne Erinnerungen');

const D = { d: { name: 'Easy Dünger', cat: 'zubehoer', form: 'fluessig', status: 1, vol: 500, rest: 500, doseMl: 10, doseL: 40 }, b: { name: 'Biotopol', cat: 'zubehoer', form: 'fluessig', status: 1, vol: 500, rest: 500, doseMl: 10, doseL: 40 } };
const tu = (meta, op, args = {}) => { const db = { meta: structuredClone(meta), pflege: {}, werte: {}, items: structuredClone(D), log: {} }, res = A.apply(db, [{ op, args }], HEUTE); return { db, res, p: Object.values(db.pflege)[0] }; };
for (const [m, soll] of [[{}, 16.5], [{ vol: 20 }, 5], [{ vol: 20, becken: { v: 1 } }, 5], [{ becken: { v: 1 } }, 0]]) {
  const t = tu(m, 'pflege', { type: 'duengen' }); assert.equal(t.p.ml, soll); assert.equal(t.db.items.d.rest, 500 - soll);
  X.stand({ meta: m }); assert.equal(+X.doseFor(D.d, X.volL()), soll);
}
let t = tu({ becken: { v: 1 } }, 'pflege', { type: 'wasserwechsel', liters: 10 }); assert.equal(t.p.ml, 2.5); t = tu({ becken: { v: 1 } }, 'pflege', { type: 'wasserwechsel' }); assert.deepEqual([t.p.ml, t.p.liters], [0, '']);
t = tu({ becken: { v: 1 } }, 'pflege', { type: 'duengen', ml: 3 }); assert.equal(t.p.ml, 3);
assert.match(A.context({ meta: { becken: { v: 1 } }, pflege: {}, werte: {}, items: D, log: {} }, HEUTE), /Füllmenge des Beckens unbekannt/); assert.doesNotMatch(A.context({ meta: { becken: { v: 1 } }, pflege: {}, werte: {}, items: D, log: {} }, HEUTE), /REICHWEITE|null|NaN/);
console.log('OK Dosierung: ohne Füllmenge keine Dosis, mit Menge wie berechnet');

const co = BECKEN['offen, Außenfilter, CO2']; t = tu(co, 'pflege', { type: 'co2' }); assert.equal(t.p.type, 'co2'); t = tu(co, 'pflege_morgen', { type: 'nachfuellen' }); assert.equal(t.res.errors.length, 0); assert.equal(tu({}, 'pflege', { type: 'co2' }).p.type, 'sonst'); assert.equal(tu({}, 'pflege_morgen', { type: 'co2' }).res.errors.length, 1);
t = tu({ farbe: 'weiss', becken: co.becken }, 'einstellung', { vol: 80, iv: { co2: 20 } }); const f = A.finalWrites(t.res.changes)[0].next, u = A.undoOps(t.res.changes)[0].data;
assert.deepEqual(f, { vol: 80, iv: { co2: 20 } }); assert.deepEqual(u, { vol: null, iv: null });
X.stand({ meta: co }); assert.equal(X.aufg('co2').l, 'CO₂-Flasche prüfen'); X.stand({ meta: {} }); assert.equal(X.aufg('co2').l, 'Sonstiges'); assert.equal(X.aufg('toString').l, 'Sonstiges');
console.log('OK Eigene Aufgaben und Einstellungen: nur geänderte Felder, Rückgängig stimmt');

const g = BECKEN['Garnelen 30 l, Schwammfilter']; X.stand({ meta: g }); assert.equal(X.judge('ph', 8.4), 'ok'); assert.equal(X.judge('kh', 5), 'ok'); X.stand({ meta: {} }); assert.equal(X.judge('ph', 8.4), 'ba'); X.stand({ meta: BECKEN['Aufzucht ohne Pflanzen'] }); assert.equal(X.judge('fe', 0), ''); X.stand({ meta: BECKEN['kaputte Angaben'] }); assert.equal(X.judge('ph', 7), 'ok');
const wd = m => W.auszug({ meta: m, pflege: {}, werte: { w: { date: HEUTE, ph: 8.4, fe: 0 } }, items: {}, log: {} }, HEUTE).werte; assert.deepEqual(wd(g)[0].ok, [6.5, 8.5]); assert.equal(wd({})[0].ok, undefined); assert.equal(wd(BECKEN['Aufzucht ohne Pflanzen'])[1].ok, null);
assert.match(A.context({ meta: g, pflege: {}, werte: {}, items: {}, log: {} }, HEUTE), /pH gut von 6.5 bis 8.5/);
console.log('OK Grenzwerte: eigene, übliche und bewusst keine');

// Vorschläge beim Einrichten: Ergebnis wie bestätigt speichern und durch alle vier Teile rechnen
const V = q => X.vorschlag({ filter: [{ id: 'a', art: 'innen' }], ...q }), sp = v => ({ becken: { v: 1, stand: 'laeuft', start: '2026-12-20', aufgaben: v.aufgaben, grenzen: v.grenzen }, vol: 50 }), plan = v => Object.fromEntries(Object.entries(v.aufgaben).map(([k, x]) => [k, x.iv]));
const wie = V({ boden: 'sand', fische: true }); assert.deepEqual({ ...plan(wie) }, Object.fromEntries(Object.entries(std).map(([k, x]) => [k, x.iv]))); for (const [k, p] of Object.entries(X.PARAMS)) assert.deepEqual([[...wie.grenzen[k].ok], [...wie.grenzen[k].wa]], [[...p.ok], [...p.wa]]);
for (const [q, soll, fehlt] of [
  [{ filter: [{ id: 'a', art: 'aussen' }] }, { filter: 90, schlauch: 90 }, ['nachfuellen', 'co2']],
  [{ filter: [{ id: 'a', art: 'schwamm' }] }, { filter: 30 }, ['schlauch']],
  [{ filter: [{ id: 'a', art: 'kein' }], pflanzen: false }, { mulm: 14 }, ['filter', 'duengen', 'schneiden']],
  [{ filter: [{ id: 'a', art: 'unbekannt' }], boden: 'soil' }, { filter: 30 }, ['mulm']],
  [{ filter: [{ id: 'a', art: 'aussen', name: 'Groß' }, { id: 'b7', art: 'innen', name: 'Klein' }], co2: 'flasche', offen: true }, { filter: 90, schlauch: 90, filter_b7: 30, co2: 30, nachfuellen: 7 }, []],
]) { const v = V(q), h = plan(v); for (const k in soll) assert.equal(h[k], soll[k], k); for (const k of fehlt) assert(!(k in h), k);
  const db = { meta: JSON.parse(JSON.stringify(sp(v))), pflege: {}, werte: {}, items: {}, log: {} }; X.stand(db); assert.deepEqual([...X.dueList()].map(d => [d.k, d.l, d.left]), A.dueList(db, HEUTE).map(d => [d.k, d.l, d.left])); assert.equal(W.auszug(db, HEUTE).aufgaben.length, Object.keys(h).length); }
assert.equal(V({ pflanzen: false }).grenzen.fe, null); assert.deepEqual([...V({ boden: 'soil' }).grenzen.kh.ok], [0, 12]); assert.deepEqual([...V({ garnelen: 'neo' }).grenzen.no3.ok], [0, 35]); assert.deepEqual([...V({ garnelen: 'neo', fische: true }).grenzen.ph.ok], [6.5, 7.8]);
const kf = V({ garnelen: 'biene', fische: true }); assert.deepEqual([...kf.konflikt], ['KH']); assert.equal(kf.grenzen.kh, null);
assert.equal(due(BECKEN['neue Aufgabe beim laufenden Becken']).find(d => d.k === 'schlauch').left, 89);
console.log('OK Vorschläge: wie heute beim bisherigen Becken, passend je Filter, Boden, CO₂ und Tieren, überall gleich');
