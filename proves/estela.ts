/** L'estela de la barca, sense navegador: `npx tsx proves/estela.ts [imatge.pgm]`. La barca avança recte 8 s a 2,5 m/s; diu l'alçada de les ones i quant triga cada pas. */
import { writeFileSync } from 'node:fs';
import { CampOnes } from '../src/gris/estela';

const c = new CampOnes(), { N, D } = CampOnes, V = 2.5; let z = 0; c.centra(0, 0); const t0 = performance.now();
for (let k = 0; k < 480; k++) { z += V / 60; c.centra(0, z - 2.5); c.buc(0, z, 0, 0.62, V, 1.1); c.pas(); }
const ms = (performance.now() - t0) / 480, a = (x: number, zz: number) => c.h[Math.round(zz / D - c.j0) * N + Math.round(x / D - c.i0)];
let mx = 0, mn = 0; for (const h of c.h) { if (!Number.isFinite(h)) throw new Error('ha petat'); mx = Math.max(mx, h); mn = Math.min(mn, h); }
console.log({ ms: +ms.toFixed(2), max: +mx.toFixed(3), min: +mn.toFixed(3), proa: +a(0, z + 2.2).toFixed(3), costat: [0.6, 0.8, 1, 1.5, 2, 3].map((x) => +a(x, z).toFixed(3)), darrere: [0, 0.5, 1, 2, 3, 4].map((x) => +a(x, z - 5).toFixed(3)) });
if (Math.abs(a(1, z) - a(-1, z)) > 0.02 || mx > 0.19 || mx < 0.02) throw new Error("l'estela no és com hauria de ser");
if (process.argv[2]) writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P5\n${N} ${N}\n255\n`), Buffer.from(Uint8Array.from(c.h, (h) => Math.max(0, Math.min(255, 128 + h * 900))))]));
// la guarda, quieta a sobre i després passant a 24 m/s: s'enfonsa una mica i no peta
{ const a = new CampOnes(); a.centra(0, 0); let x = 0; const t1 = performance.now(); for (let k = 0; k < 360; k++) { if (k > 240) x += 24 / 60; a.centra(x, 0); a.aire(x, 0, 1, k / 60, k > 240 ? 24 : 0); a.pas(); if (k === 239) resum('quieta'); } resum('passant');
  function resum(que: string) { let mx = 0, mn = 0, q = 0, topall = 0; for (const h of a.h) { if (!Number.isFinite(h)) throw new Error('ha petat'); mx = Math.max(mx, h); mn = Math.min(mn, h); q += h * h; if (h <= -0.159 || h >= 0.199) topall++; } console.log(que, { max: +mx.toFixed(3), min: +mn.toFixed(3), rms: +Math.sqrt(q / a.h.length).toFixed(4), topall, ms: +((performance.now() - t1) / 240).toFixed(2) }); if (topall > 400) throw new Error('massa força'); } }
