/**
 * (1834) Les reixes del muntacàrregues. La gàbia en té una a cada banda de sortida, de tisora: es pleguen cap a un costat i viatgen amb ella. Les dels
 * pisos es fiquen dins de la paret. En estirar el fre es tanquen i llavors arrenca; en arribar, només s'obre la del costat on hi ha pis.
 */
import * as THREE from 'three/webgpu';

const TEMPS = 0.75, ALT = 2.15;
/** De 0 (oberta) a 1 (tancada), a pas constant però amb l'arrencada i la frenada toves. */
class Corre {
  t = 1; private volia = true;
  /** Torna `true` si s'ha mogut. */
  mou(dt: number, tancada: boolean): boolean { this.volia = tancada; const v = tancada ? 1 : 0; if (this.t === v) return false; this.t = THREE.MathUtils.clamp(this.t + Math.sign(v - this.t) * dt / TEMPS, 0, 1); return true; }
  salta(tancada: boolean): void { this.volia = tancada; this.t = tancada ? 1 : 0; }
  get k(): number { return this.t * this.t * (3 - 2 * this.t); }
  get quieta(): boolean { return this.t === (this.volia ? 1 : 0); }
}

/** Una reixa de tisora: muntants que s'ajunten i creus que s'aixequen. De z0 a z1, plegada cap a z0. */
export class Tisora extends Corre {
  private malla: THREE.InstancedMesh; private n: number; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private p = new THREE.Vector3(); private e = new THREE.Vector3();
  constructor(pare: THREE.Object3D, private x: number, private z0: number, private z1: number) {
    super(); this.n = Math.round((z1 - z0) / 0.24);
    const mat = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#565d62'), roughness: 0.5, metalness: 0.35 });
    this.malla = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, this.n + 1 + this.n * 6 + 5); this.malla.castShadow = this.malla.receiveShadow = true; this.malla.frustumCulled = false; pare.add(this.malla); this.pinta();
  }
  private peca(i: number, y: number, z: number, w: number, h: number, d: number, gir = 0, dx = 0): void { this.malla.setMatrixAt(i, this.m.compose(this.p.set(this.x + dx, y, z), this.q.setFromAxisAngle(X, gir), this.e.set(w, h, d))); }
  pinta(): void {
    const { n, z0, z1 } = this, c = THREE.MathUtils.lerp(0.032, (z1 - z0) / n, this.k), L = (z1 - z0) / n * 1.32, dy = Math.sqrt(L * L - c * c), gir = Math.atan2(c, dy); let i = 0;
    for (let k = 0; k <= n; k++) this.peca(i++, 0.03 + ALT / 2, z0 + k * c, 0.02, ALT, k === n ? 0.045 : 0.018);
    for (const y of [0.4, 1.1, 1.8]) for (let k = 0; k < n; k++) for (const s of [1, -1]) this.peca(i++, y, z0 + (k + 0.5) * c, 0.006, L + 0.02, 0.02, s * gir, s * 0.013);
    // el que no es mou: els dos muntants, la guia de dalt i la de baix; i l'agafador, que va amb la punta
    for (const z of [z0 - 0.05, z1 + 0.05]) this.peca(i++, 1.35, z, 0.05, 2.7, 0.05);
    this.peca(i++, 0.03 + ALT + 0.03, (z0 + z1) / 2, 0.05, 0.05, z1 - z0 + 0.1); this.peca(i++, 0.006, (z0 + z1) / 2, 0.05, 0.012, z1 - z0 + 0.1);
    this.peca(i++, 1.05, z0 + n * c - 0.005, 0.07, 0.16, 0.028); this.malla.instanceMatrix.needsUpdate = true;
  }
  mou(dt: number, tancada: boolean): boolean { const r = super.mou(dt, tancada); if (r) this.pinta(); return r; }
  salta(tancada: boolean): void { super.salta(tancada); this.pinta(); }
}
const X = new THREE.Vector3(1, 0, 0);

/** Una reixa de pis: corre `lluny` metres i es fica dins de la paret. */
export class Corredissa extends Corre {
  private z: number;
  constructor(private grup: THREE.Object3D, private lluny: number) { super(); this.z = grup.position.z; }
  private pinta(): void { this.grup.position.z = this.z + (1 - this.k) * this.lluny; }
  mou(dt: number, tancada: boolean): boolean { const r = super.mou(dt, tancada); if (r) this.pinta(); return r; }
  salta(tancada: boolean): void { super.salta(tancada); this.pinta(); }
}
