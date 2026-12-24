// El vol amb el vestit, sense navegador: que no travessi res, que no es pugui fugir i que l'impuls valgui la pena. Ús: npx tsx proves/vestit.mjs
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { LLOCS, cossos, formes } from '../src/gris/nimbus/formes.ts';
import { RADI, aRoda } from '../src/gris/nimbus/formes.ts';
import { RUTA, Ruta } from '../src/gris/nimbus/ruta.ts';
import { Gel, Vestit } from '../src/gris/nimbus/vestit.ts';

await RAPIER.init(); const mon = new RAPIER.World({ x: 0, y: 0, z: 0 }), fs = formes(); cossos(RAPIER, mon, fs); mon.step();
const V = (x, y, z) => new THREE.Vector3(x, y, z), RES = { endavant: 0, costat: 0, amunt: 0, fons: false, agafa: false }, DT = 1 / 60;
let errors = 0; const mira = (nom, bo, dada = '') => { console.log(`${bo ? 'bé ' : 'MAL'} ${nom} ${dada}`); if (!bo) errors++; };
const nou = (p) => { const v = new Vestit(mon); v.posa(p); return v; };
const PORTA = LLOCS.vestidors.p.clone().addScaledVector(LLOCS.vestidors.n, 1.4);
const cap = (a, b) => b.clone().sub(a).normalize();
console.log(`${fs.length} formes`);

