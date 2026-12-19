/**
 * La versió dibuixada de tot el que es veu a fora, per comparar-la amb la realista (tecla V, o ?estil=dibuix): colors plans, llum de
 * dos tons amb les ombres de color, i una línia de tinta als contorns, als plecs i a les vores de les taques.
 *
 * Cada material realista en té un de dibuixat; les malles, les càmeres i la lògica són les mateixes. Els colors de les cases venen de
 * models/carrer.py (`*_d.webp`). La cuina i el taller no en tenen: a dins es veu com sempre.
 */
import * as THREE from 'three/webgpu';
import { Fn, abs, cameraPosition, diffuseColor, dot, float, floor, fract, lights, max, min, mix, mrt, mx_noise_float, normalView, normalWorld, normalize, output, pass, positionWorld, pow, renderOutput, screenUV, screenSize, smoothstep, sub, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import type { Atmosfera } from '../atmosfera';
import type { Terreny } from '../terreny';
import { cs, baixa, prat, contacte } from '../tsl';
import type { Carrer } from './carrer';
import { POBLE } from './mides';

const sat = (c: any, k: any) => mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, k);

export class Dibuix {
  actiu = false;
  private llest = false;
  private mats = new Map<THREE.Material, THREE.Material>();
  private tornar = new Map<THREE.Material, THREE.Material>();
  private tub!: THREE.RenderPipeline;
  private to!: THREE.DataTexture;
  private ombra: any = uniform(new THREE.Color());

  constructor(private renderer: THREE.WebGPURenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private fora: THREE.Object3D, private atm: Atmosfera, private ter: Terreny, private carrer: Carrer, private exclou: THREE.Object3D[]) {}

  /** Carrega el que cal el primer cop. */
  async posa(si: boolean): Promise<void> {
    if (si && !this.llest) await this.inicia();
    if (this.actiu === si) return;
    this.actiu = si; this.atm.biaix = si ? 3 : 1; if (!si) { this.vesteix(this.tornar); this.atm.posa(this.atm.densitat); }
  }

