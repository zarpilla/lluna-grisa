/** El que es veu del barri: la llum del capvespre, la pols, el terra i els barracons, en caixes grises (o amb l'acabat: acabat.ts). */
import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, fog, mix, mx_fractal_noise_float, mx_noise_float, normalize, positionView, positionWorld, renderGroup, smoothstep, uniform, vec3 } from 'three/tsl';
import { ALT_TRASTO, C, CASES, FANALS, FINESTRA, PORTA, SURT, TRASTOS } from './formes';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export interface Munta { munta(c: Carrers): void }
export class Carrers {
  readonly tint = uniform(new THREE.Color('#54585c')).setGroup(renderGroup); readonly sol = new THREE.DirectionalLight(0xffe0c4, 1.35); readonly cel = new THREE.HemisphereLight(0x98a3b0, 0x46494c, 1.15); readonly gris = new THREE.Group();
  /** Pocs llums de debò: es posen als fanals més propers de qui mira. */
  private llums = Array.from({ length: 4 }, () => new THREE.PointLight(0xffcf98, 0, 11, 1.6)); private quin = [-1, -1, -1, -1]; readonly bombetes: THREE.Mesh[] = [];
  constructor(readonly scene: THREE.Scene, art: Munta | null) {
    scene.fogNode = fog(this.tint as any, smoothstep(8, 62, positionView.length()).pow(0.9)); const cel = this.cel0 = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 18), new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })); cel.frustumCulled = false; cel.renderOrder = -10;
    (cel.material as THREE.MeshBasicNodeMaterial).colorNode = Fn(() => { const d = normalize(positionWorld.sub(cameraPosition)), n = mx_fractal_noise_float(vec3(d.x.mul(2.4), d.y.mul(8), d.z.mul(2.4)), 4).mul(0.5).add(0.5), dalt = mix(vec3(0.13, 0.15, 0.19), vec3(0.27, 0.28, 0.3), n.mul(0.8)); return mix(this.tint as any, dalt, smoothstep(0.0, 0.5, d.y)); })(); scene.add(cel);
    this.sol.position.set(-40, 26, 18); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); const s = this.sol.shadow.camera; s.left = s.bottom = -30; s.right = s.top = 30; s.near = 1; s.far = 140; this.sol.shadow.bias = -0.0005; this.sol.shadow.normalBias = 0.05; scene.add(this.sol, this.sol.target, this.cel, ...this.llums);
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.96 }); m.colorNode = Fn(() => { const p = positionWorld, n = mx_fractal_noise_float(vec3(p.x.mul(0.22), p.z.mul(0.22), 5), 4).mul(0.5).add(0.5), g = mx_noise_float(vec3(p.x.mul(9), p.z.mul(9), 2)).mul(0.5).add(0.5), t = smoothstep(0.55, 0.8, mx_noise_float(vec3(p.x.mul(1.3), p.z.mul(1.3), 8)).mul(0.5).add(0.5)); return mix(vec3(0.133, 0.137, 0.142), vec3(0.262, 0.268, 0.275), n).mul(g.mul(0.2).add(0.9)).mul(t.mul(-0.25).add(1)); })();
    const t = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), m); t.receiveShadow = true; scene.add(t, this.gris);
    const mb = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(2.6, 1.8, 1), fog: false }); for (const f of FANALS) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mb); b.position.copy(f); scene.add(b); this.bombetes.push(b); }
    if (art) art.munta(this); else this.caixes();
  }
  private cel0: THREE.Mesh;
  private caixes(): void {
    const M = (c: string) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.9 }), G = ['#8f9490', '#7f8683', '#9a948a'].map(M), a = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, gir = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = gir; o.castShadow = o.receiveShadow = true; this.gris.add(o); return o; };
    for (const k of CASES) a((k.c1 - k.c0 + 1) * C, k.h, (k.f1 - k.f0 + 1) * C, G[k.tipus], (k.c0 + k.c1) / 2 * C, k.h / 2, (k.f0 + k.f1) / 2 * C); a(C, 0.3, 5 * C, G[1], 23 * C, 3, 6 * C);
    for (const t of TRASTOS) a(1.9, ALT_TRASTO, 0.8, M(t.caixes ? '#8b6f4e' : '#5f7a86'), t.x, ALT_TRASTO / 2, t.z, t.gir);
    a(0.08, 1, 1.1, new THREE.MeshBasicNodeMaterial({ color: '#c98a3a' }), FINESTRA.x + 0.02, 1.75, FINESTRA.z); a(1.4, 2.3, 0.12, M('#5f8f7a'), PORTA.x, 1.15, PORTA.z); a(0.12, 2.3, 1.4, M('#5f8f7a'), SURT.x - 1.46, 1.15, SURT.z);
  }
  pas(on: THREE.Vector3): void {
    this.cel0.position.copy(on); this.sol.target.position.copy(on); this.sol.position.copy(on).add(V(-40, 26, 18));
    const prop = FANALS.map((f, i) => [f.distanceTo(on), i]).sort((x, y) => x[0] - y[0]).slice(0, 4).map((x) => x[1]), lliures = this.quin.map((q, k) => (prop.includes(q) ? -1 : k)).filter((k) => k >= 0); for (const i of prop) if (!this.quin.includes(i)) { const k = lliures.shift()!; this.quin[k] = i; this.llums[k].position.copy(FANALS[i]); this.llums[k].intensity = 0; }
    this.llums.forEach((l, k) => { const d = FANALS[this.quin[k]].distanceTo(on); l.intensity += (16 * (1 - THREE.MathUtils.smoothstep(d, 14, 24)) - l.intensity) * 0.08; });
  }
}
