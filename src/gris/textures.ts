/**
 * Les textures de la vall, a mida sencera només a prop (1384).
 *
 * Totes les imatges es baixen d'entrada (la baixada no canvia), però a la gràfica, sense comprimir, n'eren més de 2 GB: catorze
 * atles de 4096² a 89 MB cadascun. Ara cada imatge de 2048 o més es queda a la gràfica amb una còpia a 1/4 de costat (1/16 de
 * memòria) mentre l'Iri és lluny de la seva zona, i a mida sencera quan s'hi acosta. El fitxer comprimit es guarda (uns
 * pocs MB) per tornar-la a descodificar, fora del fil principal, quan torna a fer falta.
 *
 * - `LLOCS`: on és cada zona i fins on cal la mida sencera. Les que no hi són (l'Iri, la bici, els racons amb la barca...) són
 *   sempre senceres: o es veuen de tot arreu, o són petites, o es mouen.
 * - Les imatges es descodifiquen de poques en poques: si es feia tot alhora, la càrrega passava de 4 GB de RAM amb la gràfica
 *   integrada.
 * - Canviar de mida vol dir `dispose()` i tornar a pujar: three hi torna a fer la textura i els bind groups. Les grosses es
 *   pugen d'una en una, un fotograma cada una, perquè no hi hagi una estrebada llarga.
 */
import * as THREE from 'three/webgpu';
import { TEXTURES_LLEUGERES } from '../detall';
import { CASA, MOLL, NAU, POBLE, PRESA } from './mides';
import { fitxer } from '../fitxers';

/** `petita`: quantes vegades més petita és la còpia de lluny (PETITA, si no es diu). */
interface Lloc { x: number; z: number; r: number; petita?: number }
const ESCOLA = { x: 47, z: -52 };          // ON, a escola.ts
/** Per carpeta, o per carpeta/atles si un atles en va a part (l'aula és a dins de l'escola). */
const LLOCS: Record<string, Lloc> = {
  nau: { ...NAU, r: 140 }, presa: { ...PRESA, r: 260 },          // la presa es veu de tot arreu, però de lluny n'hi ha prou amb la petita
  poble: { ...POBLE, r: 170 }, carrer: { ...POBLE, r: 170 },
  escola: { ...ESCOLA, r: 120 }, 'escola/aula': { ...ESCOLA, r: 40 },
  moll: { ...MOLL, r: 120 }, antena: { ...PRESA, r: 130, petita: 2 },      // (1725) l'antena, des del poble, també es mira amb el zoom
  cuina: { ...CASA, r: 40 }, taller: { ...CASA, r: 40 },
};
/** Més enllà de r × MARGE + 20 m, torna a la petita (que no vagi i vingui a la vora). */
const MARGE = 1.25, PETITA = 4, A_PARTIR = 2048, ALHORA = 2;
const OPCIONS: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };

/** `llesta`: la sencera ja descodificada, que espera torn a la cua per pujar. */
interface Entrada { t: THREE.Texture; blob: Blob; petita: ImageBitmap; lloc: Lloc; sencera: boolean; llesta: ImageBitmap | null; vol: boolean; carregant: boolean; w: number; h: number }

/** Tanca la imatge d'una textura quan ja és a la gràfica. Només per a textures que no es tornen a pujar ni es clonen. */
export function tancaImatge(t: THREE.Texture): void {
  const b = t.image as ImageBitmap; t.onUpdate = () => { t.onUpdate = null; setTimeout(() => { if (t.image === b) b.close(); }, 1000); };
}

class Textures {
  private totes: Entrada[] = []; private cua: Entrada[] = []; private on = new THREE.Vector3(); private conegut = false;
  private obertes = 0; private esperen: (() => void)[] = []; private t = 0;

  /** On és l'Iri en començar: el que hi ha a prop ja es carrega sencer. */
  posa(on: THREE.Vector3): void { this.on.copy(on); this.conegut = true; }

