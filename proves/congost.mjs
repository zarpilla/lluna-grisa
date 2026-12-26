// El vol pel congost, de Cabal a la presa, sense navegador (1637): quant dura, si s'encalla o xoca, i què passa si es pilota malament. Ús: npx tsx proves/congost.mjs
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three/webgpu';
import { alcada, alCongost, alEsquerda, CABAL, corredor, GOLA, trams } from '../src/gris/vall.ts';
import { GuardaVol } from '../src/gris/vol.ts';
import { Congost, LLOCS_CONGOST, RUTA_CONGOST as balises, SURT_CABAL } from '../src/gris/congost.ts';

await RAPIER.init(); const mon = new RAPIER.World({ x: 0, y: 0, z: 0 }); let mal = 0; const mira = (n, be, que) => { if (!be) mal++; console.log(be ? 'bé ' : 'MAL', n, '·', que); };
// el terreny, com al joc: trossos de 128 m, i els llocs del congost
const T = 128, m = 129, fets = new Map(); const A = (x, z) => { const i = Math.floor(x / T), j = Math.floor(z / T), k = i + '_' + j; if (!fets.has(k)) { const h = new Float32Array(m * m); for (let u = 0; u < m; u++) for (let v = 0; v < m; v++) h[v + u * m] = alcada(i * T + u, j * T + v); fets.set(k, h); mon.createCollider(RAPIER.ColliderDesc.heightfield(m - 1, m - 1, h, { x: T, y: 1, z: T }).setTranslation((i + 0.5) * T, 0, (j + 0.5) * T)); mon.step(); }
  const h = fets.get(k), a = x - i * T, b = z - j * T, u = Math.min(m - 2, Math.floor(a)), v = Math.min(m - 2, Math.floor(b)), fu = a - u, fv = b - v, q = (u, v) => h[v + u * m]; return (q(u, v) * (1 - fu) + q(u + 1, v) * fu) * (1 - fv) + (q(u, v + 1) * (1 - fu) + q(u + 1, v + 1) * fu) * fv; };
