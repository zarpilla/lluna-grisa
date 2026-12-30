/**
 * Una finestra glaçada amb algú a l'altra banda (1699): el cap de torn, el supervisor de l'hangar i l'ombra del final de la mànega. El marc és de Blender
 * (models/trastos.py, `marc…`). Darrere del vidre no hi ha res modelat: el material calcula, per a cada punt, on aniria a parar la mirada dins d'una sala
 * (el llum del sostre, les parets, un arxivador) i la figura, que és mig metre endins. Per això hi ha gruix i perspectiva quan la càmera es mou.
 * Al terra, la claror que en surt.
 */
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, clamp, dot, exp, float, length, max, min, mix, modelWorldMatrixInverse, mx_noise_float, normalize, positionLocal, select, smoothstep, uniform, vec2, vec3, vec4, fract, texture } from 'three/tsl';
import { vesteix } from './portes';
import { tempsJoc } from './temps';

export interface Finestra {
  grup: THREE.Group;
  /** On és la figura (des del mig de la finestra), com de girada (0 de cara, 1 de costat) i quant es veu. */
  figura: { x: number; gir: number; opacitat: number };
  /** La figura fa la seva: s'hi està, va d'una banda a l'altra, es posa la mà a l'orella. */
  viva: boolean;
  /** Només amb `fora`: el llum de dins, de 0 (apagat: es veu el vidre del model) a 1. */
  encesa: number;
}

const lamines = new Map<string, THREE.Texture>();
/** La làmina de siluetes (models/silueta.py): una dona o, amb `home` (la gent de la Kessel, des del 2026-12-30; `alt: 1.06` és la seva alçada), un dels dos homes dels comptadors (1846) o el que gira el cap (`mira`, el de la caseta de la presa). També la fa servir `ombra`, a presa/sales.ts. */
export const silueta = (home?: 'a' | 'b' | 'mira'): THREE.Texture => {
  const n = home ? `silueta-home-${home}` : 'silueta'; let t = lamines.get(n); if (!t) { t = typeof window === 'undefined' ? new THREE.Texture() : new THREE.TextureLoader().load(`trastos/${n}.webp`); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; lamines.set(n, t); } return t;
};

/** `p`: el centre, a tocar de la paret; `gir`: cap on mira (0, cap a +z). `peus`: a quina alçada, des del centre, té els peus la figura. `marc`: el model.
 *  `fora`: es mira de lluny i des de fora (la caseta de la presa): sense marc de Blender però amb travessers, amb el llum que s'encén i s'apaga (`encesa`), i el gra del vidre s'esvaeix amb la distància. */