  /** Com `TextureLoader.loadAsync`, amb flipY = false (les UV de Blender) i l'espai de color. `costat`: com a molt, d'aquesta mida. */
  async carrega(url: string, srgb: boolean, costat = Infinity): Promise<THREE.Texture> {
    const blob = await fetch(fitxer(url)).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob(); });
    const t = new THREE.Texture(); t.name = url; t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    const [carpeta, nom] = url.split('/'), atles = nom.replace(/\.webp$/, '').replace(/_[a-z0-9]+$/, '');
    const lloc = LLOCS[`${carpeta}/${atles}`] ?? LLOCS[carpeta];
    const sencera = await this.descodifica(blob, costat);
    if (!lloc || Math.max(sencera.width, sencera.height) < A_PARTIR) { this.puja(t, sencera); return t; }
    const k = lloc.petita ?? PETITA, petita = await createImageBitmap(sencera, { ...OPCIONS, resizeWidth: Math.max(1, sencera.width / k), resizeHeight: Math.max(1, sencera.height / k), resizeQuality: 'high' });
    const e: Entrada = { t, blob, petita, lloc, sencera: false, llesta: null, vol: this.aprop(lloc, false), carregant: false, w: sencera.width, h: sencera.height };
    if (e.vol) this.posaSencera(e, sencera); else { sencera.close(); t.image = petita; t.needsUpdate = true; }
    this.totes.push(e);
    return t;
  }

  /** Cada fotograma, amb on és l'Iri. */
  pas(on: THREE.Vector3, dt: number): void {
    this.on.copy(on); this.conegut = true;
    // a la cua, les que ja estan descodificades: una per fotograma
    const q = this.cua.shift();
    if (q?.llesta) { const b = q.llesta; q.llesta = null; if (q.vol && !q.sencera) this.posaSencera(q, b); else b.close(); }
    if ((this.t += dt) < 0.5) return; this.t = 0;
    for (const e of this.totes) {
      const vol = this.aprop(e.lloc, !!e.sencera || e.carregant); e.vol = vol;
      if (vol && !e.sencera && !e.carregant) {
        e.carregant = true;
        void this.descodifica(e.blob).then((b) => {
          e.carregant = false;
          if (!e.vol || e.sencera) { b.close(); return; }
          e.llesta = b; this.cua.push(e);
        }, () => { e.carregant = false; });
      } else if (!vol && e.sencera) {
        e.sencera = false; e.t.dispose(); e.t.image = e.petita; e.t.needsUpdate = true; e.t.onUpdate = null;
      }
    }
  }

  /** Quanta memòria fan ara a la gràfica (MB, amb els mipmaps), per a ?dbg. */
  get mb(): number { return this.totes.reduce((s, e) => s + (e.sencera ? e.w * e.h : e.petita.width * e.petita.height) * 4 * 1.333 / 1e6, 0); }
  get senceres(): number { return this.totes.filter((e) => e.sencera).length; }

  private aprop(l: Lloc, ara: boolean): boolean {
    if (!this.conegut) return true;
    const d = Math.hypot(this.on.x - l.x, this.on.z - l.z);
    return ara ? d < l.r * MARGE + 20 : d < l.r;
  }

  private posaSencera(e: Entrada, b: ImageBitmap): void { e.t.dispose(); e.sencera = true; this.puja(e.t, b); }

  /**
   * Posa la imatge i, un cop pujada a la gràfica, la tanca: si no, el navegador en guarda una altra còpia (a la gràfica mateix,
   * a Chrome) mentre la textura viu. Només aquest fitxer torna a pujar aquestes textures, i sempre amb una imatge nova.
   */
  private puja(t: THREE.Texture, b: ImageBitmap): void { t.image = b; t.needsUpdate = true; tancaImatge(t); }

  /** Descodifica fora del fil principal, com a molt ALHORA a la vegada. */
  private async descodifica(blob: Blob, costat = Infinity): Promise<ImageBitmap> {
    if (this.obertes >= ALHORA) await new Promise<void>((r) => this.esperen.push(r));
    this.obertes++;
    try {
      const b = await createImageBitmap(blob, OPCIONS), gran = Math.max(b.width, b.height), k = gran > costat ? gran / costat : TEXTURES_LLEUGERES && gran > 2048 ? 2 : 1; if (k === 1) return b;
      // (1725) en un ordinador que va just, els atles de 4096, a la meitat: una quarta part de memòria
      const m = await createImageBitmap(b, { ...OPCIONS, resizeWidth: b.width / k, resizeHeight: b.height / k, resizeQuality: 'high' }); b.close(); return m;
    } finally { this.obertes--; this.esperen.shift()?.(); }
  }
}

/** Una sola per a tota la pàgina. */
export const textures = new Textures();
