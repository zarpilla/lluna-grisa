/**
 * El soroll dels materials: el de sempre (el de MaterialX, que three calcula a cada píxel) o, en un ordinador que va just (detall.ts), un de semblant tret d'una
 * textura que es fa en carregar i es repeteix cada 64 unitats: el terreny en demana una vintena per píxel, i calculats eren la meitat del fotograma.
 */
import * as THREE from 'three/webgpu';
import { Fn, float, mx_fractal_noise_float, mx_noise_float, texture, vec2 } from 'three/tsl';
import { SOROLL_LLEUGER } from './detall';

const N = 64, K = 8, COSTAT = N * K;
let feta: THREE.DataTexture | null = null;
/** Soroll de Perlin en dues dimensions, amb els gradients i l'escala de MaterialX, i que lliga amb si mateix a les vores. */
function lamina(): THREE.DataTexture {
  if (feta) return feta;
  let s = 7; const atzar = () => { s = (s * 1664525 + 1013904223) >>> 0; return s >>> 29; }, h = Uint8Array.from({ length: N * N }, atzar), d = new Uint16Array(COSTAT * COSTAT);
  const g = (i: number, j: number, x: number, y: number) => { const q = h[(j % N) * N + i % N], u = q < 4 ? x : y, v = 2 * (q < 4 ? y : x); return (q & 1 ? -u : u) + (q & 2 ? -v : v); };
  const suau = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let b = 0; b < COSTAT; b++) for (let a = 0; a < COSTAT; a++) {
    const x = a / K, y = b / K, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = suau(u), sv = suau(v);
    const dalt = g(i, j, u, v) * (1 - su) + g(i + 1, j, u - 1, v) * su, baix = g(i, j + 1, u, v - 1) * (1 - su) + g(i + 1, j + 1, u - 1, v - 1) * su;
    d[b * COSTAT + a] = THREE.DataUtils.toHalfFloat((dalt * (1 - sv) + baix * sv) * 0.6616);
  }
  feta = new THREE.DataTexture(d, COSTAT, COSTAT, THREE.RedFormat, THREE.HalfFloatType); feta.wrapS = feta.wrapT = THREE.RepeatWrapping; feta.minFilter = feta.magFilter = THREE.LinearFilter; feta.needsUpdate = true; return feta;
}
// (level(0): es demana a dins de condicions, on la gràfica no sap triar el nivell)
const llegeix = (p: any): any => (texture(lamina(), p.add(0.5 / K).div(N)) as any).level(0).r;
/** En tres dimensions, dues làmines encreuades: el segon eix (l'alçada, a les parets) hi és sencer a totes dues, i els estrats i els xaragalls es conserven. */
const mostra = (p: any, tres: boolean): any => tres ? llegeix(vec2(p.x.add(p.z.mul(0.31)), p.y)).add(llegeix(vec2(p.z.sub(p.x.mul(0.27)), p.y.add(17.3)))).mul(0.6) : llegeix(p);

const un = Fn(([p]: any, b: any) => mostra(p, p.getNodeType(b) === 'vec3')) as any;
export const soroll: typeof mx_noise_float = SOROLL_LLEUGER ? ((p: any) => un(p)) as any : mx_noise_float;
export const fractal: typeof mx_fractal_noise_float = SOROLL_LLEUGER ? ((p: any, octaves = 3) => { let s: any = float(0); for (let k = 0; k < octaves; k++) s = s.add(un(p.mul(2 ** k)).mul(0.5 ** k)); return s; }) as any : mx_fractal_noise_float;
