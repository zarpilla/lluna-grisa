/** Ajudes per als shaders. */
import * as THREE from 'three/webgpu';
import { vec3, smoothstep, sub, positionWorld, length, float } from 'three/tsl';
import { soroll as mx_noise_float } from './soroll-pantalla';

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

/** On hi ha prat (1) i on és terra pelada (0), a (x, z). L'herba i el color del terreny en fan servir el mateix. */
export const prat = (xz: any) => smoothstep(-0.55, -0.05, mx_noise_float(xz.mul(0.03)).add(mx_noise_float(xz.mul(0.21)).mul(0.35)));
