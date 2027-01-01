/** La Grisa vista de prop, des de l'espai: la pols en bandes, el forat als núvols de sobre la vall i el raig de la Draga que en surt. A fora de Nimbus i a l'epíleg. */
import * as THREE from 'three/webgpu';
import { Fn, asin, atan, cameraPosition, float, length, mix, mx_fractal_noise_float, mx_noise_float, normalView, normalWorld, normalize, positionGeometry, positionViewDirection, positionWorld, sin, smoothstep, texture, time, vec2, vec3 } from 'three/tsl';

const R = 3000;
/** Quant fa d'alt el raig. */
export const RAIG_ALT = 900;
/** El punt de la Grisa (amb el centre a l'alçada `y`) que hi ha a (x, z). */
export const foratA = (x: number, z: number, y: number) => new THREE.Vector3(x, y + Math.sqrt(R * R - x * x - z * z), z);

/** (2108) Els cràters, de la lluna del pròleg (models/lluna.py): el color i la normal, en coordenades de la lluna. */
const relleu = (n: string, srgb: boolean): THREE.Texture => { const t = new THREE.TextureLoader().load(`proleg/${n}.webp`); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };

/** `dia`: 1 de dia, 0 de nit. `forat`: on hi ha la vall (foratA). La llum hi ve de (−0,60, 0,47, 0,64). */
export function feGrisa(dia: THREE.UniformNode<'float', number>, forat: THREE.Vector3, y: number): { gris: THREE.Mesh; raig: THREE.Mesh } {
  const col = relleu('lluna', true), nor = relleu('lluna_n', false), mg = new THREE.MeshBasicNodeMaterial(); mg.colorNode = Fn(() => {
    const p = positionWorld, w = vec3(mx_noise_float(p.mul(0.0011)), mx_noise_float(p.mul(0.0011).add(17)), mx_noise_float(p.mul(0.0011).add(41))).mul(420), q = p.add(w).mul(vec3(0.0016, 0.0016, 0.0042));
    // la pols: bandes llargues, enrotllades pel vent, i a sobre, vels més fins
    const b1 = mx_fractal_noise_float(q, 5, 2.1, 0.55).mul(0.5).add(0.5), b2 = mx_fractal_noise_float(q.mul(3.7).add(9), 4, 2.2, 0.55).mul(0.5).add(0.5), n = smoothstep(0.22, 0.8, b1.mul(0.72).add(b2.mul(0.28)));
    const llum = smoothstep(-0.25, 1.0, normalWorld.dot(vec3(-0.6, 0.47, 0.64))), vora0 = float(1).sub(normalWorld.dot(normalize(cameraPosition.sub(p)))).pow(3);
    const d = length(p.sub(vec3(forat.x, forat.y, forat.z))).add(mx_noise_float(p.mul(0.03)).mul(22)), dins = smoothstep(55, 95, d).oneMinus(), vora = smoothstep(90, 170, d).oneMinus().sub(dins).max(0);
    // el terra: la textura, ajaguda 90° perquè els pols (on s'arruga) no siguin a la vista. La pols el tapa a clapes
    const P = normalWorld, uvL = vec2(atan(P.y.negate(), P.x.negate()).div(Math.PI * 2).add(1).fract(), asin(P.z.clamp(-1, 1)).div(Math.PI).add(0.5)), nT = texture(nor, uvL).xyz.mul(2).sub(1).normalize();
    const terra = texture(col, uvL).rgb.mul(vec3(nT.x, nT.z.negate(), nT.y).dot(vec3(-0.6, 0.47, 0.64)).max(0).mul(1.5).add(0.03));
    const nuvols = mix(terra, mix(vec3(0.075, 0.07, 0.066), vec3(0.36, 0.335, 0.30), n), n.mul(0.4)).add(vec3(0.16, 0.17, 0.19).mul(vora0)).mul(llum).mul(mix(float(0.035), float(1), dia as any)).add(vora.mul(vec3(0.10, 0.22, 0.25)));
    const brilla = smoothstep(0, 13, length(p.sub(vec3(forat.x + 14, forat.y, forat.z - 10)))).oneMinus().mul(sin(time.mul(0.9)).mul(0.5).add(0.5).pow(6));
    return mix(nuvols, vec3(0.03, 0.05, 0.06), dins).add(vec3(0.7, 0.95, 1).mul(brilla).mul(3)); })();
  const gris = new THREE.Mesh(new THREE.SphereGeometry(R, 160, 120), mg); gris.position.y = y;
  // (el raig: el cor clar, la vora esfumada i grumolls d'aigua que pugen)
  const mr = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), cor = normalView.dot(positionViewDirection).abs(), puja = mx_noise_float(vec3(positionGeometry.x.mul(0.12), positionGeometry.y.mul(0.02).sub(time.mul(0.55)), positionGeometry.z.mul(0.12))).mul(0.5).add(0.5);
  mr.colorNode = mix(vec3(0.25, 0.62, 0.72), vec3(0.85, 1, 1), cor.pow(3)); mr.opacityNode = cor.pow(1.8).mul(puja.mul(0.6).add(0.3)).mul(mix(float(0.75), float(0.5), dia as any));
  const raig = new THREE.Mesh(new THREE.CylinderGeometry(7, 15, RAIG_ALT, 40, 1, true), mr); raig.position.copy(forat).setY(forat.y + RAIG_ALT / 2);
  return { gris, raig };
}
