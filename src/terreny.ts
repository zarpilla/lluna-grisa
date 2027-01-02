/**
 * El terreny en streaming (prova 1 del pla): trossos de 128 m que es baixen i es preparen en un worker, amb quatre LOD per
 * distància, un relleu de lluny de 6×6 km per a l'horitzó (que s'amaga on ja hi ha trossos carregats), la física dels
 * trossos del voltant (camps d'alçades de Rapier) i una textura d'alçades de prop per a l'herba.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Fn, vec3, float, mix, smoothstep, sub, positionWorld, normalWorld, normalWorldGeometry, cameraPosition, texture, ivec2, floor, Discard, If, uniform, clamp, positionLocal, length, vec2 } from 'three/tsl';
import { soroll as mx_noise_float, fractal as mx_fractal_noise_float } from './soroll-pantalla';
import type { Atmosfera } from './atmosfera';
import type { Peticio, Resposta } from './tros-worker';
import { cs, baixa, prat, contacte, pedretes, relleu, rocaArran } from './tsl';
import { detall } from './detall';
import { fitxer } from './fitxers';

export interface InfoMon { /** Els trossos de fora del quadrat («i_j», amb j negativa). */ mes?: string[]; mida: number; tros: number; n: number; mostres: number; base: number; escala: number; lluny: { mida: number; n: number }; llac: { x: number; z: number; rx: number; rz: number; fons: number }; /** Si n'hi ha, l'aigua surt d'aigua.bin i no d'una el·lipse. */ aigua?: { n: number; mida: number } }

/** On canvia de LOD (m, des de la càmera fins al tros) i quin pas té cada LOD. */
const LODS = [1, 2, 4, 8], DIST_LOD = [170, 380, 680], AFINA = [1, 0.7, 0.45];
const RADI_CARREGA = 940, RADI_DESCARREGA = 1100, MAX_EN_MARXA = 6;

interface Tros { i: number; j: number; mesh: THREE.Mesh; geos: (THREE.BufferGeometry | null)[]; dades: Resposta; lod: number; cos?: RAPIER.Collider; carregatA: number }

export class Terreny {
  info!: InfoMon;
  readonly trossos = new Map<string, Tros>();
  private enMarxa = new Set<string>();
  private workers: Worker[] = [];
  private torn = 0;
  private mes = new Set<string>(); private nord = 0;      // els trossos de més, al nord del quadrat (j negativa), i quantes files fan
  private mascara!: THREE.DataTexture;           // quins trossos són carregats (el relleu de lluny s'hi amaga)
  material!: THREE.MeshStandardNodeMaterial;
  private t0 = new Map<string, number>();
  lluny!: THREE.Mesh;
  /** Les alçades del voltant (3×3 trossos), per a l'herba. */
  /** aigua.bin: on hi ha embassament (r), on hi ha rierol (g) i l'alçada del fons (b, en metres). */
  private aiguaTex: THREE.DataTexture | null = null; private aiguaDades: Uint16Array | null = null;
  /** Un camí (el de la vall: gris/cami-joc.ts). `dist`: les distàncies amb signe als dos trams; `trepitjat`: on les rodes han pelat l'herba (0–1); `baixa`: on l'herba és curta (0–1). */
  cami: { aprop: (xz: any) => any; trepitjat: (xz: any) => any; baixa: (xz: any) => any } | null = null;
  readonly prop = { tex: null as THREE.DataTexture | null, origen: uniform(new THREE.Vector2()), mida: 0, centre: '', llesta: uniform(0) };
  /** Mesures de la prova: quant triga cada tros des que es demana fins que es veu. */
  readonly temps: number[] = [];
  carregats = 0;

  constructor(private scene: THREE.Scene, private atm: Atmosfera, private mon: RAPIER.World, private dir = 'mon', cami: Terreny['cami'] = null) {
    this.cami = cami;
  }