export function finestraGent(scene: THREE.Object3D, p: THREE.Vector3, w: number, h: number, o: { gir?: number; peus: number; marc?: string; fora?: boolean; home?: 'a' | 'b' | 'mira'; alt?: number; terra?: number; recorregut?: number; llum?: number }): Finestra {
  const grup = new THREE.Group(); grup.position.copy(p); grup.rotation.y = o.gir ?? 0; scene.add(grup);
  const fx = uniform(0), hi = uniform(1), quieta = uniform(0), pas = uniform(0), camina = uniform(0), cara = uniform(1), ences = uniform(o.fora ? 0 : 1);
  const m = new THREE.MeshBasicNodeMaterial();
  const P: any = positionLocal, C: any = (modelWorldMatrixInverse as any).mul(vec4(cameraPosition, 1)).xyz, d: any = normalize(P.sub(C));
  // el vidre és glaçat: la mirada s'hi escampa una mica
  const aprop: any = o.fora ? smoothstep(14, 5, length(P.sub(C))) : float(1), gra: any = mx_noise_float(vec3(P.xy.mul(55), 1)).mul(aprop), D: any = normalize(vec3(d.xy.add(vec2(gra, (mx_noise_float(vec3(P.xy.mul(55), 9)) as any).mul(aprop)).mul(0.014)), min(d.z, -0.12)));
  // la sala: 1,2 m més ampla que la finestra per banda, amb el terra als peus i el sostre 2,6 m amunt
  const X = w / 2 + 1.2, FONS = 2.8, tx: any = select(D.x.greaterThan(0), float(X), float(-X)).sub(P.x).div(D.x), ty: any = select(D.y.greaterThan(0), float(o.peus + 2.6), float(o.peus)).sub(P.y).div(D.y), tz: any = float(-FONS).sub(P.z).div(D.z);
  const t: any = min(min(abs(tx), abs(ty)), tz), q: any = P.add(D.mul(t)), lampada = vec3(w * 0.18, o.peus + 2.55, -1.7);
  const bafarada: any = exp(length(q.sub(lampada)).mul(-0.75)), sostre: any = smoothstep(o.peus + 2.35, o.peus + 2.58, q.y), terra: any = smoothstep(o.peus + 0.3, o.peus, q.y);
  let c: any = mix(vec3(0.62, 0.5, 0.34), vec3(0.42, 0.37, 0.29), smoothstep(0, X, abs(q.x))).mul(bafarada.mul(1.9).add(0.42));
  c = c.mul(mix(float(1), float(0.45), terra)).add(vec3(1.5, 1.2, 0.8).mul(sostre).mul(exp(length(q.xz.sub(lampada.xz)).mul(-1.8))));
  // un arxivador i un full penjat, al fons, desenfocats
  const caixa = (cx: number, y0: number, y1: number, a: number, v: number): any => smoothstep(v, -v, max(abs(q.x.sub(cx)).sub(a), max(float(y0).sub(q.y), q.y.sub(y1)))).mul(smoothstep(-FONS + 0.4, -FONS + 0.05, q.z));
  c = c.mul(float(1).sub(caixa(-w * 0.42 - 0.2, o.peus, o.peus + 1.45, 0.42, 0.09).mul(0.55))).mul(caixa(w * 0.12, o.peus + 1.35, o.peus + 1.85, 0.3, 0.07).mul(0.45).add(1));
  // la figura, a mig metre del vidre: el cap, el coll, les espatlles i els braços
  // (la làmina de siluetes, models/silueta.py: 8 × 4 caselles d'1 × 2 m, amb els peus a 5 cm de baix; cada una, entre dos moments seguits)
  const tf: any = float(-0.5).sub(P.z).div(D.z), r: any = P.add(D.mul(tf)).xy.sub(vec2(fx, o.peus)), l: any = vec2(clamp(r.x.div(o.alt ?? 1.02).mul(cara).add(0.5), 0.01, 0.99), clamp(r.y.div(o.alt ?? 1.02).add(0.05).div(2), 0.005, 0.995));
  const casella = (i: any): any => texture(silueta(o.home), vec2(i.mod(8).floor().add(l.x).div(8), float(4).sub(i.div(8).floor()).sub(1).add(l.y).div(4))).r, moment = (i: any, n: number, base: number): any => mix(casella(i.mod(n).floor().add(base)), casella(i.add(1).mod(n).floor().add(base)), fract(i));
  const tapa: any = mix(moment(quieta, 16, 0), moment(pas, 16, 16), camina).mul(o.fora ? 0.96 : 0.84).mul(hi);
  c = c.mul(float(1).sub(tapa)).add(vec3(0.05, 0.043, 0.035).mul(tapa).mul(o.fora ? 0.3 : 1));
  // el vidre: brut als cantons, i un reflex molt fluix de dalt
  const vx: any = float(w / 2).sub(abs(P.x)), vy: any = float(h / 2).sub(abs(P.y)), brut: any = smoothstep(0.22, 0, min(vx, vy).add(mx_noise_float(vec3(P.xy.mul(7), 4)).mul(0.07)));
  c = c.mul(gra.mul(0.05).add(1)).mul(float(1).sub(brut.mul(0.5))).add(vec3(0.03, 0.035, 0.04).mul(smoothstep(-h / 2, h / 2, P.y)));
  c = c.mul(o.llum ?? 1);
  if (o.fora) {      // (a fora l'exposició és alta: el llum, més groc i més fluix, i la figura, més fosca) els travessers, a contrallum: tapen la figura, que és a dins
    const barra = (v: any, g: number): any => smoothstep(g + 0.012, g - 0.012, abs(v));
    c = mix(c.mul(vec3(1, 0.74, 0.42)), vec3(0.016, 0.012, 0.009), max(max(barra(P.x, 0.035), barra(P.y.sub(h * 0.24), 0.028)), max(barra(vx, 0.05), barra(vy, 0.05)))); m.transparent = true; m.depthWrite = false; m.opacityNode = ences;
  }
  m.colorNode = c;
  const vidre = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); vidre.position.z = 0.035; grup.add(vidre);
  // la claror de la finestra: a terra (o a la paret de sota, si és alta)
  if (o.terra !== undefined) {
    const f = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), l: any = positionLocal;
    f.colorNode = vec3(1, 0.78, 0.48); f.opacityNode = smoothstep(w / 2 + 0.55, w / 2 - 0.35, abs(l.x)).mul(smoothstep(-1.1, -0.6, l.y)).mul(smoothstep(1.1, -0.9, l.y)).mul(0.13) as any;
    const g = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.2, 2.2), f); g.rotation.x = -Math.PI / 2; g.position.set(0, o.terra - p.y + 0.012, 1.3); g.rotation.z = Math.PI; g.renderOrder = 1; grup.add(g);
  }
  if (o.marc) vesteix('finestres', [{ nom: o.marc, pare: grup, grisos: [] }], 'trastos');

  const F: Finestra = { grup, figura: { x: 0, gir: 0, opacitat: 1 }, viva: true, encesa: o.fora ? 0 : 1 }, A = o.recorregut ?? Math.max(0, w / 2 - 0.45);
  let on = 0, cap_ = 0, t0 = tempsJoc() / 1000, canvi = t0 + 3, abans = 0, vel = 0;
  vidre.onBeforeRender = () => {
    const ara = tempsJoc() / 1000, dt = Math.min(0.1, Math.max(0, ara - t0)); t0 = ara; if (!dt) return;
    if (F.viva) {
      if (ara > canvi) { if (Math.random() > 0.45) cap_ = (Math.random() * 2 - 1) * A; canvi = ara + 3 + Math.random() * 5; }
      const falta = cap_ - on; vel += (Math.max(-0.8, Math.min(0.8, falta * 2.5)) - vel) * (1 - Math.exp(-dt * 4)); on += vel * dt; F.figura.x = on;
    }
    // el que camina, el que gira el cap i cap on mira surten del que s'ha mogut
    const v = (F.figura.x - abans) / dt, k = Math.min(1, Math.abs(v) / 0.25); abans = F.figura.x; if (Math.abs(v) > 0.05) cara.value = Math.sign(v); if (Math.abs(v) < 4) pas.value = (pas.value + (Math.abs(v) * dt * 16) / 1.45) % 16;
    camina.value += (k - camina.value) * (1 - Math.exp(-dt * 7)); quieta.value = F.viva ? (ara * 1.6) % 16 : 8 + F.figura.gir * 3.4; fx.value = F.figura.x; hi.value = F.figura.opacitat; ences.value = F.encesa;
  };
  return F;
}