{ // de la porta, agafada, a volar
  const v = nou(PORTA); v.agafaPorta(); for (let i = 0; i < 120; i++) v.pas(DT, RES, LLOCS.vestidors.n); mira('comença agafada', v.estat === 'agafada', v.pos.distanceTo(PORTA).toFixed(2) + ' m');
  for (let i = 0; i < 40; i++) v.pas(DT, { ...RES, agafa: true }, LLOCS.vestidors.n); v.pas(DT, RES, LLOCS.vestidors.n); const s = v.vel.length(), on = v.pos.clone();
  mira('impuls', v.estat === 'vola' && v.sura && s > 11, s.toFixed(1) + ' m/s'); let t = 0; while (v.sura && t < 30 && v.estat === 'vola') { v.pas(DT, RES, LLOCS.vestidors.n); t += DT; }
  mira("l'impuls porta lluny", v.pos.distanceTo(on) > 35, `${v.pos.distanceTo(on).toFixed(0)} m en ${t.toFixed(1)} s`);
}
{ // amb els brolladors: fins a quina velocitat i com frena
  const v = nou(V(0, 30, 20)); for (let i = 0; i < 180; i++) v.pas(DT, { ...RES, endavant: 1 }, V(1, 0, 0)); const s = v.vel.length(), x = v.pos.x; let t = 0; while (v.vel.length() > 0.2) { v.pas(DT, RES, V(1, 0, 0)); t += DT; }
  mira("s'atura sola", t < 4, `${s.toFixed(1)} m/s, para en ${t.toFixed(1)} s i ${(v.pos.x - x).toFixed(1)} m`);
  const g = new Gel(v.pos.clone().add(V(1, 0, 0))); v.agafaGel(g); for (let i = 0; i < 300; i++) v.pas(DT, { ...RES, endavant: 1 }, V(1, 0, 0)); const s2 = v.vel.length(), x2 = v.pos.x; t = 0; while (v.vel.length() > 0.2) { v.pas(DT, RES, V(1, 0, 0)); t += DT; }
  mira('amb el gel costa més de frenar', t > 6, `${s2.toFixed(1)} m/s, para en ${t.toFixed(1)} s i ${(v.pos.x - x2).toFixed(1)} m`);
}
{ // no travessa res: vols i impulsos a l'atzar, a fons i amb fotogrames llargs
  let on = '', min = 9, fora = 0, vols = 0, encallada = 0, a = 7; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 240; n++) {
    const v = nou(V((r() - 0.5) * 170 - 20, (r() - 0.5) * 60, (r() - 0.5) * 150)); if (v.proper.d < 1.2 || v.proper.d > 55) continue; vols++; let d = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), e = false, quieta = 0;
    for (let i = 0; i < 1200; i++) {
      if (i % 90 === 0) { const q = v.proper.p.clone().sub(v.pos).normalize(); d = r() < 0.5 ? q : V(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); } if (i % 70 === 0) e = r() < 0.4;
      v.pas(i % 9 ? DT : 0.05, { endavant: 1, costat: r() < 0.2 ? 1 : 0, amunt: 0, fons: true, agafa: e }, d); v.busca(v.pos, v.proper); if (v.proper.d < min) { min = v.proper.d; on = v.pos.toArray().map((x) => x.toFixed(1)) + ' ' + v.estat; } fora = Math.max(fora, v.proper.d);
      if (!Number.isFinite(v.pos.x)) { quieta = 1e9; break; }
    }
    if (quieta) encallada++;
  }
  mira('no travessa res', min > 0.3 && !encallada, `el més a prop, ${min.toFixed(2)} m, en ${vols} vols (${on})`); mira('no se’n pot anar', fora < 64, `el més lluny, ${fora.toFixed(1)} m`);
}
{ // fugir a posta, amb un impuls i a fons
  const v = nou(LLOCS.penell.clone().add(V(0, 6, 0))); let t = 0, fora = 0, t0 = -1, t1 = -1; v.vel.set(0, 14, 0); v.sura = true;
  while (t < 60 && t1 < 0) { v.pas(DT, { ...RES, endavant: 1, fons: true }, V(0, 1, 0)); t += DT; fora = Math.max(fora, v.proper.d); if (v.estat === 'torna' && t0 < 0) t0 = t; if (t0 > 0 && v.estat === 'vola') t1 = t; }
  mira('la torna cap a dins', t1 > 0 && t1 - t0 < 6, `surt als ${t0.toFixed(1)} s, fins a ${fora.toFixed(1)} m, i mana al cap de ${(t1 - t0).toFixed(1)} s`);
}
{ // el camí de la primera sortida, en línia recta: amb els brolladors i amb impulsos
  const e = LLOCS.escotilla, v = nou(PORTA); let t = 0; while (v.pos.distanceTo(e) > 3 && t < 120) { v.pas(DT, { ...RES, endavant: 1 }, cap(v.pos, t < 8 ? V(-60, -12, 0) : e)); t += DT; }
  mira('fins a la 4', t < 60, `${t.toFixed(0)} s a poc a poc`);
}
{ // el gel fins a la boca
  const v = nou(LLOCS.gelera.clone().add(V(4, 14, -14))), g = new Gel(v.pos.clone().add(V(1, 0, 0))), b = LLOCS.boca.p.clone().add(V(0, 2.2, 0)); v.agafaGel(g); let t = 0; const gs = [g];
  while (g.pos.distanceTo(b) > 2.4 && t < 90) { const c = cap(v.pos, v.pos.distanceTo(b) > 14 ? b.clone().add(V(0, 5, 0)) : b); v.pas(DT, { ...RES, endavant: v.pos.distanceTo(b) < 8 ? 0.35 : 1 }, c); v.pasGel(DT, gs, c); t += DT; }
  mira('el gel fins a la boca', t < 60, `${t.toFixed(0)} s, a ${v.vel.length().toFixed(1)} m/s`);
}
{ // la ronda: no travessa res, es veu venir, i darrere d'un dipòsit no la troba
  const mk = () => new Ruta(), P = { p: V(0, 0, 0), n: V(0, 1, 0), d: 0 }, v = nou(V(0, 30, 20)); let r = mk(), min = 1e9, on = ''; r.falta = 0;
  for (let i = 0; i < RUTA.dura * 60 + 5; i++) { r.pas(DT, V(0, -500, 0), mon); if (r.u >= 0) { v.busca(r.pos, P); if (P.d < min) { min = P.d; on = r.pos.toArray().map((x) => x.toFixed(0)).join(', '); } } }
  mira('la ronda no travessa res', min > 5, `${min.toFixed(1)} m, a (${on})`); mira("la ronda s'acaba", r.u === -1 && r.falta > 30, r.falta.toFixed(0) + ' s fins a la següent');
  const troba = (p) => { const q = mk(); q.falta = 0; for (let i = 0; i < RUTA.dura * 60; i++) if (q.pas(DT, p, mon)) return i / 60; return -1; };
  const fora = [230, 260, 300, 330, 360, 390, 420].map((g) => troba(aRoda(g, RADI + 9, 6))), dins = [230, 260, 300, 330, 360, 390, 420].map((g) => troba(aRoda(g, RADI - 7, -7)));
  mira('per la banda de fora, la troba sovint', fora.filter((x) => x > 0).length >= 3, fora.map((x) => x.toFixed(0)).join(' ')); mira('per la de dins i a sota, no', dins.filter((x) => x > 0).length <= 1, dins.map((x) => x.toFixed(0)).join(' '));
}
console.log(errors ? `${errors} errors` : 'tot bé'); process.exit(errors ? 1 : 0);