  private async inicia(): Promise<void> {
    const T = new THREE.TextureLoader(), { atm } = this, g = new Uint8Array(64).map((_, i) => (i < 34 ? 0 : 255));      // llum o ombra, res al mig
    this.to = new THREE.DataTexture(g, 64, 1, THREE.RedFormat); this.to.minFilter = this.to.magFilter = THREE.LinearFilter; this.to.needsUpdate = true;
    const [prop, terra, fons] = await Promise.all(['prop', 'terra', 'fons'].map(async (n) => { const t = await T.loadAsync(`carrer/${n}_d.webp`); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }));
    const C = this.carrer, nomes = lights([atm.sol]);

    /** Ratlles curtes de ploma, per als racons on arriba poc cel: al món, en diagonal. */
    const trama = Fn(() => { const p = positionWorld, d = p.x.add(p.y).add(p.z).mul(13), q = abs(fract(d.add(mx_noise_float(p.mul(1.7)).mul(0.5))).sub(0.5)); return smoothstep(0.30, 0.38, q); });
    for (const [orig, tex, llum] of [[C.mats.prop, prop, C.mats.propL], [C.mats.fons, fons, C.mats.fonsL], [C.mats.mig, terra, C.mats.terraL], [C.mats.vora, terra, C.mats.terraL]] as [THREE.MeshStandardNodeMaterial, THREE.Texture, THREE.Texture][]) {
      const m = this.toon(orig), col: any = sat(texture(tex, uv()).rgb, 0.8).mul(sub(1, smoothstep(0.80, 0.90, contacte(atm.peus)).mul(0.3))), l: any = texture(llum, uv()).r;
      m.colorNode = col; m.lightsNode = nomes;
      const clar = smoothstep(0.50, 0.53, l).mul(0.22).add(0.78), rat = trama().mul(sub(1, smoothstep(0.42, 0.46, l))).mul(0.35);
      m.emissiveNode = col.mul(this.ombra).mul(clar).mul(sub(1, rat)); this.mats.set(orig, m);
    }
    // el terreny: pols, prat i penya-segats amb estrats
    const colTer = Fn(() => {
      const p = positionWorld, n = mx_noise_float(p.xz.mul(0.035)).mul(0.5).add(0.5), pla = normalWorld.y;
      const verd = mix(cs(0.80, 0.70, 0.45), cs(0.60, 0.65, 0.42), smoothstep(0.3, 0.8, atm.d)), terra = mix(cs(0.74, 0.67, 0.57), cs(0.69, 0.62, 0.52), smoothstep(0.50, 0.52, n));
      let c: any = mix(terra, verd, smoothstep(0.48, 0.52, prat(p.xz)));
      const h = p.y.add(mx_noise_float(p.mul(vec3(0.02, 0.05, 0.02))).mul(9)), es = h.div(13), banda = fract(floor(es).mul(0.618));
      let roca: any = mix(cs(0.66, 0.58, 0.60), cs(0.76, 0.68, 0.64), banda);
      const ratlla = smoothstep(0.46, 0.485, abs(fract(es).sub(0.5))).mul(smoothstep(0.35, 0.5, mx_noise_float(p.mul(0.03)).mul(0.5).add(0.5)));
      roca = mix(roca, cs(0.40, 0.33, 0.38), ratlla.mul(0.6)); c = mix(roca, c, smoothstep(0.76, 0.78, pla));
      const L = this.ter.info.llac, e = p.x.sub(L.x).div(L.rx).pow(2).add(p.z.sub(L.z).div(L.rz).pow(2)); c = mix(c, cs(0.93, 0.90, 0.84), smoothstep(0.5, 0.55, baixa(0.75, 1.05, e).mul(baixa(L.fons + 0.6, L.fons + 2.5, p.y))));
      c = c.mul(mix(float(1), float(0.72), smoothstep(0.5, 0.6, baixa(atm.aigua.sub(0.2), atm.aigua.add(0.4), p.y))));
      const dp = p.xz.sub(vec2(POBLE.x, POBLE.z)).length().add(mx_noise_float(p.xz.mul(0.08)).mul(9));
      c = mix(mix(cs(0.73, 0.66, 0.56), cs(0.79, 0.725, 0.625), smoothstep(0.53, 0.55, n)), c, smoothstep(46, 47.5, dp));
      return c.mul(sub(1, smoothstep(0.80, 0.90, contacte(atm.peus)).mul(0.3)));
    });
    const mt = this.toon(this.ter.material); mt.colorNode = colTer(); this.mats.set(this.ter.material, mt);
    const ll = this.ter.lluny.material as THREE.MeshStandardNodeMaterial, ml = this.toon(ll); ml.colorNode = (ll.colorNode as any).mul(0).add(colTer()); this.mats.set(ll, ml);      // (el seu colorNode també descarta els trossos carregats)
    const md = this.toon(C.mats.duna); md.colorNode = cs(0.79, 0.725, 0.625); md.normalNode = null; this.mats.set(C.mats.duna, md);
    // el cel: bandes i núvols retallats
    const cel = this.scene.children.find((o) => (o as THREE.Mesh).material === atm.celMat) as THREE.Mesh, mc = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    mc.colorNode = Fn(() => {
      const dir = normalize(positionWorld.sub(cameraPosition)), y = dir.y.add(mx_noise_float(dir.xz.mul(3)).mul(0.012)), t = floor(pow(max(y, 0), mix(float(0.75), float(0.45), atm.d)).mul(6)).div(6);
      const ai = smoothstep(0.2, 0.85, atm.d), hor = mix(cs(0.24, 0.20, 0.30), cs(0.93, 0.87, 0.76), ai), zen = mix(cs(0.03, 0.03, 0.08), cs(0.47, 0.71, 0.77), ai);
      let c: any = mix(hor, zen, min(t.mul(1.15), 1));
      const p = dir.xz.div(max(dir.y, 0.05)), nu = mx_noise_float(vec3(p.x.mul(0.7), p.y.mul(1.5), 3)).add(mx_noise_float(vec3(p.x.mul(2.1), p.y.mul(3.4), 8)).mul(0.35)), hi = smoothstep(0.05, 0.12, dir.y).mul(atm.nuvols.greaterThan(0.12).select(1, 0)), tall = sub(0.52, atm.nuvols.mul(0.5));
      c = mix(c, cs(0.97, 0.94, 0.87), smoothstep(tall, tall.add(0.012), nu).mul(hi)); c = mix(c, cs(0.86, 0.83, 0.80), smoothstep(tall.add(0.16), tall.add(0.172), nu).mul(hi));
      return c.add(vec3(smoothstep(0.9975, 0.998, fract(dot(floor(dir.mul(170)), vec3(0.137, 0.731, 0.419)).sin().mul(43758.5))).mul(max(sub(0.7, atm.d), 0)).mul(smoothstep(0, 0.1, dir.y))));
    })();
    mc.mrtNode = mrt({ tinta: vec4(0) }); this.mats.set(cel.material as THREE.Material, mc);

    this.tub = new THREE.RenderPipeline(this.renderer); this.tub.outputColorTransform = false;
    const pa = pass(this.scene, this.camera, { samples: 0 }); pa.setMRT(mrt({ output, normal: vec4(normalView.mul(0.5).add(0.5), 1), tinta: vec4(diffuseColor.rgb, 1) }));
    const c0: any = pa.getTextureNode('output'), n0: any = pa.getTextureNode('normal'), k0: any = pa.getTextureNode('tinta'), zt: any = pa.getTextureNode('depth');
    const near = uniform(this.camera.near), far = uniform(this.camera.far);
    const dist = (q: any) => near.mul(far).div(far.sub(zt.sample(q).r.mul(far.sub(near))));                       // profunditat (0–1) a metres
    const dibuixa = Fn(() => {
      // la mà: la línia tremola una mica i no té sempre el mateix gruix
      const px = vec2(1).div(screenSize), q0 = screenUV, w = screenSize.y.div(900), tr = vec2(mx_noise_float(vec3(q0.mul(38), 1)), mx_noise_float(vec3(q0.mul(38), 7))).mul(px).mul(1.1).mul(w), q = q0.add(tr);
      const gr = mx_noise_float(vec3(q0.mul(14), 4)).mul(0.35).add(0.95).mul(w), a = vec2(px.x, 0).mul(gr), b = vec2(0, px.y).mul(gr);
      const P = [q.add(a), q.sub(a), q.add(b), q.sub(b)], d = dist(q), D = P.map(dist), N = P.map((x) => n0.sample(x).rgb), K = P.map((x) => k0.sample(x)), kc = k0.sample(q);
      const dm = min(min(D[0], D[1]), min(D[2], D[3])).min(d);
      const z = max(abs(D[0].add(D[1]).sub(d.mul(2))), abs(D[2].add(D[3]).sub(d.mul(2)))).div(dm), eD = smoothstep(0.02, 0.05, z);
      const eN = smoothstep(0.28, 0.5, max(N[0].sub(N[1]).length(), N[2].sub(N[3]).length())).mul(baixa(30, 90, dm));
      const eK = smoothstep(0.10, 0.22, max(K[0].rgb.sub(K[1].rgb).length(), K[2].rgb.sub(K[3].rgb).length())).mul(baixa(8, 30, dm)).mul(0.55);
      const pes = min(min(K[0].a, K[1].a), min(K[2].a, K[3].a)).max(D[0].sub(D[1]).abs().max(D[2].sub(D[3]).abs()).div(dm).greaterThan(0.25).select(max(max(K[0].a, K[1].a), max(K[2].a, K[3].a)), 0)).min(1).mul(kc.a.mul(0).add(1));
      const t = max(max(eD, eN), eK).mul(pes).mul(mix(float(1), float(0.25), smoothstep(40, 600, dm)));
      const c = sat(c0.sample(q0).rgb, 1.12), paper = mx_noise_float(vec3(q0.mul(screenSize).mul(0.35).div(w), 2)).mul(0.018).add(1);
      return vec4(mix(c.mul(paper), cs(0.16, 0.12, 0.16), t.mul(0.88)), 1);
    })();
    this.tub.outputNode = fxaa(renderOutput(dibuixa, THREE.NoToneMapping, THREE.SRGBColorSpace));
    this.llest = true;
  }

