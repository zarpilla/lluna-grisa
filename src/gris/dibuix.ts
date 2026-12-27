/**
 * La versió dibuixada de tot el que es veu a fora, per comparar-la amb la realista (tecla V, o ?estil=tinta, gravat o
 * refugi): colors plans, llum de dos tons amb les ombres de color, i un pas final que en fa un dibuix o un altre.
 *
 * Cada material realista en té un de dibuixat; les malles, les càmeres i la lògica són les mateixes. Els colors de les cases venen de
 * models/carrer.py (`*_d.webp`). La cuina és a cuina-dibuix.ts.
 */
import * as THREE from 'three/webgpu';
import { Fn, abs, cameraPosition, diffuseColor, dot, exp2, float, floor, fract, fwidth, lights, log2, max, min, mix, mrt, mx_noise_float, normalView, normalWorld, normalize, output, pass, positionWorld, pow, renderOutput, screenUV, screenSize, smoothstep, sub, texture, uniform, uniformArray, uv, vec2, vec3, vec4 } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import type { Atmosfera } from '../atmosfera';
import type { Terreny } from '../terreny';
import { cs, baixa, prat, contacte } from '../tsl';
import type { Carrer } from './carrer';
import type { Cuina } from './cuina';
import type { Zones } from './zones';
import { CODI, CuinaDibuix, marca } from './cuina-dibuix';
import { CASA } from './mides';
import { AIRE, type Caixa } from './guio';
import { POBLE } from './mides';
import { textures } from './textures';
import { TEXTURES_LLEUGERES } from '../detall';
import { T } from './veus';

const sat = (c: any, k: any) => mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))), c, k);

const CAIXES = 12;
/** (1725) En un ordinador que va just, les textures dibuixades (només es veuen a les pistes), a 1024: les esquerdes fan la ratlla una mica més fluixa. */
const COSTAT = TEXTURES_LLEUGERES ? 1024 : Infinity;
/** Els estils: tots surten de la mateixa imatge (color, color sense llum, normal i profunditat); només canvia el pas final. */
export const ESTILS = T.ui.estils;
export type Estil = keyof typeof ESTILS;

export class Dibuix {
  actiu = false;
  estil: Estil = 'refugi';
  cuina: CuinaDibuix;
  private aire = AIRE.inici;
  private tubs = {} as Record<'tinta' | 'gravat' | 'cuina', THREE.RenderPipeline>;
  private iriPx: any = uniform(new THREE.Vector2()); private near = uniform(0.1); private totGravat = uniform(0);
  private llest = false;
  /** Pistes: 1 mentre se'n mostra una. Llavors el vermell del gravat no ve del color de les coses, sinó d'aquestes caixes: el que es pot tocar. */
  readonly pista = uniform(0); /** 1 si la pista és seguir el tub de la cuina. */ readonly pistaTub = uniform(0);
  private caixes = { on: uniformArray(Array.from({ length: CAIXES }, () => new THREE.Vector4()), 'vec4') as any, mida: uniformArray(Array.from({ length: CAIXES }, () => new THREE.Vector4()), 'vec4') as any };
  private mats = new Map<THREE.Material, THREE.Material>();
  private tornar = new Map<THREE.Material, THREE.Material>();
  private to!: THREE.DataTexture;
  private ombra: any = uniform(new THREE.Color());

  constructor(private renderer: THREE.WebGPURenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private fora: THREE.Object3D, private atm: Atmosfera, private ter: Terreny, private carrer: Carrer, private laCuina: Cuina, private zones: Zones) { this.cuina = new CuinaDibuix(laCuina, atm); }

  /** El següent estil, amb el realista al mig de la volta. Torna el nom. */
  async seguent(pas = 1): Promise<string> {
    const tots = Object.keys(ESTILS) as Estil[], i = (this.actiu ? tots.indexOf(this.estil) + 1 : 0) + pas, n = tots.length + 1, j = (i + n) % n;
    if (j) this.estil = tots[j - 1]; await this.posa(j > 0); return j ? ESTILS[this.estil] : T.ui.estilRealista;
  }

