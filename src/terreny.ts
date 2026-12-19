/**
 * El terreny en streaming (prova 1 del pla): trossos de 128 m que es baixen i es preparen en un worker, amb quatre LOD per
 * distància, un relleu de lluny de 6×6 km per a l'horitzó (que s'amaga on ja hi ha trossos carregats), la física dels
 * trossos del voltant (camps d'alçades de Rapier) i una textura d'alçades de prop per a l'herba.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Fn, vec3, float, mix, smoothstep, positionWorld, normalWorld, mx_fractal_noise_float, mx_noise_float, texture, ivec2, floor, Discard, If, uniform, clamp, positionLocal, length, vec2 } from 'three/tsl';
import type { Atmosfera } from './atmosfera';
import type { Peticio, Resposta } from './tros-worker';
import { cs, baixa, prat, contacte } from './tsl';

export interface InfoMon { mida: number; tros: number; n: number; mostres: number; base: number; escala: number; lluny: { mida: number; n: number }; llac: { x: number; z: number; rx: number; rz: number; fons: number } }

/** On canvia de LOD (m, des de la càmera fins al tros) i quin pas té cada LOD. */
const LODS = [1, 2, 4, 8], DIST_LOD = [170, 380, 680];
const RADI_CARREGA = 940, RADI_DESCARREGA = 1100, MAX_EN_MARXA = 6;

interface Tros { i: number; j: number; mesh: THREE.Mesh; geos: (THREE.BufferGeometry | null)[]; dades: Resposta; lod: number; cos?: RAPIER.Collider; carregatA: number }

export class Terreny {
  info!: InfoMon;
  readonly trossos = new Map<string, Tros>();
  private enMarxa = new Set<string>();
  private workers: Worker[] = [];
  private torn = 0;
  private mascara!: THREE.DataTexture;           // quins trossos són carregats (el relleu de lluny s'hi amaga)
  material!: THREE.MeshStandardNodeMaterial;
  private t0 = new Map<string, number>();
  lluny!: THREE.Mesh;
  /** Les alçades del voltant (3×3 trossos), per a l'herba. */
  readonly prop = { tex: null as THREE.DataTexture | null, origen: uniform(new THREE.Vector2()), mida: 0, centre: '', llesta: uniform(0) };
  /** Mesures de la prova: quant triga cada tros des que es demana fins que es veu. */
  readonly temps: number[] = [];
  carregats = 0;

  constructor(private scene: THREE.Scene, private atm: Atmosfera, private mon: RAPIER.World, private dir = 'mon') {
  }

  async inicia(): Promise<void> {
    this.info = await (await fetch(`${this.dir}/mon.json`)).json();
    const { n, tros, mostres } = this.info;
    this.mascara = new THREE.DataTexture(new Uint8Array(n * n * 4), n, n, THREE.RGBAFormat);
    this.mascara.needsUpdate = true;
    for (let k = 0; k < 2; k++) this.workers.push(new Worker(new URL('./tros-worker.ts', import.meta.url), { type: 'module' }));
    for (const w of this.workers) w.onmessage = (e: MessageEvent<Resposta>) => this.arriba(e.data);
    // la textura del voltant: 3×3 trossos, 1 m per texel
    const m = tros * 3 + 1;
    this.prop.mida = m;
    this.prop.tex = new THREE.DataTexture(new Float32Array(m * m), m, m, THREE.RedFormat, THREE.FloatType);
    this.prop.tex.needsUpdate = true;
    void mostres;
    this.material = this.feMaterial(false);
    await this.feLluny();
  }