for (let i = 8.6; i <= CABAL + 0.3; i += 0.1) { const p = alCongost(i); for (const d of [-80, 0, 80]) A(p.x - p.uz * d, p.z + p.ux * d); }
const C = new Congost(new THREE.Group(), mon); await C.carrega(); mon.step();
const F = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
function vola(nom, { fons, desvia = () => [0, 0, 0], fps = 60, limit = 200, esq = false }) {
  const g = new GuardaVol(mon, A, () => 640, corredor), y0 = A(SURT_CABAL.x, SURT_CABAL.z) + 12; g.pos.set(SURT_CABAL.x, y0, SURT_CABAL.z); g.rumb = Math.PI + SURT_CABAL.gir; const r0 = Math.atan2(balises[0].x - g.pos.x, balises[0].z - g.pos.z);
  let tMa = 0, t = 0, s = 0, lent = 0, prop = 99, on = '', per = 0, fora = 0; const avis = {}, pas = {}; if (Math.abs(Math.sin((g.rumb - r0) / 2)) > 0.5) mira(nom + ': surt de cara', false, g.rumb.toFixed(2) + ' i la balisa, ' + r0.toFixed(2));
  while (s < balises.length && t < limit) {
    // (per l'esquerda: d'un punt del fil al següent, i a la gola, sense l'estabilitzador)
    const tr = esq && trams(g.pos.x, g.pos.z), dins = tr && s >= 4 && s < 7, e = dins && alEsquerda(Math.max(0, (tr.eE < 30 ? tr.esquerda : 8) - 0.45)); if (dins && tr.esquerda < 0.3 && tr.eE < 20) s = 7; if (tr) { const ma = dins && tr.eE < 20 && tr.esquerda < GOLA.de && tr.esquerda > GOLA.a; if (ma && !g.ma) { g.vel.multiplyScalar(0.1); tMa -= t; } if (!ma && g.ma) tMa += t; g.ma = ma; }
    const b = e ? { ...e, alt: 12 } : balises[s], y = A(b.x, b.z) + b.alt, [dy, c, am] = desvia(t), yaw = Math.atan2(b.x - g.pos.x, b.z - g.pos.z) + Math.PI + dy;
    g.pas(1 / fps, { endavant: 1, costat: c, amunt: am || Math.max(-1, Math.min(1, (y - g.pos.y) / 4)), fons }, yaw); t += 1 / fps;
    if (!e && Math.hypot(b.x - g.pos.x, b.z - g.pos.z) < 30) s++; if (!g.ma && t > 4 && g.vel.length() < 5) lent += 1 / fps; if (g.avis) avis[g.avis] = (avis[g.avis] || 0) + 1 / fps;
    const q = mon.projectPoint(g.pos, true, F); if (q) { const d = Math.hypot(q.point.x - g.pos.x, q.point.y - g.pos.y, q.point.z - g.pos.z); if (d < prop) { prop = d; on = g.pos.toArray().map(Math.round).join(','); } if (q.isInside) per++; }
    for (const [k, i] of Object.entries(LLOCS_CONGOST)) if (k === 'pont' || k === 'arc' || k === 'canonada') { const p = alCongost(i); if (Math.hypot(p.x - g.pos.x, p.z - g.pos.z) < 8 + Math.abs((g.pos.x - p.x) * -p.uz + (g.pos.z - p.z) * p.ux)) pas[k] = Math.round(g.pos.y - p.y); }
    const k = corredor(g.pos.x, g.pos.z); if (k && !g.ma) fora = Math.min(fora, k.d);
  }
  const q = Object.entries(avis).map(([k, v]) => `${k} ${v.toFixed(1)} s`).join(', ');
  return { cops: g.cops, tMa, pas, t, s, lent, prop, per, fora, txt: `${t.toFixed(0)} s, ${s}/${balises.length} balises; el més a prop, ${prop.toFixed(1)} m (${on}); a poc a poc, ${lent.toFixed(1)} s; fora del corredor, ${(-fora).toFixed(1)} m; avisos: ${q || 'cap'}; alçades ${JSON.stringify(pas)}` };
}
let r = vola('a fons', { fons: true }); mira('a fons', r.s === balises.length && r.t < 75 && r.prop > 2.5 && !r.per && r.lent < 1, r.txt); mira('passa per sota del pont i de l’arc', r.pas.pont < 30 && r.pas.arc < 32, JSON.stringify(r.pas));
r = vola('normal', { fons: false }); mira('normal', r.s === balises.length && r.t < 110 && r.prop > 2.5 && !r.per && r.lent < 1, r.txt);
r = vola('a 20 fps', { fons: true, fps: 20 }); mira('a 20 fps', r.s === balises.length && r.prop > 2 && !r.per, r.txt);
for (const [n, d] of [['fent esses', (t) => [Math.sin(t * 1.1) * 0.9, 0, 0]], ['enganxada a la dreta', () => [0, 1, 0]], ['enganxada a l’esquerra', () => [0, -1, 0]], ['arran de terra', () => [0, 0, -1]], ['amunt tant com pot', () => [0, 0, 1]]]) { r = vola(n, { fons: true, desvia: d }); mira(n, r.s === balises.length && r.prop > 1.5 && !r.per && r.fora > -8, r.txt); }
r = vola('per l’esquerda', { fons: false, esq: true }); mira('per l’esquerda', r.s === balises.length && r.t < 140 && r.cops < 6 && !r.per, `${r.txt}; a mà, ${r.tMa.toFixed(0)} s, ${r.cops} cops`);
r = vola('esquerda, sense corregir', { fons: true, esq: true, desvia: (t) => [Math.sin(t * 0.7) * 0.6, 1, 0] }); mira('per l’esquerda, malament', r.s === balises.length && !r.per, `${r.txt}; a mà, ${r.tMa.toFixed(0)} s, ${r.cops} cops`);
{ // enrere, cap a Cabal: no se'n pot anar
  const g = new GuardaVol(mon, A, () => 640, corredor); g.pos.set(SURT_CABAL.x, A(SURT_CABAL.x, SURT_CABAL.z) + 14, SURT_CABAL.z); let z = 0; const p = alCongost(CABAL); for (let i = 0; i < 1200; i++) { g.pas(1 / 60, { endavant: 1, costat: 0, amunt: 0, fons: true }, Math.atan2(p.ux, p.uz) + Math.PI); z = Math.min(z, g.pos.z); } mira('no se’n pot anar per Cabal', z > SURT_CABAL.z - 75, `${(SURT_CABAL.z - z).toFixed(0)} m enrere`); }
console.log(mal ? `${mal} coses malament` : 'Tot bé.'); process.exit(mal ? 1 : 0);
