// Lädt die drei Dienste und die Regeln der App ohne Netz und ohne Browser
import { registerHooks } from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
globalThis.Deno = { env: { get: () => 'x' }, serve: () => {} };
const stub = 'data:text/javascript,export const createClient=()=>({});export default {}';
registerHooks({ resolve: (s, c, next) => s.startsWith('npm:') ? { url: stub, shortCircuit: true } : next(s, c) });

export async function dienste(ordner) {
  const u = f => new URL(f, ordner).href;
  return { alexa: await import(u('alexa/core.ts')), push: await import(u('push-faellig/index.ts')), widget: await import(u('widget/index.ts')), mehrere: await import(u('alexa/mehrere.ts')), regeln: await import(u('alexa/becken.ts')) };
}
// Nur der Regelteil aus index.html: von den Wasserwerten bis vor die Datenhaltung
export function app(datei, heute) {
  const h = fs.readFileSync(datei, 'utf8'), a = h.indexOf('const obj=v=>') < 0 ? h.indexOf('const PARAMS={') : h.indexOf('const obj=v=>'), b = h.indexOf('/* ---------- Daten ---------- */');
  const code = h.slice(a, b).replace(/^document\.addEventListener.*$/gm, '');
  const x = vm.createContext({ console, heute, S: {} });
  vm.runInContext(`const today=()=>heute,pd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(Date.UTC(y,m-1,d))},dayDiff=(a,b)=>Math.round((pd(b)-pd(a))/864e5);${code}
;globalThis.R={dueList,judge,volL,doseFor,vorschlag:typeof vorschlag==='undefined'?null:vorschlag,PARAMS,aufg:typeof aufg==='undefined'?null:aufg,bkListe,bkMeta,bkName,bkPasst,bkFeld}`, x);
  return { ...x.R, stand: s => { for (const k of ['items', 'werte', 'pflege', 'log', 'meta']) x.S[k] = s[k] || {}; } };
}
