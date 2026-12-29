/**
 * (1853) Mirar algú als ulls: el cap (coll, cap i ulls) d'un cos de Rocketbox es gira cap a un punt del món, facin el que facin els moviments de captura, que si no
 * de tant en tant miren cap a una altra banda. Hi queda una mica del moviment, i de tant en tant una ullada curta a un costat, com quan es pensa el que es diu.
 */
import * as THREE from 'three/webgpu';

const V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), P = new THREE.Quaternion(), W = new THREE.Quaternion(), { clamp } = THREE.MathUtils, volta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const COLL = 1.05, AMUNT = 0.45, ULL = 0.3, ULL_AVALL = 0.05, QUEDA = 0.12;      // fins on gira el cap respecte del cos, i els ulls respecte del cap (radians); quant en queda, del moviment
interface Os { o: THREE.Object3D; davant: THREE.Vector3; q: THREE.Quaternion }
export class AlsUlls {
  /** El punt que mira (al món), o res. */
  on: THREE.Vector3 | null = null;
  private w = 0; private ultim = V(); private coll: Os | null = null; private cap: Os | null = null; private ulls: Os[] = []; private tort = { x: 0, y: 0, tx: 0, ty: 0, t: 3 }; private tocat = false;
  private cara = { y: 0, p: 0, vy: 0, vp: 0 };
  /** `ambUlls`: si no, els ulls els mou algú altre (ulls.ts). */
  constructor(private arrel: THREE.Object3D, ambUlls = true) {
    arrel.traverse((x) => { const m = x as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; m.skeleton.bones.forEach((b, i) => {
      const k = /(Neck|Head|[LR]Eye)$/.exec(b.name)?.[1]; if (!k) return; const os = { o: b, davant: new THREE.Vector3(0, 0, 1).transformDirection(m.skeleton.boneInverses[i]), q: b.quaternion.clone() };
      if (k === 'Neck') this.coll ??= os; else if (k === 'Head') this.cap ??= os; else if (ambUlls && !this.ulls.some((u) => u.o === b)) this.ulls.push(os); }); });
  }
  /** Abans de moure els ossos: tornar-los com els havia deixat el moviment (el que no canvia no el torna a escriure ningú). */
  desfes(): void { if (!this.tocat) return; for (const k of [this.coll, this.cap, ...this.ulls]) k?.o.quaternion.copy(k.q); this.tocat = false; }
  /** Després. `rumb`: cap on té el cos. */
  pas(dt: number, rumb: number): void {
    if (this.on) this.ultim.copy(this.on); this.w += ((this.on ? 1 : 0) - this.w) * (1 - Math.exp(-dt * 4)); if (this.w < 0.01 || !this.cap) return;
    const s = this.tort; if ((s.t -= dt) < 0) { const fora = !s.tx && Math.random() < 0.6; s.tx = fora ? (Math.random() < 0.5 ? -1 : 1) * (0.07 + Math.random() * 0.08) : 0; s.ty = fora ? 0.03 + Math.random() * 0.07 : 0; s.t = fora ? 0.5 + Math.random() * 0.6 : 3 + Math.random() * 4; }
    const e = 1 - Math.exp(-dt * 7); s.x += (s.tx - s.x) * e; s.y += (s.ty - s.y) * e;
    for (const k of [this.coll, this.cap, ...this.ulls]) k?.q.copy(k.o.quaternion); this.tocat = true; this.arrel.updateMatrixWorld(true);
    const F = this.davant(this.cap), d = this.ultim.clone().sub(this.cap.o.getWorldPosition(V()).addScaledVector(Y, 0.08)), yF = Math.atan2(F.x, F.z), pF = Math.asin(clamp(F.y, -1, 1)), w = this.w * (1 - QUEDA);
    // una molla sense rebot, que no hi hagi cops si canvia de punt; quan hi torna de nou, surt d'on té el cap
    const c = this.cara, M = 7, h = Math.min(dt, 0.05); if (this.w < 0.05) { c.y = volta(yF - rumb); c.p = pF; c.vy = c.vp = 0; }
    c.vy += (M * M * (clamp(volta(Math.atan2(d.x, d.z) - rumb), -COLL, COLL) - c.y) - 2 * M * c.vy) * h; c.vp += (M * M * (clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -AMUNT, AMUNT) - c.p) - 2 * M * c.vp) * h; c.y += c.vy * h; c.p += c.vp * h;
    const yT = rumb + c.y + s.x, pT = c.p - s.y, dy = volta(yT - yF) * w, dp = (pF - pT) * w;
    if (this.coll) this.gira(this.coll.o, Y, dy * 0.4); this.gira(this.cap.o, Y, dy * (this.coll ? 0.6 : 1)); this.gira(this.cap.o, V().set(Math.cos(yF + dy), 0, -Math.sin(yF + dy)), dp);
    // els ulls, només de costat: amunt i avall ja hi va el cap, i si hi anessin ells es veuria el blanc de sota (de repòs, un pèl avall)
    const C = this.davant(this.cap), yC = Math.atan2(C.x, C.z), pC = Math.asin(clamp(C.y, -1, 1)) - ULL_AVALL;
    for (const u of this.ulls) { const f = this.davant(u), v = this.ultim.clone().sub(u.o.getWorldPosition(V())), yU = yC + clamp(volta(Math.atan2(v.x, v.z) - yC), -ULL, ULL), t = V().set(Math.sin(yU) * Math.cos(pC), Math.sin(pC), Math.cos(yU) * Math.cos(pC)), a = f.angleTo(t); if (a > 1e-3) this.gira(u.o, V().crossVectors(f, t).normalize(), Math.min(a, ULL) * this.w); }
  }
  /** Quants graus li falten al cap per mirar-lo (per a les proves). */
  get error(): number { return this.on && this.cap ? THREE.MathUtils.radToDeg(this.davant(this.cap).angleTo(this.on.clone().sub(this.cap.o.getWorldPosition(V()).addScaledVector(Y, 0.08)))) : -1; }
  private davant(k: Os): THREE.Vector3 { return k.davant.clone().applyQuaternion(k.o.getWorldQuaternion(W)).normalize(); }
  private gira(o: THREE.Object3D, eix: THREE.Vector3, a: number): void { o.getWorldQuaternion(W); o.parent!.getWorldQuaternion(P).invert(); o.quaternion.copy(P.multiply(Q.setFromAxisAngle(eix, a)).multiply(W)); o.updateMatrixWorld(true); }
}