  private feMaterial(lluny: boolean): THREE.MeshStandardNodeMaterial {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const atm = this.atm;
    m.colorNode = Fn(() => {
      const p = positionWorld, pla = normalWorld.y;
      const gran = mx_fractal_noise_float(p.xz.mul(0.012), 3).mul(0.5).add(0.5);
      const fi = mx_noise_float(p.xz.mul(0.9)).mul(0.5).add(0.5);
      // l'herba es torna groga quan l'aire marxa
      const verd = mix(cs(0.20, 0.25, 0.10), cs(0.34, 0.33, 0.14), gran);
      const sec = mix(cs(0.42, 0.34, 0.20), cs(0.50, 0.42, 0.26), gran);
      const herba = mix(sec, verd, smoothstep(0.15, 0.85, atm.d));
      const terra = mix(cs(0.33, 0.25, 0.18), cs(0.42, 0.33, 0.24), fi);
      const roca = mix(cs(0.33, 0.30, 0.29), cs(0.47, 0.42, 0.38), mx_fractal_noise_float(vec3(p.x.mul(0.15), p.y.mul(0.6), p.z.mul(0.15)), 3).mul(0.5).add(0.5));
      let c = mix(terra, herba, prat(p.xz).mul(0.85).add(fi.mul(0.15)));
      c = mix(roca, c, smoothstep(0.72, 0.84, pla));
      // la salina: el fons del llac, blanc i trencat
      const L = this.info.llac;
      const e = p.x.sub(L.x).div(L.rx).pow(2).add(p.z.sub(L.z).div(L.rz).pow(2));
      const sal = baixa(0.75, 1.05, e).mul(baixa(L.fons + 0.6, L.fons + 2.5, p.y));
      const crosta = mix(cs(0.80, 0.77, 0.71), cs(0.93, 0.91, 0.86), smoothstep(0.45, 0.55, mx_noise_float(p.xz.mul(0.35)).mul(0.5).add(0.5)));
      c = mix(c, crosta, sal);
      // mullat sota l'aigua i a la vora
      c = c.mul(mix(float(1), float(0.55), baixa(atm.aigua.sub(0.2), atm.aigua.add(0.4), p.y)));
      // l'ombra de contacte sota la Bruna
      c = c.mul(float(1).sub(contacte(atm.peus).mul(0.6)));
      c = atm.tenyeix(c);
      // el poble: terra de pols, trepitjada (el mateix to que la plaça de models/carrer.py)
      const S = atm.paleta.senseHerba;
      if (S) c = mix(mix(cs(0.44, 0.42, 0.38), cs(0.56, 0.535, 0.49), fi.mul(0.6).add(gran.mul(0.4))).mul(float(1).sub(contacte(atm.peus).mul(0.6))), c, smoothstep(S[2] - 4, S[3] + 6, length(p.xz.sub(vec2(S[0], S[1]))).add(mx_noise_float(p.xz.mul(0.08)).mul(9))));
      return c;
    })();
    m.roughnessNode = Fn(() => mix(float(0.95), float(0.55), baixa(this.atm.aigua.sub(0.1), this.atm.aigua.add(0.3), positionWorld.y)))();
    if (lluny) {
      const { n, tros, mida } = this.info;
      const mask = texture(this.mascara);
      // una mica enfonsat: on toca amb un tros carregat, mana el tros
      m.positionNode = positionLocal.sub(vec3(0, 1.2, 0));
      m.colorNode = Fn(() => {
        const c = floor(positionWorld.xz.add(mida / 2).div(tros));
        const dins = c.x.greaterThanEqual(0).and(c.y.greaterThanEqual(0)).and(c.x.lessThan(n)).and(c.y.lessThan(n));
        If(dins, () => {
          const v = mask.load(ivec2(clamp(c, 0, n - 1))).r;
          If(v.greaterThan(0.5), () => { Discard(); });
        });
        return this.material.colorNode!;
      })();
    }
    return m;
  }

  private async feLluny(): Promise<void> {
    const { lluny, base, escala } = this.info;
    const crus = new Uint16Array(await (await fetch(`${this.dir}/lluny.bin`)).arrayBuffer());
    const g = new THREE.PlaneGeometry(lluny.mida, lluny.mida, lluny.n - 1, lluny.n - 1);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    // PlaneGeometry, girat: la fila 0 és a z = -mida/2, com el fitxer
    for (let k = 0; k < pos.count; k++) pos.setY(k, base + crus[k] * escala);
    g.computeVertexNormals();
    this.lluny = new THREE.Mesh(g, this.feMaterial(true));
    this.lluny.receiveShadow = true;
    this.scene.add(this.lluny);
  }