  /** El material dibuixat que correspon a un de realista. */
  private toon(a: any): THREE.MeshToonNodeMaterial {
    const m = new THREE.MeshToonNodeMaterial({ side: a.side, transparent: a.transparent, opacity: a.opacity, depthWrite: a.depthWrite, vertexColors: a.vertexColors, alphaTest: a.alphaTest });
    if (a.color) m.color.copy(a.color); if (a.map) m.map = a.map; if (a.emissive) { m.emissive.copy(a.emissive); m.emissiveIntensity = a.emissiveIntensity ?? 1; m.emissiveMap = a.emissiveMap ?? null; }
    m.gradientMap = this.to; m.shadowSide = a.shadowSide; m.polygonOffset = a.polygonOffset; m.polygonOffsetFactor = a.polygonOffsetFactor; m.polygonOffsetUnits = a.polygonOffsetUnits;
    for (const k of ['colorNode', 'positionNode', 'opacityNode', 'emissiveNode'] as const) if (a[k]) (m as any)[k] = a[k];
    return m;
  }

  private vesteix(per: Map<THREE.Material, THREE.Material>, crea = false) {
    const visita = (o: THREE.Object3D) => {
      if (this.exclou.includes(o)) return; const x = o as THREE.Mesh, a = x.material as THREE.Material;
      if (x.isMesh && a && !Array.isArray(a)) {
        let b = per.get(a);
        if (!b && crea && !this.tornar.has(a) && ((a as any).isMeshStandardMaterial || (a as any).isMeshStandardNodeMaterial || (a as any).isMeshLambertNodeMaterial)) {
          const t = this.toon(a); b = t;
          if ((a as any).isMeshLambertNodeMaterial) { t.normalNode = (a as any).normalNode; t.colorNode = sat((a as any).colorNode, 1.5).mul(1.9); t.mrtNode = mrt({ tinta: vec4(0) }); }        // l'herba, sense contorn
          if ((x as any).isSkinnedMesh) t.color.multiplyScalar(1.7);                                              // l'Iri, més clara: ha de destacar del fons
          this.mats.set(a, b);
        }
        if (b) { if (crea) this.tornar.set(b, a); x.material = b; }
      }
      for (const f of o.children) visita(f);
    };
    visita(this.scene);
  }

