/**
 * La mànega de la guarda: un tub flexible entre dos punts, que surt i arriba en la direcció que se li diu, es corba i, quan els caps es mouen, el mig
 * els segueix tard i s'hi gronxa. La fan servir la part 3 (negada.ts) i el vol (volta.ts).
 */
import * as THREE from 'three/webgpu';
import { float, mix, sin, smoothstep, uv, vec3 } from 'three/tsl';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ANELLS = 36, COSTATS = 12;

export class Manega {
  readonly grup = new THREE.Group();
  private geo = new THREE.BufferGeometry(); private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private boca: THREE.Mesh;
  /** El mig: quant se n'ha apartat, amb quina velocitat, i on era. */
  private o = V(); private ov = V(); private mig = V(1e9); private vmig = V();

  constructor(private radi = 0.12) {
    const n = (ANELLS + 1) * (COSTATS + 1), idx: number[] = [], t: number[] = [];
    for (let i = 0; i <= ANELLS; i++) for (let k = 0; k <= COSTATS; k++) { t.push(k / COSTATS, i / ANELLS); if (i < ANELLS && k < COSTATS) { const a = i * (COSTATS + 1) + k, b = a + COSTATS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.pos.usage = this.nor.usage = THREE.DynamicDrawUsage;
    this.geo.setAttribute('position', this.pos); this.geo.setAttribute('normal', this.nor); this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); this.geo.setIndex(idx);
    // goma amb anelles
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, side: THREE.DoubleSide }), anella: any = smoothstep(0.2, 0.9, sin(uv().y.mul(260))); m.colorNode = mix(vec3(0.012, 0.013, 0.014), vec3(0.05, 0.052, 0.055), anella); m.roughnessNode = mix(float(0.75), float(0.45), anella);
    const tub = new THREE.Mesh(this.geo, m); tub.frustumCulled = false; tub.castShadow = true;
    this.boca = new THREE.Mesh(new THREE.CylinderGeometry(radi * 1.45, radi * 1.7, 0.26, 18), new THREE.MeshStandardNodeMaterial({ color: '#8d8f8c', roughness: 0.4, metalness: 0.6 })); this.boca.castShadow = true;
    this.grup.add(tub, this.boca); this.grup.visible = false;
  }

  amaga(): void { this.grup.visible = false; this.mig.x = 1e9; this.o.set(0, 0, 0); this.ov.set(0, 0, 0); }

  /** Cada fotograma: de `a` (en surt cap a `ta`) a `b` (hi arriba des de `tb`). Les longituds de `ta` i `tb` (m) diuen com de corba va; `tova`, quant es gronxa. */
  posa(dt: number, a: THREE.Vector3, ta: THREE.Vector3, b: THREE.Vector3, tb: THREE.Vector3, tova: number): void {
    this.grup.visible = true; const mig = a.clone().add(b).multiplyScalar(0.5);
    if (this.mig.distanceTo(mig) > 6) { this.mig.copy(mig); this.vmig.set(0, 0, 0); this.o.set(0, 0, 0); this.ov.set(0, 0, 0); }
    const d = Math.max(dt, 1e-3), v = mig.clone().sub(this.mig).divideScalar(d), ac = v.clone().sub(this.vmig).divideScalar(d).clampLength(0, 25); this.mig.copy(mig); this.vmig.copy(v);
    for (let r = Math.min(dt, 0.05); r > 1e-5; r -= 1 / 120) { const q = Math.min(r, 1 / 120); this.ov.addScaledVector(this.o, -22 * q).addScaledVector(ac, -0.45 * tova * q).multiplyScalar(Math.exp(-q * 1.8)); this.o.addScaledVector(this.ov, q).clampLength(0, 0.8 * tova); }
    const c = new THREE.CubicBezierCurve3(a, a.clone().add(ta), b.clone().add(tb), b), p = V(), t = V(), n = V(), w = V();
    // un marc que no gira de cop: el costat d'abans, posat perpendicular a la tangent nova
    const eix = b.clone().sub(a); n.set(1, 0, 0); if (Math.abs(eix.x) > eix.length() * 0.8) n.set(0, 0, 1);
    for (let i = 0, q = 0; i <= ANELLS; i++) {
      const u = i / ANELLS; c.getPoint(u, p).addScaledVector(this.o, 4 * u * (1 - u)); c.getTangent(u, t).addScaledVector(this.o, 4 * (1 - 2 * u) / Math.max(eix.length(), 1)).normalize();
      n.addScaledVector(t, -n.dot(t)).normalize(); w.crossVectors(t, n);
      for (let k = 0; k <= COSTATS; k++, q++) { const g = k / COSTATS * Math.PI * 2, x = Math.cos(g), y = Math.sin(g), nx = n.x * x + w.x * y, ny = n.y * x + w.y * y, nz = n.z * x + w.z * y; this.nor.setXYZ(q, nx, ny, nz); this.pos.setXYZ(q, p.x + nx * this.radi, p.y + ny * this.radi, p.z + nz * this.radi); }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true; this.boca.position.copy(b); this.boca.quaternion.setFromUnitVectors(V(0, 1, 0), t.negate());
  }
}
