/**
 * El camí al joc (la forma és a cami.ts): on és trepitjat i on l'herba és curta, per al terreny i per a l'herba, i com s'hi corre. Les distàncies
 * es guarden en una textura petita de la caixa del camí, i els prats, que són soroll de la GPU, es llegeixen un cop en començar.
 */
import * as THREE from 'three/webgpu';
import { Fn, abs, float, length, max, min, mx_noise_float, smoothstep, texture, uv, vec2, vec4 } from 'three/tsl';
import { CAIXA, CAMINS, LLUNY, alCami, alTram } from './cami';
import { POBLE, RACONS } from './mides';

import { baixa, prat } from '../tsl';

const PAS = 0.5, [X0, Z0, X1, Z1] = CAIXA, W = Math.round((X1 - X0) / PAS), H = Math.round((Z1 - Z0) / PAS);
/** El mapa dels prats: 1,5 km en 384 caselles de 4 m. */
const N = 384, MIDA = 1536;
/** Com s'hi va: al camí, i a l'herba alta (a l'herba curta o a terra, 1). */
const VEL = { peu: { cami: 1.08, alta: 0.87 }, bici: { cami: 1.15, alta: 0.68 } };

export class Cami {
  private tex: THREE.DataTexture; private prats: Uint8Array | null = null; private giratY = false; private ara = 1;

  constructor() {
    const h = new Uint16Array(W * H * 4), F = THREE.DataUtils.toHalfFloat, res = F(LLUNY);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = X0 + (i + 0.5) * PAS, z = Z0 + (j + 0.5) * PAS, o = (j * W + i) * 4; h[o] = h[o + 1] = res; h[o + 3] = F(1);
      const [a, b, c] = [0, 1, 2].map((k) => Math.abs(alTram(k, x, z).d)); h[o] = F(Math.min(a, c)); h[o + 1] = F(b);      // (l'entrada de la presa és el mateix camí: 1817)
    }
    const t = this.tex = new THREE.DataTexture(h, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  }

  // (1527) sense `.rg`: el resultat es llegeix amb .x i .y, i un `.xy.x` sobre la variable de la mostra fa fallar el compilador de shaders de
  // Chrome 153 amb gràfiques Intel («swizzle view instruction still has usages after lowering»); la vall queia a WebGL
  // (1747) fora de la caixa, la textura repetia la vora: les roderes continuaven sempre recte, darrere la presa i paret del congost amunt
  private dist(xz: any): { x: any; y: any } {
    const t = texture(this.tex, xz.sub(vec2(X0, Z0)).div(vec2(W * PAS, H * PAS))), fora = max(max(float(X0).sub(xz.x), xz.x.sub(X1)), max(float(Z0).sub(xz.y), xz.y.sub(Z1))).max(0).mul(4);
    return { x: t.x.add(fora), y: t.y.add(fora) };
  }
  /** Les dues roderes, desfilades. A la presa, on s'acaba el camí, s'esborren (si no, es tancaven en una U: 1747). */
  trepitjat = (xz: any): any => {
    const d = this.dist(xz), n = mx_noise_float(xz.mul(1.7)).mul(0.10).add(mx_noise_float(xz.mul(0.35)).mul(0.12)), rodera = (u: any) => baixa(0.13, 0.36, abs(u.add(n).sub(0.72)));
    const [fx, fz] = CAMINS[2][CAMINS[2].length - 1];
    return max(rodera(d.x), rodera(d.y)).mul(smoothstep(1.5, 5, length(xz.sub(vec2(fx, fz))).add(n.mul(3)))).mul(mx_noise_float(xz.mul(2.9)).mul(0.22).add(0.86));
  };
  /** Si hi ha res del camí o d'un racó a prop: fora d'aquí, `trepitjat` i `baixa` són 0 i no cal calcular-los. */
  aprop = (xz: any): any => { const d = this.dist(xz); let c: any = min(d.x, d.y).lessThan(5); for (const r of Object.values(RACONS)) c = c.or(length(xz.sub(vec2(r.x, r.z))).lessThan(r.r + 2)); return c; };
  baixa = (xz: any): any => { const d = this.dist(xz), n = mx_noise_float(xz.mul(0.22)).mul(0.7); let c: any = max(baixa(1.7, 3.6, d.x.add(n)), baixa(1.4, 3, d.y.add(n)));
    for (const r of Object.values(RACONS)) c = max(c, baixa(r.r - 0.8, r.r + 1, length(xz.sub(vec2(r.x, r.z))).add(n.mul(0.6))));      // i al voltant dels racons
    return c; };

  /** Llegeix el mapa dels prats (el mateix `prat` de l'herba i del terreny). */
  async mesura(r: THREE.WebGPURenderer): Promise<void> {
    const rt = new THREE.RenderTarget(N, N, { depthBuffer: false }), m = new THREE.MeshBasicNodeMaterial(), q = new THREE.QuadMesh(m);
    m.toneMapped = false; m.fragmentNode = Fn(() => vec4(prat(uv().sub(0.5).mul(MIDA)), uv().y, float(0), float(1)))();
    const abans = r.getRenderTarget(); r.setRenderTarget(rt); q.render(r); r.setRenderTarget(abans);
    this.prats = new Uint8Array((await r.readRenderTargetPixelsAsync(rt, 0, 0, N, N) as Uint8Array).slice()); this.giratY = this.prats[1] > 128; rt.dispose(); m.dispose();
  }
  /** Com d'alta és l'herba (0–1). */
  herba(x: number, z: number): number {
    const i = Math.floor((x / MIDA + 0.5) * N), j = Math.floor((z / MIDA + 0.5) * N); if (!this.prats || i < 0 || j < 0 || i >= N || j >= N) return 0;
    const S = THREE.MathUtils.smoothstep, p = this.prats[((this.giratY ? N - 1 - j : j) * N + i) * 4] / 255;
    return S(p, 0.35, 0.8) * S(Math.hypot(x - POBLE.x, z - POBLE.z), 40, 60) * S(alCami(x, z), 1.6, 3.6) * Object.values(RACONS).reduce((k, r) => k * S(Math.hypot(x - r.x, z - r.z), r.r - 0.8, r.r + 1), 1);
  }
  /** Quant s'hi corre (1: com sempre). Canvia a poc a poc, perquè no faci estrebades. */
  terra(x: number, z: number, bici: boolean, dt: number): number {
    const v = bici ? VEL.bici : VEL.peu, al = 1 - THREE.MathUtils.smoothstep(alCami(x, z), 1.3, 2.4), vol = 1 + (v.cami - 1) * al + (v.alta - 1) * this.herba(x, z);
    return (this.ara += (vol - this.ara) * (1 - Math.exp(-dt * 3)));
  }
}
