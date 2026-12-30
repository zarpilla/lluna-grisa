/**
 * La dona dels nivells, quan torna a casa (1691): camina pel seu camí, es gira de tant en tant i, si et veu, s'afanya i tira per un altre carrer. No et
 * deixa mai enrere del tot: si no hi ets, s'espera a la cantonada següent (al final se sap per què). Sense pàgina ni gràfics: també la fa servir la prova.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { CAMI, FINESTRA, NINXOL, VOLTES, type Fet, type Punt } from './formes';

/** corrent, la Vet va a 4,2 m/s: si li va al darrere, ella corre un pèl més, el just perquè no l'atrapi */
export const PAS = 1.4, AFANY = 3.6, FUIG = 5, AVANTATGE = 7, EMPAITA = 5.5, /** m/s², en arrencar a córrer */ ARRENCA = 6, AVISA = 1.5, MIRA = 2.3, /** després d'afanyar-se, s'hi queda més */ VIGILA = 8, GOT = 5, A_TOCAR = 3, ABAST = 26, LLUNY = 21;
export type Estat = 'camina' | 'avisa' | 'mira' | 'afany' | 'espera' | 'got' | 'ninxol' | 'fi';
export interface Seguidor { cap: THREE.Vector3; pos: THREE.Vector3; vel: number }
/** El punt del carrer davant del ninxol. */
const BOCA = CAMI.find((k) => k.fet === 'ronda')!.p;
/** (1892) Davant de la finestra on deixa el got: del mig del carrer, a un metre i mig, no hi arribava. */
const AMPIT = new THREE.Vector3(FINESTRA.x + 0.55, 0, FINESTRA.z);
const pla = (a: THREE.Vector3, b: THREE.Vector3) => Math.hypot(a.x - b.x, a.z - b.z);

