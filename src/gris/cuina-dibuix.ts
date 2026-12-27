/**
 * La cuina dibuixada, i la prova de la finestra: quan es trenca, l'aire s'escapa, i el color amb ell. On encara hi ha aire es veu amb
 * tinta; on ja no n'hi ha, gravat. El límit surt de la finestra i s'escampa per l'habitació (`buit`); dibuix.ts en fa la imatge.
 *
 * La llum és la cuinada per a la versió realista, dividida pel color i retallada en quatre tons; només els colors són nous (`*_d`).
 */
import * as THREE from 'three/webgpu';
import { Fn, float, hash, lights, mix, mrt, mx_noise_float, normalView, positionWorld, pow, dot, smoothstep, step, sub, texture, uniform, uv, vec3, vec4 } from 'three/tsl';
import { cs, contacte } from '../tsl';
import type { Atmosfera } from '../atmosfera';
import type { Cuina } from './cuina';
import { CASA } from './mides';
import { textures } from './textures';
import { TEXTURES_LLEUGERES } from '../detall';

/** Què és cada píxel, a l'alfa de la normal: 1 res d'especial, i aquests. */
export const CODI = { color: 0.75, iri: 0.5, toca: 0.25 };
export const marca = (codi: number) => mrt({ normal: vec4(normalView.mul(0.5).add(0.5), codi) });

const FI = { x: CASA.x - 2.9, y: CASA.y + 1.7, z: CASA.z - 3.365, w: 1.4, h: 1 }, GRAN = 14;
const COLORS = ['#e2a43c', '#79cbbd', '#c8552f', '#f1e6c9', '#2f88b4', '#9ac7a6'];

export class CuinaDibuix {
  /** Fins on arriba el buit (metres des de la finestra). */
  readonly radi = uniform(-1);
  trencada = false;
  private t = 0; private hemi = new THREE.HemisphereLight(); /** Un costat clar a l'Iri i a les peces que es mouen: el sol gairebé no les toca mai. */ private clau = new THREE.DirectionalLight('#fff2dc', 1.1); private grup = new THREE.Group(); private vidre!: THREE.Mesh;
  private tros: { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3 }[] = [];
  private volva!: THREE.InstancedMesh; private volves: { p: THREE.Vector3; t0: number; s: number; gir: number }[] = [];

  constructor(private cuina: Cuina, private atm: Atmosfera) {}

  /** 1 on ja no hi ha aire. */
  buit = (p: any) => {
    const d = p.sub(vec3(FI.x, FI.y, FI.z)).length().add(mx_noise_float(p.mul(2.3)).mul(0.35)).add(mx_noise_float(p.mul(11)).mul(0.07));
    return smoothstep(-0.02, 0.02, (this.radi as any).sub(d));
  };

  /** 1 on la mirada, de `o` a `p`, travessa un dels raigs de sol: plans i de vora neta. */
  feixos = (o: any, p: any) => this.cuina.feixos.children.filter((m) => m.userData.inv).map((m) => {
    const a: any = m.userData.inv.mul(vec4(o, 1)).xyz, b: any = m.userData.inv.mul(vec4(p.sub(o), 0)).xyz, t0: any = a.negate().div(b), t1: any = vec3(1).sub(a).div(b), e: any = t0.min(t1), s: any = t0.max(t1);
    return s.x.min(s.y).min(s.z).min(1).greaterThan(e.x.max(e.y).max(e.z).max(0)).select(1, 0);
  }).reduce((x: any, y: any) => x.max(y));

