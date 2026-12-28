/** El que es veu de Cabal per fora: la llum i la pols, el terra, el cel amb el raig, i el camp en caixes grises (o amb l'acabat: acabat.ts). */
import * as THREE from 'three/webgpu';
import { Fn, attribute, cameraPosition, color, dot, float, fog, max, mix, mx_fractal_noise_float, mx_noise_float, normalize, positionView, positionWorld, reflect, renderGroup, sin, smoothstep, sub, transformNormalToView, uniform, vec2, vec3 } from 'three/tsl';
import { ones } from '../../aigua';
import type { Acabat } from './acabat';
import { AMPLE, BARANES, CANAL, CANONADES, DIPOSITS, EDIFICIS, H_DIP, LIMIT, LLOCS, PONTS, PORTES, REIXA, R_DIP, mursBarana, trams, type Pont } from './formes';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const COLOR = { aqua: '#8fb4b5', ferrum: '#a8745a', terra2: '#c2a66e', lessa: '#d5d7d2' };

export class Camp {
  /** La pols del terra (també la de les dunes). */
  matTerra!: THREE.MeshStandardNodeMaterial;
  /** Fins on s'hi veu (m), i el color de la pols. */
  readonly lluny = uniform(420).setGroup(renderGroup); readonly tint = uniform(new THREE.Color('#a9a59a')).setGroup(renderGroup); readonly clar = uniform(1);
  readonly gris = new THREE.Group(); readonly sol = new THREE.DirectionalLight(0xffe9cc, 3); readonly cel = new THREE.HemisphereLight(0xd8d6cc, 0x5d574d, 1.5);
  readonly tanques: Record<Pont, THREE.Object3D> = {} as never; private aigua = uniform(0);
  constructor(readonly scene: THREE.Scene, private art: Acabat | null) {
    scene.fogNode = fog(this.tint as any, smoothstep(this.lluny.mul(0.12), this.lluny, positionView.length()).pow(0.8));
    // el cel: la pols a l'horitzó i, al sud, el raig i el núvol de sobre la vall
    const cel = new THREE.Mesh(new THREE.SphereGeometry(1900, 40, 24), new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })); cel.frustumCulled = false; cel.renderOrder = -10;
    (cel.material as THREE.MeshBasicNodeMaterial).colorNode = Fn(() => {
      const d = normalize(positionWorld.sub(cameraPosition)), vels = mx_fractal_noise_float(vec3(d.x.mul(2.2), d.y.mul(9), d.z.mul(2.2)), 4).mul(0.5).add(0.5), dalt = mix(vec3(0.40, 0.43, 0.46), vec3(0.62, 0.61, 0.58), vels.mul(0.7));
      const nuvol = smoothstep(0.35, 0.7, mx_fractal_noise_float(vec3(d.x.mul(7), d.y.mul(16), 3), 4).mul(0.5).add(0.6)).mul(smoothstep(0.05, 0.34, d.x.sub(0.02).abs()).oneMinus()).mul(smoothstep(0.2, 0.26, d.y)).mul(smoothstep(0.32, 0.42, d.y).oneMinus()).mul(smoothstep(0, 0.2, d.z));
      return mix(this.tint as any, mix(dalt, vec3(0.88, 0.89, 0.9), nuvol.mul(0.8)), smoothstep(0.02, 0.3, d.y).mul(this.clar as any));
    })(); this.cel0 = cel; scene.add(cel);
    const mr = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }); mr.colorNode = vec3(0.86, 0.95, 1); mr.opacityNode = smoothstep(120, 330, positionWorld.y).mul(this.clar as any).mul(0.75).mul(mx_noise_float(vec3(0, positionWorld.y.mul(0.02), 0)).mul(0.2).add(0.8));
    const raig = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1700, 20, 1, true), mr); raig.position.set(30, 850, 1500); scene.add(raig);
    this.sol.position.set(-60, 90, 50); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); const c = this.sol.shadow.camera; c.left = c.bottom = -48; c.right = c.top = 48; c.near = 10; c.far = 260; this.sol.shadow.bias = -0.0004; this.sol.shadow.normalBias = 0.05; scene.add(this.sol, this.sol.target, this.cel);
    this.terra(); scene.add(this.gris);
    if (art) art.munta(this); else this.caixes();
    // (1767) l'aigua del canal: corre cap al nord, reflecteix el cel del camp (la calma, la pols o la tempesta) i, mirada de dalt, deixa veure el fons
    const ma = new THREE.MeshStandardNodeMaterial({ roughness: 0.2 }), dir: any = attribute('corrent', 'vec2'), w = positionWorld.xz, al: any = dot(w, dir), tr: any = w.x.mul(dir.y).sub(w.y.mul(dir.x)), v = normalize(cameraPosition.sub(positionWorld)), lluny = positionWorld.sub(cameraPosition).length();
    const corre = vec2(tr, al.sub(this.aigua.mul(1.1))), m0: any = ones(corre.mul(vec2(3.4, 2.2)), mix(float(0.42), float(0.10), smoothstep(8, 70, lluny))), n = normalize(vec3(m0.x.mul(dir.y).add(m0.z.mul(dir.x)), m0.y, m0.z.mul(dir.y).sub(m0.x.mul(dir.x))));
    ma.normalNode = transformNormalToView(n); const f = sub(1, max(dot(v, n), 0)).pow(5).mul(0.9).add(0.04).toVar(), alt = reflect(v.negate(), n).y.abs();
    ma.colorNode = Fn(() => {
      const cami = float(0.55).div(v.y.max(0.18)), q = w.sub(v.xz.mul(cami)).add(n.xz.mul(0.25)).toVar(), llosa = smoothstep(0.015, 0.05, dot(q, dir).div(2.4).fract().sub(0.5).abs());
      const fons = mix(vec3(0.10, 0.12, 0.085), vec3(0.27, 0.27, 0.21), mx_fractal_noise_float(vec3(q.x.mul(1.3), q.y.mul(1.3), 4), 3).mul(0.6).add(0.5).clamp(0, 1)).mul(llosa.mul(0.45).add(0.55));
      const escuma = smoothstep(0.55, 0.95, mx_noise_float(vec2(tr.mul(9), corre.y.mul(0.9))).add(mx_noise_float(vec2(tr.mul(23), corre.y.mul(3))).mul(0.6))).mul(smoothstep(60, 12, lluny));
      return mix(mix(vec3(0.03, 0.065, 0.062), fons, cami.mul(-1.15).exp()), vec3(0.5, 0.54, 0.52), escuma.mul(0.35)).mul(sub(1, f));
    })();
    ma.emissiveNode = mix(this.tint as any, vec3(0.50, 0.52, 0.52), smoothstep(0.02, 0.3, alt).mul(this.clar as any)).mul(f).mul(0.85);
    const pla = (ll: number, am: number, x: number, y: number, z: number, gir: number, d: [number, number]) => { const g = new THREE.PlaneGeometry(ll, am).rotateX(-Math.PI / 2); g.setAttribute('corrent', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => d), 2)); const o = new THREE.Mesh(g, ma); o.position.set(x, y, z); o.rotation.y = gir; o.receiveShadow = true; scene.add(o); };
    trams(CANAL).forEach((t, i) => pla(t.l + 2, AMPLE, t.x, 0.72 + i * 0.002, t.z, t.gir, [(t.a[0] - t.b[0]) / t.l, (t.a[1] - t.b[1]) / t.l])); pla(24, 14, 10.7, 0.718, 90, 0, [0, -1]);
  }
  private cel0: THREE.Mesh;
  private terra(): void {
    const m = this.matTerra = new THREE.MeshStandardNodeMaterial({ roughness: 0.97 });
    m.colorNode = Fn(() => {
      const p = positionWorld, w = mx_noise_float(vec3(p.x.mul(0.05), p.z.mul(0.05), 1)).mul(4), ona = sin(p.z.mul(2.1).add(p.x.mul(0.5)).add(w.mul(2.4))).mul(0.5).add(0.5), n = mx_fractal_noise_float(vec3(p.x.mul(0.035), p.z.mul(0.035), 5), 4).mul(0.5).add(0.5), g = mx_noise_float(vec3(p.x.mul(9), p.z.mul(9), 2)).mul(0.5).add(0.5);
      const aprop = smoothstep(8, 60, p.sub(cameraPosition).length()).oneMinus(); const taca = smoothstep(0.5, 0.75, mx_fractal_noise_float(vec3(p.x.mul(0.11), p.z.mul(0.11), 9), 4).mul(0.5).add(0.5)), pedres = smoothstep(0.62, 0.8, mx_noise_float(vec3(p.x.mul(3.1), p.z.mul(3.1), 7)).mul(0.5).add(0.5)).mul(aprop);
      // les roderes, que van d'un edifici a l'altre
      const r = sin(p.x.mul(0.021).add(1.2)).mul(16).add(p.z).sub(22), rod = smoothstep(0.2, 0.42, r.abs().sub(1.05).abs()).oneMinus().mul(smoothstep(-0.4, 0.3, sin(p.x.mul(9)).add(mx_noise_float(vec3(p.x.mul(0.3), p.z, 3)).mul(2)))).mul(smoothstep(0, 4, p.x.sub(10.7).abs().sub(5)));
      return mix(vec3(0.20, 0.188, 0.168), vec3(0.345, 0.327, 0.296), n).mul(taca.mul(-0.24).add(1)).mul(rod.mul(-0.22).add(1)).mul(pedres.mul(-0.18).add(1)).mul(ona.mul(0.16).mul(aprop).add(0.9)).mul(g.mul(0.14).mul(aprop).add(0.93));
    })(); void color; void float;
    const t = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), m); t.receiveShadow = true; this.scene.add(t);
  }
  /** Les caixes grises. */
  private caixes(): void {
    const M = (c: string) => new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.9 }), G = M('#9a9e9c'), F = M('#6c7478'), B = M('#c9b06a');
    const a = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, gir = 0, pare: THREE.Object3D = this.gris) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = gir; o.castShadow = o.receiveShadow = true; pare.add(o); return o; }, cx = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    for (const d of DIPOSITS) a(new THREE.CylinderGeometry(R_DIP, R_DIP, H_DIP, 40), M(COLOR[d.barri]), d.x, H_DIP / 2, d.z); a(new THREE.CylinderGeometry(3, 6, 26, 16), F, LLOCS.torre.x, 13, LLOCS.torre.z);
    for (const [x0, x1, z0, z1, h] of Object.values(EDIFICIS)) a(cx(x1 - x0, h, z1 - z0), G, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    for (const p of Object.values(PORTES)) a(cx(p.n.x ? 0.2 : 1.8, 2.4, p.n.x ? 1.8 : 0.2), M('#5f8f7a'), p.p.x + p.n.x * 0.1, 1.2, p.p.z + p.n.z * 0.1);
    for (const t of trams(CANAL)) for (const s of [-1, 1]) a(cx(t.l, 1, 0.4), G, t.x + Math.sin(t.gir) * s * 3, 0.5, t.z + Math.cos(t.gir) * s * 3, t.gir); for (const [x, z, w, d] of [[10.7, 98, 26, 0.5], [-2.2, 90, 0.5, 16], [23.6, 90, 0.5, 16]]) a(cx(w, 1, d), G, x, 0.5, z);
    for (const [n, p] of Object.entries(PONTS) as [Pont, { x: number; z: number; gir: number }][]) {
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = p.gir; this.gris.add(g); a(cx(AMPLE + 1.4, 0.2, 3.4), F, 0, 1.05, 0, 0, g); for (const s of [-1, 1]) { a(cx(AMPLE + 1.4, 1, 0.08), B, 0, 1.6, s * 1.7, 0, g); a(cx(3.2, 0.1, 3.4), F, s * 5, 0.52, 0, 0, g).rotation.z = -s * 0.366; }
      const t = new THREE.Group(); for (const s of [-1, 1]) a(cx(0.15, 1.6, 3.4), M('#a83a28'), s * 3.2, 1.9, 0, 0, t); g.add(t); this.tanques[n] = t; t.visible = false;
    }
    for (const b of mursBarana()) a(cx(b.l, 1.05, 0.08), B, b.x, 0.53, b.z, b.gir); for (const c of CANONADES) for (const t of trams(c.punts)) { const o = a(new THREE.CylinderGeometry(0.5, 0.5, t.l, 14), M('#7d8a90'), t.x, 1.1, t.z); o.rotation.set(0, t.gir, Math.PI / 2, 'YXZ'); }
    a(new THREE.ConeGeometry(7.4, 5.2, 12), M('#8b6f4e'), LLOCS.pila.x, 2.6, LLOCS.pila.z); a(new THREE.SphereGeometry(3.3, 20, 14), M('#7b3a30'), LLOCS.guarda4.x, 0.6, LLOCS.guarda4.z);
    { const c = LLOCS.caseta; a(cx(7, 3, 0.25), G, c.x, 1.5, c.z + 3.2); for (const s of [-1, 1]) { a(cx(0.25, 3, 6.4), G, c.x + s * 3.5, 1.5, c.z); a(cx(2.6, 3, 0.25), G, c.x + s * 2.2, 1.5, c.z - 3.2); } a(cx(7.6, 0.2, 7), F, c.x, 3.1, c.z); a(cx(0.5, 0.9, 0.5), M('#7b5532'), c.x + 1.7, 0.45, c.z + 1); }
    a(cx(REIXA.x1 - REIXA.x0, 2.6, 0.08), F, (REIXA.x0 + REIXA.x1) / 2, 1.3, REIXA.z);
    for (let x = -LIMIT.x; x < LIMIT.x; x += 6) a(cx(0.12, 1.4, 0.12), B, x, 0.7, LIMIT.z1); a(cx(LIMIT.x * 2, 0.06, 0.06), B, 0, 1.2, LIMIT.z1); void BARANES;
    a(cx(500, 110, 60), M('#6b6660'), -230, 50, 420); a(cx(500, 110, 60), M('#6b6660'), 300, 50, 420);      // la paret de roca, i la boca del congost al mig
    a(cx(0.7, 1, 0.14), M('#c8452e'), LLOCS.sirenes.x - 0.35, 1.5, LLOCS.sirenes.z); a(new THREE.TorusGeometry(0.42, 0.06, 8, 20), M('#c8452e'), LLOCS.comporta.x, 1.2, LLOCS.comporta.z - 0.6);
  }
  /** Els llums dels pals: 0 calma, 1 vent, 2 tempesta. */
  set avis(k: number) { this.art?.llums(k); }
  pas(dt: number, on: THREE.Vector3): void { this.aigua.value += dt; this.cel0.position.copy(on); this.sol.target.position.copy(on); this.sol.position.copy(on).add(V(-60, 90, 50)); }
}
