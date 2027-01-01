/**
 * La persecució de l'acte 4 (la fugida): en sortir de la presa, per primer cop una guarda es gira cap a l'Iri. Aquí hi ha el que es
 * veu i se sent (la guarda, el llum, la boira del llac) i on és cada cosa; les regles són a persecucio-regles.ts, i el que es diu, a guio.ts.
 */
import * as THREE from 'three/webgpu';
import { float, instanceIndex, length, mx_noise_float, positionLocal, smoothstep, time, uniform, uv, vec3 } from 'three/tsl';
import RAPIER from '@dimforge/rapier3d-compat';
import { carregaGlb } from './glb';
import { Motors } from './motors';
import { POBLE } from './mides';
import { aPresa } from './zones';
import { CAMINS } from './cami';
import { BANCS, RADI, Regles, aLaBoira, type FetP } from './persecucio-regles';
import type { Moto } from './moto';
import type { So } from './so';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), M = THREE.MathUtils;
/** On surt la guarda: de darrere la presa. I a quina alçada i quant enrere va, a camp obert i entre les cases (més baixa: així les cases tapen). */
const SURT = () => aPresa(10, 34, -62), VOLA = { alt: 17, enrere: 17 }, CASES = { alt: 12, enrere: 21 };

/** Cap on se'n va quan plega: congost endins, com les altres guardes (passada.ts). De més a prop, es quedava parada al cel i desapareixia a la vista (1896). */
const CONGOST = V(440, 125, -520);

