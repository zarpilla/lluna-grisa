/**
 * La cuina i el taller en gravat, per a les pistes (dibuix.ts en fa la imatge).
 *
 * La llum és la cuinada per a la versió realista, dividida pel color i retallada en quatre tons; només els colors són nous (`*_d`).
 */
import * as THREE from 'three/webgpu';
import { Fn, float, lights, mix, mrt, normalView, pow, dot, smoothstep, step, sub, texture, uv, vec3, vec4 } from 'three/tsl';
import { cs, contacte } from '../tsl';
import type { Atmosfera } from '../atmosfera';
import type { Cuina } from './cuina';
import { textures } from './textures';
import { TEXTURES_LLEUGERES } from '../detall';

/** Què és cada píxel, a l'alfa de la normal: 1 res d'especial, i aquests. */
export const CODI = { iri: 0.5, toca: 0.25 };
export const marca = (codi: number) => mrt({ normal: vec4(normalView.mul(0.5).add(0.5), codi) });

export class CuinaDibuix {
  private hemi = new THREE.HemisphereLight(); /** Un costat clar a l'Iri i a les peces que es mouen: el sol gairebé no les toca mai. */ private clau = new THREE.DirectionalLight('#fff2dc', 1.1);

  constructor(private cuina: Cuina, private atm: Atmosfera) {}

  /** Els materials dibuixats, a `mats` (realista → dibuixat). */
  async inicia(mats: Map<THREE.Material, THREE.Material>, toon: (a: any) => THREE.MeshToonNodeMaterial): Promise<void> {
    const c = this.cuina, { atm } = this;
    const tl = c.taller, [col, mob, colT, mobT] = await Promise.all(['cuina/color_d', 'cuina/mobils_d', 'taller/color_d', 'taller/mobils_d'].map(async (n) => { const t = await textures.carrega(`${n}.webp`, true, TEXTURES_LLEUGERES ? 1024 : Infinity); t.anisotropy = 8; return t; }));
    const lum = (x: any): any => dot(x, vec3(0.3, 0.59, 0.11) as any), sol = lights([c.sol]), solCel = lights([c.sol, this.hemi, this.clau]);
    this.clau.position.set(-0.75, 0.55, 0.35); this.clau.updateMatrixWorld(); this.clau.target.updateMatrixWorld();
    this.hemi.color.set('#a59bb0'); this.hemi.groundColor.set('#7d7290'); this.hemi.intensity = Math.PI; this.hemi.updateMatrixWorld();          // (no és a l'escena: ningú més no l'actualitza)

    const feFix = (orig: THREE.Material, tex: typeof c.tex, col: THREE.Texture, n1: number) => {
    const fix = toon(orig); fix.lightsNode = sol; fix.fog = false; fix.colorNode = texture(col, uv()).rgb;
    fix.emissiveNode = Fn(() => {
      // claror que arriba a cada punt, respecte de la normal de l'habitació (1); els mips en treuen el gra
      const base = max_(lum(texture(tex.color, uv()).level(float(2)).rgb), 0.02), E = (t: THREE.Texture, n: number) => lum(pow(texture(t, uv()).level(float(2)).rgb as any, vec3(3.2))).div(base).mul(2).div(n);
      const e = E(tex.llum1, n1), s = (a: number) => smoothstep(a * 0.96, a * 1.04, e) as any;
      const to = mix(mix(mix(vec3(0.27, 0.24, 0.38), vec3(0.50, 0.45, 0.55), s(0.6)), vec3(0.76, 0.71, 0.70), s(1.25)), vec3(1, 0.97, 0.92), s(3.6));
      return texture(col, uv()).rgb.mul(to).mul(sub(1, smoothstep(0.80, 0.90, contacte(atm.peus)).mul(0.35)));
    })();
    mats.set(orig, fix); };
    feFix(c.mats.fix, c.tex, col, 0.027); feFix(tl.mats.fix, tl.tex, colT, 0.027);
    const viu = (a: THREE.Material, codi = 1) => { const m = toon(a); m.lightsNode = solCel; m.fog = false; if ((a as any).map) m.map = (a as any).map === tl.tex.mobils ? mobT : mob; if (codi < 1) m.mrtNode = marca(codi); mats.set(a, m); return m; };
    viu(c.mats.llauto, CODI.toca); viu(c.mats.agulla, CODI.toca); viu(c.mats.mat); viu(c.mats.raig); viu(c.mats.cortina); viu(tl.mats.mat); viu(tl.mats.metall, CODI.toca);
    for (const r of c.roba) for (const m of [r.dins, r.taller]) viu(m, CODI.iri).color.multiplyScalar(1.7);

    const vidre = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }), dg = uv().x.mul(1.4).add(uv().y), brill = step(float(0.62), dg as any).mul(step(dg, 0.80)).add(step(float(0.88), dg).mul(step(dg, 0.93)));
    vidre.colorNode = mix(cs(0.78, 0.86, 0.83), cs(0.97, 0.97, 0.90), brill); mats.set(c.mats.vidre, vidre);
  }
}
const max_ = (a: any, b: number) => a.max(b);