  /** Carrega el que cal el primer cop. */
  async posa(si: boolean): Promise<void> {
    if (si && !this.llest) await this.inicia();
    const aire = si && this.estil === 'refugi' ? AIRE.sense : AIRE.inici; if (aire !== this.aire) { this.aire = aire; this.atm.posa(aire); }      // «refugi»: a fora ja no n'hi ha
    if (this.actiu === si) return;
    this.actiu = si; this.atm.biaix = si ? 3 : 1; if (!si) { this.vesteix(this.tornar); this.atm.posa(this.atm.densitat); }
  }

  /** El que s'ha de veure vermell (les més properes a `p`). */
  marca(quines: Caixa[], p: THREE.Vector3): void {
    const q = [...quines].sort((a, b) => a.c.distanceToSquared(p) - b.c.distanceToSquared(p)).slice(0, CAIXES);
    for (let i = 0; i < CAIXES; i++) { const k = q[i], a = this.caixes.on.array[i] as THREE.Vector4, b = this.caixes.mida.array[i] as THREE.Vector4; if (k) { a.set(k.c.x, k.c.y, k.c.z, k.gir); b.set(...k.m, 1); } else b.set(0, 0, 0, 0); }
  }

  /** Ho deixa tot carregat i compilat, perquè la primera pista no s'encalli. */
  async prepara(): Promise<void> {
    if (this.actiu) return;
    const e = this.estil; this.estil = 'gravat'; await this.posa(true);
    // tot a la vista un fotograma: si no, cada cosa es compilaria el primer cop que es mira
    const com: [THREE.Object3D, boolean, boolean][] = []; this.scene.traverse((o) => { com.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    this.pinta(false, 0); this.tubs.cuina.render();
    for (const [o, v, f] of com) { o.visible = v; o.frustumCulled = f; }
    await this.posa(false); this.estil = e;
  }

  private async inicia(): Promise<void> {
    const { atm } = this, g = new Uint8Array(64).map((_, i) => (i < 34 ? 0 : 255));      // llum o ombra, res al mig
    this.to = new THREE.DataTexture(g, 64, 1, THREE.RedFormat); this.to.minFilter = this.to.magFilter = THREE.LinearFilter; this.to.needsUpdate = true;
    const [prop, terra, fons] = await Promise.all(['prop', 'terra', 'fons'].map(async (n) => { const t = await textures.carrega(`carrer/${n}_d.webp`, true, COSTAT); t.anisotropy = 8; return t; }));
    const zones = await Promise.all(this.zones.peces.map(async (q) => { const t = await textures.carrega(q.dibuix + '.webp', true, COSTAT); t.anisotropy = 8; return [q.mat, t, q.llum]; }));
    const C = this.carrer, nomes = lights([atm.sol]);

    /** Ratlles curtes de ploma, per als racons on arriba poc cel: al món, en diagonal. */
    const trama = Fn(() => { const p = positionWorld, d = p.x.add(p.y).add(p.z).mul(13), q = abs(fract(d.add(mx_noise_float(p.mul(1.7)).mul(0.5))).sub(0.5)); return smoothstep(0.30, 0.38, q); });
    for (const [orig, tex, llum] of [[C.mats.prop, prop, C.mats.propL], [C.mats.fons, fons, C.mats.fonsL], [C.mats.mig, terra, C.mats.terraL], [C.mats.vora, terra, C.mats.terraL], ...zones] as [THREE.MeshStandardNodeMaterial, THREE.Texture, THREE.Texture][]) {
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
      const L = this.ter.info.llac, llac = this.ter.llac(p.xz); c = mix(c, cs(0.93, 0.90, 0.84), smoothstep(0.5, 0.55, llac.mul(baixa(L.fons + 0.6, L.fons + 2.5, p.y))));
      c = c.mul(mix(float(1), float(0.72), smoothstep(0.5, 0.6, baixa(atm.aigua.sub(0.2), atm.aigua.add(0.4), p.y).mul(llac))));
      const dp = p.xz.sub(vec2(POBLE.x, POBLE.z)).length().add(mx_noise_float(p.xz.mul(0.08)).mul(9));
      c = mix(mix(cs(0.73, 0.66, 0.56), cs(0.79, 0.725, 0.625), smoothstep(0.53, 0.55, n)), c, smoothstep(46, 47.5, dp));
      return c.mul(sub(1, smoothstep(0.80, 0.90, contacte(atm.peus)).mul(0.3)));
    });
    const mt = this.toon(this.ter.material); mt.colorNode = colTer(); this.mats.set(this.ter.material, mt);
    const ll = this.ter.lluny.material as THREE.MeshStandardNodeMaterial, ml = this.toon(ll); ml.colorNode = (ll.colorNode as any).mul(0).add(colTer()); this.mats.set(ll, ml);      // (el seu colorNode també descarta els trossos carregats)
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

    await this.cuina.inicia(this.mats, (a) => this.toon(a));

    const pa = pass(this.scene, this.camera, { samples: 0 }); pa.setMRT(mrt({ output, normal: vec4(normalView.mul(0.5).add(0.5), 1), tinta: vec4(diffuseColor.rgb, 1) }));
    const c0: any = pa.getTextureNode('output'), n0: any = pa.getTextureNode('normal'), k0: any = pa.getTextureNode('tinta'), zt: any = pa.getTextureNode('depth');
    const near = this.near, far = uniform(this.camera.far), pInv: any = uniform(this.camera.projectionMatrixInverse), mon: any = uniform(this.camera.matrixWorld);
    const dist = (q: any) => near.mul(far).div(far.sub(zt.sample(q).r.mul(far.sub(near))));                       // profunditat (0–1) a metres
    const px = vec2(1).div(screenSize), w = screenSize.y.div(900), q0 = screenUV, lum = (c: any) => dot(c, vec3(0.3, 0.59, 0.11));
    /** On hi ha línia (0–1). `tr`: tremolor, `g`: gruix, `taques`: pes de les vores de color. */
    const linia = (tr: number, g: number, taques: number) => {
      const q = q0.add(vec2(mx_noise_float(vec3(q0.mul(38), 1)), mx_noise_float(vec3(q0.mul(38), 7))).mul(px).mul(tr).mul(w));
      const gr = mx_noise_float(vec3(q0.mul(14), 4)).mul(tr * 0.32).add(g).mul(w), a = vec2(px.x, 0).mul(gr), b = vec2(0, px.y).mul(gr);
      const P = [q.add(a), q.sub(a), q.add(b), q.sub(b)], d = dist(q), D = P.map(dist), N = P.map((x) => n0.sample(x).rgb), K = P.map((x) => k0.sample(x));
      const dm = min(min(D[0], D[1]), min(D[2], D[3])).min(d);
      const z = max(abs(D[0].add(D[1]).sub(d.mul(2))), abs(D[2].add(D[3]).sub(d.mul(2)))).div(dm), eD = smoothstep(0.02, 0.05, z);
      const eN = smoothstep(0.28, 0.5, max(N[0].sub(N[1]).length(), N[2].sub(N[3]).length())).mul(baixa(30, 90, dm));
      const eK = smoothstep(0.10, 0.22, max(K[0].rgb.sub(K[1].rgb).length(), K[2].rgb.sub(K[3].rgb).length())).mul(baixa(8, 30, dm)).mul(taques);
      const pes = min(min(K[0].a, K[1].a), min(K[2].a, K[3].a)).max(D[0].sub(D[1]).abs().max(D[2].sub(D[3]).abs()).div(dm).greaterThan(0.25).select(max(max(K[0].a, K[1].a), max(K[2].a, K[3].a)), 0)).min(1);
      return max(max(eD, eN), eK).mul(pes).mul(mix(float(1), float(0.25), smoothstep(40, 600, dm)));
    };
    /** 1 on toca el sol, 0 a l'ombra. El cel i l'herba, que no desen el color, compten com a sol. */
    const solA = (q: any) => { const k = k0.sample(q); return mix(float(1), smoothstep(0.48, 0.60, lum(c0.sample(q).rgb).div(max(lum(k.rgb), 0.01))), k.a); };
    const esCel = dist(q0).greaterThan(far.mul(0.95)).select(1, 0), gra = (f: number, k: number) => mx_noise_float(vec3(q0.mul(screenSize).mul(f).div(w), 2)).mul(k);
    const ple = smoothstep(0.2, 0.85, atm.d);                                                                     // 1 amb aire, 0 sense

    /** El punt del món de cada píxel. */
    const punt = () => { const raig = pInv.mul(vec4(q0.x.mul(2).sub(1), sub(1, q0.y.mul(2)), 0, 1)).xy, d = dist(q0); return mon.mul(vec4(raig.mul(d), d.negate(), 1)).xyz; };
    const es = (codi: number, q: any = q0) => smoothstep(0.1, 0.05, abs(n0.sample(q).a.sub(codi)));
    /** Ratlles que s'engreixen amb `to` (0–1): al món, perquè no llisquin en moure la càmera; a l'Iri, a la pantalla i seguint-la, perquè els plecs no les torcin. */
    const ratlles = (p: any, dir: any, dirPx: any, densitat: number) => {
      const d = dist(q0), l = log2(float(densitat).div(max(d, 0.3))), f0 = exp2(floor(l)), bl = fract(l), onda = mx_noise_float(p.mul(f0.mul(0.05))).mul(0.9), v = dot(p, dir), vp = dot(q0.mul(screenSize).sub(this.iriPx), dirPx).div(w).div(6.5), iri = es(CODI.iri);
      const una = (x: any, to: any) => { const a = fwidth(x).clamp(0.02, 1), r = smoothstep(a.negate(), a, to.mul(0.5).sub(abs(fract(x).sub(0.5)))); return mix(r, to, smoothstep(0.35, 0.7, a)); };
      return (to: any) => mix(mix(una(v.mul(f0).add(onda), to), una(v.mul(f0).mul(2).add(onda), to), smoothstep(0.7, 1, bl)), una(vp, to), iri).mul(smoothstep(0.03, 0.08, to));
    };
    const D1 = vec3(0.7, 0.77, 0.7), D2 = vec3(0.7, -0.63, -0.7), P1 = vec2(0.7, 0.7), P2 = vec2(0.7, -0.7), TINTA = cs(0.11, 0.10, 0.13), VERMELL = cs(0.80, 0.27, 0.17);
    const vermellor = (c: any) => smoothstep(0.13, 0.17, c.r.sub(c.g.max(c.b)));

    /** 1 dins d'alguna de les caixes del que es pot tocar. */
    const tocable = (p: any) => { let r: any = float(0); for (let i = 0; i < CAIXES; i++) { const o = this.caixes.on.element(i), m = this.caixes.mida.element(i), q = p.sub(o.xyz), c = o.w.cos(), s = o.w.sin(), l = vec3(q.x.mul(c).sub(q.z.mul(s)), q.y, q.x.mul(s).add(q.z.mul(c))), f = abs(l).sub(m.xyz); r = max(r, f.x.max(f.y).max(f.z).lessThan(0).select(m.w, 0)); } return r.mul(sub(1, es(CODI.iri))); };

    const fets = {
      tinta: () => mix(sat(c0.sample(q0).rgb, 1.12).mul(gra(0.35, 0.018).add(1)), cs(0.16, 0.12, 0.16), linia(1.1, 0.95, 0.55).mul(0.88)),

      // una sola tinta, ratlles al món (no a la pantalla, perquè no llisquin en moure la càmera) i un vermell per a poques coses
      gravat: () => {
        const d = dist(q0), p = punt(), k = k0.sample(q0), c = pow(mix(c0.sample(q0).rgb, k.rgb, k.a), vec3(1 / 2.2));
        const fosc = sub(1, lum(c)), ombra = sub(1, solA(q0));
        const t1 = fosc.mul(0.55).sub(0.08).add(ombra.mul(mix(float(0.75), float(0.34), ple))).clamp(0, 1), t2 = fosc.mul(0.8).sub(0.45).add(ombra.mul(0.22)).clamp(0, 1);
        const A = ratlles(p, D1, P1, 190)(t1), B = ratlles(p, D2, P2, 190)(t2);
        const cel = mix(sub(1, smoothstep(0.35, 0.6, lum(c))), smoothstep(0.80, 0.90, lum(c)).oneMinus().mul(smoothstep(0.30, 0.36, abs(fract(q0.y.mul(screenSize.y).div(w).div(6).add(mx_noise_float(vec3(q0.mul(vec2(3, 6)), 2)).mul(0.8))).sub(0.5)))), ple);
        const paper = cs(0.93, 0.89, 0.80).mul(gra(0.3, 0.03).add(1)), verm = mix(vermellor(c).mul(sub(1, esCel)).mul(baixa(60, 140, d)).mul(k.a), tocable(p), this.pista);
        const base = mix(paper, VERMELL, verm.mul(0.9));
        return mix(base, TINTA, max(mix(max(A, B), cel, esCel), linia(0.8, 1.05, 0.9)).mul(sub(0.95, verm.mul(this.pista).mul(0.4))));
      },

      // a dins: tinta on hi ha aire i gravat on no. La llum ja ve en tons; aquí només se'n fa color o ratlla
      cuina: () => {
        const p = punt(), n = q0.add(vec2(2, 0).mul(px).mul(w)), m = q0.add(vec2(0, 2).mul(px).mul(w)), toca = max(max(es(CODI.toca), es(CODI.toca, n)), es(CODI.toca, m)), iri = es(CODI.iri), volva = es(CODI.color);
        const k = k0.sample(q0), c = c0.sample(q0).rgb, v = pow(k.rgb, vec3(1 / 2.2)), buit = max(this.cuina.buit(p), this.totGravat);
        const fina = linia(0.9, 0.75, 0.28), gruixuda = linia(0.9, 1.7, 0.6), traç = mix(fina, gruixuda, max(toca, iri.mul(0.6)));
        const feix = this.cuina.feixos(mon.mul(vec4(0, 0, 0, 1)).xyz, p).mul(0.15), color = mix(mix(sat(c, 1.12).mul(gra(0.35, 0.018).add(1)), cs(0.16, 0.12, 0.16), traç.mul(0.88)), cs(1, 0.93, 0.74), feix);

        const llum = lum(c).div(max(lum(k.rgb), 0.004)), fosc = sub(1, lum(v));
        const canonada = smoothstep(0.30, 0.36, v.b.sub(v.r)).mul(smoothstep(CASA.y + 2.12, CASA.y + 2.08, p.y)).mul(smoothstep(CASA.x + 0.62, CASA.x + 0.60, p.x)), verm = mix(max(max(toca, canonada), vermellor(v).mul(iri).mul(smoothstep(0.30, 0.40, fosc))), max(tocable(p), canonada.mul(this.pistaTub)), this.pista);
        // sense aire no hi ha claror que s'escampi: el que no toca la finestra queda gairebé negre
        const t1 = sub(1.0, llum).mul(1.45).add(fosc.mul(0.25)).sub(0.12).clamp(0, 0.9), t2 = sub(0.66, llum).mul(2.1).add(fosc.mul(0.30)).sub(0.06).clamp(0, 0.85), ple_ = max(smoothstep(0.74, 0.78, fosc), smoothstep(0.36, 0.33, llum).mul(0.93)).mul(sub(1, verm.mul(0.75)));
        const paper = cs(0.93, 0.89, 0.80).mul(gra(0.3, 0.03).add(1)), r1 = ratlles(p, D1, P1, 230), r2 = ratlles(p, D2, P2, 230);
        const gravat = mix(mix(paper, VERMELL, verm.mul(0.95)), TINTA, max(max(max(r1(t1.mul(sub(1, verm.mul(0.5)))), r2(t2.mul(sub(1, verm.mul(0.6))))), ple_), traç).mul(0.96));
        return mix(mix(color, gravat, buit), c, volva);
      },
    };
    for (const [nom, fes] of Object.entries(fets)) {
      const t = new THREE.RenderPipeline(this.renderer); t.outputColorTransform = false;
      t.outputNode = fxaa(renderOutput(Fn(() => vec4(fes(), 1))(), THREE.NoToneMapping, THREE.SRGBColorSpace)); this.tubs[nom as 'tinta'] = t;
    }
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
      const x = o as THREE.Mesh, a = x.material as THREE.Material;
      if (x.isMesh && a && !Array.isArray(a)) {
        let b = per.get(a);
        if (!b && crea && !this.tornar.has(a) && ((a as any).isMeshStandardMaterial || (a as any).isMeshStandardNodeMaterial || (a as any).isMeshLambertNodeMaterial)) {
          const t = this.toon(a); b = t;
          if ((a as any).isMeshLambertNodeMaterial) { t.normalNode = (a as any).normalNode; t.colorNode = sat((a as any).colorNode, 1.5).mul(1.9); t.mrtNode = mrt({ tinta: vec4(0) }); }        // l'herba, sense contorn
          if (x.userData.aigua) { t.transparent = false; t.depthWrite = true; t.alphaTest = 0.4; }      // (1566) l'aigua del llac i de la riuada: opaca i amb profunditat, que tapi el que hi ha a sota i en faci la línia
          if ((x as any).isSkinnedMesh) { t.color.multiplyScalar(1.7); t.mrtNode = marca(CODI.iri); }                                            // l'Iri, més clara: ha de destacar del fons
          this.mats.set(a, b);
        }
        if (b) { if (crea) this.tornar.set(b, a); x.material = b; }
      }
      for (const f of o.children) visita(f);
    };
    visita(this.scene);
  }

