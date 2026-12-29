/**
 * El que es veu lluny, al pròleg: la Lluna Gris (models/lluna.py), Hèlix, Vesper, els estels, la vall i el raig. En unitats de lluna (el radi en fa
 * mil) i amb una càmera pròpia; la nau i la carlinga es pinten a part, en metres (prop.ts), i main.ts ho ajunta.
 */
import * as THREE from 'three/webgpu';
import { Discard, Fn, abs, asin, atan, attribute, cameraPosition, dot, exp, float, mix, mx_noise_float, normalWorldGeometry, positionLocal, positionWorld, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

export const RADI = 1000;
/** Com a models/lluna.py: d'on ve la llum (les ombres hi són cuites), mig costat del tros amb relleu, i el radi de la vall. */
export const SOL = new THREE.Vector3(-0.86, 0.36, 0.40).normalize(), TROS = 0.42, VALL = 0.021 * RADI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** El raig, el mateix coral que es veu des de la vall (lloc.ts). */
const CORAL = vec3(0.91, 0.36, 0.26);

const carregador = new THREE.TextureLoader();
async function tex(nom: string, srgb: boolean, gira = false): Promise<THREE.Texture> {
  const t = await carregador.loadAsync(`proleg/${nom}.webp`); t.flipY = gira; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t;
}

export class Espai {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 2, 24000);
  /** Al mig de la vall, arran de terra. */
  readonly vall = V(0, RADI, 0);
  /** Quant brilla el raig (0–1). */
  readonly forca = uniform(0.35);
  /** Dins la boira no es veuen ni els estels ni Hèlix. */
  readonly net = uniform(1);
  private h = new Uint16Array(0);
  private lluny = new THREE.Group(); private raig!: THREE.Mesh; private nivell = uniform(0); private detall = uniform(1); private sol!: THREE.Mesh;

  /** `nou` (prova, ?cel=nou): Hèlix més gran, i el raig, més curt, que surt d'una nau que gairebé no es veu. */
  constructor(private nou = false) {}

  async carrega(): Promise<void> {
    this.scene.background = new THREE.Color(0x020306);
    const [lluna, llunaN, tros, trosL, trosN, helix, bin] = await Promise.all([tex('lluna', true, true), tex('lluna_n', false, true), tex('tros', true), tex('tros_l', false), tex('tros_n', false), tex('helix', true, true), fetch('proleg/tros.bin').then((r) => r.arrayBuffer())]);
    for (const t of [lluna, llunaN, helix]) t.wrapS = THREE.RepeatWrapping;
    const sol = uniform(SOL), solCol = vec3(2.75, 2.25, 1.75);

    // tota la lluna, menys el tros
    const mLluna = new THREE.MeshBasicNodeMaterial();
    mLluna.colorNode = Fn(() => {
      const p = positionLocal.normalize(); Discard(p.y.greaterThan(0.2).and(abs(p.x.div(p.y)).lessThan(TROS - 0.0015)).and(abs(p.z.div(p.y)).lessThan(TROS - 0.0015)));
      const n = texture(llunaN, uv()).xyz.mul(2).sub(1).normalize(), l = dot(n, sol).max(0).mul(smoothstep(-0.02, 0.05, dot(p, sol)));
      return vec4(texture(lluna, uv()).rgb.mul(solCol.mul(l).add(vec3(0.012, 0.009, 0.010))), 1);
    })();
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(RADI, 256, 160), mLluna));

    // el tros on cau el raig, amb relleu
    const N = 513, h = new Uint16Array(bin), pos = new Float32Array(N * N * 3), uvs = new Float32Array(N * N * 2), idx = new Uint32Array((N - 1) * (N - 1) * 6), v = V();
    const alt = (i: number, j: number) => -0.05 + (h[j * N + i] / 65535) * 0.08;
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      v.set((i / (N - 1) * 2 - 1) * TROS, 1, (j / (N - 1) * 2 - 1) * TROS).normalize().multiplyScalar(RADI * (1 + alt(i, j))); pos.set([v.x, v.y, v.z], k * 3); uvs.set([i / (N - 1), j / (N - 1)], k * 2);
    }
    for (let j = 0, k = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++, k += 6) { const a = j * N + i; idx.set([a, a + N, a + 1, a + 1, a + N, a + N + 1], k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.vall.y = RADI * (1 + alt(256, 256)); this.h = h;
    const peu = uniform(this.vall), mTros = new THREE.MeshBasicNodeMaterial();
    mTros.colorNode = Fn(() => {
      const n = texture(trosN, uv()).xyz.mul(2).sub(1).normalize(), l = texture(trosL, uv()), p = positionLocal, q = uv().sub(0.5).mul(2);
      // cap a les vores (i tot sencer, de lluny) es fon amb la lluna gran, que és més llisa: si no, es veia el quadrat
      const P = p.normalize(), uvL = vec2(atan(P.z, P.x.negate()).div(Math.PI * 2).add(1).fract(), asin(P.y).div(Math.PI).add(0.5)), nL = texture(llunaN, uvL).level(this.nivell).xyz.mul(2).sub(1).normalize();
      const pes = smoothstep(0.98, 0.42, q.length().add(mx_noise_float(P.mul(9)).mul(0.16))).mul(this.detall), llum = mix(dot(nL, sol).max(0).mul(smoothstep(-0.02, 0.05, dot(P, sol))), dot(n, sol).max(0).mul(l.r), pes), terra = mix(texture(lluna, uvL).level(this.nivell).rgb, texture(tros, uv()).rgb, pes);
      const gra = mx_noise_float(p.mul(1.7)).mul(0.16).add(mx_noise_float(p.mul(5.3)).mul(0.13)).add(1);                          // de prop, el terra no és llis
      const d = p.sub(peu).length(), feix = exp(d.div(-9)).mul(1.5).add(exp(d.div(-34)).mul(0.16)).mul(this.forca).mul(l.g);      // el que el raig il·lumina
      const brills = smoothstep(0.42, 0.75, mx_noise_float(vec3(p.x.mul(0.9), time.mul(0.35), p.z.mul(0.9)))).mul(l.b).mul(0.55).mul(smoothstep(25, 90, positionWorld.sub(cameraPosition).length()));  // l'aigua, que des de dalt són espurnes
      return vec4(terra.mul(mix(float(1), gra, this.detall)).mul(solCol.mul(llum).add(vec3(0.012, 0.009, 0.010).mul(mix(float(1), l.g.mul(2.2), pes))).add(CORAL.mul(feix).mul(2.2))).add(vec3(0.55, 0.95, 1).mul(brills).mul(this.forca.add(0.3))), 1);
    })();
    this.scene.add(new THREE.Mesh(g, mTros));

    // la boira de la vall: capes planes, que el raig pinta per dins
    for (let i = 0; i < 5; i++) {
      const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), q = uv().sub(0.5).mul(2), r = q.length();
      const nu = mx_noise_float(vec3(q.x.mul(2.6), q.y.mul(2.6), time.mul(0.05).add(i * 3.7))).mul(0.6).add(mx_noise_float(vec3(q.x.mul(7), q.y.mul(7), time.mul(0.09).add(i * 1.9))).mul(0.3)).add(0.42).clamp(0, 1);
      m.colorNode = mix(vec3(0.62, 0.68, 0.72), CORAL.mul(2.6), exp(r.mul(-4.5)).mul(this.forca)); m.opacityNode = nu.mul(smoothstep(1, 0.35, r)).mul(0.34);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); s.rotation.x = -Math.PI / 2; s.scale.setScalar(VALL * (1.5 + i * 0.16)); s.position.copy(this.vall); s.position.y += 1.2 + i * 1.7; s.renderOrder = 1; this.scene.add(s);
    }

    // el raig: un pla que sempre mira la càmera, gruixut i tou de les vores, amb l'aigua que hi baixa per dins
    const mRaig = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    mRaig.colorNode = Fn(() => {
      const y = uv().y, x = uv().x.sub(0.5).mul(2).div(mix(0.34, 1, y)), nucli = exp(x.mul(x).mul(-26)), halo = exp(x.mul(x).mul(-5)).mul(0.22);
      const bandes = mx_noise_float(vec3(x.mul(1.4), y.mul(9).add(time.mul(0.35)), 0)).mul(0.45).add(0.8), fils = smoothstep(0.1, 0.7, mx_noise_float(vec3(x.mul(9), y.mul(60).add(time.mul(2.4)), 4)));
      const f = (this.nou ? mix(1, 0.42, smoothstep(0.2, 1, y)) : smoothstep(1, 0.25, y)).mul(smoothstep(0, 0.006, y)).mul(this.forca); return vec4(CORAL.mul(nucli.mul(bandes).mul(2.2).add(halo)).add(vec3(1, 0.93, 0.9).mul(nucli.mul(nucli)).mul(fils.mul(1.6).add(0.5))).mul(f).mul(1.7), 1);
    })();
    const gr = new THREE.PlaneGeometry(1, 1); gr.translate(0, 0.5, 0); this.raig = new THREE.Mesh(gr, mRaig); this.raig.position.copy(this.vall); this.raig.renderOrder = 3; this.raig.frustumCulled = false; this.scene.add(this.raig); if (this.nou) this.feOrigen();

    // lluny de tot, i sempre al voltant de la càmera: els estels, Vesper i Hèlix
    this.scene.add(this.lluny); this.lluny.add(estels(this.net));
    const mSol = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), rs = uv().sub(0.5).mul(2).length();
    mSol.colorNode = vec3(1, 0.72, 0.42).mul(smoothstep(0.085, 0.075, rs).mul(14).add(exp(rs.mul(-9)).mul(1.3)).add(exp(rs.mul(-3.2)).mul(0.16)).mul(smoothstep(1, 0.6, rs)));
    this.sol = new THREE.Mesh(new THREE.PlaneGeometry(7600, 7600), mSol); this.sol.position.copy(SOL).multiplyScalar(11000); this.lluny.add(this.sol);
    const mHelix = new THREE.MeshBasicNodeMaterial(), nw = normalWorldGeometry, cara = dot(nw, cameraPosition.sub(positionWorld).normalize()).clamp(0, 1), dia = smoothstep(-0.12, 0.75, dot(nw, sol));
    mHelix.colorNode = texture(helix, uv()).rgb.mul(dia.mul(1.25).add(0.018)).add(vec3(0.95, 0.33, 0.16).mul(float(1).sub(cara).pow(3.2)).mul(dia).mul(0.9)).mul(this.net);
    const he = new THREE.Mesh(new THREE.SphereGeometry(this.nou ? 4500 : 2750, 128, 80), mHelix); he.position.copy(this.nou ? HELIX_GRAN : HELIX).multiplyScalar(10500); he.rotation.set(0.35, 1.2, 0.28); this.lluny.add(he);
  }

  /** D'on surt el raig: una nau llarga i fosca, amb dos llums. Massa petita per saber què és (la Draga no es veu mai sencera). */
  private feOrigen(): void {
    const g = new THREE.Group(), sol = uniform(SOL), m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(0.34, 0.31, 0.29).mul(dot(normalWorldGeometry, sol).max(0)).add(vec3(0.020, 0.018, 0.020)).add(vec3(0.5, 0.17, 0.12).mul(normalWorldGeometry.y.negate().max(0).pow(3)).mul(0.35));
    for (const [x, y, z, w, h, d] of [[0, 9, 0, 92, 9, 13], [-34, 17, 0, 18, 9, 9], [27, 15, 0, 30, 4, 18], [0, 3, 0, 16, 7, 16], [48, 9, 0, 9, 4, 24]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); }
    for (const x of [-46, 54]) { const l = new THREE.Mesh(new THREE.SphereGeometry(1.7, 8, 6), new THREE.MeshBasicNodeMaterial()); (l.material as THREE.MeshBasicNodeMaterial).colorNode = vec3(3.2, 0.7, 0.4); l.position.set(x, 11, 0); g.add(l); }
    g.position.copy(this.vall).add(V(0, ALT_NOU, 0)); g.rotation.set(0.10, 0.45, 0.05); this.scene.add(g);
  }

  /** A quina distància del centre de la lluna és el terra, per sota de `p`. Fora del tros amb relleu, llis. */
  terra(p: THREE.Vector3): number {
    const N = 513, x = (p.x / p.y / TROS + 1) / 2 * (N - 1), z = (p.z / p.y / TROS + 1) / 2 * (N - 1); if (p.y <= 0 || !this.h.length || x < 0 || z < 0 || x >= N - 1 || z >= N - 1) return RADI;
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = (m: number, n: number) => this.h[(j + n) * N + i + m] / 65535; return RADI * (0.95 + 0.08 * ((a(0, 0) * (1 - u) + a(1, 0) * u) * (1 - v) + (a(0, 1) * (1 - u) + a(1, 1) * u) * v));
  }

  /** Cada fotograma, amb la càmera ja posada. */
  pas(): void {
    const c = this.camera.position, d = Math.hypot(c.x - this.vall.x, c.y - this.vall.y, c.z - this.vall.z); this.lluny.position.copy(c); this.sol.lookAt(c);
    this.raig.rotation.y = Math.atan2(c.x - this.vall.x, c.z - this.vall.z); this.raig.scale.set(22 * Math.max(1, d / 420), this.nou ? ALT_NOU : 1150, 1); this.nivell.value = Math.max(0, Math.log2(d * 0.0012 / 1.53)); this.detall.value = THREE.MathUtils.lerp(1, 0.6, THREE.MathUtils.smoothstep(d, 500, 2600));
  }
}

