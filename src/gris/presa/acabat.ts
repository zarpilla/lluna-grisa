/**
 * Les sales de dins de la presa amb l'acabat definitiu (models/sales.py): les mateixes caixes fixes que sales.ts, amb el color i la llum dels
 * llums cuits. Aquí no hi ha sol ni cel: el color de cada punt és el color cuit per la llum cuita (`_l`, en arrel quadrada i multiplicada per
 * `guany`, que es desfà aquí). Els difusors dels llums brillen sols. L'Iri hi fa una ombra suau als peus.
 *
 * Les peces que es mouen (portes, rodes, palanques, la gàbia…) són a peces.glb, en coordenades del món i en repòs: cada una es penja de la
 * seva peça grisa, que deixa de pintar-se, i es mou amb ella. Aquestes sí que tenen llum de debò: els llums del sostre més pròxims a l'Iri.
 * El focus que segueix l'Iri és només per als personatges (`quiets`): les parets, cuites, no el reben, i a les portes, als números del penjador o a
 * les rodes s'hi veia un cercle de llum que caminava amb ella.
 *
 * La tecla G ho compara amb les caixes grises.
 */
import * as THREE from 'three/webgpu';
import { carregaGlb } from '../glb';
import { cameraPosition, float, length, lights, mx_noise_float, positionWorld, smoothstep, sub, texture, uniform, uv, vec3 } from 'three/tsl';
import type { Caixes } from '../caixes';
import type { Sales } from './sales';
import { textures } from '../textures';
import { fitxer } from '../../fitxers';

const ATLES = ['baix', 'mig', 'dalt', 'pista'];
/** De la potència d'un llum de Blender a la d'un de three, per a les coses de la sala: que quedin com la paret del costat. */
const FORCA_COSES = 0.2;
/** (1698, 1707) De prop, els atles no tenen prou píxels: els materials es desfan en taques. El gra hi torna el detall que falta (porus, esquitxos i ratllades
 *  de la paret, el terra i la pintura) des de prop, calculat al punt del món, i es fon amb la distància. */
const gra = (): any => {
  const p: any = positionWorld, a: any = mx_noise_float(p.mul(38)), b: any = mx_noise_float(p.mul(115)), porus: any = smoothstep(0.42, 0.62, mx_noise_float(p.mul(71))), k: any = smoothstep(9, 2.5, length(positionWorld.sub(cameraPosition)));
  return float(1).add(a.mul(0.075).add(b.mul(0.06)).sub(porus.mul(0.13)).mul(k));
};
/** El color dels llums (el mateix que a sales.py) i quanta llum fan: 1 = com a Blender. */
const LLUM = new THREE.Color(1, 0.84, 0.64);

export class AcabatSales {
  readonly grup = new THREE.Group();
  /** On són els peus de l'Iri, per a l'ombra. */
  readonly peus = uniform(new THREE.Vector3(0, -99, 0));
  /** Quanta llum fan els llums (0 apagats, 1 encesos). */
  readonly forca = uniform(1);
  /** Quanta llum fa la consola de la cabina (cisterna, models/proa.py): cuita a part i en color, no s'apaga amb els llums del sostre. */
  readonly consola = uniform(1);
  /** Els tubs del sostre: 0, apagats (amb `forca` baixa, encara es veien blancs). */
  readonly tubs = uniform(1);
  /** (1672) Un factor de llum propi de les sales (per exemple, bassals sota els llums), si n'hi ha. */
  zones?: THREE.Node<"float">;
  /** El mateix, per als difusors dels llums. */
  zonesDif?: THREE.Node<"float">;
  /** (1830) El mateix, per als llums que il·luminen les peces que es mouen i l'Iri: quant fa el que és a `x` (1, tot). */
  factor?: (x: number) => number;
  private bo = true;

  /** `carpeta` i `atles`: els de la presa (models/sales.py) o els de la cisterna (models/cisterna.py, a cisterna/). `tons`: el color de la llum d'un atles, si no és el de LLUM. */
  constructor(private scene: THREE.Scene, private caixes: Caixes, private carpeta = 'sales', private atles: string[] = ATLES, private tons: Record<string, THREE.Color> = {}) { scene.add(this.grup); }

