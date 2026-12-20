/**
 * La cuina de la bomba amb l'acabat definitiu (models/cuina.py); el taller del costat penja d'aquí (taller.ts). Substitueix les caixes grises de la mateixa habitació; la física
 * continua sent la de les caixes.
 *
 * La llum: la indirecta ve cuinada tal com es veu des de la càmera fixa (dues versions, barrejades segons l'aire que queda), i el
 * sol directe és el de sempre, amb ombres. L'Iri i el que es mou reben la indirecta d'un mapa d'entorn fet de la mateixa cuina.
 */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Fn, abs, cameraPosition, exp, float, hash, instanceIndex, length, lights, max, min, mix, mx_noise_float, normalMap, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, sub, texture, time, uniform, uv, vec3, vec4 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import type { Bruna } from '../bruna';
import type { Solta } from './caixes';
import type { Lloc, Zona } from './lloc';
import { CASA } from './mides';
import { AIRE } from './guio';
import { Taller } from './taller';

const cuinada = (t: Cuinat, k: any) => pow(mix(texture(t.llum1, uv()).rgb, texture(t.llum2, uv()).rgb, k), vec3(3.2)).mul(ESCALA_LLUM);
const ESCALA_LLUM = 2, EXPOSICIO = { fora: 1.5, ara: 4.6, sec: 5.6 };

/** Les textures cuinades d'una habitació i les formes, per nom. */
export interface Cuinat { nodes: Map<string, THREE.Mesh>; color: THREE.Texture; normal: THREE.Texture; rug: THREE.Texture; llum1: THREE.Texture; llum2: THREE.Texture; mobils: THREE.Texture }

export class Cuina {
  readonly grup = new THREE.Group();
  /** L'acabat bo (true) o les caixes grises (false). */
  acabat = true;
  readonly sec = uniform(0); private guany = uniform(1);
  readonly taller = new Taller(this);
  /** Quant estira el buit la cortina (0–1), quan es trenca la finestra (cuina-dibuix.ts). */
  readonly xucla = uniform(0);
  /** Els materials i les textures que cuina-dibuix.ts canvia o aprofita. */
  mats!: Record<'fix' | 'mat' | 'agulla' | 'llauto' | 'cortina' | 'raig' | 'vidre', THREE.Material>;
  tex!: Record<'color' | 'llum1' | 'llum2', THREE.Texture>;
  readonly roba: { mesh: THREE.Mesh; fora: THREE.Material; dins: THREE.MeshStandardNodeMaterial; taller: THREE.MeshStandardNodeMaterial }[] = [];
  private peces: { solta: Solta; meu: THREE.Object3D; seu: THREE.Material }[] = [];
  private invisible = new THREE.MeshBasicNodeMaterial();
  readonly feixos = new THREE.Group(); readonly vidres = new THREE.Group(); sol!: THREE.DirectionalLight;

  private solNomes!: ReturnType<typeof lights>;

  constructor(readonly scene: THREE.Scene, private fora: THREE.Object3D, readonly atm: Atmosfera, readonly lloc: Lloc, private renderer: THREE.WebGPURenderer) { this.invisible.visible = false; }

  async carrega(nom: string): Promise<Cuinat> {
    const T = new THREE.TextureLoader(), aniso = Math.min(8, this.renderer.getMaxAnisotropy());
    const tex = async (n: string, srgb: boolean) => { const t = await T.loadAsync(`${nom}/${n}.webp`); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = aniso; return t; };
    const [glb, color, normal, rug, llum1, llum2, mobils] = await Promise.all([new GLTFLoader().loadAsync(`${nom}/${nom}.glb`), tex('color', true), tex('normal', false), tex('rugositat', false), tex('llum1', false), tex('llum2', false), tex('mobils', true)]);
    return { nodes: new Map(glb.scene.children.map((o) => [o.name, o as THREE.Mesh])), color, normal, rug, llum1, llum2, mobils };
  }