  /** Cada fotograma, després de posar la llum i els materials realistes. Torna si ha pintat. */
  pinta(dins: boolean, dt: number): boolean {
    this.cuina.actualitza(dt, this.actiu); if (this.actiu) this.laCuina.feixos.visible = this.laCuina.taller.feixos.visible = false;        // (a dins, els feixos els fa el pas final)
    if (!this.actiu) return false;
    this.vesteix(this.mats, true);
    const { atm } = this, d = atm.densitat, i = atm.sol.intensity, c = atm.cel.color.clone(), k = atm.cel.intensity, gr = atm.cel.groundColor.clone(), sc = atm.sol.color.clone(), h0 = atm.horitzo.value.clone();
    // la llum del dibuix: sol de color crema i ombres malves, que es fan fosques quan l'aire marxa
    atm.sol.intensity = THREE.MathUtils.lerp(2.5, 2.05, d); atm.sol.color.set('#ffedcf'); this.ombra.value.set('#8f8cc0').multiplyScalar(THREE.MathUtils.lerp(0.1, 1.02, THREE.MathUtils.smoothstep(d, 0.15, 0.85)));
    atm.cel.color.copy(this.ombra.value); atm.cel.groundColor.copy(this.ombra.value); atm.cel.intensity = Math.PI; (atm.horitzo.value as THREE.Color).set('#cfc9c6').lerp(new THREE.Color('#57545f'), 1 - d);
    this.laCuina.sol.intensity = 1.45; this.laCuina.sol.color.set('#ffedcf'); this.totGravat.value = this.estil === 'gravat' ? 1 : 0;
    this.near.value = this.camera.near; this.camera.updateMatrixWorld(); const pi = (atm.peus.value as THREE.Vector3).clone().project(this.camera), mida = this.renderer.getDrawingBufferSize(new THREE.Vector2()); (this.iriPx.value as THREE.Vector2).set((pi.x * 0.5 + 0.5) * mida.x, (0.5 - pi.y * 0.5) * mida.y);
    this.tubs[dins ? 'cuina' : this.estil === 'tinta' ? 'tinta' : 'gravat'].render();
    atm.sol.intensity = i; atm.sol.color.copy(sc); atm.cel.color.copy(c); atm.cel.groundColor.copy(gr); atm.cel.intensity = k; (atm.horitzo.value as THREE.Color).copy(h0 as THREE.Color);
    return true;
  }
}