  /** Els materials dibuixats, a `mats` (realista → dibuixat). */
  async inicia(mats: Map<THREE.Material, THREE.Material>, toon: (a: any) => THREE.MeshToonNodeMaterial): Promise<void> {
    const c = this.cuina, { atm } = this;
    const tl = c.taller, [col, mob, colT, mobT] = await Promise.all(['cuina/color_d', 'cuina/mobils_d', 'taller/color_d', 'taller/mobils_d'].map(async (n) => { const t = await textures.carrega(`${n}.webp`, true, TEXTURES_LLEUGERES ? 1024 : Infinity); t.anisotropy = 8; return t; }));
    const lum = (x: any): any => dot(x, vec3(0.3, 0.59, 0.11) as any), sol = lights([c.sol]), solCel = lights([c.sol, this.hemi, this.clau]);
    this.clau.position.set(-0.75, 0.55, 0.35); this.clau.updateMatrixWorld(); this.clau.target.updateMatrixWorld();
    this.hemi.color.set('#a59bb0'); this.hemi.groundColor.set('#7d7290'); this.hemi.intensity = Math.PI; this.hemi.updateMatrixWorld();          // (no és a l'escena: ningú més no l'actualitza)

    const feFix = (orig: THREE.Material, tex: typeof c.tex, col: THREE.Texture, n1: number, n2: number) => {
    const fix = toon(orig); fix.lightsNode = sol; fix.fog = false; fix.colorNode = texture(col, uv()).rgb;
    fix.emissiveNode = Fn(() => {
      // claror que arriba a cada punt, respecte de la normal de l'habitació (1), amb aire i sense; els mips en treuen el gra
      const base = max_(lum(texture(tex.color, uv()).level(float(2)).rgb), 0.02), E = (t: THREE.Texture, n: number) => lum(pow(texture(t, uv()).level(float(2)).rgb as any, vec3(3.2))).div(base).mul(2).div(n);
      const e = mix(E(tex.llum1, n1), E(tex.llum2, n2), this.buit(positionWorld)), s = (a: number) => smoothstep(a * 0.96, a * 1.04, e) as any;
      const to = mix(mix(mix(vec3(0.27, 0.24, 0.38), vec3(0.50, 0.45, 0.55), s(0.6)), vec3(0.76, 0.71, 0.70), s(1.25)), vec3(1, 0.97, 0.92), s(3.6));
      return texture(col, uv()).rgb.mul(to).mul(sub(1, smoothstep(0.80, 0.90, contacte(atm.peus)).mul(0.35)));
    })();
    mats.set(orig, fix); };
    feFix(c.mats.fix, c.tex, col, 0.027, 0.0085); feFix(tl.mats.fix, tl.tex, colT, 0.027, 0.0085);
    const viu = (a: THREE.Material, codi = 1) => { const m = toon(a); m.lightsNode = solCel; m.fog = false; if ((a as any).map) m.map = (a as any).map === tl.tex.mobils ? mobT : mob; if (codi < 1) m.mrtNode = marca(codi); mats.set(a, m); return m; };
    viu(c.mats.llauto, CODI.toca); viu(c.mats.agulla, CODI.toca); viu(c.mats.mat); viu(c.mats.raig); viu(c.mats.cortina); viu(tl.mats.mat); viu(tl.mats.metall, CODI.toca);
    for (const r of c.roba) for (const m of [r.dins, r.taller]) viu(m, CODI.iri).color.multiplyScalar(1.7);

    const vidre = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }), dg = uv().x.mul(1.4).add(uv().y), brill = step(float(0.62), dg as any).mul(step(dg, 0.80)).add(step(float(0.88), dg).mul(step(dg, 0.93)));
    vidre.colorNode = mix(cs(0.78, 0.86, 0.83), cs(0.97, 0.97, 0.90), brill); mats.set(c.mats.vidre, vidre);
    this.vidre = c.vidres.children[0] as THREE.Mesh;

    this.feFinestra(); this.feVolves(); c.grup.parent!.add(this.grup); this.grup.visible = false;
  }

  /** El que es veu pel forat, les dents de vidre que queden al marc i els trossos que volen cap a fora. */
  private feFinestra() {
    const fora = new THREE.MeshBasicNodeMaterial({ fog: false });
    fora.colorNode = Fn(() => {
      const q = uv(), cresta = mx_noise_float(vec3(q.x.mul(5), 0, 4)).mul(0.20).add(mx_noise_float(vec3(q.x.mul(19), 0, 8)).mul(0.05)).add(0.50), g = q.mul(vec3(70, 52, 1).xy), e = hash(g.x.floor().add(g.y.floor().mul(331)));
      const estrella = step(0.965, e).mul(step(g.fract().sub(0.5).length(), 0.2)), est = step(0.86, q.y.mul(16).add(mx_noise_float(vec3(q.mul(5), 1))).fract());
      return mix(mix(cs(0.82, 0.75, 0.70), cs(0.55, 0.47, 0.50), est), mix(cs(0.07, 0.06, 0.10), cs(0.96, 0.93, 0.84), estrella), step(cresta, q.y));
    })();
    const f = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.6), fora); f.position.set(CASA.x - 2.5, CASA.y + 1.45, CASA.z - 5); this.grup.add(f);
    // des del punt del cop, els vidres es trenquen en sectors: la part de fora es queda al marc i la de dins salta
    let llavor = 5; const r = () => { llavor = (llavor * 16807) % 2147483647; return llavor / 2147483647; };
    const cop = new THREE.Vector2(0.18, -0.06), N = 19, W = FI.w / 2, H = FI.h / 2, ang = Array.from({ length: N }, (_, i) => ((i + r() * 0.7) / N) * Math.PI * 2);
    const marc = (a: number) => { const c = Math.cos(a), s = Math.sin(a), k = Math.min(c > 0 ? (W - cop.x) / c : c < 0 ? (-W - cop.x) / c : 9, s > 0 ? (H - cop.y) / s : s < 0 ? (-H - cop.y) / s : 9); return new THREE.Vector2(cop.x + c * k, cop.y + s * k); };
    const punt = ang.map((a, i) => cop.clone().lerp(marc(a), i % 2 ? 0.5 + r() * 0.25 : 0.80 + r() * 0.17));
    const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }); mat.colorNode = cs(0.84, 0.91, 0.88);
    const peca = (P: THREE.Vector2[]) => { const g = P.reduce((a, b) => a.add(b), new THREE.Vector2()).divideScalar(P.length), m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(P.map((q) => q.clone().sub(g)))), mat); m.position.set(FI.x + g.x, FI.y + g.y, FI.z); this.grup.add(m); return m; };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, A = marc(ang[i]), B = marc(ang[j]), vora = [punt[i], A]; let d = ang[j] - ang[i]; if (d < 0) d += Math.PI * 2;
      for (const [x, y] of [[W, H], [-W, H], [-W, -H], [W, -H]]) { let k = Math.atan2(y - cop.y, x - cop.x) - ang[i]; k = ((k % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); if (k < d) vora.push(new THREE.Vector2(x, y)); }
      peca([...vora, B, punt[j]]);
      const mig = cop.clone().lerp(punt[i].clone().add(punt[j]).multiplyScalar(0.5), 0.45);
      for (const P of [[cop, punt[i], mig], [mig, punt[i], punt[j]], [cop, mig, punt[j]]]) { const m = peca(P.map((q) => q.clone())); m.userData.casa = m.position.clone(); this.tros.push({ m, v: new THREE.Vector3((m.position.x - FI.x - cop.x) * 2.2 + (r() - 0.5), (m.position.y - FI.y - cop.y) * 2 + r() * 0.8, -1.5 - r() * 3.5), w: new THREE.Vector3(r() * 9 - 4, r() * 9 - 4, r() * 6 - 3) }); }
    }
  }

  /** Volves de color que surten de les coses i s'escapen pel forat. */
  private feVolves() {
    const n = 260, g = new THREE.CircleGeometry(0.5, 5), m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }); m.mrtNode = mrt({ normal: vec4(0.5, 0.5, 1, CODI.color), tinta: vec4(0, 0, 0, 0) });
    this.volva = new THREE.InstancedMesh(g, m, n); this.volva.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      const lluny = Math.random(); this.volves.push({ p: new THREE.Vector3(CASA.x - 4.5 + Math.random() * 5, CASA.y + 0.1 + Math.random() * 2.3, CASA.z - 2.9 + lluny * 5.6), t0: 0.1 + lluny * 3 + Math.random() * 1.2, s: 0.012 + Math.random() * 0.028, gir: Math.random() * 7 });
      this.volva.setColorAt(i, new THREE.Color(COLORS[i % COLORS.length])); this.volva.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    }
    this.grup.add(this.volva);
  }

  trenca(si: boolean): void { if (this.trencada === si) return; this.trencada = si; this.t = 0; }

  /** Cada fotograma que es dibuixa la cuina. */
  actualitza(dt: number, dibuixat: boolean): void {
    const R = this.radi, S = THREE.MathUtils.smoothstep; this.t += dt; const { t } = this;
    if (this.trencada) R.value = Math.max(R.value as number, t < 0.12 ? -1 : 0.5 * S(t, 0.12, 0.5) + (GRAN - 0.5) * Math.pow(S(t, 0.4, 11), 1.25));
    else R.value = Math.max(-1, (R.value as number) - dt * 2.6);
    const obert = this.trencada; this.grup.visible = dibuixat && obert; if (this.vidre) this.vidre.visible = !(dibuixat && obert);
    this.cuina.xucla.value = obert ? S(t, 0, 0.35) * (1 - S(t, 4.5, 8)) : 0;
    const k = S(R.value as number, 2, 5.5); this.hemi.intensity = Math.PI * (1 - 0.45 * k);
    if (!dibuixat || !obert) return;
    this.cuina.sol.color.set('#ffedcf');
    for (const { m, v, w } of this.tros) { const c = m.userData.casa as THREE.Vector3; m.position.set(c.x + v.x * t, c.y + v.y * t - 0.8 * t * t, c.z + v.z * t); m.rotation.set(w.x * t, w.y * t, w.z * t); m.visible = t < 2.5; }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), a = new THREE.Vector3(), f = new THREE.Vector3(FI.x + 0.18, FI.y, FI.z), vol = new THREE.Vector3(), z = new THREE.Vector3(1, 0, 0);
    const on = (o: (typeof this.volves)[0], u: number, r: THREE.Vector3) => { const s = u * u * (0.6 + 0.4 * u); r.lerpVectors(o.p, f, s); r.y += Math.sin(u * Math.PI) * 0.35 * Math.sin(o.gir); r.x += Math.sin(u * 5 + o.gir) * 0.16 * (1 - u); return r; };
    this.volves.forEach((o, i) => {
      const u = (t - o.t0) / (1.1 + o.p.distanceTo(f) * 0.28);
      if (u <= 0 || u >= 1.04) { M.makeScale(0, 0, 0); } else {
        on(o, u, p); on(o, u + 0.02, a); vol.subVectors(a, p); const l = vol.length(); q.setFromUnitVectors(z, vol.normalize()); q.multiply(new THREE.Quaternion().setFromEuler(e.set(t * 5 + o.gir, 0, 0)));
        const s = o.s * Math.min(1, u * 8); M.compose(p, q, new THREE.Vector3(s + l * 1.6, s, s));
      }
      this.volva.setMatrixAt(i, M);
    }); this.volva.instanceMatrix.needsUpdate = true;
  }
}
const max_ = (a: any, b: number) => a.max(b);
