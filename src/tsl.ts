/** Ajudes per als shaders. */
import * as THREE from 'three/webgpu';
import { vec2, vec3, mx_cell_noise_float, smoothstep, sub, positionWorld, positionView, normalView, faceDirection, length, float } from 'three/tsl';
import { soroll as mx_noise_float, fractal } from './soroll-pantalla';

/** Un color escrit com a sRGB (com els de Blender o d'una paleta), passat a l'espai lineal on calculen els shaders. */
export const cs = (r: number, g: number, b: number) => { const c = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace); return vec3(c.r, c.g, c.b); };

/** De 1 a 0 mentre x va de `a` a `b` (a < b). Un smoothstep amb els límits girats no està definit a la GPU. */
export const baixa = (a: any, b: any, x: any) => sub(1, smoothstep(a, b, x));

/** L'ombra de contacte sota els peus de la Bruna (`peus`: on toca a terra): 0 lluny, fins a ~1 just a sota. Es va
 * esvaint si salta (els peus queden amunt del terra). Fa que no sembli que suri, sobretot quan l'ombra del sol cau lluny. */
export const contacte = (peus: any) => {
  const d = length(positionWorld.xz.sub(peus.xz));
  const alt = peus.y.sub(positionWorld.y);
  return baixa(0.12, 0.62, d).mul(baixa(0.15, 1.8, alt.max(float(0)))).mul(smoothstep(-0.6, -0.2, alt));
};

/** La normal torçada per una alçada `h` calculada a cada píxel (com BumpMapNode, però sense textura). S'ha de cridar dins d'un Fn. */
export const relleu = (h: any, k = 1.5): any => {
  const sx = positionView.dFdx().normalize(), sy = positionView.dFdy().normalize(), n = normalView, r1 = sy.cross(n), r2 = n.cross(sx), det = sx.dot(r1).mul(faceDirection);
  return det.abs().mul(n).sub(det.sign().mul(h.dFdx().mul(r1).add(h.dFdy().mul(r2))).mul(k)).normalize();
};

/** (1742) La roca arran, el mateix per al color i el relleu: `gra`, picada i granelluda (−1 a 1), i `esq`, 0 al fons d'una esquerda fina i 1 a fora. */
export const rocaArran = (p: any): { gra: any; esq: any } => {
  const gra = fractal(p.mul(vec3(2.9, 4.6, 2.9)), 4).toVar(), tort = p.add(gra.mul(0.16));
  const e1 = mx_noise_float(tort.mul(vec3(0.85, 1.5, 0.85))).abs(), e2 = mx_noise_float(tort.mul(vec3(2.1, 3.1, 2.1)).add(31)).abs();
  return { gra, esq: smoothstep(0.0, 0.035, e1).mul(smoothstep(0.0, 0.05, e2).mul(0.5).add(0.5)).toVar() };
};

/** (1763) Pedretes rodones, una a cada casella de `mida` metres com a molt (`quantes`: a quina part de les caselles n'hi ha): on n'hi ha (`k`, 0 a 1), el gruix (`alt`,
 * 0 a la vora i 1 al mig) i el to de cada una. `tort`, un soroll que les fa irregulars. La distància es mesura damunt del pendent (`n`, la normal), i no s'hi estiren. */
export const pedretes = (xz: any, n: any, mida: number, quantes: any, tort: any, llavor = 0): { k: any; alt: any; to: any } => {
  const q = xz.div(mida).add(llavor), c = q.floor().toVar(), a = mx_cell_noise_float(c.add(0.5)).toVar(), b = mx_cell_noise_float(c.add(vec2(71.5, 13.5))), e = mx_cell_noise_float(c.add(vec2(19.5, 97.5))).toVar();
  const r = e.mul(0.2).add(0.12).toVar(), d = q.sub(c).sub(vec2(a, b).sub(0.5).mul(sub(0.96, r.mul(2))).add(0.5)).toVar();
  const l = length(vec3(d.x, n.x.mul(d.x).add(n.z.mul(d.y)).div(n.y.max(0.3)), d.y.mul(a.mul(0.6).add(1)))).div(r).add(tort.mul(0.55)).toVar(), hi = e.mul(7.3).add(a).fract().lessThan(quantes).select(float(1), float(0));
  return { k: sub(1, smoothstep(0.8, 1, l)).mul(hi), alt: sub(1, l.mul(l)).max(0).sqrt().mul(hi), to: b };
};

/** On hi ha prat (1) i on és terra pelada (0), a (x, z). L'herba i el color del terreny en fan servir el mateix. */
export const prat = (xz: any) => smoothstep(-0.55, -0.05, mx_noise_float(xz.mul(0.03)).add(mx_noise_float(xz.mul(0.21)).mul(0.35)));