  /** El material de tot el que no es mou: la llum indirecta cuinada, i el sol directe en temps real. */
  matFix(t: Cuinat, guany: any): THREE.MeshStandardNodeMaterial {
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), { atm } = this;
    m.lightsNode = this.solNomes; m.fog = false; m.shadowSide = THREE.DoubleSide;
    m.colorNode = texture(t.color, uv()).rgb; m.roughnessNode = texture(t.rug, uv()).r; m.normalNode = normalMap(texture(t.normal, uv()));
    m.emissiveNode = Fn(() => {
      // l'ombra suau dels peus de l'Iri, també a la llum indirecta
      const d = length(positionWorld.xz.sub(atm.peus.xz)), alt = abs(positionWorld.y.sub(atm.peus.y));
      const omb = sub(1, smoothstep(0.08, 0.62, d)).mul(sub(1, smoothstep(0.05, 0.6, alt))).mul(0.62);
      return cuinada(t, this.sec).mul(guany).mul(sub(1, omb));
    })();
    return m;
  }

  /** El mapa d'entorn: l'habitació vista des del mig, amb el cel a les finestres. */
  entorn(t: Cuinat, x: number, y: number, z: number): THREE.Texture {
    const es = new THREE.Scene(); es.background = new THREE.Color('#c9d2d8').multiplyScalar(2.2);
    const mb = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); mb.colorNode = cuinada(t, float(0)); es.add(new THREE.Mesh(t.nodes.get('fix')!.geometry, mb));
    return new THREE.PMREMGenerator(this.renderer).fromScene(es, 0.02, 0.05, 30, { position: new THREE.Vector3(x, y, z) }).texture;
  }
  viu(entorn: THREE.Texture, c: Partial<THREE.MeshStandardNodeMaterialParameters>): THREE.MeshStandardNodeMaterial { const x = new THREE.MeshStandardNodeMaterial(c as any); x.envMap = entorn; x.lightsNode = this.solNomes; x.fog = false; return x; }
  /** El que es mou penja de la caixa a qui substitueix, i així gira i s'amaga amb ella. */
  penja(solta: Solta, o: THREE.Object3D): void { o.position.set(CASA.x, CASA.y, CASA.z).sub(solta.mesh.position); solta.mesh.add(o); this.peces.push({ solta, meu: o, seu: solta.mesh.material as THREE.Material }); }

  async inicia(bruna: Bruna): Promise<void> {
    const { atm } = this; this.solNomes = lights([this.solDins()]);              // ni l'hemisferi ni els llums provisionals: ja hi són, cuinats
    const [t] = await Promise.all([this.carrega('cuina'), this.taller.carrega()]), { nodes, color, llum1, llum2, mobils } = t;
    const fix = nodes.get('fix')!, m = this.matFix(t, this.guany); fix.material = m; fix.castShadow = fix.receiveShadow = true; this.grup.add(fix);
    this.grup.position.set(CASA.x, CASA.y, CASA.z); this.scene.add(this.grup);
    const entorn = this.entorn(t, -1.6, 1.25, -0.7), viu = (c: Partial<THREE.MeshStandardNodeMaterialParameters>) => this.viu(entorn, c), penja = (solta: Solta, o: THREE.Object3D) => this.penja(solta, o);
    this.taller.inicia();

    const C = this.lloc.casa, llauto = viu({ map: mobils, metalness: 0.75, roughness: 0.34 }), mat = viu({ map: mobils, metalness: 0, roughness: 0.75, side: THREE.DoubleSide }), matAgulla = viu({ map: mobils, metalness: 0, roughness: 0.75 });
    for (const [nom, solta, mt] of [['valvula', C.valvula, llauto], ['aixeta', C.aixeta, llauto], ['agulla', C.agulla, matAgulla], ['porta', C.portaCasa, mat], ['munt', C.polsDins, mat]] as const) {
      const o = nodes.get(nom)!; o.material = mt; o.castShadow = o.receiveShadow = true; penja(solta, o);
    }
    const aigua = viu({ color: '#dff2f8', roughness: 0.05, transparent: true, opacity: 0.7 }), raig = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.3, 10), aigua); const g = new THREE.Group(); raig.position.set(-3.1, 0.85, -2.79); g.add(raig); penja(C.raig, g);
    // la cortina de tires: es mou sola una mica i s'aparta quan hi passes
    const cort = nodes.get('cortina')!, mc = viu({ map: mobils, roughness: 0.6, side: THREE.DoubleSide });
    mc.positionNode = Fn(() => {
      const p = positionLocal, w = p.add(vec3(CASA.x, CASA.y, CASA.z)), baix = sub(1, p.y.div(2.2)).clamp(0, 1), d = w.xz.sub(atm.peus.xz);
      const prop = exp(d.dot(d).mul(-7)).mul(baix), cap = smoothstep(-0.15, 0.15, d.x).mul(2).sub(1);
      const est = this.xucla.mul(baix).mul(sin(time.mul(11).add(p.z.mul(23))).mul(0.10).add(0.55));
      return p.add(vec3(sin(time.mul(0.9).add(p.z.mul(9))).mul(0.008).mul(baix).add(prop.mul(cap).mul(0.22)).sub(est), est.mul(0.35), prop.mul(d.y).mul(0.8).sub(est.mul(0.5))));
    })();
    cort.material = mc; cort.castShadow = cort.receiveShadow = true; this.grup.add(cort);

    this.feix([-4.82, 1.06, 0.62], [0, 0, -1.24], [0, 0.88, 0], 3.6); this.feix([-3.32, 1.06, 3.36], [1.24, 0, 0], [0, 0.88, 0], 3.2);
    this.feix([3.42, 3.24, -2.88], [0, 0, 3.26], [1.26, 0, 0], 2.6, this.taller.feixos);
    this.grup.add(this.feixos);
    // els vidres, bruts de pols: el carrer s'hi endevina només com a claror (i així, de dins, el mon de fora no cal dibuixar-lo)
    const vidre = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }), n = mx_noise_float(positionWorld.mul(vec3(3, 2, 3))).mul(0.5).add(0.5);
    vidre.colorNode = mix(this.atm.horitzo.mul(0.62), vec3(0.4, 0.38, 0.35), this.sec).mul(n.mul(0.3).add(0.75)).mul(smoothstep(-0.1, 0.5, uv().y).mul(0.25).add(0.8));
    for (const [x, y, z, w, h, gir] of [[-2.9, 1.7, -3.365, 1.4, 1, 0], [-2.7, 1.5, 3.365, 1.4, 1, 0], [-4.865, 1.5, 0, 1.4, 1, Math.PI / 2], [2, 1.8, -3.365, 1.2, 0.8, 0], [2.6, 1.5, 3.365, 1.2, 1, 0]]) {
      const v = new THREE.Mesh(new THREE.PlaneGeometry(w, h), vidre); v.position.set(x, y, z); v.rotation.y = gir; this.vidres.add(v);
    }
    this.grup.add(this.vidres);
    // l'Iri té tres vestits: el de fora i els de dins, que reben la llum de la cuina o la del taller
    bruna.grup.traverse((o) => {
      const x = o as THREE.SkinnedMesh; if (!x.isMesh) return; const a = x.material as THREE.MeshStandardMaterial;
      if (!(a as any).isMeshStandardMaterial) return;                         // (la visera es dibuixa igual a tot arreu)
      const [d, e] = [entorn, this.taller.entorn].map((n) => this.viu(n, { color: a.color, vertexColors: a.vertexColors, roughness: a.roughness, metalness: a.metalness, map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, metalnessMap: a.metalnessMap, alphaTest: a.alphaTest, side: a.side }));
      for (const k of ['colorNode', 'roughnessNode'] as const) if ((a as any)[k]) (d as any)[k] = (e as any)[k] = (a as any)[k];
      this.roba.push({ mesh: x, fora: a, dins: d, taller: e });
    });
    for (const r of this.roba) r.mesh.material = r.dins;                         // (es compila abans de començar)
    this.mats = { fix: m, mat, agulla: matAgulla, llauto, cortina: mc, raig: aigua, vidre };
    this.tex = { color, llum1, llum2 };
  }

  /** El sol de dins: el mateix, però amb un sol mapa d'ombres clavat a l'habitació (4 mm per texel; les cascades de fora en fan 10). */
  private solDins() {
    const l = this.sol = new THREE.DirectionalLight(0xffffff, 1), s = l.shadow, c = s.camera; l.castShadow = true;
    s.mapSize.set(2048, 2048); s.radius = 2; s.bias = -0.0002; s.normalBias = 0.012;
    c.left = c.bottom = -4.4; c.right = c.top = 4.4; c.near = 1; c.far = 40;
    l.target.position.set(CASA.x - 2, CASA.y + 1.1, CASA.z); l.position.copy(l.target.position).addScaledVector(this.atm.solDir.value as THREE.Vector3, 20);
    l.updateMatrixWorld(); l.target.updateMatrixWorld(); return l;                  // (no és a l'escena: només el fan servir aquests materials)
  }

  /** Un raig de sol dins la pols (sense aire no hi ha pols que suri, i s'apaga): el volum que fa la finestra (cantonada O, costats U i V) al llarg del sol. A cada píxel, quant en travessa. */
  private feix(O: number[], U: number[], V: number[], llarg: number, grup = this.feixos) {
    const o = new THREE.Vector3(...O), u = new THREE.Vector3(...U), v = new THREE.Vector3(...V), d = (this.atm.solDir.value as THREE.Vector3).clone().negate().multiplyScalar(llarg);
    const M = new THREE.Matrix4().makeBasis(u, v, d).setPosition(o.clone().add(new THREE.Vector3(CASA.x, CASA.y, CASA.z))), inv = uniform(M.clone().invert());
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5).applyMatrix4(new THREE.Matrix4().makeBasis(u, v, d).setPosition(o));
    const pols = (p: any) => mx_noise_float(p.mul(1.7).add(vec3(0, time.mul(-0.03), time.mul(0.02)))).mul(0.5).add(0.75);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    m.side = M.determinant() < 0 ? THREE.BackSide : THREE.FrontSide;
    m.colorNode = Fn(() => {
      const dir = normalize(positionWorld.sub(cameraPosition)), a: any = (inv as any).mul(vec4(cameraPosition, 1)).xyz, b: any = (inv as any).mul(vec4(dir, 0)).xyz;
      const t0: any = a.negate().div(b), t1: any = vec3(1).sub(a).div(b), e: any = min(t0, t1), s: any = max(t0, t1);
      const dins = max(min(min(s.x, s.y), s.z).sub(max(max(e.x, e.y), e.z)), 0), q: any = (inv as any).mul(vec4(positionWorld.add(dir.mul(dins.mul(0.5))), 1)).xyz;
      const fi = smoothstep(0, 0.12, q.z).mul(sub(1, smoothstep(0.45, 1, q.z)));
      return this.atm.solColor.mul(sub(1, exp(dins.mul(-0.02)))).mul(pols(positionWorld)).mul(fi).mul(mix(float(1), float(0.06), this.sec));
    })();
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 5; mesh.userData.inv = inv; grup.add(mesh);
    // la pols que hi sura
    const sm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), i = instanceIndex, h = (k: number) => hash(i.add(k * 977));
    const a = h(1).add(sin(time.mul(0.11).add(h(5).mul(40))).mul(0.06)).fract(), b = h(2).add(time.mul(h(6).sub(0.6).mul(0.012))).fract(), c = h(3).mul(0.8).add(0.05);
    sm.positionNode = vec3(...O as [number, number, number]).add(vec3(...U as [number, number, number]).mul(a)).add(vec3(...V as [number, number, number]).mul(b)).add(vec3(d.x, d.y, d.z).mul(c));
    sm.scaleNode = h(4).mul(0.006).add(0.003) as any; const pg = positionGeometry.xy;
    sm.colorNode = this.atm.solColor.mul(sub(1, smoothstep(0.1, 0.5, length(pg)))).mul(sin(time.mul(h(7).add(0.3)).add(h(8).mul(30))).mul(0.5).add(0.5)).mul(sub(1, this.sec)).mul(0.35) as any;
    const sp = new THREE.Sprite(sm); sp.count = 130; sp.frustumCulled = false; sp.renderOrder = 6; grup.add(sp);
  }

  /** Cada fotograma: què es veu, quina llum hi ha i quanta en deixa entrar la càmera. */
  actualitza(z: Zona): void {
    const { atm, lloc } = this, bo = this.acabat, dins = bo && z !== 'fora', aTaller = dins && z === 'taller';
    const k = this.sec.value = THREE.MathUtils.smoothstep(AIRE.inici - atm.densitat, 0.05, AIRE.inici - AIRE.final);
    this.grup.visible = this.taller.grup.visible = bo; this.feixos.visible = dins && !aTaller; this.taller.feixos.visible = aTaller && lloc.casa.trapa.mesh.rotation.z !== 0; this.vidres.visible = dins; this.fora.visible = !dins;
    this.sol.color.copy(atm.sol.color); this.sol.intensity = atm.sol.intensity;
    const t = this.sol.target.position, x = CASA.x + (aTaller ? 2.6 : -2); if (t.x !== x) { t.x = x; this.sol.position.copy(t).addScaledVector(atm.solDir.value as THREE.Vector3, 20); this.sol.updateMatrixWorld(); this.sol.target.updateMatrixWorld(); }
    for (const n of ['cuina', 'taller']) lloc.caixes.malles.get(n)!.visible = !bo;
    lloc.caixes.graella.value = dins ? 0 : 1;
    for (const p of this.peces) { p.meu.visible = bo; p.solta.mesh.material = bo ? this.invisible : p.seu; }
    for (const r of this.roba) { r.mesh.material = aTaller ? r.taller : dins ? r.dins : r.fora; r.dins.envMapIntensity = r.taller.envMapIntensity = THREE.MathUtils.lerp(1, 0.3, k); }
    // el mapa d'entorn no sap que al racó de l'armari hi ha menys claror que al mig
    for (const m of [this.taller.mats.mat, this.taller.mats.metall]) (m as THREE.MeshStandardNodeMaterial).envMapIntensity = THREE.MathUtils.lerp(0.55, 0.1, k);
    (this.mats.cortina as THREE.MeshStandardNodeMaterial).envMapIntensity = THREE.MathUtils.lerp(aTaller ? 0.8 : 1, 0.25, k);
    this.renderer.toneMappingExposure = dins ? THREE.MathUtils.lerp(EXPOSICIO.ara, EXPOSICIO.sec, k) : EXPOSICIO.fora;
    if (dins) { atm.cel.intensity = 0.3; lloc.casa.llums.cuina.intensity = lloc.casa.llums.taller.intensity = 0; }
    else atm.posaCel();
  }
}
