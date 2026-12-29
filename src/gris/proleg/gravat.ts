/**
 * El gravat del pròleg: tinta, paper i un sol vermell, com el de les pistes (dibuix.ts), perquè quan la jugadora premi la Q a la vall ja l'hagi vist.
 * Aquí va a part perquè tot és diferent: dues escenes juntes (el que és lluny i el que és a prop) i cap textura dibuixada; el to surt de la llum que ja hi
 * ha. Les ratlles van enganxades a les coses: a la carlinga o a la nau, i a la lluna.
 *
 * `prop` i `lluny` van de 0 (com sempre) a 1 (gravat), cadascun pel seu compte: la carlinga pot ser de debò amb la lluna gravada, o al revés. A mig camí,
 * la tinta s'escampa des de `centre`. `tinta` ho va cobrint tot de negre.
 */
import * as THREE from 'three/webgpu';
import { Fn, abs, convertToTexture, diffuseColor, dot, exp2, float, floor, fract, fwidth, log2, max, min, mix, mrt, normalView, output, pass, pow, renderOutput, screenSize, screenUV, smoothstep, sub, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { soroll as mx_noise_float } from '../../soroll-pantalla';
import { baixa, cs } from '../../tsl';

const TINTA = cs(0.11, 0.10, 0.13), PAPER = cs(0.93, 0.89, 0.80), VERMELL = cs(0.80, 0.27, 0.17), lum = (c: any) => dot(c, vec3(0.3, 0.59, 0.11));
/** El que cada malla diu d'ella mateixa: `userData.roig` (0–1), que es vegi vermella; `userData.senseLinia`, si només suma llum (flames, cristalls). */
const roig = uniform(0).onObjectUpdate(({ object }: any) => object?.userData.roig ?? 0) as any, ambLinia = uniform(1).onObjectUpdate(({ object }: any) => (object?.userData.senseLinia ? 0 : 1)) as any;

export class Gravat {
  readonly centre = uniform(new THREE.Vector2(0.5, 0.5)); readonly tinta = uniform(0); /** Quant pinta de vermell el llum d'alarma. */ readonly alarma = uniform(1);
  private prop = uniform(0); private lluny = uniform(0); private cap = { prop: 0, lluny: 0 }; private durada = 0;
  private near = uniform(0.1); private far = uniform(1); private pInv: any = uniform(new THREE.Matrix4()); private mon: any = uniform(new THREE.Matrix4()); private aCasa: any = uniform(new THREE.Matrix4());
  private mescla: THREE.RenderPipeline; private pur: THREE.RenderPipeline;

  /** `real`: el quadre de sempre, encara sense passar a colors de pantalla. `fons`: el que és lluny, amb la boira. `zLluny`: a quina distància és. `vall`: el peu del raig. `boira`: quanta n'hi ha. */
  constructor(renderer: THREE.WebGPURenderer, scene: THREE.Scene, private camera: THREE.PerspectiveCamera, real: any, fons: any, zLluny: any, vall: THREE.Vector3, boira: any) {
    const pa = pass(scene, camera, { samples: 0 }); pa.setMRT(mrt({ output, normal: vec4(normalView.mul(0.5).add(0.5) as any, sub(1, roig.mul(0.6)).mul(ambLinia)), tinta: vec4(diffuseColor.rgb as any, ambLinia) }));
    const c0: any = pa.getTextureNode('output'), n0: any = pa.getTextureNode('normal'), k0: any = pa.getTextureNode('tinta'), zt: any = pa.getTextureNode('depth'), { near, far } = this;
    const peu: any = uniform(vall), dist = (q: any) => near.mul(far).div(far.sub(zt.sample(q).r.mul(far.sub(near)))), px = vec2(1).div(screenSize), w = screenSize.y.div(900), q0 = screenUV;
    const raig: any = this.pInv.mul(vec4(q0.x.mul(2).sub(1), sub(1, q0.y.mul(2)), 0, 1)).xy, gra = mx_noise_float(vec3(q0.mul(screenSize).mul(0.3).div(w), 2)).mul(0.03);

    /** Línies on canvien la fondària, la cara o el color (com a dibuix.ts). */
    const linia = () => {
      const q = q0.add(vec2(mx_noise_float(vec3(q0.mul(38), 1)), mx_noise_float(vec3(q0.mul(38), 7))).mul(px).mul(0.9).mul(w)), gr = mx_noise_float(vec3(q0.mul(14), 4)).mul(0.3).add(1.15).mul(w), a = vec2(px.x, 0).mul(gr), b = vec2(0, px.y).mul(gr);
      const P = [q.add(a), q.sub(a), q.add(b), q.sub(b)], d = dist(q), D = P.map(dist), N = P.map((x) => n0.sample(x).rgb), K = P.map((x) => k0.sample(x)), dm = min(min(D[0], D[1]), min(D[2], D[3])).min(d);
      const eD = smoothstep(0.02, 0.05, max(abs(D[0].add(D[1]).sub(d.mul(2))), abs(D[2].add(D[3]).sub(d.mul(2)))).div(dm)), eN = smoothstep(0.28, 0.5, max(N[0].sub(N[1]).length(), N[2].sub(N[3]).length()));
      const eK = smoothstep(0.10, 0.22, max(K[0].rgb.sub(K[1].rgb).length(), K[2].rgb.sub(K[3].rgb).length())).mul(0.9); return max(max(eD, eN), eK).mul(max(max(K[0].a, K[1].a), max(K[2].a, K[3].a)));
    };
    /** Ratlles que s'engreixen amb `to` (0–1), sempre igual d'atapeïdes a la pantalla però quietes damunt de la cosa. */
    const ratlles = (p: any, dir: any, d: any, densitat: number) => {
      const l = log2(float(densitat).div(max(d, 0.05))), f0 = exp2(floor(l)), bl = fract(l), onda = mx_noise_float(p.mul(f0.mul(0.05))).mul(0.9), v = dot(p, dir);
      const una = (x: any, to: any) => { const a = fwidth(x).clamp(0.02, 1), r = smoothstep(a.negate(), a, to.mul(0.5).add(smoothstep(0.93, 1, to).mul(0.4)).sub(abs(fract(x).sub(0.5)))); return mix(r, to, smoothstep(0.35, 0.7, a)); };
      return (to: any) => mix(una(v.mul(f0).add(onda), to), una(v.mul(f0).mul(2).add(onda), to), smoothstep(0.7, 1, bl)).mul(smoothstep(0.03, 0.08, to));
    };
    const D1 = vec3(0.7, 0.77, 0.7).normalize(), D2 = vec3(0.7, -0.63, -0.7).normalize(), paper = PAPER.mul(gra.add(1)), exposicio = uniform(1).onRenderUpdate(() => renderer.toneMappingExposure);
    /** Com de clar es veu un color, de 0 a 1. */
    const clar = (c: any) => pow(lum(c).mul(exposicio).max(0), float(1 / 2.2)).clamp(0, 1);
    /** De clar a tinta: una passada de ratlles i, a les ombres, una altra de creuada. */
    const tons = (v: any) => [max(sub(1.1, v.mul(1.9)), this.tinta.mul(1.4).sub(v.mul(0.4))).clamp(0, 1), max(sub(0.75, v.mul(2)), this.tinta.mul(1.5).sub(0.45)).clamp(0, 1)];

    const gLluny = Fn(() => {
      const c = fons.rgb.toVar(), d = zLluny.toVar(), p = this.mon.mul(vec4(vec3(raig.mul(d), d.negate()), 1)).xyz;
      // el raig, tot vermell: els píxels que passen a tocar del seu eix (el mateix ample que a espai.ts). I el que il·lumina a terra; ni Hèlix ni el sol
      const ull = this.mon.mul(vec4(0, 0, 0, 1)).xyz, cap = this.mon.mul(vec4(raig, -1, 0)).xyz.normalize(), ve = peu.sub(ull), costat = vec3(cap.z.negate(), 0, cap.x), lat = dot(ve, costat).abs().div(costat.length()), t = dot(ve.xz, cap.xz).div(dot(cap.xz, cap.xz)), alt = ull.y.add(cap.y.mul(t)).sub(peu.y).div(1150);
      const ample = max(1, ve.length().div(420)).mul(11).mul(mix(0.34, 1, alt.clamp(0, 1))).mul(0.36).mul(baixa(0.12, 0.85, alt)), feix = baixa(ample.mul(0.8), ample.mul(1.2), lat).mul(smoothstep(-0.004, 0, alt)).mul(smoothstep(0, 0.01, baixa(0.7, 0.85, alt))).mul(baixa(0.82, 0.97, boira)).mul(smoothstep(0.96, 0.99, d.mul(vec3(raig, -1).length()).div(max(t, 1)))).mul(smoothstep(0, 1, t));      // (el que tapa el terra no es veu)
      // el cel del voltant del raig, ben fosc: si no, la seva claror feia dents a les ratlles
      const v = clar(c).mul(sub(1, baixa(ample.mul(1.2), ample.mul(9), lat).mul(smoothstep(4000, 5000, d)).mul(baixa(0.05, 0.3, boira)))), [t1, t2] = tons(v);
      const verm = max(feix, smoothstep(0.30, 0.50, c.r.sub(c.g).div(max(c.r, 0.01))).mul(smoothstep(0.05, 0.22, c.r)).mul(baixa(5000, 6500, d)));
      // dins la boira ja no s'hi veu cap terra on enganxar les ratlles: són línies de vent, lligades a cap on es mira
      const vent = cap.add(vec3(0, mx_noise_float(cap.mul(vec3(2.6, 5, 2.6))).mul(0.10), 0)), b1 = max(sub(0.86, v.mul(1.1)), this.tinta.mul(1.4).sub(v.mul(0.4))).clamp(0, 1), dins = smoothstep(0.30, 0.50, boira);
      const traços = mix(max(ratlles(p, D1, d, 160)(t1), ratlles(p, D2, d, 160)(t2)), ratlles(vent, vec3(0.12, 0.99, 0.05), float(1), 170)(b1), max(dins, smoothstep(12000, 13000, d).mul(smoothstep(0.08, 0.2, boira))));
      return mix(mix(paper, VERMELL, verm), TINTA, traços.mul(sub(0.995, verm.mul(0.45))).mul(sub(1, feix.mul(sub(1, this.tinta)))));
    });
    const gProp = Fn(() => {
      const c = c0.sample(q0).toVar(), d = dist(q0).toVar(), k = k0.sample(q0), p = this.aCasa.mul(vec4(vec3(raig.mul(d), d.negate()), 1)).xyz, a = n0.sample(q0).a, v = clar(c.rgb.div(max(c.a, 0.05))).mul(0.8).add(clar(k.rgb).mul(0.2)), [t1, t2] = tons(v);
      const verm = baixa(0.42, 0.98, a).mul(smoothstep(0.1, 0.3, a)), lr = c.r.div(max(k.r, 0.02)), alarma = smoothstep(0.66, 0.88, sub(1, c.g.div(max(k.g, 0.02)).div(max(lr, 0.001)))).mul(smoothstep(0.01, 0.06, lr)).mul(this.alarma).mul(sub(1, verm));
      const r = max(ratlles(p, D1, d, 160)(t1.mul(sub(1, verm.mul(0.6)))), ratlles(p, D2, d, 160)(t2.mul(sub(1, verm.mul(0.8))))), l = linia(), fosc = smoothstep(0.75, 0.95, t1).mul(sub(1, this.tinta));
      // a les ombres plenes, les línies surten en clar, com si s'hagués rascat la planxa; i on toca el llum d'alarma, la tinta és vermella
      const tinta = mix(TINTA, VERMELL, alarma.mul(0.85)), base = mix(mix(paper, VERMELL, verm.mul(0.95)), tinta, r.mul(0.99)); return vec4(mix(base, mix(tinta, paper, fosc.mul(sub(1, verm)).mul(0.8)), l.mul(0.92)), c.a.clamp(0, 1));
    });
    const pantalla = (c: any) => renderOutput(vec4(c, 1), THREE.NoToneMapping, THREE.SRGBColorSpace);
    /** Fins on ha arribat la tinta: taca que creix des de `centre`, amb la vora esfilagarsada. */
    const asp = screenSize.x.div(screenSize.y), camp = q0.sub(this.centre).mul(vec2(asp, 1)).length().mul(0.42).add(mx_noise_float(vec3(q0.mul(vec2(asp, 1)).mul(5), 3)).mul(0.11)).add(mx_noise_float(vec3(q0.mul(vec2(asp, 1)).mul(38), 9)).mul(0.03)).add(0.14).clamp(0.002, 0.998);
    const fins = (k: any) => smoothstep(camp.sub(0.004), camp.add(0.004), k.mul(1.01).sub(0.005));

    const fet = (nodeReal: any) => {
      const t = new THREE.RenderPipeline(renderer); t.outputColorTransform = false;
      const P = gProp(), g = fxaa(convertToTexture(pantalla(mix(gLluny(), P.rgb, P.a)))) as any;
      if (!nodeReal) { t.outputNode = vec4(g.rgb, 1); return t; }
      const r = renderOutput(vec4(nodeReal.rgb, 1), renderer.toneMapping, THREE.SRGBColorSpace) as any, on = mix(fins(this.lluny), fins(this.prop), c0.sample(q0).a.clamp(0, 1)); t.outputNode = vec4(mix(r.rgb, g.rgb, on as any) as any, 1); return t;
    };
    this.mescla = fet(real); this.pur = fet(null);
  }

  /** Cap a on ha d'anar cada capa i en quants segons (0, de cop). */
  va(prop: number, lluny: number, s = 0): void { this.cap = { prop, lluny }; this.durada = s; if (!s) { this.prop.value = prop; this.lluny.value = lluny; } }
  /** `casa`: on van enganxades les ratlles del que és a prop. Torna si ha pintat. */
  pinta(dt: number, casa: THREE.Object3D, monLluny: THREE.Matrix4): boolean {
    for (const k of ['prop', 'lluny'] as const) { const u = this[k], c = this.cap[k], q = this.durada ? dt / this.durada : 1; u.value = u.value < c ? Math.min(c, u.value + q) : Math.max(c, u.value - q); }
    if (!this.prop.value && !this.lluny.value) return false;
    const c = this.camera; casa.updateWorldMatrix(true, false); this.near.value = c.near; this.far.value = c.far; this.pInv.value.copy(c.projectionMatrixInverse); this.mon.value.copy(monLluny); this.aCasa.value.copy(casa.matrixWorld).invert().multiply(c.matrixWorld);
    (this.prop.value === 1 && this.lluny.value === 1 ? this.pur : this.mescla).render(); return true;
  }
}
