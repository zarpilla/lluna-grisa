/**
 * L'acabat de fora: el material de tot el que es cou amb carrer.py, nau.py i presa.py. De cada punt se sap quanta claror de cel i quants
 * rebots de sol hi arriben (`_l`), i aquí s'hi posa el color i la força de l'aire d'ara. El sol directe és el de sempre, en temps real.
 */
import * as THREE from 'three/webgpu';
import { Fn, abs, cameraPosition, cameraViewMatrix, dot, lights, mix, mx_noise_float, normalMap, normalWorld, normalize, positionWorld, pow, reflect, select, smoothstep, sub, texture, uniform, uv, vec3, vec4 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import { contacte } from '../tsl';

export class Acabat {
  private cel: any = uniform(new THREE.Color()); private sol: any = uniform(new THREE.Color()); private solNomes: any;
  /** Quant s'ha abaixat el llum de cel que reben els personatges (a dins de l'aula): el que és cuinat no el nota. */
  menys = 1;

  constructor(private atm: Atmosfera, private detall: THREE.Texture) { detall.wrapS = detall.wrapT = THREE.RepeatWrapping; this.solNomes = lights([atm.sol]); }

  /** El gra fi, projectat per la cara que més mira cada punt: pendent al món (xyz) i alçada (w). S'esvaeix amb la distància. */
  gra: () => any = Fn(() => {
    const p = positionWorld, n = abs(normalWorld), dalt = n.y.greaterThan(0.6), est = n.x.greaterThan(n.z);
    const q = select(dalt, p.xz, select(est, p.zy, p.xy)), s = texture(this.detall, q.mul(0.9)).mul(2).sub(1), f = sub(1, smoothstep(5, 22, positionWorld.sub(cameraPosition).length()));
    const v = select(dalt, vec3(s.x, 0, s.y), select(est, vec3(0, s.y, s.x), vec3(s.x, s.y, 0)));
    return vec4(v.mul(f), s.z.mul(f));
  }) as any;

  private bases = new WeakMap<THREE.Material, { base: any; lum: any }>();
  /** Canvia el color d'un material ja fet amb material() sense perdre'n la llum cuita (el talús de la presa, que es fon amb el terreny; 1708). */
  retinta(m: THREE.MeshStandardNodeMaterial, com: (base: any) => any): void { const { base, lum } = this.bases.get(m)!, c = com(base); m.colorNode = c; m.emissiveNode = c.mul(lum); }

  /** `k`: quant de gra. */
  material = (color: THREE.Texture, llum: THREE.Texture, normal: THREE.Texture | null, rug: any, k: number): THREE.MeshStandardNodeMaterial => {
    const { atm } = this, m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }); m.lightsNode = this.solNomes; m.shadowSide = THREE.DoubleSide;
    const g: any = this.gra().mul(smoothstep(0.5, 0.9, rug).mul(0.85).add(0.15)).toVar(), base: any = texture(color, uv()).rgb.mul(g.w.mul(0.18 * k).add(1)).mul(sub(1, contacte(atm.peus).mul(0.6)));
    m.colorNode = base; m.roughnessNode = rug;
    const n: any = normal ? normalMap(texture(normal, uv())) : cameraViewMatrix.transformDirection(normalWorld);
    m.normalNode = normalize(n.sub(cameraViewMatrix.mul(vec4(g.xyz.mul(0.26 * k), 0)).xyz));
    const l = texture(llum, uv());
    // (1997) una cara que mira al sol sempre rep una mica de claror del cel: on la llum cuita deia que no (la trapa, cuita tancada; la tovera), l'ombra de l'Iri era negra del tot
    const cel: any = l.r.mul(l.r).max(smoothstep(0, 0.5, dot(normalWorld, atm.solDir)).mul(0.32));
    const lum: any = cel.mul(this.cel).add(l.g.mul(l.g).mul(this.sol).mul(vec3(1, 0.95, 0.87)));
    m.emissiveNode = base.mul(lum); this.bases.set(m, { base, lum });
    return m;
  };

  /** Un vidre: hi reflecteix el cel, més com més de costat es mira, i la pols el fa mig opac. `to`: el color del vidre, i quant se'n veu. */
  vidre(to?: THREE.Color, quant = 0): THREE.MeshBasicNodeMaterial {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), { atm } = this;
    const v = normalize(positionWorld.sub(cameraPosition)), c = abs(dot(v, normalWorld)), r = reflect(v, normalWorld), br = mx_noise_float(positionWorld.mul(vec3(2, 1.4, 2))).mul(0.5).add(0.5).mul(to ? 0.8 : sub(1, smoothstep(0, 0.9, uv().y)).mul(0.5).add(0.5));
    const reflex = mix(vec3(0.12, 0.115, 0.105), mix(atm.horitzo, atm.zenit, smoothstep(0.02, 0.7, r.y)), smoothstep(-0.03, 0.05, r.y)), f = pow(sub(1, c), 4).mul(0.85).add(0.10), pols = br.mul(0.15).add(to ? quant : 0), brut = to ? vec3(to.r, to.g, to.b) : vec3(0.30, 0.285, 0.26);
    m.colorNode = mix(reflex, brut.mul(this.cel.add(this.sol.mul(0.12))), pols.div(f.add(pols))); m.opacityNode = f.add(pols).min(1);
    return m;
  }

  actualitza(): void {
    const { atm } = this;
    this.cel.value.copy(atm.cel.color).multiplyScalar(atm.cel.intensity / this.menys / Math.PI); this.sol.value.copy(atm.sol.color).multiplyScalar(atm.sol.intensity / Math.PI);
  }
}