  /** Les peces grises que l'acabat amaga (sense amagar-ne els fills) i els tubs que es queden en un visor curt. */
  private grises: THREE.Material[] = [];
  private amagades: THREE.Object3D[] = [];
  private visors: { m: THREE.Mesh; s: THREE.Vector3 }[] = [];
  private llums: THREE.PointLight[] = [];
  private fonts: number[][] = [];
  private guany: Record<string, number> = {};
  /** Les malles i els colors de cada atles, per si s'hi vol sumar una llum de debò (terminal/llanterna.ts). */
  readonly malles: Record<string, { malla: THREE.Mesh; color: THREE.Texture }> = {};
  private tex?: (n: string, srgb: boolean) => Promise<THREE.Texture>;
  private ombra?: THREE.Node<"float">;

  async inicia(renderer: THREE.WebGPURenderer, s?: Sales): Promise<void> {
    const aniso = Math.min(8, renderer.getMaxAnisotropy());
    const tex = async (n: string, srgb: boolean) => { const t = await textures.carrega(`${this.carpeta}/${n}.webp`, srgb); t.anisotropy = aniso; return t; };
    this.tex = tex;
    const [glb, info, ...ts] = await Promise.all([carregaGlb.loadAsync(`${this.carpeta}/sales.glb`), fetch(fitxer(`${this.carpeta}/llum.json`)).then((r) => r.json()), ...this.atles.flatMap((n) => [tex(n, true), tex(n + '_l', false)])]);
    const nodes = new Map(glb.scene.children.map((o) => [o.name, o as THREE.Mesh]));
    if (s) await this.peces(s, tex);
    this.fonts = info.llums ?? []; this.guany = info.guany;
    // l'ombra de l'Iri: una taca tova sota els peus, més com més a prop del terra
    const d = positionWorld.sub(this.peus), ombra = sub(1, smoothstep(0.75, 0.1, length(d.xz)).mul(smoothstep(0.7, 0.05, d.y.abs())).mul(0.55)); this.ombra = ombra;
    const extra = new Map(await Promise.all(this.atles.filter((n) => info.extra?.[n]).map(async (n) => [n, await tex(n + '_c', false)] as const)));
    this.atles.forEach((n, i) => {
      const o = nodes.get(n); if (!o) return;
      const l = texture(ts[i * 2 + 1], uv()).r, m = new THREE.MeshBasicNodeMaterial();
      const llum: any = l.mul(l).div(info.guany[n] as number).mul(((c) => vec3(c.r, c.g, c.b))(this.tons[n] ?? LLUM)).mul(this.forca), c: any = extra.has(n) ? texture(extra.get(n)!, uv()).rgb : null;
      m.colorNode = texture(ts[i * 2], uv()).rgb.mul(gra()).mul(c ? llum.add(c.mul(c).div(info.extra[n] as number).mul(this.consola)) : llum).mul(this.zones ? ombra.mul(this.zones) : ombra);
      o.material = m; this.grup.add(o); this.malles[n] = { malla: o, color: ts[i * 2] };
    });
    const dif = nodes.get('difusors');
    if (dif) { const m = new THREE.MeshBasicNodeMaterial(); m.colorNode = vec3(LLUM.r, LLUM.g, LLUM.b).mul(float(5)).mul(this.forca).mul(this.tubs).mul(this.zonesDif ?? float(1)); dif.material = m; this.grup.add(dif); }
    this.posa(true);
  }