export class Persecucio {
  readonly r = new Regles(); readonly grup = new THREE.Group(); superficie: (x: number, z: number) => number = () => NaN;
  /** Quant s'hi veu de la boira (0–1): surt quan comença la descàrrega. */
  private boira = uniform(0); private bancs: THREE.InstancedMesh[] = [];
  private motors: Motors | null = null; private con: THREE.Mesh; private taca: THREE.Mesh; private color = uniform(new THREE.Color('#ffe6b4')); private llum = new THREE.SpotLight(0xffe9bd, 0, 90, 0.3, 0.35, 0.8);
  private v = V(0, 0, 0); private rumb = 0; private terra = 0; private abans = V(0, 0, 0); private bip = 0; private raig = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }); private tapT = 0;

  constructor(private escena: THREE.Scene, private mon: RAPIER.World, private so: So) {
    const c: any = this.color, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); m.colorNode = c; m.opacityNode = smoothstep(-1.05, 0, positionLocal.y).mul(0.24).add(0.05) as any;
    this.con = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0), m); this.con.renderOrder = 5;
    const mt = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); mt.colorNode = c; mt.opacityNode = smoothstep(1, 0.82, length(positionLocal.xz)).mul(0.42) as any;
    this.taca = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), mt); this.taca.scale.setScalar(RADI); this.taca.renderOrder = 4; this.llum.castShadow = false;
    this.grup.visible = this.con.visible = this.taca.visible = false; for (const o of [this.con, this.taca]) o.frustumCulled = false; escena.add(this.grup, this.con, this.taca, this.llum, this.llum.target);
    for (const [x, z, r] of BANCS) this.bancs.push(this.banc(x, z, r));
  }
  /** Un banc de boira: unes quantes taques toves, de cara a la càmera, que ondulen a poc a poc arran d'aigua. */
  private banc(x: number, z: number, r: number): THREE.InstancedMesh {
    const n = 16, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true }), q: any = uv().sub(0.5).mul(2), i: any = float(instanceIndex);
    m.colorNode = vec3(0.74, 0.79, 0.82); m.opacityNode = smoothstep(1, 0.15, length(q)).mul(mx_noise_float(vec3(uv().mul(2.6).add(i.mul(3.7)) as any, time.mul(0.12).add(i))).mul(0.45).add(0.62).clamp(0, 1)).mul(0.5).mul(this.boira) as any;
    const o = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, n); o.position.set(x, 0, z); o.frustumCulled = false; o.renderOrder = 6; o.castShadow = o.receiveShadow = false; o.visible = false;
    o.userData.llocs = Array.from({ length: n }, (_, k) => { const a = k * 2.4, d = r * 0.86 * Math.sqrt((k + 0.4) / n); return { x: Math.sin(a) * d, z: Math.cos(a) * d, y: 2.2 + (k * 7 % 5) * 0.55, s: r * (0.62 + (k * 5 % 7) * 0.05) }; }); this.escena.add(o); return o;
  }
  async carrega(): Promise<void> {
    const gl = await carregaGlb.loadAsync('models/guarda.glb'); gl.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; }); this.motors = new Motors(gl.scene, false); this.grup.add(gl.scene);
  }
  get activa(): boolean { return this.r.estat !== 'espera' && this.r.estat !== 'fi'; }
  get perill(): boolean { return this.activa && this.r.estat !== 'marxa'; }
  comenca(): void { const p = SURT(); this.grup.position.copy(p); this.v.set(0, 9, 0); this.rumb = 0; this.terra = p.y - 20; this.r.comenca(p); this.grup.visible = true; this.so.to(48, 120, 1.6, 0.25); }
  so_(b: THREE.Vector3): number { return this.activa ? M.clamp(1.25 - this.grup.position.distanceTo(b) / 150, 0, 1.2) : 0; }

  /** La boira, sempre que la fugida dura: de cara a la càmera i a l'alçada de l'aigua. */
  pasBoira(dt: number, on: boolean, nivell: number, cam: THREE.Camera): void {
    this.boira.value = M.clamp((this.boira.value as number) + (on ? dt / 6 : -dt / 8), 0, 1); const hi = (this.boira.value as number) > 0.001, d = new THREE.Object3D();
    for (const o of this.bancs) { o.visible = hi; if (!hi) continue; o.position.y = nivell; o.userData.llocs.forEach((l: any, k: number) => { d.position.set(l.x + Math.sin(performance.now() / 4000 + k) * 1.2, l.y, l.z); d.scale.set(l.s * 1.5, l.s * 0.62, 1); d.quaternion.copy(cam.quaternion); d.updateMatrix(); o.setMatrixAt(k, d.matrix); }); o.instanceMatrix.needsUpdate = true; }
  }
  /** Cada fotograma. `b`, l'Iri (els peus); torna el que ha passat. */
  pas(dt: number, b: THREE.Vector3, moto: Moto | null, nivell: number): FetP | null {
    if (!this.activa || dt <= 0) return null; const r = this.r, G = this.grup.position, aMoto = !!moto?.muntada, poble = Math.hypot(b.x - POBLE.x, b.z - POBLE.z) < 62;
    const seg = r.estat === 'escorta' && moto?.hiEs ? moto.pos : b, vel = this.abans.lengthSq() ? seg.clone().sub(this.abans).divideScalar(dt).setY(0).clampLength(0, 18) : V(0, 0, 0); this.abans.copy(seg);
    this.tapT = this.tapa(G, b) ? this.tapT + dt : 0;
    const fet = r.pas(dt, { x: seg.x, z: seg.z, vx: vel.x, vz: vel.z, moto: aMoto, tapada: this.tapT > 0.12, boira: aLaBoira(b.x, b.z) && b.y < nivell + 3 && (this.boira.value as number) > 0.5, poble, dalt: dePresa(b) });
    // ---- On va la guarda: enrere i amunt del que il·lumina (marxant, cap a darrere la presa)
    const on = V(0, 0, 0), k = poble ? CASES : VOLA; let vmax = 24;
    if (r.estat === 'marxa') { on.copy(CONGOST); vmax = 30; }
    else {
      const d = V(G.x - r.x, 0, G.z - r.z); if (d.length() < 2) d.set(-this.v.x, 0, -this.v.z); if (d.length() < 0.1) d.set(0, 0, 1); d.setLength(k.enrere); on.set(r.x + d.x, 0, r.z + d.z);
      const h = Math.max(...[0, 0.7, 1.5].map((s) => this.superficie(G.x + this.v.x * s, G.z + this.v.z * s)).filter((x) => !Number.isNaN(x)), -Infinity); if (h > -Infinity) this.terra += (h - this.terra) * (1 - Math.exp(-dt * 2)); on.y = this.terra + k.alt;
      if (r.estat === 've') { on.y += 8; vmax = 32; }
    }
    const vol = on.sub(G).multiplyScalar(1.1).clampLength(0, vmax); this.v.lerp(vol, 1 - Math.exp(-dt * 2.4)); G.addScaledVector(this.v, dt);
    const cap = r.estat === 'marxa' ? Math.atan2(this.v.x, this.v.z) : Math.atan2(r.x - G.x, r.z - G.z), a = cap - this.rumb, gir = Math.atan2(Math.sin(a), Math.cos(a)); this.rumb += gir * (1 - Math.exp(-dt * 3)); const s = Math.hypot(this.v.x, this.v.z);
    this.grup.rotation.set(-0.1 - s * 0.008, this.rumb + Math.PI, M.clamp(gir * 0.5, -0.4, 0.4), 'YXZ'); this.motors?.pas(dt, 0.5 + s * 0.02);
    if (r.estat === 'marxa' && (r.t > 40 || G.distanceTo(CONGOST) < 30)) { this.acaba(); return fet; }
    // ---- El llum: cap a on mira, i es torna vermell a mesura que confirma
    const hi = r.estat !== 'marxa', t = this.terraDe(r.x, r.z, nivell), punta = V(G.x, G.y - 1.1, G.z), eix = V(r.x, t, r.z).sub(punta), l = eix.length(); this.con.visible = this.taca.visible = hi; this.llum.intensity = hi ? 900 : 0;
    const roig = r.estat === 'escorta' ? 1 : r.conf; (this.color.value as THREE.Color).set('#ffe6b4').lerp(new THREE.Color('#ff3a1c'), roig); this.llum.color.copy(this.color.value as THREE.Color);
    this.con.position.copy(punta); this.con.quaternion.setFromUnitVectors(V(0, -1, 0), eix.divideScalar(l)); this.con.scale.set(RADI * 0.96, l * 1.02, RADI * 0.96); this.taca.position.set(r.x, t + 0.14, r.z);
    this.llum.position.copy(punta); this.llum.target.position.set(r.x, t, r.z); this.llum.target.updateMatrixWorld(); this.llum.angle = Math.atan2(RADI, l);
    // el so: com més en sap, més seguit
    if (r.toca && r.estat !== 'escorta') { if ((this.bip -= dt) <= 0) { this.bip = M.lerp(0.55, 0.11, r.conf); this.so.to(760 + r.conf * 420, 740 + r.conf * 420, 0.07, 0.12 + 0.1 * r.conf); } } else this.bip = 0.1;
    return fet;
  }
  private terraDe(x: number, z: number, nivell: number): number { const h = this.superficie(x, z); return Number.isNaN(h) ? nivell : h; }
  /** Si hi ha una paret entre la guarda i l'Iri (al pit). */
  private tapa(de: THREE.Vector3, b: THREE.Vector3): boolean {
    const o = V(de.x, de.y - 1.5, de.z), d = V(b.x, b.y + 1.1, b.z).sub(o), n = d.length(); this.raig.origin = o; this.raig.dir = d.divideScalar(n);
    return !!this.mon.castRay(this.raig, Math.max(0.1, n - 0.9), true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);
  }
  private acaba(): void { this.r.estat = 'fi'; this.grup.visible = this.con.visible = this.taca.visible = false; this.llum.intensity = 0; }
}
/** (1945, 1946) Encara és dalt de la presa, o a la baixada d'entrada: d'aquí no es pot anar de dret al llac, que hi ha la barana. */
export const dePresa = (p: THREE.Vector3): boolean => Math.hypot(p.x - 300, p.z + 215) < 90 && (p.y > 21 || CAMINS[2].slice(5).some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 7));
/** Per on torna la moto quan la criden: del punt on és, al camí més proper, i cap a la caseta. */
export function rutaCaseta(p: THREE.Vector3): THREE.Vector2[] {
  const t = CAMINS[0]; let i = 0, m = Infinity; t.forEach(([x, z], k) => { const d = Math.hypot(x - p.x, z - p.z); if (d < m) { m = d; i = k; } });
  const c = aPresa(-25.6, 0, 1.2); return [...t.slice(Math.min(i + 6, t.length - 1)), ...CAMINS[2]].filter((_, k) => k % 4 === 0).map(([x, z]) => new THREE.Vector2(x, z)).concat(new THREE.Vector2(c.x, c.z));
}
