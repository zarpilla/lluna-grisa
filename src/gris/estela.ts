/**
 * L'aigua al voltant de «La Puntual»: una simulació petita d'ones (un quadrat de 19 m que segueix la barca) perquè el buc i els rems moguin l'aigua de
 * debò. El buc, en avançar, empeny l'aigua (l'onada de proa i l'estela en V surten soles); cada pala hi fa un remolí, escuma i gotes, i les gotes, en caure,
 * rotllanes. En surt una textura (alçada i escuma) que llegeix el material de l'aigua (aigua.ts): el tros de la vora de la barca és una malla que puja i baixa
 * de veritat, i els plans grans hi deixen el forat. També diu on és el buc, perquè l'aigua del llac no es vegi a dins de la barca.
 */
import * as THREE from 'three/webgpu';
import { abs, cameraPosition, clamp, float, length, max, mx_noise_float, positionWorld, pow, smoothstep, step, sub, texture, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import type { Barca } from './barca';

/** Les caselles i quant fan (m). */
const N = 192, D = 0.1, MIDA = N * D, PAS = 1 / 60;
/** La velocitat de les ones (m/s): més lentes que la barca quan corre, i per això l'estela fa una V. */
const C2 = 1.7 * 1.7;
/** El que fa que darrere de cada cresta en vingui una altra (sense, l'estela seria un sol plec): rad²/s². */
const TREN = 30;
/** El buc (models/racons.py, costat): el fons, i a cada z, mitja amplada i alçada. */
const FONS = 0.46, LLARG = 2.1;
const buc = (z: number): [a: number, h: number] => { const u = Math.min(1, Math.abs(z) / LLARG); return [0.74 * Math.max(0.02, 1 - u ** 2.6) ** 0.6, 0.58 + 0.22 * u * u]; };

/** El camp d'ones, sense res de three: així es pot provar sol (proves/estela.ts). */
export class CampOnes {
  h = new Float32Array(N * N); private v = new Float32Array(N * N); f = new Float32Array(N * N); private nou = new Float32Array(N * N);
  private abans = new Float32Array(N * N); private ara = new Float32Array(N * N); private vora = new Float32Array(N);
  /** La casella (del món) de la cantonada. */
  i0 = 0; j0 = 0; private net = true;
  static readonly N = N; static readonly D = D;
  constructor() { for (let i = 0; i < N; i++) { const d = Math.min(i, N - 1 - i) / 22; this.vora[i] = Math.min(1, d); } }
  buida(): void { for (const a of [this.h, this.v, this.f, this.abans]) a.fill(0); this.net = true; }
  /** El quadrat, centrat a (x, z): es desplaça per caselles senceres i el que ja hi havia es queda on era. */
  centra(x: number, z: number): void {
    const i = Math.round(x / D) - N / 2, j = Math.round(z / D) - N / 2, di = i - this.i0, dj = j - this.j0; if (!di && !dj) return; this.i0 = i; this.j0 = j;
    if (Math.abs(di) >= N || Math.abs(dj) >= N) { this.buida(); return; }
    for (const k of ['h', 'v', 'f', 'abans'] as const) {
      const a = this[k], b = this.nou; b.fill(0); const de = Math.max(0, -di), fins = Math.min(N, N - di);
      for (let q = Math.max(0, -dj); q < Math.min(N, N - dj); q++) b.set(a.subarray((q + dj) * N + de + di, (q + dj) * N + fins + di), q * N + de);
      this[k] = b; this.nou = a;
    }
  }
  /** Un cop rodó: `a` metres d'aigua amunt (o avall), i escuma. */
  cop(x: number, z: number, r: number, a: number, escuma = 0): void {
    const ci = x / D - this.i0, cj = z / D - this.j0, R = Math.ceil(r * 2 / D);
    for (let j = Math.max(1, Math.floor(cj) - R); j <= Math.min(N - 2, cj + R); j++) for (let i = Math.max(1, Math.floor(ci) - R); i <= Math.min(N - 2, ci + R); i++) {
      const g = Math.exp(-((i - ci) ** 2 + (j - cj) ** 2) * D * D / (r * r)), k = j * N + i; this.h[k] += a * g; this.f[k] = Math.min(1, this.f[k] + escuma * g);
    }
  }
  /** Quanta aigua aparta el buc ara: on ha crescut des del pas anterior, l'aigua puja; on ha minvat, baixa. `calat`: fins on s'enfonsa, des de l'origen del model. */
  buc(x: number, z: number, rumb: number, calat: number, v: number, forca: number): void {
    const { ara, abans, h, f } = this, s = Math.sin(rumb), c = Math.cos(rumb), ci = x / D - this.i0, cj = z / D - this.j0, R = Math.ceil(2.4 / D); ara.fill(0);
    for (let j = Math.max(1, Math.floor(cj) - R); j <= Math.min(N - 2, cj + R); j++) for (let i = Math.max(1, Math.floor(ci) - R); i <= Math.min(N - 2, ci + R); i++) {
      const dx = (i - ci) * D, dz = (j - cj) * D, lx = Math.abs(dx * c - dz * s), lz = dx * s + dz * c; if (Math.abs(lz) > LLARG || lx > 0.8) continue;
      const [a, al] = buc(lz), y = FONS + al * (lx / a) ** 3.667; if (y < calat) ara[j * N + i] = (calat - y) * Math.min(1, (LLARG - Math.abs(lz)) / 1);
      // l'escuma: a la proa, als costats, i el remolí que queda a popa
      const m = lx / Math.max(0.12, a * 0.72); if (v > 0.5 && m > 0.75 && m < 1.5) f[j * N + i] = Math.min(1, f[j * N + i] + (lz > 1.2 ? 0.022 : lz < -1.6 ? 0.016 : 0.0015) * Math.min(1.4, v / 2.2) ** 2);
    }
    if (!this.net) for (let k = 0; k < N * N; k++) h[k] += (ara[k] - abans[k]) * forca;
    this.net = false; this.ara = abans; this.abans = ara;
  }
  pas(): void {
    const { h, v, f, vora } = this, k = C2 * PAS / (D * D), mor = Math.exp(-PAS * 0.55), morF = Math.exp(-PAS * 0.8);
    for (let j = 1; j < N - 1; j++) for (let i = 1, q = j * N + 1; i < N - 1; i++, q++) v[q] = (v[q] + (h[q - 1] + h[q + 1] + h[q - N] + h[q + N] - 4 * h[q]) * k - h[q] * TREN * PAS) * mor;
    for (let j = 1; j < N - 1; j++) for (let i = 1, q = j * N + 1; i < N - 1; i++, q++) {
      // (una mica de viscositat: les ones d'una sola casella s'apaguen de seguida; i a la vora del quadrat, totes)
      const l = h[q - 1] + h[q + 1] + h[q - N] + h[q + N] - 4 * h[q], b = Math.min(vora[i], vora[j]), e = 0.86 + 0.14 * b;
      this.nou[q] = Math.max(-0.16, Math.min(0.2, (h[q] + v[q] * PAS + l * 0.035) * e)); f[q] *= morF;
    }
    this.h = this.nou; this.nou = h;
  }
}

const GOTES = 90;
export class Estela {
  readonly camp = new CampOnes();
  private dades = new Uint16Array(N * N * 2);
  private tex = new THREE.DataTexture(this.dades, N, N, THREE.RGFormat, THREE.HalfFloatType);
  /** El centre del quadrat (m), si n'hi ha, i el buc: del món al model de la barca. */
  private centre = uniform(new THREE.Vector2(0, 0)); private hiEs = uniform(0); private inversa = uniform(new THREE.Matrix4()); private vent: any;
  /** Si es veu la riuada (l'altre pla de l'aigua). */
  readonly riuada = uniform(0);
  private gotes!: THREE.InstancedMesh; private g = Array.from({ length: GOTES }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, viva: false })); private seg = 0;
  private barca: Barca | null = null; private nivell: () => number = () => 0; private resta = 0; private pales = [0, 1].map(() => ({ p: new THREE.Vector3(), ara: new THREE.Vector3(), dins: 0, a: 0, degota: 0 })); private de = new THREE.Vector3(1e9, 0, 0);
  /** La malla de l'aigua de prop (la fa aigua.ts). */
  malla: THREE.Mesh | null = null;

  constructor() { this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping; this.tex.needsUpdate = true; }
  static geometria(): THREE.PlaneGeometry { const g = new THREE.PlaneGeometry(MIDA, MIDA, N, N); g.rotateX(-Math.PI / 2); return g; }

  posa(barca: Barca, nivell: () => number, escena: THREE.Object3D): void {
    this.barca = barca; this.nivell = nivell;
    const m = new THREE.MeshStandardNodeMaterial({ color: '#cfd8da', roughness: 0.12, transparent: true, opacity: 0.75 }); m.depthWrite = false;
    this.gotes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), m, GOTES); this.gotes.frustumCulled = false; this.gotes.renderOrder = 3; this.gotes.visible = false; escena.add(this.gotes);
  }

  // ---- El que en llegeix el material de l'aigua ----
  private mostra(xz: any): any { return (texture(this.tex, xz.sub(this.centre).div(MIDA).add(0.5)) as any).level(float(0)); }
  /** 1 dins del quadrat, i 0 a la vora (perquè la malla hi lligui amb el pla del llac). */
  private apaga(xz: any): any { const d: any = abs(xz.sub(this.centre)).div(MIDA / 2); return smoothstep(0.72, 0.97, max(d.x, d.y)).oneMinus(); }
  /** Quant puja l'aigua a (x, z): les ones de la barca i, a la malla, també el gronxar del llac (`mar`). */
  alcada(xz: any, mar: any): any { return this.mostra(xz).r.add(mar).mul(this.apaga(xz)); }
  /** El pendent (dh/dx, dh/dz) de les ones de la barca. */
  pendent(xz: any): any {
    const e = D, h = (x: number, z: number) => this.mostra(xz.add(vec2(x, z))).r;
    return vec2(h(e, 0).sub(h(-e, 0)), h(0, e).sub(h(0, -e))).div(2 * e).mul(this.apaga(xz));
  }
  /** On el pla gran no hi ha de ser: hi ha la malla. */
  forat(): any { const d: any = abs(positionWorld.xz.sub(this.centre)); return step(max(d.x, d.y), sub(MIDA / 2, length(positionWorld.sub(cameraPosition)).mul(0.004)))      // (s'encavalquen un píxel: si no, la costura feia puntets)
      .mul(this.hiEs); }
  /** A quants metres és del buc, per fora (negatiu: a dins), a l'alçada de l'aigua. */
  alBuc(): any {
    const p = this.inversa.mul(vec4(positionWorld, 1)).xyz, u = clamp(abs(p.z).div(LLARG), 0, 1), a = pow(max(float(0.02), sub(1, pow(u, 2.6))), 0.6).mul(0.74), h = u.mul(u).mul(0.22).add(0.58);
    return max(abs(p.x).sub(a.mul(pow(clamp(p.y.sub(FONS).div(h), 0.0001, 1), 0.2727))), abs(p.z).sub(LLARG + 0.02));
  }
  /** L'escuma (0–1): la que ha deixat la simulació, trencada en grumolls, i el fil que llepa el buc. */
  escuma(xz: any, buc: any): any {
    // una punta de coixí: la xarxa blanca i fina que queda entre bombolla i bombolla, que es desfà a mesura que l'escuma mor
    const t: any = time.mul(0.35), onda: any = vec2(mx_noise_float(vec3(xz.mul(2.3), t)), mx_noise_float(vec3(xz.mul(2.3).add(31) as any, t))).mul(0.16), q: any = xz.add(onda), f: any = this.mostra(xz).g.mul(this.apaga(xz));
    const xarxa = (k: number, z: number): any => sub(1, abs(mx_noise_float(vec3(q.mul(k), t.add(z)))).mul(2.6)), s: any = xarxa(7, 0).mul(0.6).add(xarxa(17, 9).mul(0.5));
    const taca = smoothstep(sub(0.8, f.mul(0.9)), sub(1.5, f.mul(0.6)), s).mul(smoothstep(0.02, 0.35, f)).mul(0.6).add(f.mul(0.1));
    const fil = sub(1, smoothstep(0.0, 0.07, abs(buc.sub(0.01)))).mul(smoothstep(0.1, 0.9, s)).mul(0.22);
    return clamp(taca.add(fil), 0, 0.75);
  }

  // ---- Cada fotograma ----
  private gota(p: THREE.Vector3, v: THREE.Vector3, r: number): void { const g = this.g[this.seg]; this.seg = (this.seg + 1) % GOTES; g.p.copy(p); g.v.copy(v); g.r = r; g.viva = true; }
  pas(dt: number, camera: THREE.Vector3): void {
    const b = this.barca; if (!b || !this.malla) return; const hi = b.estat === 'aigua' && camera.distanceTo(b.pos) < 120, n = this.nivell();
    if (!hi) { if (this.hiEs.value) { this.camp.buida(); for (const g of this.g) g.viva = false; this.de.set(1e9, 0, 0); } this.hiEs.value = 0; this.malla.visible = this.gotes.visible = false; return; }
    if (this.de.distanceTo(b.pos) > 1.5) { this.camp.buida(); this.resta = 0; for (const p of this.pales) p.dins = p.a = 0; }          // acaba d'arribar (o l'han posada en un altre lloc)
    this.de.copy(b.pos); this.hiEs.value = 1; this.malla.visible = this.gotes.visible = true;
    const s = Math.sin(b.rumb), c = Math.cos(b.rumb), camp = this.camp; camp.centra(b.pos.x - s * 2.5, b.pos.z - c * 2.5);
    this.resta = Math.min(this.resta + dt, PAS * 4); const passos = Math.floor(this.resta / PAS); this.resta -= passos * PAS;
    if (passos) {
      const tmp = new THREE.Vector3(), vel = new THREE.Vector3();
      this.pales.forEach((q, i) => {
        b.pala(i as 0 | 1, q.ara); vel.copy(q.ara).sub(q.p).divideScalar(passos * PAS); const salt = vel.length() > 14; if (salt) vel.set(0, 0, 0); q.p.copy(q.ara);
        const dins = b.muntada ? THREE.MathUtils.clamp((n - q.ara.y + 0.07) / 0.14, 0, 1) : 0, corre = Math.hypot(vel.x, vel.z);
        if (dins > 0.05) {      // tiba: l'aigua s'acumula davant de la pala i s'enfonsa al darrere
          const k = Math.min(corre, 3) * dins * 0.004 * passos, l = Math.max(corre, 0.1), ux = vel.x / l, uz = vel.z / l; camp.cop(q.p.x + ux * 0.12, q.p.z + uz * 0.12, 0.13, k); camp.cop(q.p.x - ux * 0.12, q.p.z - uz * 0.12, 0.15, -k, 0.045 * Math.min(1.5, corre) * dins * passos);
        }
        if (q.dins <= 0.3 && dins > 0.3) { camp.cop(q.p.x, q.p.z, 0.15, -0.03, 0.4); for (let k = 0; k < 7; k++) this.gota(tmp.copy(q.p).setY(n + 0.02), vel.set((Math.random() - 0.5) * 1.3, 0.7 + Math.random() * 0.9, (Math.random() - 0.5) * 1.3), 0.006 + Math.random() * 0.008); }
        else if (q.dins > 0.3 && dins <= 0.3) { camp.cop(q.p.x, q.p.z, 0.16, 0.025, 0.35); q.degota = 0.9; for (let k = 0; k < 5; k++) this.gota(tmp.copy(q.p).setY(n + 0.03), vel.multiplyScalar(0.25).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 0.6)), 0.006 + Math.random() * 0.007); }
        q.dins = dins;
        // fora de l'aigua, la pala degota
        if (dins === 0 && q.degota > 0) { q.degota -= passos * PAS; q.a += passos * PAS * 26 * Math.max(0, q.degota); while (q.a > 1) { q.a--; this.gota(tmp.copy(q.p).add(new THREE.Vector3((Math.random() - 0.5) * 0.3, -0.05, (Math.random() - 0.5) * 0.3)), new THREE.Vector3(s * b.v * 0.6, 0, c * b.v * 0.6), 0.005 + Math.random() * 0.004); } }
      });
      for (let k = 0; k < passos; k++) { camp.buc(b.pos.x, b.pos.z, b.rumb, n - b.grup.position.y, b.v, 1.1); camp.pas(); }
      this.puja();
    }
    // les gotes: cauen, i en tocar l'aigua hi fan una rotllana
    const M = new THREE.Matrix4(); this.g.forEach((g, i) => {
      if (g.viva) { g.v.y -= 9.8 * dt; g.p.addScaledVector(g.v, dt); if (g.p.y < n) { g.viva = false; camp.cop(g.p.x, g.p.z, 0.08, -0.6 * g.r); } }
      M.makeScale(g.viva ? g.r : 0, g.viva ? g.r * 1.5 : 0, g.viva ? g.r : 0).setPosition(g.p); this.gotes.setMatrixAt(i, M);
    }); this.gotes.instanceMatrix.needsUpdate = true;
    this.centre.value.set((camp.i0 + N / 2 - 0.5) * D, (camp.j0 + N / 2 - 0.5) * D); this.malla.position.set(this.centre.value.x, n, this.centre.value.y);
    b.grup.updateMatrixWorld(true); this.inversa.value.copy(b.grup.matrixWorld).invert();
  }
  private puja(): void {
    const { h, f } = this.camp, a = this.dades, H = THREE.DataUtils.toHalfFloat; for (let k = 0; k < N * N; k++) { a[k * 2] = h[k] ? H(h[k]) : 0; a[k * 2 + 1] = f[k] > 0.002 ? H(f[k]) : 0; } this.tex.needsUpdate = true;
  }
}
