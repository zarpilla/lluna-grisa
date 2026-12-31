/**
 * La corda del paracaigudes de frenada, quan la Llavor torna a volar (salt.ts). Al model (models/nau.py, paracaigudes) és un tros de la runa, que no es mou: aquí
 * se'n treu, i en el seu lloc n'hi ha una de debò, lligada per una punta als cordons de la tela i per l'altra al ganxo de popa, fins que tiba i se'n deixa anar.
 */
import * as THREE from 'three/webgpu';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), N = 56, CARES = 6, GRUIX = 0.021, PES = 5.5;

/** Treu de `runa` la peça que passa per `punt` (coordenades de la malla) i torna els seus vèrtexs, o null si no l'hi troba. */
function arrenca(runa: THREE.Mesh, punt: THREE.Vector3): THREE.Vector3[] | null {
  const g = runa.geometry, p = g.attributes.position, idx = g.index!.array, pare = new Int32Array(p.count).map((_, i) => i), q = V();
  const arrel = (i: number) => { while (pare[i] !== i) { pare[i] = pare[pare[i]]; i = pare[i]; } return i; }, junts = new Map<string, number>();
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`, a = junts.get(k); if (a === undefined) junts.set(k, i); else pare[arrel(i)] = arrel(a); }      // (les costures de la textura parteixen vèrtexs)
  for (let t = 0; t < idx.length; t += 3) { const a = arrel(idx[t]); pare[arrel(idx[t + 1])] = a; pare[arrel(idx[t + 2])] = a; }
  let millor = 0.6, r = -1; for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i) - punt.x, (p.getY(i) - punt.y) * 0.5, p.getZ(i) - punt.z); if (d < millor) { millor = d; r = arrel(i); } } if (r < 0) return null;
  const resta: number[] = [], seus = new Set<number>(); for (let t = 0; t < idx.length; t += 3) if (arrel(idx[t]) === r) for (let k = 0; k < 3; k++) seus.add(idx[t + k]); else resta.push(idx[t], idx[t + 1], idx[t + 2]);
  const punts = [...seus].map((i) => q.fromBufferAttribute(p, i).clone()); g.setIndex(resta); return punts;
}

export class Corda {
  /** Quant tiba (0–1), i si encara va lligada a la nau. */
  tensio = 0; lligada = true;
  private p: THREE.Vector3[] = []; private abans: THREE.Vector3[] = []; private tram = 0; private llarg = 0; private malla: THREE.Mesh; private pos: Float32Array; private quieta = 0;

  /** `ganxo`: on és, al món, la punta de la nau. Torna null si el model no té la corda. */
  static de(runa: THREE.Mesh, ganxo: THREE.Vector3, escena: THREE.Object3D, terra: (x: number, z: number) => number): Corda | null {
    runa.updateWorldMatrix(true, false); const v = arrenca(runa, runa.worldToLocal(ganxo.clone())); if (!v || v.length < 20) return null; for (const x of v) x.applyMatrix4(runa.matrixWorld);
    // l'eix: es talla a llesques, de la punta de la nau a la més llunyana, i se'n fa el mig
    const lluny = v.reduce((a, b) => (b.distanceToSquared(ganxo) > a.distanceToSquared(ganxo) ? b : a)), dir = lluny.clone().sub(ganxo).setY(0), L = dir.length(); dir.normalize();
    const M = 40, suma = Array.from({ length: M + 1 }, () => ({ s: V(), n: 0 })); for (const x of v) { const k = THREE.MathUtils.clamp(Math.round(x.clone().sub(ganxo).dot(dir) / L * M), 0, M); suma[k].s.add(x); suma[k].n++; }
    const eix = [ganxo.clone(), ...suma.slice(1).filter((c) => c.n).map((c) => c.s.divideScalar(c.n))]; return new Corda(eix, escena, terra);
  }
  private constructor(eix: THREE.Vector3[], escena: THREE.Object3D, private sol: (x: number, z: number) => number) {
    const c = new THREE.CatmullRomCurve3(eix, false, 'centripetal'); this.llarg = c.getLength(); this.tram = this.llarg / (N - 1); this.p = c.getSpacedPoints(N - 1); this.abans = this.p.map((x) => x.clone());
    const g = new THREE.BufferGeometry(), ix: number[] = []; this.pos = new Float32Array(N * CARES * 3); for (let i = 0; i < N - 1; i++) for (let k = 0; k < CARES; k++) { const a = i * CARES + k, b = i * CARES + (k + 1) % CARES; ix.push(a, b, a + CARES, b, b + CARES, a + CARES); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * CARES * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(ix);
    this.malla = new THREE.Mesh(g, new THREE.MeshStandardNodeMaterial({ color: '#a99c80', roughness: 0.92 })); this.malla.castShadow = this.malla.receiveShadow = true; this.malla.frustumCulled = false; escena.add(this.malla); this.pinta();
  }
  /** Cap a on es mira, per veure-la: a un terç de la punta de la nau. */
  get mig(): THREE.Vector3 { return this.p[Math.round(N / 3)]; }
  /** Se'n deixa anar: el que tibava la tira enrere, amb una fuetada que en corre fins a la tela. */
  deixa(): void {
    if (!this.lligada) return; this.lligada = false; const cap = this.p[N - 1].clone().sub(this.p[0]).normalize();
    for (let i = 0; i < N - 1; i++) { const k = (1 - i / (N - 1)) ** 1.6; this.abans[i].addScaledVector(cap, -0.055 * k).add(V(0, -0.034 * k * (1 + 0.5 * Math.sin(i * 0.9)), 0)).addScaledVector(V(cap.z, 0, -cap.x), 0.02 * k * Math.sin(i * 0.45)); }
  }
  private terra(x: number, z: number): number { const h = this.sol(x, z); return Number.isNaN(h) ? -1e9 : h; }
  /** `ganxo`: on és ara el de la nau (mentre hi va lligada). */
  pas(dt: number, ganxo: THREE.Vector3): void {
    if (this.quieta > 8) return; if (!this.lligada) this.quieta += dt; const P = this.p, A = this.abans, F = 1 / 120, n = Math.min(6, Math.max(1, Math.round(dt / F))), de = P[0].clone(), q = V();
    for (let s = 1; s <= n; s++) {
      for (let i = 0; i < N - 1; i++) { const terra = this.terra(P[i].x, P[i].z) + GRUIX, baix = P[i].y < terra + 0.01, fr = baix ? 0.8 : 0.996; q.copy(P[i]); P[i].add(V((P[i].x - A[i].x) * fr, (P[i].y - A[i].y) * 0.996 - PES * F * F, (P[i].z - A[i].z) * fr)); A[i].copy(q); }
      if (this.lligada) P[0].lerpVectors(de, ganxo, s / n);
      for (let k = 0; k < 14; k++) {
        for (let i = 0; i < N - 1; i++) {
          const a = P[i], b = P[i + 1], l = q.subVectors(b, a).length(); if (l <= this.tram && l > 0) continue; q.multiplyScalar((l - this.tram) / Math.max(l, 1e-6)); const fa = i === 0 && this.lligada, fb = i === N - 2;      // (una corda només estira)
          if (fa && fb) continue; if (!fa) a.addScaledVector(q, fb ? 1 : 0.5); if (!fb) b.addScaledVector(q, fa ? -1 : -0.5);
        }
      }
      for (let i = this.lligada ? 1 : 0; i < N - 1; i++) { const t = this.terra(P[i].x, P[i].z) + GRUIX; if (P[i].y < t) P[i].y = t; }
    }
    this.tensio = this.lligada ? THREE.MathUtils.smoothstep(P[0].distanceTo(P[N - 1]) / this.llarg, 0.93, 0.995) : 0; this.pinta();
  }
  private pinta(): void {
    const P = this.p, t = V(), u = V(), w = V(), no = this.malla.geometry.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      t.subVectors(P[Math.min(N - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); u.set(-t.z, 0, t.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); w.crossVectors(t, u);
      for (let k = 0; k < CARES; k++) { const a = k / CARES * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), j = i * CARES + k, x = u.x * c + w.x * s, y = u.y * c + w.y * s, z = u.z * c + w.z * s; no.setXYZ(j, x, y, z); this.pos[j * 3] = P[i].x + x * GRUIX; this.pos[j * 3 + 1] = P[i].y + y * GRUIX; this.pos[j * 3 + 2] = P[i].z + z * GRUIX; }
    }
    this.malla.geometry.attributes.position.needsUpdate = true; no.needsUpdate = true;
  }
}