/** Per on es veu Hèlix: darrere de la vall, una mica a la dreta, amb la meitat de sota tapada per la lluna. */
const HELIX = V(-Math.sin(0.708 - 0.27), Math.sin(-0.20), -Math.cos(0.708 - 0.27)).normalize();

/** La prova: més gran i més a la dreta, que la vora esquerra es quedi on era i el raig tingui el cel fosc al darrere. */
const HELIX_GRAN = V(-Math.sin(0.708 - 0.47), Math.sin(-0.16), -Math.cos(0.708 - 0.47)).normalize(), ALT_NOU = 640;

function estels(net: THREE.UniformNode<"float", number>): THREE.Mesh {
  const N = 5200, pos = new Float32Array(N * 12), uvs = new Float32Array(N * 8), col = new Float32Array(N * 12), idx = new Uint32Array(N * 6), d = V(), a = V(), b = V(), pol = V(0.5, 0.62, -0.6).normalize();
  let s = 1644; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) {
    do d.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); while (d.lengthSq() > 1 || d.lengthSq() < 0.01); d.normalize(); if (i % 5 < 2) d.addScaledVector(pol, -d.dot(pol) * (0.82 + r() * 0.15)).normalize();      // (dos de cada cinc, a la franja)
    const m = r() ** 9, mida = 7 + m * 26 + r() * 5, f = 0.25 + m * 5 + r() * 0.35, t = r(); a.set(-d.z, 0, d.x).normalize(); b.crossVectors(d, a);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => { const q = i * 4 + k; for (let e = 0; e < 3; e++) pos[q * 3 + e] = d.getComponent(e) * 14000 + (a.getComponent(e) * x + b.getComponent(e) * y) * mida; uvs[q * 2] = (x + 1) / 2; uvs[q * 2 + 1] = (y + 1) / 2; col.set([f * (0.75 + t * 0.35), f * 0.88, f * (1.15 - t * 0.45)], q * 3); });
    idx.set([0, 2, 1, 0, 3, 2].map((k) => i * 4 + k), i * 6);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setAttribute('claror', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), q = uv().sub(0.5).mul(2);
  m.colorNode = attribute('claror', 'vec3').mul(exp(dot(q, q).mul(-4.5))).mul(net); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
