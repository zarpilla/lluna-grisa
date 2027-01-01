/**
 * La banderola de l'Iri: un tros de la corda de banderoles de l'última festa del poble (carrer.ts, `banderoles`), amb els mateixos colors i la
 * mateixa corda fosca. La fan servir la part 5 (tapar la reixa de la cambra, a la mà) i l'epíleg (penjada a la finestra de la cabina).
 * `posa` la torna a fer seguint una línia de punts (en coordenades del món): la corda penja una mica a cada tram i els triangles hi van a
 * `pas` metres l'un de l'altre; si la corda és curta, n'hi caben menys (la resta no es veu). Es pot cridar cada fotograma (a la mà).
 */
import * as THREE from 'three/webgpu';
import { Fn, attribute, positionLocal, sin, time, uniform, vec3 } from 'three/tsl';

/** Els colors de carrer.ts (si es canvien allà, també aquí). */
const K = ['#5f8f8e', '#c2973f', '#b3604d', '#d8cfb8', '#5b768c'].map((c) => new THREE.Color(c)), FOSC = new THREE.Color('#3b352d');
const MAXC = 120, GRUIX = 0.012;

export class Banderola {
  readonly mesh: THREE.Mesh;
  /** Quant es mouen les puntes (0, quietes). */
  readonly aire = uniform(0.35);
  private g = new THREE.BufferGeometry(); private p: Float32Array; private nc = (MAXC - 1) * 6;

  constructor(private n: number, private pas = 0.36, private alt = 0.3) {
    const nv = this.nc + n * 3; this.p = new Float32Array(nv * 3);
    const col = new Float32Array(nv * 3), mou = new Float32Array(nv * 2);
    for (let i = 0; i < this.nc; i++) FOSC.toArray(col, i * 3);
    for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) { const v = this.nc + j * 3 + k; K[(j * 2 + (j >> 2)) % 5].toArray(col, v * 3); mou[v * 2] = k === 2 ? 1 : 0; mou[v * 2 + 1] = j * 0.9; }
    this.g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('color', new THREE.BufferAttribute(col, 3)); this.g.setAttribute('mou', new THREE.BufferAttribute(mou, 2));
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide }), w = attribute('mou', 'vec2') as any, aire = this.aire;
    m.colorNode = attribute('color', 'vec3') as any;
    // la tela: la punta de cada triangle va i ve una mica (la corda, no)
    m.positionNode = Fn(() => { const x = sin(time.mul(2.3).add(w.y)).mul(0.6).add(sin(time.mul(3.9).add(w.y.mul(1.7))).mul(0.4)); return positionLocal.add(vec3(x.mul(0.7), 0, x).mul(w.x.mul(aire).mul(0.06))); })();
    this.mesh = new THREE.Mesh(this.g, m); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }

  /** La corda per aquests punts; `cau`: quant penja cada tram, en fracció del seu llarg; `costat`: cap on surten els triangles on la corda va dreta avall (si no, s'hi estiraven: 1744). */
  /** `terra`: a quina alçada hi ha el terra, si la corda hi arriba: els triangles s'hi queden estirats (2050). */
  posa(punts: THREE.Vector3[], cau = 0.08, costat?: THREE.Vector3, terra?: number): void {
    let total = 0; for (let i = 1; i < punts.length; i++) total += punts[i].distanceTo(punts[i - 1]);
    const pas = Math.max(0.03, total / (MAXC - punts.length)), D: THREE.Vector3[] = [];
    for (let s = 0; s < punts.length - 1; s++) {
      const a = punts[s], b = punts[s + 1], L = a.distanceTo(b), k = Math.max(1, Math.ceil(L / pas));
      for (let i = s ? 1 : 0; i <= k; i++) { const t = i / k; D.push(a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - cau * L * 4 * t * (1 - t))); if (terra !== undefined) for (const q of D) q.y = Math.max(q.y, terra + 0.012); }
    }
    const S = [0]; for (let i = 1; i < D.length; i++) S.push(S[i - 1] + D[i].distanceTo(D[i - 1]));
    const at = (s: number) => { let i = 1; while (i < D.length - 1 && S[i] < s) i++; const k = (s - S[i - 1]) / Math.max(1e-6, S[i] - S[i - 1]); return D[i - 1].clone().lerp(D[i], THREE.MathUtils.clamp(k, 0, 1)); };
    const p = this.p; p.fill(0); let v = 0; const put = (q: THREE.Vector3) => { p[v * 3] = q.x; p[v * 3 + 1] = q.y; p[v * 3 + 2] = q.z; v++; };
    for (let i = 0; i < Math.min(D.length, MAXC) - 1; i++) { const a = D[i], b = D[i + 1], a2 = a.clone().setY(a.y - GRUIX), b2 = b.clone().setY(b.y - GRUIX); put(a); put(b); put(b2); put(a); put(b2); put(a2); }
    v = this.nc; const L = S[S.length - 1], n = Math.min(this.n, Math.floor(L / this.pas)), o = (L - n * this.pas) / 2;
    for (let j = 0; j < n; j++) { const e = at(o + j * this.pas + this.pas * 0.12), g = at(o + (j + 1) * this.pas - this.pas * 0.12), punta = e.clone().lerp(g, 0.5).setY(Math.min(e.y, g.y) - this.alt);
      if (costat) { const dret = Math.abs(g.y - e.y) / Math.max(1e-6, e.distanceTo(g)); punta.lerp(e.clone().lerp(g, 0.5).addScaledVector(costat, this.alt * 0.85).setY((e.y + g.y) / 2 - this.alt * 0.5), THREE.MathUtils.smoothstep(dret, 0.45, 0.85)); }
      if (terra !== undefined && punta.y < terra) { const q = THREE.MathUtils.clamp((terra - punta.y) / this.alt, 0, 1), dx = g.x - e.x, dz = g.z - e.z, l = Math.hypot(dx, dz) || 1, s = j % 3 ? 1 : -1; punta.set(punta.x - dz / l * this.alt * q * s, terra, punta.z + dx / l * this.alt * q * s); }
      put(e); put(g); put(punta); }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}
