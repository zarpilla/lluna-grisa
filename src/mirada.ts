// Els ulls: es queden quiets en un punt mentre el cap es mou (giren al revés que ell), i de tant en tant fan un salt curt.
// Quan el cap gira, els ulls hi van primer. Les parpelles parpellegen i acompanyen la mirada amunt i avall.
import * as THREE from 'three/webgpu';

const G = Math.PI / 180, TANCA = 30 * G;                    // el gir de la parpella per tancar l'ull (models/iri_real/a6.py)
const MAXX = 15 * G, AMUNT = 7 * G, AVALL = 10 * G;         // fins on giren dins del cap
const F = new THREE.Quaternion(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3();
const atzar = (a: number, b: number): number => a + Math.random() * (b - a), volta = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Mirada {
  private peces: { o: THREE.Object3D; rep: THREE.Quaternion; ull: boolean }[] = [];
  private lligat = new THREE.Quaternion(); private deslligat = new THREE.Quaternion();
  private gx = 0; private gy = 0;                           // on mira, en angles del món
  private x = 0; private y = 0;                             // on són els ulls dins del cap
  private cx = 0; private vx = 0; private espera = 0; private primer = true;
  private fix = false; private fx = 0; private fy = 0;
  private clic = 1; private proper = atzar(1, 4);

  private constructor(private cap: THREE.Object3D) {}

  /** Null si el model no té ossos als ulls. */
  static de(arrel: THREE.Object3D, ossos: Map<string, THREE.Bone>): Mirada | null {
    const cap = ossos.get('Head'); if (!cap || !ossos.has('UllL')) return null;
    const m = new Mirada(cap); let trobat = false;
    arrel.traverse((o) => { const s = (o as THREE.SkinnedMesh).skeleton, i = s ? s.bones.indexOf(cap as THREE.Bone) : -1; if (i >= 0 && !trobat) { trobat = true; s.boneInverses[i].decompose(V, m.deslligat, new THREE.Vector3()); } });
    if (!trobat) return null;
    m.lligat.copy(m.deslligat).invert();
    for (const n of ['UllL', 'UllR', 'ParpellaL', 'ParpellaR']) { const o = ossos.get(n); if (o) m.peces.push({ o, rep: o.quaternion.clone(), ull: n.startsWith('Ull') }); }
    return m;
  }

  /** Després de posar el cap a lloc. `quieta`: 1 si està parada, 0 si va de pressa. `punt`: a qui mira (els ulls hi van tant com poden, amb salts petits de cara a cara). */
  pas(dt: number, quieta: number, punt: THREE.Vector3 | null = null): void {
    if (dt <= 0) return;
    this.cap.getWorldQuaternion(F).multiply(this.deslligat); V.set(0, 0, 1).applyQuaternion(F);
    const cx = Math.atan2(V.x, V.z), cy = Math.asin(THREE.MathUtils.clamp(V.y, -1, 1));
    if (this.primer) { this.primer = false; this.cx = this.gx = cx; this.gy = cy; }
    this.vx += (volta(cx - this.cx) / dt - this.vx) * (1 - Math.exp(-dt * 8)); this.cx = cx;
    // un altre punt: quan toca, o quan el cap ja se n'ha anat massa
    this.espera -= dt; const dx = volta(this.gx - cx), dy = this.gy - cy;
    if (!punt && (this.espera < 0 || Math.abs(dx) > MAXX || dy > AMUNT || dy < -AVALL)) {
      const cap = THREE.MathUtils.clamp(this.vx * 0.3, -11 * G, 11 * G), lluny = Math.random() < 0.3 ? 1.6 : 0.7, k = 0.45 + 0.55 * quieta;
      const nx = THREE.MathUtils.clamp(cap + atzar(-7, 7) * G * lluny * k, -MAXX * 0.85, MAXX * 0.85), ny = atzar(-5, 3) * G * k;
      if (Math.hypot(nx - dx, ny - dy) > 11 * G && Math.random() < 0.5) this.proper = 0;     // en un salt llarg, sovint es parpelleja
      this.gx = cx + nx; this.gy = cy + ny; this.espera = Math.random() < 0.25 ? atzar(0.25, 0.6) : atzar(0.9, 2.8);
    }
    if (punt) {
      if (this.espera < 0 || !this.fix) { this.fix = true; this.fx = atzar(-1.3, 1.3) * G; this.fy = atzar(-1.6, 0.6) * G; this.espera = atzar(0.7, 2.2); }
      this.cap.getWorldPosition(V); const x = punt.x - V.x, z = punt.z - V.z; this.gx = Math.atan2(x, z) + this.fx; this.gy = Math.atan2(punt.y - V.y - 0.08, Math.hypot(x, z)) + this.fy;
    } else this.fix = false;
    const s = 1 - Math.exp(-dt * 48);
    this.x += (THREE.MathUtils.clamp(volta(this.gx - cx), -MAXX, MAXX) - this.x) * s; this.y += (THREE.MathUtils.clamp(this.gy - cy, -AVALL, AMUNT) - this.y) * s;
    this.proper -= dt; if (this.proper <= 0) { this.clic = 0; this.proper = Math.random() < 0.12 ? 0.3 : atzar(2.2, 6.5); }
    this.clic = Math.min(1, this.clic + dt / 0.22);
    const t = this.clic, tancat = t < 0.3 ? t / 0.3 : t < 0.42 ? 1 : 1 - THREE.MathUtils.smoothstep(t, 0.42, 1);
    const p = THREE.MathUtils.lerp(-this.y * 0.75, TANCA, tancat);
    this.gira(p);
  }
  private gira(parpella: number): void {
    for (const { o, rep, ull } of this.peces) {
      if (ull) E.set(-this.y, this.x, 0, 'YXZ'); else E.set(parpella, 0, 0);
      R.setFromEuler(E); o.quaternion.copy(Q.copy(this.deslligat).multiply(R).multiply(this.lligat).multiply(rep)); o.updateMatrixWorld(true);
    }
  }
}
