/**
 * Per on s'hi va (1968): amb el vent no es veu res, i un cercle en línia recta portava contra el canal o contra una canonada. Una graella del camp, amb el que
 * topa, i de cada objectiu, els metres que en separen cada casella caminant. El cercle va al punt més llunyà del camí que es té al davant sense res al mig.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { AMPLE, LIMIT, PONTS, type Pont } from './formes';

const PAS = 1.2, NX = Math.ceil(LIMIT.x * 2 / PAS), NZ = Math.ceil((LIMIT.z1 - LIMIT.z0) / PAS), FL = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC;
const X = (i: number) => -LIMIT.x + (i % NX + 0.5) * PAS, Z = (i: number) => LIMIT.z0 + (Math.floor(i / NX) + 0.5) * PAS;
const casella = (x: number, z: number) => THREE.MathUtils.clamp(Math.floor((z - LIMIT.z0) / PAS), 0, NZ - 1) * NX + THREE.MathUtils.clamp(Math.floor((x + LIMIT.x) / PAS), 0, NX - 1);

export class Ruta {
  /** 1: hi ha alguna cosa. 2, 3 i 4: el tauler d'un pont, que pot ser tancat. */
  private graella = new Uint8Array(NX * NZ); private camps = new Map<number, Float32Array>(); private clau = ''; /** L'alçada de qui pregunta. */ private y = 0;
  constructor(private mon: RAPIER.World, private tancats: Record<Pont, boolean>) {
    const bola = new RAPIER.Ball(0.45), q = { x: 0, y: 0, z: 0, w: 1 }, ponts = Object.values(PONTS);
    for (let i = 0; i < this.graella.length; i++) {
      const x = X(i), z = Z(i), d = ponts.map((p) => Math.hypot(p.x - x, p.z - z)), k = d.findIndex((v) => v < 7);
      if (mon.intersectionWithShape({ x, y: 1.95, z }, q, bola, FL) || k < 0 && mon.intersectionWithShape({ x, y: 0.75, z }, q, bola, FL)) this.graella[i] = 1; else if (k >= 0 && d[k] < 3) this.graella[i] = 2 + k;
    }
  }
  private lliure(i: number): boolean { const g = this.graella[i]; return g === 0 || g > 1 && !this.tancats[(Object.keys(PONTS) as Pont[])[g - 2]]; }
  /** La casella lliure més propera. */
  private aprop(x: number, z: number): number { let m = -1, dm = 1e9; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const i = casella(x + a * PAS, z + b * PAS), d = Math.hypot(X(i) - x, Z(i) - z); if (d < dm && this.lliure(i)) { m = i; dm = d; } } return m; }
  private camp(fi: number): Float32Array {
    const c = JSON.stringify(this.tancats); if (c !== this.clau) { this.clau = c; this.camps.clear(); } let r = this.camps.get(fi); if (r) return r;
    r = new Float32Array(NX * NZ).fill(Infinity); r[fi] = 0; this.camps.set(fi, r); const cua: number[][] = [[fi]];      // (per calaixos de mig pas: n'hi ha prou)
    for (let n = 0; n < cua.length; n++) for (const i of cua[n] ?? []) { if (Math.floor(r[i] / PAS * 2) < n) continue; const cx = i % NX, cz = (i - cx) / NX;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b || cx + a < 0 || cx + a >= NX || cz + b < 0 || cz + b >= NZ) continue; const j = i + a + b * NX; if (!this.lliure(j) || a && b && !(this.lliure(i + a) && this.lliure(i + b * NX))) continue;
        const v = r[i] + PAS * (a && b ? Math.SQRT2 : 1); if (v < r[j] - 1e-4) { r[j] = v; (cua[Math.floor(v / PAS * 2)] ??= []).push(j); } } }
    return r;
  }
  /** Els metres que hi ha, caminant. */
  metres(de: THREE.Vector3, a: THREE.Vector3): number { const i = this.aprop(de.x, de.z), f = this.aprop(a.x, a.z); return i < 0 || f < 0 ? Infinity : this.camp(f)[i]; }
  private recte(x0: number, z0: number, x1: number, z1: number): boolean { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 0.5);
    // (2168) el primer metre i mig no es mira a la graella (hi sol ser arran d'una cosa); un raig baix diu si hi ha el mur del canal o una barana just al davant
    if (this.y < 0.3 && l > 0.3) { const d = { x: (x1 - x0) / l, y: 0, z: (z1 - z0) / l }; for (const s of [-0.2, 0.2]) if (this.mon.castRay(new RAPIER.Ray({ x: x0 - d.z * s, y: this.y + 0.65, z: z0 + d.x * s }, d), Math.min(l, 1.6), true, FL)) return false; }
    for (let k = 0; k <= n; k++) { const u = k / Math.max(1, n); if (u * l < 1.5) continue; if (!this.lliure(casella(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u))) return false; } return true; }
  /** (2048) Si el camí passa per un pont: el peu de la rampa d'aquest costat i, un cop hi és, el de l'altre. Un punt de dalt, mirat de costat, la deixava contra la barana. */
  private pelPont(de: THREE.Vector3, cami: number[]): { on: THREE.Vector3; fins: number } | null {
    const j = cami.findIndex((i) => this.graella[i] > 1), dalt = Object.values(PONTS).find((b) => Math.hypot(b.x - de.x, b.z - de.z) < AMPLE / 2 + 4); if (j < 0 && !dalt) return null; const p = j < 0 ? dalt! : PONTS[(Object.keys(PONTS) as Pont[])[this.graella[cami[j]] - 2]], c = Math.cos(p.gir), s = Math.sin(p.gir);
    const local = (x: number, z: number) => ({ u: (x - p.x) * c - (z - p.z) * s, v: (x - p.x) * s + (z - p.z) * c }), peu = AMPLE / 2 + 4.3, punt = (u: number) => new THREE.Vector3(p.x + u * c, 1, p.z - u * s);
    // ja baixa: fins al peu, recte, i no de biaix contra la barana
    if (j < 0) { const q = local(de.x, de.z); return Math.abs(q.v) < 1.7 && Math.abs(q.u) > 0.5 ? { on: punt(Math.sign(q.u) * peu), fins: -1 } : null; }
    let k = j; while (k < cami.length - 1 && this.graella[cami[k]] > 1) k++; const surt = Math.sign(local(X(cami[k]), Z(cami[k])).u) || 1, q = local(de.x, de.z);
    if (Math.abs(q.v) < 1.3 && Math.abs(q.u) < peu + 0.7) return { on: punt(surt * peu), fins: -1 };
    const on = punt(-surt * peu), m = cami.findIndex((i, n) => n >= j || Math.hypot(X(i) - on.x, Z(i) - on.z) < 1.3); return { on, fins: this.recte(de.x, de.z, on.x, on.z) ? -1 : Math.max(0, m) };
  }
  /** Cap on s'ha d'anar ara: l'objectiu mateix, si es té al davant; si no, el tros de camí més llunyà que s'hi té. */
  cap(de: THREE.Vector3, a: THREE.Vector3): { on: THREE.Vector3; metres: number } {
    this.y = de.y;
    const f = this.aprop(a.x, a.z); let i = this.aprop(de.x, de.z); const dreta = Math.hypot(a.x - de.x, a.z - de.z); if (i < 0 || f < 0) return { on: a, metres: dreta }; const c = this.camp(f); if (!Number.isFinite(c[i])) return { on: a, metres: dreta };
    const metres = Math.max(c[i], dreta), cami = [i];
    while (i !== f) { let s = i; for (const d of [1, -1, NX, -NX, NX + 1, NX - 1, 1 - NX, -1 - NX]) if (c[i + d] < c[s] && (Math.abs(d) === 1 || Math.abs(d) === NX || this.lliure(i + Math.sign(d) * NX) && this.lliure(i + d - Math.sign(d) * NX))) s = i + d; if (s === i) break; cami.push(i = s); }
    const pont = this.pelPont(de, cami); if (pont && pont.fins < 0) return { on: pont.on, metres }; if (!pont && this.recte(de.x, de.z, X(f), Z(f))) return { on: a, metres: dreta };
    let millor = -1; for (const k of pont ? cami.slice(0, pont.fins + 1) : cami) if (this.recte(de.x, de.z, X(k), Z(k))) millor = k; if (millor < 0) millor = cami[Math.min(3, cami.length - 1)];
    return { on: new THREE.Vector3(X(millor), 1, Z(millor)), metres };
  }
}