  /** Penja cada peça de l'acabat de la seva peça grisa (en repòs: la matriu d'ara és la de feSales). */
  private async peces(s: Sales, tex: (n: string, srgb: boolean) => Promise<THREE.Texture>): Promise<void> {
    const [glb, col, rug] = await Promise.all([carregaGlb.loadAsync('sales/peces.glb'), tex('peces', true), tex('peces_r', false)]);
    const m = new THREE.MeshStandardNodeMaterial(); m.colorNode = texture(col, uv()).rgb; m.roughnessNode = texture(rug, uv()).r; m.metalness = 0.15;
    const art = new Map(glb.scene.children.map((o) => [o.name, o as THREE.Mesh]));
    const grisa = (o: THREE.Object3D) => { const mt = (o as THREE.Mesh).material as THREE.Material | undefined; if (mt && !this.grises.includes(mt)) this.grises.push(mt); };
    const penja = (nom: string, on: THREE.Object3D, amaga: THREE.Object3D[] = [on]) => {
      const a = art.get(nom); if (!a) return; amaga = amaga.slice();
      on.updateWorldMatrix(true, false); a.applyMatrix4(on.matrixWorld.clone().invert()); a.material = m; a.castShadow = a.receiveShadow = true; on.add(a);
      for (const o of amaga) if (o instanceof THREE.Mesh) { if (o.material === this.caixes.material) o.material = (this.caixes.material as THREE.Material).clone(); grisa(o); }
    };
    // (1933) la porta de fora: la mateixa planxa a cada fulla, a mitja amplada (1992: la còpia, abans de moure la primera, que si no surt desplaçada dues vegades)
    { const a = art.get('portaFora'), planxes = a ? s.fulles.map((_, i) => i ? a.clone() : a) : []; for (const [i, o] of planxes.entries()) { const f = s.fulles[i], x = i ? 8.3 : 2.7, on = i ? 8.12 : 2.88, k = 2.62 / 5.6; o.updateMatrix(); o.applyMatrix4(new THREE.Matrix4().makeTranslation(-x, 0, 0)); o.applyMatrix4(new THREE.Matrix4().makeScale(k, 1, 1)); o.applyMatrix4(new THREE.Matrix4().makeTranslation(on - f.position.x, -f.position.y, -f.position.z)); o.material = m; o.castShadow = o.receiveShadow = true; for (const g of f.children) grisa(g); f.add(o); } }
    for (const k of ['portaDins', 'portaMenjador', 'portaDalt', 'portaCaseta'] as const) penja(k, s[k].mesh);
    for (const k of ['rodaA', 'rodaE', 'rodaF', 'volant', 'politja'] as const) penja(k, s[k]);
    s.palanques.forEach((p, i) => penja('palanca' + i, p, p.children)); s.basesPalanca.forEach((p, i) => penja('palancaBase' + i, p, p.children));   // (1594) giren des de la base
    penja('fletxa', s.fletxa, s.fletxa.children);
    penja('gabia', s.gabia, s.gabia.children.filter((o) => o instanceof THREE.Mesh && (o.material as THREE.MeshStandardNodeMaterial).color?.getHexString() === '7b8087'));
    penja('dip', s.dip, s.dip.children.filter((o) => o instanceof THREE.Mesh && (o.material as THREE.MeshStandardNodeMaterial).color?.getHexString() === '3c4248'));
    // els tubs de les bombes ja són a l'acabat: el gris es queda en un visor curt, que encara diu per on passa l'aigua
    for (const [eix, t] of [['x', s.tubs.entra], ['x', s.tubs.bomba], ['x', s.tubs.surt], ['x', s.tubs.pes], ['y', s.tubs.puja], ['z', s.tubs.fora]] as const) {
      const g = t.geometry; g.computeBoundingBox(); const l = g.boundingBox!.max[eix] - g.boundingBox!.min[eix], e = new THREE.Vector3(1.12, 1.12, 1.12); e[eix] = Math.min(1, 0.45 / l);
      this.visors.push({ m: t, s: e });
    }
    this.visors[0].s.setScalar(0);
        // els dipòsits, els abrics i la draga, que ara són fixos a l'acabat
    const fora = new Set(['6f9aa6', '3a4a63']), draga = new Set(['59636e', '434b54', '6d7680', '33383e']);
    for (const o of this.scene.children) if (o instanceof THREE.Mesh && o.position.distanceTo(new THREE.Vector3(22.9, 3.6, 2.95)) < 0.01) this.amagades.push(o);   // la panxa de la bomba
    for (const o of this.scene.children) if (o instanceof THREE.Mesh && fora.has((o.material as THREE.MeshStandardNodeMaterial).color?.getHexString?.())) this.amagades.push(o);
    for (const o of s.draga.children) if (o instanceof THREE.Mesh && draga.has((o.material as THREE.MeshStandardNodeMaterial).color?.getHexString?.())) this.amagades.push(o);
    this.amagades.push(...s.baranes, ...s.llumsTunel);      // (1756, 1759) són a l'acabat, amb la llum cuita
    for (const t of this.visors.slice(1)) { const v = t.m.material as THREE.MeshStandardNodeMaterial; v.roughness = 0.08; v.metalness = 0; }      // (1750) els visors, de vidre
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(LLUM, 0, 14, 1.6); l.castShadow = false; this.scene.add(l); this.llums.push(l); }
  }

  /** Les peces de debò d'un atles propi amb la llum cuita (cisterna: models/peces_cisterna.py): `nom`.glb, `nom`.webp i `nom`_l.webp, i el guany a
   *  llum.json. Les que surten a `penja` es pengen de la seva peça de three (en repòs: es mouen i s'amaguen amb ella; la grisa deixa de pintar-se);
   *  les altres són fixes i van amb la resta de l'acabat. Cal haver fet `inicia`. */
  async pecesCuites(nom: string, penja: Record<string, THREE.Object3D>): Promise<void> {
    if (!this.tex || !this.ombra) return;
    const [glb, col, llum] = await Promise.all([carregaGlb.loadAsync(`${this.carpeta}/${nom}.glb`), this.tex(nom, true), this.tex(nom + '_l', false)]);
    const l = texture(llum, uv()).r, m = new THREE.MeshBasicNodeMaterial();
    m.colorNode = texture(col, uv()).rgb.mul(l.mul(l).div(this.guany[nom] ?? 1)).mul(((c) => vec3(c.r, c.g, c.b))(this.tons[nom] ?? LLUM)).mul(this.forca).mul(this.ombra);
    for (const o of [...glb.scene.children] as THREE.Mesh[]) {
      o.material = m; const on = penja[o.name];
      if (!on) { this.grup.add(o); continue; }
      on.updateWorldMatrix(true, true); o.applyMatrix4(on.matrixWorld.clone().invert()); on.add(o);
      on.traverse((x) => { if (x !== o && x instanceof THREE.Mesh) { const mt = x.material as THREE.Material; if (mt === this.caixes.material) x.material = mt.clone(); if (!this.grises.includes(x.material as THREE.Material)) this.grises.push(x.material as THREE.Material); } });
    }
    this.posa(this.bo);
  }

  /** Objectes de three que l'acabat substitueix: només es veuen amb les caixes grises. */
  nomesGris(...objs: THREE.Object3D[]): void { this.amagades.push(...objs); this.posa(this.bo); }

  /** Els llums de les coses de la sala: no són a l'escena, només els veuen els materials de `quiets`. */
  private llumsCoses: THREE.PointLight[] = [];
  private repassa: (() => void) | null = null; private tomb = 0;
  /** Les sales d'una part d'un sol pis: d'on a on van i, si no és el de LLUM, el color de la llum. Les coses només tenen els llums de la sala on és ella (no fan ombra,
   *  i travessarien les parets). A la presa, que té pisos, no n'hi ha: es miren els del pis. */
  sales: [number, number, THREE.Color?][] | null = null;

  /** Tot el que no és cuit ni és cap personatge deixa de rebre `focus` (el que segueix l'Iri) i té els llums del sostre, amb la resta de llums de
   *  l'escena. S'ha de cridar quan ja hi són tots els llums; les coses que arriben tard es repassen soles. `fora` diu quines no s'han de tocar. */
  quiets(focus: THREE.Light, fora: (o: THREE.Object3D) => boolean = () => false): void {
    const { scene } = this, resta: THREE.Light[] = [], copies = new Map<THREE.Material, THREE.Material>();
    scene.traverse((o) => { if (o instanceof THREE.Light && o !== focus && !this.llums.includes(o as THREE.PointLight)) resta.push(o); });
    for (let i = 0; i < (this.sales ? 8 : 6); i++) this.llumsCoses.push(new THREE.PointLight(LLUM, 0, 14, 1.6));
    const node = lights([...resta, ...this.llumsCoses]);
    this.repassa = () => {
      const deixa = new Set<THREE.Object3D>(), seus = new Set<THREE.Material>(), coses: THREE.Mesh[] = [];
      scene.traverse((o) => {
        if (fora(o)) deixa.add(o);
        if (o instanceof THREE.SkinnedMesh) { let a: THREE.Object3D = o; while (a.parent && a.parent !== scene) a = a.parent; deixa.add(a); }
      });
      for (const d of deixa) d.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) seus.add(m); });
      const mira = (o: THREE.Object3D) => { if (deixa.has(o)) return; if (o instanceof THREE.Mesh) coses.push(o); o.children.forEach(mira); };
      scene.children.forEach(mira);
      for (const o of coses) {
        const m = o.material as THREE.MeshStandardNodeMaterial;
        if (!m.isMeshStandardNodeMaterial || m.lightsNode || this.grises.includes(m) || m === this.caixes.material) continue;
        // (si també el porta un personatge, una còpia)
        if (seus.has(m)) { let c = copies.get(m) as THREE.MeshStandardNodeMaterial | undefined; if (!c) { c = m.clone(); c.lightsNode = node; copies.set(m, c); } o.material = c; }
        else { m.lightsNode = node; m.needsUpdate = true; }
      }
    };
    this.repassa();
  }

  /** Els llums de les coses, a cada fotograma: els més pròxims a `p`. S'apaguen de mica en mica amb la distància: si canviessin de cop, es veuria. */
  private segueixCoses(p: THREE.Vector3): void {
    if (!this.repassa) return;
    if (++this.tomb % 60 === 0) this.repassa();
    const talla = (x: number) => Math.min(1, Math.max(0, x)), sala = this.sales?.find(([a, b]) => p.x >= a && p.x < b), bombes = p.x > 12 && p.x < 33 && p.y < 7.5;
    const a = this.fonts.filter((f) => f[5] < 1000 && (this.sales ? !!sala && f[0] >= sala[0] && f[0] < sala[1] : true)).map((f) => {
      const dy = f[1] - p.y, d = Math.hypot(f[0] - p.x, dy, f[2] - p.z), abast = this.sales ? 14 * Math.max(1, f[1] / 5) : 14;
      const pis = this.sales || (bombes && f[1] < 10.7) ? 1 : talla(dy * 2) * talla((5.6 - dy) / 0.8);
      return { f, d, abast, k: talla((abast + 2 - d) / 5) * pis };
    }).filter((x) => x.k > 0).sort((x, y) => x.d - y.d);
    const seg = a[this.llumsCoses.length]?.d ?? Infinity;      // (el primer que no hi cap)
    this.llumsCoses.forEach((l, i) => {
      if (!a[i]) { l.intensity = 0; return; }
      const { f, d, abast, k } = a[i]; l.position.set(f[0], f[1] - 0.3, f[2]); l.updateMatrixWorld(); l.distance = abast; l.color.copy(sala?.[2] ?? LLUM);
      l.intensity = f[5] * FORCA_COSES * k * talla((seg - d) / (0.25 * d)) * this.forca.value * (this.factor?.(f[0]) ?? 1);
    });
  }

  /** Els llums del sostre més pròxims a `p` il·luminen les peces que es mouen. */
  segueix(p: THREE.Vector3): void {
    this.segueixCoses(p);
    if (!this.llums.length) return;
    const a = this.fonts.map((f) => [(f[0] - p.x) ** 2 + (f[1] - p.y) ** 2 + (f[2] - p.z) ** 2, f] as const).sort((x, y) => x[0] - y[0]);
    this.llums.forEach((l, i) => { const f = a[i]?.[1]; if (!f || a[i][0] > 400) { l.intensity = 0; return; } l.position.set(f[0], f[1] - 0.3, f[2]); l.intensity = this.bo ? f[5] * 0.05 * this.forca.value * (this.factor?.(f[0]) ?? 1) : 0; });
  }

  /** L'acabat (true) o les caixes grises (false). */
  posa(bo: boolean): void {
    this.bo = bo; this.grup.visible = bo;
    for (const k of ['tot', 'pista']) { const m = this.caixes.malles.get(k); if (m) m.visible = !bo; }
    for (const m of this.grises) m.visible = !bo;
    for (const o of this.amagades) o.visible = !bo;
    for (const v of this.visors) v.m.scale.copy(bo ? v.s : new THREE.Vector3(1, 1, 1));
  }
  canvia(): void { this.posa(!this.bo); }
}
