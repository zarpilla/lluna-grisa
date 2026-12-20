/**
 * La trena: una cadena de punts amb pes que penja del cap (Verlet). Es queda enrere quan arrenca, bota a cada passa, s'aixeca una
 * mica amb l'aire quan corre i no travessa l'esquena. Els ossos (Trena1…Trena6) els posa models/iri_real/a6.py.
 */
import * as THREE from 'three/webgpu';

// gravetat (m/s²); fregament de l'aire (1/s); tornada a la forma de repòs (1/s²), i fregament respecte del cos (1/s): és pèl trenat, no una corda
const G = 9, AIRE = 1.3, FORMA = 45, COS = 5, PAS = 1 / 120;
const A = new THREE.Vector3(), B = new THREE.Vector3(), Q = new THREE.Quaternion();

export class Trena {
  readonly ossos: THREE.Bone[] = [];
  readonly p: THREE.Vector3[] = [];
  private abans: THREE.Vector3[] = []; private formaAbans: THREE.Vector3[] = [];
  private llarg: number[] = [];
  private repos: THREE.Vector3[] = [];              // cada punt, vist des de l'esquena
  private davant = new THREE.Vector3();             // cap on és el davant, vist des de l'esquena
  private t = 0; private arrel = new THREE.Vector3();

  /** S'ha de cridar amb el model en repòs i mirant cap a +z. Torna null si el model no en té. */
  static de(ossos: Map<string, THREE.Bone>): Trena | null {
    const esquena = ossos.get('Spine2'); if (!esquena || !ossos.has('Trena2')) return null;
    const t = new Trena(esquena); for (let i = 1; ossos.has(`Trena${i}`); i++) t.ossos.push(ossos.get(`Trena${i}`)!);
    t.ossos.forEach((o, i) => { const q = o.getWorldPosition(new THREE.Vector3()); t.p.push(q); t.abans.push(q.clone()); t.repos.push(esquena.worldToLocal(q.clone())); if (i) t.llarg.push(q.distanceTo(t.p[i - 1])); });
    t.davant.set(0, 0, 1).applyQuaternion(esquena.getWorldQuaternion(Q).invert()); t.arrel.copy(t.p[0]);
    return t;
  }
  private constructor(private esquena: THREE.Bone) {}

  /** Els ossos ja són a la pose del fotograma. Després, cada os i ha d'apuntar a p[i+1] − p[i]. */
  pas(dt: number): void {
    const { p, abans } = this, n = p.length, on = this.ossos[0].getWorldPosition(A).clone(), q = this.esquena.getWorldQuaternion(Q), d = B.copy(this.davant).applyQuaternion(q).clone(), forma = this.repos.map((r) => this.esquena.localToWorld(r.clone()));
    if (on.distanceTo(this.arrel) > 0.6) { const m = on.clone().sub(forma[0]); for (let i = 0; i < n; i++) { p[i].copy(forma[i]).add(m); abans[i].copy(p[i]); } this.formaAbans = forma; this.arrel.copy(on); this.t = 0; return; }
    this.t = Math.min(this.t + dt, 0.1); const k = Math.floor(this.t / PAS); this.t -= k * PAS; const de = this.arrel.clone(), frega = Math.exp(-AIRE * PAS), fa = this.formaAbans, cos = 1 - Math.exp(-COS * PAS);
    for (let s = 1; s <= k; s++) {
      abans[0].copy(p[0]); p[0].lerpVectors(de, on, s / k);
      for (let i = 1; i < n; i++) {
        const x = p[i], v = A.copy(x).sub(abans[i]).multiplyScalar(frega); v.lerp(B.copy(forma[i]).sub(fa[i]).divideScalar(k), cos); abans[i].copy(x);
        x.add(v).addScaledVector(B.copy(fa[i]).lerp(forma[i], s / k).sub(x), FORMA * PAS * PAS); x.y -= G * PAS * PAS;
      }
      for (let it = 0; it < 3; it++) for (let i = 1; i < n; i++) {
        // cada tros fa sempre el mateix (el de dalt hi pesa més), i cap punt passa de l'esquena endins
        const v = A.copy(p[i]).sub(p[i - 1]), l = v.length() || 1e-4, e = (l - this.llarg[i - 1]) / l; if (i === 1) p[i].addScaledVector(v, -e); else { p[i].addScaledVector(v, -e * 0.65); p[i - 1].addScaledVector(v, e * 0.35); }
        const dins = B.copy(p[i]).sub(forma[i]).dot(d); if (dins > 0) { p[i].addScaledVector(d, -dins); abans[i].lerp(p[i], 0.15); }
      }
    }
    if (k) { this.arrel.copy(on); this.formaAbans = forma; }
  }
}