  async inicia(): Promise<void> {
    this.info = await (await fetch(fitxer(`${this.dir}/mon.json`))).json();
    const { n, tros, mostres } = this.info;
    if (this.info.aigua) {
      const k = this.info.aigua.n, c = this.aiguaDades = new Uint16Array(await (await fetch(fitxer(`${this.dir}/aigua.bin`))).arrayBuffer()), h = new Uint16Array(k * k * 4), H = THREE.DataUtils.toHalfFloat;
      for (let i = 0; i < k * k; i++) { h[i * 4] = H(c[i * 3] / 1000); h[i * 4 + 1] = H(c[i * 3 + 1] / 1000); h[i * 4 + 2] = H(c[i * 3 + 2] / 1000 - 20); h[i * 4 + 3] = H(1); }
      const t = this.aiguaTex = new THREE.DataTexture(h, k, k, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    }
    for (const k of this.info.mes ?? []) { this.mes.add(k); this.nord = Math.max(this.nord, -Number(k.split('_')[1])); }
    this.mascara = new THREE.DataTexture(new Uint8Array(n * (n + this.nord) * 4), n, n + this.nord, THREE.RGBAFormat);
    this.mascara.needsUpdate = true;
    for (let k = 0; k < 2; k++) this.workers.push(new Worker(new URL('./tros-worker.ts', import.meta.url), { type: 'module' }));
    for (const w of this.workers) w.onmessage = (e: MessageEvent<Resposta>) => this.arriba(e.data);
    // en canviar de part el joc recarrega la pàgina, i el navegador la pot desar sencera (bfcache): que no s'hi quedin els workers (1482)
    addEventListener('pagehide', () => { for (const w of this.workers) w.terminate(); });
    // la textura del voltant: 3×3 trossos, 1 m per texel
    const m = tros * 3 + 1;
    this.prop.mida = m;
    this.prop.tex = new THREE.DataTexture(new Float32Array(m * m), m, m, THREE.RedFormat, THREE.FloatType);
    this.prop.tex.needsUpdate = true;
    void mostres;
    this.material = this.feMaterial(false);
    await this.feLluny();
  }

  /** r: embassament (0–1), g: rierol (0–1), b: l'alçada del fons. Sense aigua.bin, null. */
  aigua(xz: any): any { const a = this.info.aigua; return a && this.aiguaTex ? texture(this.aiguaTex, xz.add(a.mida / 2).div(a.mida)) : null; }
  /** 1 dins del llac (amb la vora entre `a` i `b`, si és una el·lipse). */
  llac(xz: any, a = 0.75, b = 1.05): any {
    const t = this.aigua(xz), L = this.info.llac; if (t) return smoothstep(0.3, 0.9, t.r);
    return baixa(a, b, xz.x.sub(L.x).div(L.rx).pow(2).add(xz.y.sub(L.z).div(L.rz).pow(2)));
  }
  /** 1 a la vora del rierol. */
  riu(xz: any): any { const t = this.aigua(xz); return t ? t.g : float(0); }
  /** Si (x, z) és de l'embassament (des del joc). */
  esLlac(x: number, z: number): boolean {
    const a = this.info.aigua, d = this.aiguaDades, L = this.info.llac; if (!a || !d) return Math.hypot(x - L.x, z - L.z) < 200;
    const i = Math.floor((x / a.mida + 0.5) * a.n), j = Math.floor((z / a.mida + 0.5) * a.n); return i >= 0 && j >= 0 && i < a.n && j < a.n && d[(j * a.n + i) * 3] > 500;
  }

  private feMaterial(lluny: boolean): THREE.MeshStandardNodeMaterial {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0 });
    const atm = this.atm;
    m.colorNode = Fn(() => {
      // (cada soroll es calcula només on es veu: el terreny omple mitja pantalla)
      const p = positionWorld, pla = normalWorld.y.toVar(), xz = p.xz.toVar();
      const gran = mx_fractal_noise_float(xz.mul(0.012), 3).mul(0.5).add(0.5).toVar();
      const fi = mx_noise_float(xz.mul(0.9)).mul(0.5).add(0.5).toVar();
      // l'herba es torna groga quan l'aire marxa
      const verd = mix(cs(0.20, 0.25, 0.10), cs(0.34, 0.33, 0.14), gran);
      const sec = mix(cs(0.42, 0.34, 0.20), cs(0.50, 0.42, 0.26), gran);
      const herba = mix(sec, verd, smoothstep(0.15, 0.85, atm.d)).toVar();
      const terra = mix(cs(0.33, 0.25, 0.18), cs(0.42, 0.33, 0.24), fi).toVar();
      const c = vec3(0).toVar(), quantPla = smoothstep(0.72, 0.84, pla.add(fi.sub(0.5).mul(0.14))).mul(this.info.aigua ? baixa(95, 130, p.y) : float(1)).toVar();      // (a la Gris, dalt de les parets tot és roca: els replans de les crestes feien punts clars d'herba; 1529)
      If(quantPla.greaterThan(0), () => {
        c.assign(mix(terra, herba, prat(xz).mul(0.85).add(fi.mul(0.15))));
        // de prop, terrossos, brossa seca i pedretes: on no hi ha herba, quedava d'un sol color (1708)
        const prop = smoothstep(90, 14, length(p.sub(cameraPosition))).toVar();
        If(prop.greaterThan(0), () => {
          const t1 = mx_noise_float(xz.mul(3.1)), t2 = mx_noise_float(xz.mul(11)).toVar(), d = length(p.sub(cameraPosition)).toVar();
          c.mulAssign(mix(float(1), t1.mul(0.2).add(t2.mul(0.22)).add(1), prop));
          // (1763) la brossa, palletes fines i cap on vol cada clapa; les pedretes, rodones i de mida creïble (de lluny, només les grosses). Abans tot plegat semblava roba de camuflatge
          If(d.lessThan(45), () => {
            const seca = smoothstep(26, 8, d).toVar(), clapa = smoothstep(-0.25, 0.45, mx_noise_float(xz.mul(0.5).add(9))).toVar(), g1 = pedretes(xz, normalWorld, 0.22, clapa.mul(0.3), t2);
            If(seca.greaterThan(0), () => {
              const brossa = smoothstep(0.42, 0.62, mx_noise_float(mix(vec2(xz.x.mul(70), xz.y.mul(13)), vec2(xz.x.mul(13), xz.y.mul(70)), fi.greaterThan(0.5).select(float(1), float(0))))).mul(seca), g2 = pedretes(xz, normalWorld, 0.08, clapa.mul(0.5).add(0.08), t2, 37);
              c.assign(mix(c, sec.mul(1.12), brossa.mul(0.25))); c.assign(mix(c, mix(cs(0.30, 0.28, 0.26), cs(0.46, 0.43, 0.385), g2.to), g2.k.mul(0.7).mul(seca)));
            });
            c.assign(mix(c, mix(cs(0.30, 0.28, 0.26), cs(0.47, 0.44, 0.40), g1.to).mul(t2.mul(0.25).add(1)), g1.k.mul(0.85).mul(smoothstep(45, 15, d))));
          });
        });
      });
      // la roca de les parets (1370): estrats que fan ones, xaragalls que baixen i gra; més clara que abans, perquè a l'ombra no quedi negra
      If(quantPla.lessThan(1), () => {
        const base = mix(cs(0.36, 0.33, 0.31), cs(0.52, 0.47, 0.42), mx_fractal_noise_float(vec3(p.x.mul(0.27), p.y.mul(0.6), p.z.mul(0.27)), 3).mul(0.5).add(0.5));
        const ona = mx_noise_float(vec3(p.x.mul(0.011), p.y.mul(0.004), p.z.mul(0.011))).mul(7);
        const fase = p.y.mul(0.3).add(p.x.mul(0.035)).add(ona), fina = p.y.mul(1.15).add(ona.mul(1.7)).sin().mul(0.35);
        const estrat = smoothstep(-0.9, 1.1, fase.sin().add(fina).add(mx_noise_float(vec3(p.x.mul(0.06), p.y.mul(0.9), p.z.mul(0.06))).mul(0.8)));
        const capa = mix(cs(0.88, 0.87, 0.88), cs(1.08, 1.02, 0.94), estrat);
        const xarag = smoothstep(0.2, 0.7, mx_noise_float(vec3(p.x.mul(0.17), p.y.mul(0.018), p.z.mul(0.17))));
        const gra = mx_noise_float(p.mul(2.2)).mul(0.08).add(0.96);
        const roca = base.mul(capa).mul(mix(float(1), float(0.7), xarag)).mul(gra).toVar();
        // de prop (el vol pel congost passa a tocar de les parets), blocs i esquerdes: si no, es veia llisa i borrosa (1671, i des de més lluny a la 1761)
        const prop = smoothstep(150, 45, length(p.sub(cameraPosition))).toVar();
        If(prop.greaterThan(0), () => {
          const bloc = mx_fractal_noise_float(vec3(p.x.mul(0.8), p.y.mul(1.5), p.z.mul(0.8)), 4), esq = mx_noise_float(vec3(p.x.mul(0.3).add(bloc.mul(0.35)), p.y.mul(0.75), p.z.mul(0.3))).abs();
          roca.mulAssign(mix(float(1), bloc.mul(0.55).add(1).mul(mix(float(0.76), float(1), smoothstep(0.0, 0.04, esq))), prop));
        });
        const arran = smoothstep(85, 22, length(p.sub(cameraPosition))).toVar();      // (1742) i arran, el gra i les esquerdes fines
        If(arran.greaterThan(0), () => { const r = rocaArran(p); roca.mulAssign(mix(float(1), r.gra.mul(0.42).add(1.02).mul(mix(float(0.62), float(1), r.esq)), arran)); });
        c.assign(mix(roca, c, quantPla));
      });
      // el camí: terra trepitjada a les roderes i herba curta al mig i als marges
      const cami = this.cami;
      if (cami) If(cami.aprop(xz), () => {
        const gra = mx_noise_float(xz.mul(5.5)).mul(0.3).add(mx_noise_float(xz.mul(19)).mul(0.34)).add(mx_noise_float(xz.mul(47)).mul(0.2)).add(0.5), pols = mix(cs(0.43, 0.38, 0.31), cs(0.56, 0.50, 0.42), gra.mul(0.5).add(fi.mul(0.5)));
        c.assign(mix(c, mix(herba, terra, fi.mul(0.5)).mul(1.06), cami.baixa(xz).mul(0.6))); c.assign(mix(c, pols, cami.trepitjat(xz)));
      });
      // la salina: el fons del llac, blanc i trencat
      const L = this.info.llac;
      const llac = this.llac(xz).toVar(), riu = this.riu(xz).toVar();
      const sal = llac.mul(baixa(L.fons + 0.6, L.fons + 2.5, p.y)).toVar();
      // (a la vall de la Gris, el llac s'acaba de buidar: fang de llim, fosc i encara moll, amb bassals i clapes que s'assequen)
      if (this.info.aigua) If(sal.greaterThan(0), () => {
        const g1 = mx_noise_float(xz.mul(0.35)).mul(0.5).add(0.5), g2 = mx_noise_float(xz.mul(2.3)).mul(0.5).add(0.5), sec = smoothstep(0.55, 0.75, g1.mul(0.7).add(g2.mul(0.3)));
        c.assign(mix(c, mix(mix(cs(0.17, 0.155, 0.13), cs(0.24, 0.22, 0.185), g2), cs(0.36, 0.33, 0.28), sec), sal));
      });
      else If(sal.greaterThan(0), () => { c.assign(mix(c, mix(cs(0.80, 0.77, 0.71), cs(0.93, 0.91, 0.86), smoothstep(0.45, 0.55, mx_noise_float(xz.mul(0.35)).mul(0.5).add(0.5))), sal)); });
      // mullat sota l'aigua i a la vora
      const mullat = baixa(atm.aigua.sub(0.2), atm.aigua.add(0.4), p.y); c.mulAssign(mix(float(1), float(0.55), this.info.aigua ? mullat.mul(llac) : mullat));
      // la llera: còdols i sorra fosca, i verda a la vora del rierol
      if (this.info.aigua) If(riu.greaterThan(0.1), () => {
        const gr = mx_noise_float(xz.mul(7)).mul(0.5).add(mx_noise_float(xz.mul(17)).mul(0.35)).add(mx_noise_float(xz.mul(1.1)).mul(0.3)), pedra = mix(cs(0.34, 0.32, 0.29), cs(0.56, 0.53, 0.48), gr.add(0.5)), q = smoothstep(0.80, 0.92, pla);
        c.assign(mix(c, mix(pedra, cs(0.30, 0.34, 0.20), smoothstep(0.25, 0.6, riu).mul(baixa(0.6, 0.85, riu)).mul(fi)), smoothstep(0.1, 0.5, riu).mul(0.85).mul(q)).mul(mix(float(1), float(0.6), smoothstep(0.6, 1, riu).mul(q))));
      });
      // l'ombra de contacte sota la Bruna
      c.mulAssign(float(1).sub(contacte(atm.peus).mul(0.6)));
      c.assign(atm.tenyeix(c));
      // el poble: terra de pols, trepitjada (el mateix to que la plaça de models/carrer.py)
      const S = atm.paleta.senseHerba;
      if (S) If(length(xz.sub(vec2(S[0], S[1]))).lessThan(S[3] + 16), () => { c.assign(mix(mix(cs(0.44, 0.42, 0.38), cs(0.56, 0.535, 0.49), fi.mul(0.6).add(gran.mul(0.4))).mul(float(1).sub(contacte(atm.peus).mul(0.6))), c, smoothstep(S[2] - 4, S[3] + 6, length(xz.sub(vec2(S[0], S[1]))).add(mx_noise_float(xz.mul(0.08)).mul(9))))); });
      return c;
    })();
    // el relleu de la roca (1370): una alçada de soroll només a les parets, que torça la normal (com BumpMapNode, però sense textura); de lluny s'esvaeix, que si no parpelleja
    m.normalNode = Fn(() => {
      const p = positionWorld, dret = float(1).sub(smoothstep(0.6, 0.8, normalWorld.y)).mul(smoothstep(650, 60, length(p.sub(cameraPosition)))).toVar(), h = float(0).toVar();
      // (2159) de lluny, on el sol passa arran, el relleu feia saltar cada píxel de clar a fosc (files de punts): allà, la paret llisa
      dret.mulAssign(mix(float(1), smoothstep(0.03, 0.3, normalWorldGeometry.dot(atm.solDir as any).abs()), smoothstep(40, 130, length(p.sub(cameraPosition)))));
      If(dret.greaterThan(0.001), () => {
        const ona = mx_noise_float(vec3(p.x.mul(0.011), p.y.mul(0.004), p.z.mul(0.011))).mul(7);
        const estrat = p.y.mul(0.3).add(p.x.mul(0.035)).add(ona).sin().mul(0.35);
        h.assign(mx_fractal_noise_float(vec3(p.x.mul(0.16), p.y.mul(0.22), p.z.mul(0.16)), 3).add(estrat).mul(dret));
        const prop = smoothstep(95, 25, length(p.sub(cameraPosition))).toVar();      // (el mateix detall de prop que el color)
        If(prop.greaterThan(0), () => { h.addAssign(mx_fractal_noise_float(vec3(p.x.mul(0.8), p.y.mul(1.5), p.z.mul(0.8)), 4).mul(0.22).mul(prop).mul(dret)); });
        const arran = smoothstep(85, 22, length(p.sub(cameraPosition))).toVar();
        If(arran.greaterThan(0), () => { const r = rocaArran(p); h.addAssign(r.gra.mul(0.11).add(r.esq.mul(0.05)).mul(arran).mul(dret)); });
      });
      // (1742) el terra pla, arran: els terrossos i les pedretes del color, amb una mica de gruix
      const sota = smoothstep(16, 5, length(p.sub(cameraPosition))).mul(smoothstep(0.6, 0.8, normalWorld.y)).toVar();
      If(sota.greaterThan(0), () => { const t2 = mx_noise_float(p.xz.mul(11)).toVar(); h.addAssign(t2.mul(0.012).add(mx_noise_float(p.xz.mul(27)).mul(0.006)).add(pedretes(p.xz, normalWorld, 0.22, smoothstep(-0.25, 0.45, mx_noise_float(p.xz.mul(0.5).add(9))).mul(0.3), t2).alt.mul(0.03)).mul(sota)); });
      return relleu(h);
    })();
    // (1761) a les parets, l'ombra es mira una mica enfora: la malla fa cares planes i la normal no, i on el sol passa arran cada cara s'ombrejava a si
    // mateixa (files de punts a les arestes). A terra no es toca, que l'ombra dels peus se separaria
    m.receivedShadowPositionNode = positionWorld.add(normalWorldGeometry.mul(sub(1, smoothstep(0.62, 0.85, normalWorldGeometry.y)).mul(length(positionWorld.sub(cameraPosition)).mul(0.02).add(0.3).min(4))));
    // i on el sol passa arran del tot s'apaga a poc a poc, que no quedin ratlles de llum
    const paret = sub(1, smoothstep(0.62, 0.85, normalWorldGeometry.y)), arran = smoothstep(0.02, 0.2, normalWorldGeometry.dot(atm.solDir as any));
    m.receivedShadowNode = ((s: any) => s.mul(mix(float(1), arran, paret))) as any;
    m.roughnessNode = Fn(() => {
      const b = baixa(this.atm.aigua.sub(0.1), this.atm.aigua.add(0.3), positionWorld.y); if (!this.info.aigua) return mix(float(0.95), float(0.55), b);
      // el llim del fons buidat encara brilla una mica, menys a les clapes seques
      const L = this.info.llac, l = this.llac(positionWorld.xz), fang = l.mul(baixa(L.fons + 0.6, L.fons + 2.5, positionWorld.y)), sec = smoothstep(0.55, 0.75, mx_noise_float(positionWorld.xz.mul(0.35)).mul(0.35).add(mx_noise_float(positionWorld.xz.mul(2.3)).mul(0.15)).add(0.5));
      return mix(mix(float(0.95), mix(float(0.74), float(0.92), sec), fang), float(0.55), b.mul(l));
    })();
    if (lluny) {
      const { n, tros, mida } = this.info, nord = this.nord;
      const mask = texture(this.mascara);
      // una mica enfonsat: on toca amb un tros carregat, mana el tros
      m.positionNode = positionLocal.sub(vec3(0, 1.2, 0));
      m.colorNode = Fn(() => {
        const c = floor(positionWorld.xz.add(mida / 2).div(tros)).add(vec2(0, nord));
        const dins = c.x.greaterThanEqual(0).and(c.y.greaterThanEqual(0)).and(c.x.lessThan(n)).and(c.y.lessThan(n + nord));
        If(dins, () => {
          const v = mask.load(ivec2(clamp(c, vec2(0, 0), vec2(n - 1, n + nord - 1)))).r;
          If(v.greaterThan(0.5), () => { Discard(); });
        });
        return this.material.colorNode!;
      })();
    }
    return m;
  }

  private async feLluny(): Promise<void> {
    const { lluny, base, escala } = this.info;
    const crus = new Uint16Array(await (await fetch(fitxer(`${this.dir}/lluny.bin`))).arrayBuffer());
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
    for (let j = Math.max(-this.nord, cj - r); j <= Math.min(n - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(n - 1, ci + r); i++) {
      if (j < 0 && !this.mes.has(`${i}_${j}`)) continue; const d = this.distTros(i, j, cam);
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
      const lod = DIST_LOD.findIndex((x) => d < x * AFINA[detall.terreny]);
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
    const p: Peticio = { i, j, url: new URL(fitxer(`${this.dir}/t/${k}.bin`), location.href).href, m: mostres, base, escala, lods: LODS };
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
    const d = this.mascara.image.data as Uint8Array, o = ((j + this.nord) * this.info.n + i) * 4;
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