  /** Cada fotograma, després de posar la llum i els materials realistes. Torna si ha pintat. */
  pinta(dins: boolean): boolean {
    if (!this.actiu) return false;
    if (dins) { this.vesteix(this.tornar); return false; }
    this.vesteix(this.mats, true);
    const { atm } = this, d = atm.densitat, i = atm.sol.intensity, c = atm.cel.color.clone(), k = atm.cel.intensity, gr = atm.cel.groundColor.clone(), sc = atm.sol.color.clone(), h0 = atm.horitzo.value.clone();
    // la llum del dibuix: sol de color crema i ombres malves, que es fan fosques quan l'aire marxa
    atm.sol.intensity = THREE.MathUtils.lerp(2.5, 2.05, d); atm.sol.color.set('#ffedcf'); this.ombra.value.set('#8f8cc0').multiplyScalar(THREE.MathUtils.lerp(0.1, 1.02, THREE.MathUtils.smoothstep(d, 0.15, 0.85)));
    atm.cel.color.copy(this.ombra.value); atm.cel.groundColor.copy(this.ombra.value); atm.cel.intensity = Math.PI; (atm.horitzo.value as THREE.Color).set('#cfc9c6').lerp(new THREE.Color('#57545f'), 1 - d);
    this.tub.render();
    atm.sol.intensity = i; atm.sol.color.copy(sc); atm.cel.color.copy(c); atm.cel.groundColor.copy(gr); atm.cel.intensity = k; (atm.horitzo.value as THREE.Color).copy(h0 as THREE.Color);
    return true;
  }
}