/** Si des de `de`, mirant cap a `rumb`, es veu el cap: a prou poca distància, de cara i sense cap paret ni trasto al mig. */
export function veuCap(mon: RAPIER.World, de: THREE.Vector3, rumb: number, cap: THREE.Vector3, abast: number, cos = 0.4): boolean {
  const v = cap.clone().sub(de), d = v.length(); if (d > abast) return false; const h = Math.hypot(v.x, v.z); if (h > 0.6 && (v.x * Math.sin(rumb) + v.z * Math.cos(rumb)) / h < cos) return false;
  return !mon.castRay(new RAPIER.Ray(de, v.divideScalar(d)), d - 0.15, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
}

export interface FotoDona { i: number; vegades: number; girs: number; pos: [number, number]; cami: [number, number, Fet | null][] }

export class Dona {
  readonly pos = CAMI[0].p.clone(); rumb = Math.PI / 2; estat: Estat = 'camina'; t = 0; vista = 0; vegades = 0; girs = 0;
  /** El que encara li queda per caminar, i cap on va. */
  readonly cami: Punt[] = CAMI.map((k) => ({ ...k })); i = 1;
  /** Del ninxol, primer surt al carrer: de dret, tallaria la cantonada. */
  private torna: THREE.Vector3 | null = null;
  /** A quina velocitat va ara. */
  vel = PAS;
  private afanyT = 0; private abans: THREE.Vector3 | null = null; private acosta = 0; private vigila = false; private calma = 0; private capOn = 0;
  /** El que passa, perquè la pàgina ho ensenyi: `cantonada` (cap on tira), `vista`, `sent`, i cada fet del camí. */
  constructor(private mon: RAPIER.World, private avisa: (q: 'cantonada' | 'vista' | 'gira' | Fet, on: THREE.Vector3, dir: THREE.Vector3) => void = () => {}) {}
  get dir(): THREE.Vector3 { return new THREE.Vector3(Math.sin(this.capOn), 0, Math.cos(this.capOn)); }
  /** Cap on té la cara (`dir` és cap on tira). */
  get dirCara(): THREE.Vector3 { return new THREE.Vector3(Math.sin(this.rumb), 0, Math.cos(this.rumb)); }
  /** Quanta llum fa el fanalet: l'abaixa abans de girar-se. */
  get fanalet(): number { return this.estat === 'avisa' ? 0.25 : this.estat === 'ninxol' ? 0 : 1; }
  get mirant(): boolean { return this.estat === 'mira'; }
  /** Si ara camina: també quan va cap al ninxol o cap a la finestra. */
  get camina(): boolean { return this.estat === 'camina' || this.estat === 'afany' || this.anant; }
  private anant = false;
  private posa(e: Estat): void { this.estat = e; this.t = 0; this.anant = false; }
  /** Hi va caminant, de cara, com a molt a `meta` m/s. Cert quan ja hi és. */
  private vaA(on: THREE.Vector3, meta: number, dt: number): boolean {
    const v = on.clone().sub(this.pos).setY(0), l = v.length(); this.anant = l > 0.03; if (!this.anant) { this.vel = 0; return true; }
    this.vel = Math.min(meta, this.vel + ARRENCA * dt); this.pos.addScaledVector(v.divideScalar(l), Math.min(l, this.vel * dt)); this.gira(Math.atan2(v.x, v.z), dt, 10); return false;
  }
  private gira(cap: number, dt: number, k = 7): void { const d = cap - this.rumb; this.rumb += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * k)); }
  /** L'han vista: s'afanya, i si pot, canvia de camí. */
  private fuig(): void {
    this.vegades++; this.vista = 0; this.calma = 6; this.vigila = false; this.afanyT = 4.2; this.avisa('vista', this.pos, this.dir);
    const seg = this.cami[this.i], v = VOLTES.find((k) => { const n = this.cami.findIndex((x) => x.p.equals(CAMI[k.de].p)); return n >= this.i && n - this.i <= 1; });
    if (v) { const n = this.cami.findIndex((x) => x.p.equals(CAMI[v.de].p)), m = this.cami.findIndex((x) => x.p.equals(CAMI[v.a].p)); if (m > n) this.cami.splice(n + 1, m - n - 1, ...v.per.map((x) => ({ ...x }))); }
    if (seg?.fet === 'mira') seg.fet = undefined; this.posa('afany');
  }
  /** El que es desa: per on va i les voltes que ha fet. Només val la pena mentre camina o s'espera. */
  get foto(): FotoDona { return { i: this.i, vegades: this.vegades, girs: this.girs, pos: [this.pos.x, this.pos.z], cami: this.cami.map((k) => [k.p.x, k.p.z, k.fet ?? null]) }; }
  posaFoto(f: FotoDona): void {
    this.cami.splice(0, this.cami.length, ...f.cami.map(([x, z, fet]) => ({ p: new THREE.Vector3(x, 0, z), fet: fet ?? undefined }))); this.i = f.i; this.vegades = f.vegades; this.girs = f.girs; this.pos.set(f.pos[0], 0, f.pos[1]); this.torna = Math.abs(this.pos.x - BOCA.x) < 0.3 && this.pos.z < BOCA.z - 0.1 && this.pos.z > NINXOL.z - 0.5 ? BOCA.clone() : null;
    const k = this.cami[this.i]; if (k) this.capOn = this.rumb = Math.atan2(k.p.x - this.pos.x, k.p.z - this.pos.z); else this.estat = 'fi';
  }
  /** La ronda ja ha passat: surt del ninxol. */
  surt(): void { if (this.estat === 'ninxol') { this.torna = BOCA.clone(); this.posa('camina'); } }
  pas(dt: number, s: Seguidor): void {
    if (this.estat === 'fi') return; this.t += dt; this.calma -= dt; const d = pla(this.pos, s.pos), ull = this.pos.clone().setY(1.5);
    // corre cap a ella? (el que s'hi acosta per segon; córrer a amagar-se no compta)
    const dx = this.abans ? s.pos.x - this.abans.x : 0, dz = this.abans ? s.pos.z - this.abans.z : 0, ap = dt > 0 && Math.hypot(dx, dz) < 1 ? (dx * (this.pos.x - s.pos.x) + dz * (this.pos.z - s.pos.z)) / (Math.max(d, 0.01) * dt) : 0; this.acosta += (ap - this.acosta) * (1 - Math.exp(-dt * 8)); this.abans = s.pos.clone();
    const empaitada = s.vel > 2.4 && this.acosta > 2, quieta = this.estat === 'avisa' || this.estat === 'mira' || this.estat === 'got' && this.t > 2.8;
    if (empaitada && d < EMPAITA && (quieta || this.estat === 'camina' || this.estat === 'espera') && veuCap(this.mon, ull, this.rumb, s.cap, ABAST, -1)) { this.fuig(); return; }
    // si et veu (o si li vas a sobre)
    if (this.estat !== 'ninxol' && this.estat !== 'afany' && this.calma <= 0) {
      const veu = veuCap(this.mon, ull, this.rumb, s.cap, ABAST); this.vista = veu ? this.vista + dt : Math.max(0, this.vista - dt * 2); if (this.vista > 0.4) { this.fuig(); return; }
      if ((this.estat === 'camina' || this.estat === 'espera') && (d < A_TOCAR || s.vel > 2.4 && d < 8.5)) { this.girs++; this.avisa('gira', this.pos, this.dir); this.posa('avisa'); this.t = AVISA - 0.35; return; }
    }
    switch (this.estat) {
      case 'avisa': if (this.t > AVISA) this.posa('mira'); return;
      case 'mira': this.gira(this.t < (this.vigila ? VIGILA : MIRA) - 0.5 ? this.capOn + Math.PI : this.capOn, dt); if (this.t > (this.vigila ? VIGILA : MIRA)) { this.vigila = false; this.posa('camina'); } return;
      case 'got': if (this.vaA(AMPIT, PAS, dt)) this.gira(-Math.PI / 2, dt); if (this.t > GOT) this.posa('camina'); return;
      case 'ninxol': if (this.vaA(NINXOL, AFANY, dt)) this.gira(0, dt); return;      // (1892) hi va de pressa i, a dins, es gira: abans hi lliscava d'esquena
      case 'espera': if (d < LLUNY - 5) this.posa('camina'); return;
    }
    const k = this.torna ? { p: this.torna } as Punt : this.cami[this.i], v = k.p.clone().sub(this.pos).setY(0), l = v.length(), meta = this.estat === 'afany' ? Math.min(FUIG, Math.max(AFANY, 4.2 + (AVANTATGE - d) * 0.25)) : PAS, vel = this.vel = Math.min(meta, this.vel + ARRENCA * dt); if (this.estat === 'afany' && (this.afanyT -= dt) <= 0 && !(s.vel > 2.4 && d < AVANTATGE + 3)) { this.vigila = true; this.posa('mira'); return; }
    if (l > vel * dt) { this.capOn = Math.atan2(v.x, v.z); this.pos.addScaledVector(v.divideScalar(l), vel * dt); this.gira(this.capOn, dt); return; }
    this.pos.copy(k.p); if (this.torna) { this.torna = null; return; } this.i++; const seg = this.cami[this.i], abans = this.capOn; if (seg) { this.capOn = Math.atan2(seg.p.x - k.p.x, seg.p.z - k.p.z); if (Math.abs(Math.sin(this.capOn - abans)) > 0.5) this.avisa('cantonada', this.pos.clone(), this.dir); }
    if (k.fet === 'got' && this.estat === 'afany' && s.vel > 2.4) return;      // si l'empaiten, no s'atura a deixar el got
    if (k.fet) { this.avisa(k.fet, this.pos.clone(), this.dir); if (k.fet === 'mira') { if (this.estat !== 'afany') { this.girs++; this.posa('avisa'); } } else if (k.fet === 'got') this.posa('got'); else if (k.fet === 'ronda') this.posa('ninxol'); else if (k.fet === 'fi') this.posa('fi'); return; }
    if (d > LLUNY && this.estat === 'camina') this.posa('espera');
  }
}