  /** Cada fotograma: què cal carregar, quin LOD toca, i quins trossos tenen física. */
  actualitza(cam: THREE.Vector3, jo: THREE.Vector3): void {
    const { n, tros, mida } = this.info, h = mida / 2;
    const ci = Math.floor((cam.x + h) / tros), cj = Math.floor((cam.z + h) / tros), r = Math.ceil(RADI_CARREGA / tros);
    const volguts: [number, number, number][] = [];
    for (let j = Math.max(0, cj - r); j <= Math.min(n - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(n - 1, ci + r); i++) {
      const d = this.distTros(i, j, cam);
      if (d < RADI_CARREGA) volguts.push([i, j, d]);
    }
    volguts.sort((a, b) => a[2] - b[2]);
    for (const [i, j] of volguts) {
      if (this.enMarxa.size >= MAX_EN_MARXA) break;
      const k = `${i}_${j}`;
      if (this.trossos.has(k) || this.enMarxa.has(k)) continue;
      this.demana(i, j);
    }
    for (const [k, t] of this.trossos) {
      const d = this.distTros(t.i, t.j, cam);
      if (d > RADI_DESCARREGA) { this.treu(k, t); continue; }
      const lod = DIST_LOD.findIndex((x) => d < x);
      this.posaLod(t, lod < 0 ? LODS.length - 1 : lod);
    }
    // la física: els 3×3 trossos del voltant de la Bruna
    const pi = Math.floor((jo.x + h) / tros), pj = Math.floor((jo.z + h) / tros);
    for (const t of this.trossos.values()) {
      const a = Math.abs(t.i - pi) <= 1 && Math.abs(t.j - pj) <= 1;
      if (a && !t.cos) t.cos = this.feCos(t);
      else if (!a && t.cos) { this.mon.removeCollider(t.cos, false); t.cos = undefined; }
    }
    // la textura del voltant, per a l'herba
    const centre = `${pi}_${pj}`;
    if (centre !== this.prop.centre) this.feProp(pi, pj, centre);
  }

  /** Alçada a (x, z) si el tros és carregat (si no, NaN). Bilineal, com el que es veu al LOD 0. */
  alcada(x: number, z: number): number {
    const { tros, mida, mostres: m } = this.info, h = mida / 2;
    const i = Math.floor((x + h) / tros), j = Math.floor((z + h) / tros), t = this.trossos.get(`${i}_${j}`);
    if (!t) return NaN;
    const u = x + h - i * tros, v = z + h - j * tros, u0 = Math.min(m - 2, Math.floor(u)), v0 = Math.min(m - 2, Math.floor(v)), fu = u - u0, fv = v - v0, a = t.dades.alcades;
    const A = a[v0 * m + u0], B = a[v0 * m + u0 + 1], C = a[(v0 + 1) * m + u0], D = a[(v0 + 1) * m + u0 + 1];
    // (els triangles del LOD 0 van de (u0,v0) a (u0+1,v0+1))
    return fu + fv <= 1 ? A + (B - A) * fu + (C - A) * fv : D + (C - D) * (1 - fu) + (B - D) * (1 - fv);
  }

  private distTros(i: number, j: number, p: THREE.Vector3): number {
    const { tros, mida } = this.info, x0 = -mida / 2 + i * tros, z0 = -mida / 2 + j * tros;
    const dx = Math.max(x0 - p.x, 0, p.x - (x0 + tros)), dz = Math.max(z0 - p.z, 0, p.z - (z0 + tros));
    return Math.hypot(dx, dz);
  }

  private demana(i: number, j: number): void {
    const k = `${i}_${j}`; this.enMarxa.add(k);
    const { mostres, base, escala } = this.info;
    const p: Peticio = { i, j, url: new URL(`${this.dir}/t/${k}.bin`, location.href).href, m: mostres, base, escala, lods: LODS };
    this.t0.set(k, performance.now());
    this.workers[this.torn++ % this.workers.length].postMessage(p);
  }

  private arriba(r: Resposta): void {
    const k = `${r.i}_${r.j}`; this.enMarxa.delete(k);
    if (r.error) { console.warn('tros', k, r.error); return; }
    const { tros, mida } = this.info;
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    mesh.position.set(-mida / 2 + r.i * tros, 0, -mida / 2 + r.j * tros);
    mesh.receiveShadow = true; mesh.castShadow = false;
    mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    const t: Tros = { i: r.i, j: r.j, mesh, geos: r.lods.map(() => null), dades: r, lod: -1, carregatA: performance.now() };
    this.trossos.set(k, t);
    this.posaLod(t, LODS.length - 1);
    this.scene.add(mesh);
    this.marca(r.i, r.j, 255);
    this.carregats++;
    const t0 = this.t0.get(k); if (t0) { this.temps.push(performance.now() - t0); this.t0.delete(k); }
    if (this.prop.centre) { const [pi, pj] = this.prop.centre.split('_').map(Number); if (Math.abs(r.i - pi) <= 1 && Math.abs(r.j - pj) <= 1) this.feProp(pi, pj, this.prop.centre); }
  }

  private posaLod(t: Tros, lod: number): void {
    if (t.lod === lod) return;
    let g = t.geos[lod];
    if (!g) {
      const d = t.dades.lods[lod];
      g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
      g.setIndex(new THREE.BufferAttribute(d.idx, 1));
      g.computeBoundingBox();
      g.boundingSphere = g.boundingBox!.getBoundingSphere(new THREE.Sphere());
      t.geos[lod] = g;
    }
    t.mesh.geometry = g; t.lod = lod;
  }

  private treu(k: string, t: Tros): void {
    this.scene.remove(t.mesh);
    for (const g of t.geos) g?.dispose();
    if (t.cos) this.mon.removeCollider(t.cos, false);
    this.trossos.delete(k);
    this.marca(t.i, t.j, 0);
  }

  private marca(i: number, j: number, v: number): void {
    const d = this.mascara.image.data as Uint8Array, o = (j * this.info.n + i) * 4;
    d[o] = v; this.mascara.needsUpdate = true;
  }

  private feCos(t: Tros): RAPIER.Collider {
    const { tros, mida, mostres: m } = this.info, a = t.dades.alcades, hf = new Float32Array(m * m);
    // Rapier: les files van per z i les columnes per x, en ordre de columnes (vegeu la prova del 2026-12-16)
    for (let u = 0; u < m; u++) for (let v = 0; v < m; v++) hf[v + u * m] = a[v * m + u];
    const desc = RAPIER.ColliderDesc.heightfield(m - 1, m - 1, hf, { x: tros, y: 1, z: tros })
      .setTranslation(-mida / 2 + t.i * tros + tros / 2, 0, -mida / 2 + t.j * tros + tros / 2).setFriction(0.8);
    return this.mon.createCollider(desc);
  }

  private feProp(pi: number, pj: number, centre: string): void {
    const tex = this.prop.tex!, m = this.prop.mida, d = tex.image.data as Float32Array, { tros, mida, mostres } = this.info;
    let tots = true;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const t = this.trossos.get(`${pi + di}_${pj + dj}`);
      const u0 = (di + 1) * tros, v0 = (dj + 1) * tros;
      for (let v = 0; v < mostres; v++) for (let u = 0; u < mostres; u++) {
        const o = (v0 + v) * m + u0 + u; if (o >= d.length || u0 + u >= m) continue;
        d[o] = t ? t.dades.alcades[v * mostres + u] : -1000;
      }
      if (!t) tots = false;
    }
    tex.needsUpdate = true;
    (this.prop.origen.value as THREE.Vector2).set(-mida / 2 + (pi - 1) * tros, -mida / 2 + (pj - 1) * tros);
    this.prop.centre = centre;
    this.prop.llesta.value = tots ? 1 : 0;
  }

  /** Quants trossos hi ha en marxa (per a la pantalla de càrrega). */
  get pendents(): number { return this.enMarxa.size; }
}
