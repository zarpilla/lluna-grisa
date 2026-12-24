/**
 * La part 5, el vol (guió: _esbossos/lluna-grisa/guio-hangar.md, acte 4), en caixes grises: la prova de vol amb la Guarda 3, de Cabal fins al raig.
 * La Vet pilota (vol.ts) i l'Iri fa anar la mànega (E). Pel congost i per sobre de la presa fins a la boia; beure i agafar «La Puntual»; dur-la
 * penjada fins a la teulada de l'escola sense que el focus la vegi, i amunt, arran del raig.
 *   ?inici=negada-vol          des de Cabal, pel congost sencer (1637)
 *   &tros=vall                 el congost ja fet, a la sortida          &tros=porta | raig          amb la barca ja penjada, o ja deixada
 *   &tros=epileg               el pla de després dels crèdits (epileg/main.ts): la barca a la teulada, el raig, i «Fi»
 * L'escena (la boia, el focus, la teulada, el llac a dalt) és la de la part 3 (negada.ts, pas 'vol'). main.ts la crea i li passa cada fotograma.
 */
import * as THREE from 'three/webgpu';
import type { Barca } from './barca';
import type { Guio } from './guio';
import type { Lloc } from './lloc';
import type { So } from './so';
import { T, type Veus, type Linia } from './veus';
import { passaA, taulaTemps } from './part';
import { type Balisa, type ProvaVol } from './vol';
import { Manega } from './manega';
import { ACOBLA, BARCA_BOIA, BOIA, CON_F, DOC, DOC_DIR, ESCOMBRA, FOCUS, GIR_BARCA_BOIA, NIVELL_P3 as N, TEULADA, surtManega } from './negada';
import { ES, GIR_ESCOLA, aEscola } from './escola';
import { POBLE } from './mides';
import { aPresa } from './zones';
import { RUTA_CONGOST } from './congost';
import { desaTemps, desaVol, posaZona } from './desa';
import { Credits } from './credits';
import { despres } from './temps';
import { alliberaRatoli } from './pausa';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));
/** El peu del raig de la Draga (lloc.ts), i on queda la barca a la teulada: al costat de la xemeneia, al llarg del terrat. */
// (la pose «cavallets» té el buc 0,4 m enlaire, a l'alçada dels cavallets: aquí reposa a la teulada; 1519)
const RAIG = V(-338, 0, -265), LLIT = aEscola(1.2, 4.2, 0).setY(TEULADA.y - 0.38), GIR_LLIT = GIR_ESCOLA + Math.PI / 2;
/** Quant penja la quilla per sota del centre de la guarda, i quant més amunt ha d'anar perquè no toqui res. */
const PENJA = 8, SOBRA = 3.5;
const plana = (p: THREE.Vector3) => ({ x: p.x, z: p.z });
/** La sortida, i la ruta: les que tenen `atura` no passen soles, s'hi ha de fer una cosa. */
/** (1568) La balisa de la riba: fora del tros que escombra el focus (l'eix presa–escola ± ESCOMBRA, més el con), prou lluny que d'allà al poble
 *  ja no s'hi entri: anant per les balises, el focus no l'enxampa. VORA_COSTAT: la banda de la boia (la riba nord, la del camí). */
const VORA_COSTAT = 1, EIX_F = Math.atan2(ES.centre.x - FOCUS.x, ES.centre.z - FOCUS.z), VORA_A = EIX_F + VORA_COSTAT * (ESCOMBRA + CON_F + 0.3);
export const VORA = V(FOCUS.x + Math.sin(VORA_A) * 225, 0, FOCUS.z + Math.cos(VORA_A) * 225);
export const INICI_VOLTA: [number, number, number] = [372, -412, 2.59];
const NC = RUTA_CONGOST.length;
export const RUTA_VOLTA: Balisa[] = [
  ...RUTA_CONGOST,
  { x: 318, z: -330, alt: 20 }, { ...plana(aPresa(4, 0, 0)), alt: 38 }, { ...plana(BOIA), alt: 9, atura: true }, { ...plana(VORA), alt: 14 },
  { x: POBLE.x + 14, z: POBLE.z + 2, alt: 16 }, { ...plana(TEULADA), alt: 0, y: TEULADA.y + 11, atura: true },
  { x: RAIG.x + 95, z: RAIG.z + 60, alt: 22 }, { x: RAIG.x + 42, z: RAIG.z + 22, alt: 55 }, { x: RAIG.x + 30, z: RAIG.z - 28, alt: 98 },
];
const B = { vall: NC, boia: NC + 2, vora: NC + 3, placa: NC + 4, escola: NC + 5, raig: NC + 6 };
/** Quant la fa tornar enrere el focus, des del segon cop (m). */
const ENRERE = 40;
type Fase = 'va' | 'beu' | 'agafa' | 'porta' | 'deixa' | 'raig' | 'fi';

export class Volta {
  fase: Fase = 'va';
  /** Quantes vegades l'ha enxampada el focus. */
  enxampades = 0;
  /** El pla final, després de l'epíleg: sense guarda, la càmera quieta a la teulada. */
  private epileg = false;
  /** (1572) Els crèdits, per sobre del pla final de l'epíleg. */
  readonly credits = new Credits();
  private t = 0; private fiCredits: number | undefined; private vist = new Set<string>(); private alFocus = 0; private enrere = false; private lliureT = 0; private pistaFi = 0; private fiT = -1;
  /** El balanceig de la barca penjada, i la velocitat de la guarda d'abans. */
  private o = V(0, 0, 0); private ov = V(0, 0, 0); private abans = V(0, 0, 0); private barcaP = BARCA_BOIA.clone(); private barcaR = GIR_BARCA_BOIA;
  private mou: { de: THREE.Vector3; r0: number; t: number } | null = null;
  /** La mànega: on és lligada, des de quan (0–1), i on era el cap, des de la guarda, quan ha canviat. */
  private manega = new Manega(0.13); private lligada: 'boia' | 'barca' | null = null; private canvi = 1; private capDe = V(0, -2.6, 0); private cap = V(0, 0, 0);

  /** De l'acoblament de la mànega a la borda: quatre cordes, que la mànega sola no aguantaria la barca pel mig. On es lliguen, al model de la barca. */
  private cordes: THREE.Mesh[] = []; private static readonly NUSOS = [V(0.68, 1.09, 1.15), V(-0.68, 1.09, 1.15), V(0.68, 1.09, -1.15), V(-0.68, 1.09, -1.15)]; private static readonly GANXO = V(0, 2.9, 0);

  constructor(escena: THREE.Object3D, private g: Guio, private vol: ProvaVol, private barca: Barca, private l: Lloc, private veus: Veus, private so: So, tros: string | null, private desa = false) {
    escena.add(this.manega.grup);
    { const m = new THREE.MeshStandardNodeMaterial({ color: '#a08a5c', roughness: 0.95 }); for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 7), m); c.castShadow = true; c.visible = false; escena.add(c); this.cordes.push(c); } } barca.posa('aigua', BARCA_BOIA.clone(), GIR_BARCA_BOIA);
    // la Llavor, enfonsada a la plaça, amb la cua amunt
    const nau = l.nau.obj; nau.visible = true; nau.parent!.updateWorldMatrix(true, false); nau.position.copy(nau.parent!.worldToLocal(V(POBLE.x + 14, N - 2.1, POBLE.z + 2))); nau.rotation.x += 0.45;
    const G = vol.guarda;
    if (tros === 'vall') vol.salta(B.vall);
    else if (tros === 'porta') { vol.salta(B.vora); this.fase = 'porta'; G.sobra = SOBRA; this.lliureT = 6; G.pos.copy(BOIA).setY(N + 14); this.barcaP.copy(G.pos).setY(G.pos.y - PENJA); }
    else if (tros === 'raig') { vol.salta(B.raig); this.fase = 'raig'; G.pos.copy(TEULADA).setY(TEULADA.y + 14); this.barcaP.copy(LLIT); this.barcaR = GIR_LLIT; void this.descarrega(); }
    else if (tros === 'epileg') {
      this.epileg = true; vol.salta(RUTA_VOLTA.length); vol.amagaAjuda(); this.fase = 'fi'; this.fiT = 0; G.pos.copy(TEULADA).setY(TEULADA.y + 60); G.fixa = G.pos.clone(); G.grup.visible = false;
      this.barcaP.copy(LLIT); this.barcaR = GIR_LLIT; l.raigForca.value = 1.25; for (const id of ['vol', 'volMarca', 'volAvis', 'accio']) document.getElementById(id)?.classList.remove('hi');
    }
    else void espera(1.5).then(() => veus.diu('vo-g1', 'vo-v1'));
  }

  // ---- El que fa l'Iri (E) ----
  private aprop(p: THREE.Vector3, r: number): boolean { const G = this.vol.guarda; return Math.hypot(G.pos.x - p.x, G.pos.z - p.z) < r && G.pos.y - p.y < 26 && G.vel.length() < 12; }
  /** L'acció d'ara (el text de l'acció), o null. */
  get accio(): keyof typeof T.accions | null {
    if (this.fase === 'va' && this.vol.seguent === B.boia && this.aprop(BOIA, 12)) return 'voManega';
    if (this.fase === 'agafa') return 'voBarca';
    if (this.fase === 'porta' && this.vol.seguent === B.escola && this.aprop(TEULADA, 9)) return 'voDeixa';
    return null;
  }
  toca(): boolean {
    const a = this.accio; if (!a) return false;
    if (a === 'voManega') void this.beu(); else if (a === 'voBarca') this.agafa(); else void this.deixa();
    return true;
  }
  private async beu() {
    this.fase = 'beu'; this.vol.guarda.fixa = DOC.clone(); this.so.cop(300, 0.3, 0.4); await this.g.p3!.avis('n-k-recollida'); this.so.to(60, 75, 4, 0.2);
    await this.veus.diu('vo-b1', 'vo-b2', 'vo-b3', 'vo-b4'); this.fase = 'agafa';
  }
  private agafa() {
    this.fase = 'porta'; this.vol.avanca(); this.so.cop(220, 0.4, 0.5); const G = this.vol.guarda; G.fixa = null; G.sobra = SOBRA; this.lliureT = this.t + 9;
    this.mou = { de: this.barca.pos.clone(), r0: this.barcaR, t: -0.3 }; void this.veus.diu('vo-b5', 'vo-f0'); if (this.desa) desaVol('porta');
  }
  private async deixa() {
    this.fase = 'deixa'; const G = this.vol.guarda; G.fixa = LLIT.clone().setY(G.pos.y); this.mou = { de: this.barcaP.clone(), r0: this.barcaR, t: 0 };
    while (this.mou) await espera(0.05); this.so.cop(180, 0.4, 0.5); this.vol.salta(B.raig); await this.veus.diu('vo-t1', 'vo-t2', 'vo-t3'); G.fixa = null; G.sobra = 0; this.fase = 'raig'; void this.descarrega(); if (this.desa) desaVol('raig');
  }
  private async descarrega() { this.l.raigForca.value = 1.25; await this.g.p3!.avis('vo-r1'); }

  // ---- Les pistes (Q): el text i prou, sense el gravat ----
  demanaPista(): void { this.pistaFi = this.t < this.pistaFi ? 0 : this.t + 7; }
  private get pista(): keyof typeof T.pistes {
    if (this.fase === 'va') return this.vol.seguent < B.boia ? 'vo-congost' : 'vo-boia';
    if (this.fase === 'beu' || this.fase === 'agafa') return 'vo-barca';
    return this.fase === 'porta' || this.fase === 'deixa' ? (this.vol.seguent === B.vora ? 'vo-vora' : this.vol.seguent === B.placa ? (this.enxampades >= 2 ? 'vo-focus2' : 'vo-focus') : 'vo-teulada') : 'vo-raig';
  }

  /** Quant pot córrer: amb la barca penjada, a poc a poc. */
  get lenta(): boolean { return this.fase === 'porta'; }
  /** La càmera del final (s'atura i mira com se'n va), o null. */
  camera(c: THREE.PerspectiveCamera): void {
    if (this.epileg) { const d = LLIT.clone().sub(RAIG).setY(0).normalize(); c.position.copy(LLIT).addScaledVector(d, 9).add(V(0, 3.2, 0)); c.lookAt(LLIT.clone().add(V(0, 1.6, 0))); return; }
    if (this.fase === 'fi') c.lookAt(this.vol.guarda.pos);
    // deixar La Puntual: de costat i una mica alt, la teulada, la barca que baixa i la guarda a sobre (1520)
    if (this.fase === 'deixa') { const d = LLIT.clone().sub(RAIG).setY(0).normalize(); c.position.copy(LLIT).addScaledVector(d, 13).add(V(0, 5, 0)); c.lookAt(LLIT.clone().add(V(0, 3, 0))); }
  }

  /** Cada fotograma, després de moure la guarda. */
  pas(dt: number): void {
    this.t += dt; const G = this.vol.guarda;
    if (this.fase === 'va' && this.vol.seguent >= B.vall && !this.vist.has('vall')) { this.vist.add('vall'); if (this.desa) desaVol('vall'); }
    if (this.fase === 'porta' && this.vol.seguent > B.placa && !this.vist.has('placa')) { this.vist.add('placa'); void this.veus.diu('ci-k-nau', 'vo-p1'); }
    // el focus va i ve sobre el mig del llac: per la vora no hi arriba mai, i recte sempre l’enxampa un cop o dos (48 fases calculades); si la troba amb la barca, la guarda s’atura fins que passa.
    // El primer cop, només s'atura (i la Vet avisa); des del segon, la Kessel la fa tornar 40 m enrere, cap a la boia: anar pel mig ja no surt a compte (1524)
    const veu = this.g.p3!.escombraVol(dt, this.fase === 'porta' ? this.barcaP : null) && (this.vol.seguent === B.vora || this.vol.seguent === B.placa) && this.t > this.lliureT && Math.hypot(this.barcaP.x - POBLE.x, this.barcaP.z - POBLE.z) > 110;      // (entre les teulades ja no l'enxampa)
    if (veu && !this.alFocus) this.so.to(880, 660, 0.3, 0.2); this.alFocus = veu ? this.alFocus + dt : 0;
    if (this.alFocus > 0.8 && this.fase === 'porta' && !this.enrere) {
      this.alFocus = 0; this.enxampades++; const primer = this.enxampades === 1, p = G.pos.clone(); G.fixa = p; this.lliureT = this.t + (primer ? 10 : 18);
      const linies: Linia[] = primer ? ['vo-f1', 'vo-f2', 'vo-f4'] : ['vo-f3']; void this.g.p3!.avis(...linies);
      void espera(primer ? 3 : 2).then(async () => {
        if (this.fase !== 'porta' || G.fixa !== p) return;
        if (primer) { G.fixa = null; return; }
        // (1568) des del segon cop: torna a la balisa de la riba, i la pista diu per on (sense haver de prémer Q)
        if (this.vol.seguent === B.placa) this.vol.salta(B.vora); this.pistaFi = this.t + 9;
        // enrere: la guarda hi va sola, a poc a poc (la barca balla), i després torna a ser de la Vet
        const d = V(BOIA.x - p.x, 0, BOIA.z - p.z), l = d.length(), cap = p.clone().addScaledVector(d.divideScalar(Math.max(l, 1e-3)), Math.min(ENRERE, Math.max(0, l - 15)));
        this.enrere = true; G.fixa = cap; G.lenta = 0.35; await espera(6.5); this.enrere = false; G.lenta = 1.6;
        if (this.fase === 'porta' && G.fixa === cap) { G.fixa = null; void this.veus.comenta('vo-f5'); }
      });
    }
    this.pintaBarca(dt);
    // el final: amunt, i la càmera es queda a baix
    if (this.vol.acabada && this.fase === 'raig') { this.fase = 'fi'; this.fiT = 0; for (const id of ['vol', 'volMarca', 'volAvis', 'accio']) document.getElementById(id)?.classList.remove('hi'); G.fixa = G.pos.clone().setY(G.pos.y + 420); G.lenta = 0.35; void this.veus.diu('vo-r2'); }
    if (this.fiT >= 0 && this.epileg) {
      // l'epíleg: el pla, i al cap d'uns segons els crèdits per sobre; quan «Gràcies per jugar» és al mig, encara una estona, i «Fi»
      this.fiT += dt; if (this.fiT > 5 && !this.credits.comencat) this.credits.comenca(); this.credits.pas();
      if (this.credits.acabat) { this.fiCredits ??= this.fiT; if (this.fiT > this.fiCredits + 5) this.g.negre = true; if (this.fiT > this.fiCredits + 6.5) { this.fiT = -Infinity; this.credits.treu(); this.mostraFi(); } }
    } else if (this.fiT >= 0) { this.fiT += dt; if (this.fiT > 7) this.g.negre = true; if (this.fiT > 8.5) { this.fiT = -Infinity; this.mostraFi(); } }
    const e = document.getElementById('pista')!; if (this.t < this.pistaFi) e.textContent = T.pistes[this.pista]; e.classList.toggle('hi', this.t < this.pistaFi);
  }

  private pintaBarca(dt: number) {
    const G = this.vol.guarda, M = THREE.MathUtils, penjada = this.fase === 'porta' || this.fase === 'deixa' && !!this.mou;
    // un pèndol: l'estira cap avall el pes, i enrere, l'acceleració de la guarda
    const ac = G.vel.clone().sub(this.abans).divideScalar(Math.max(dt, 1e-3)).setY(0).clampLength(0, 9); this.abans.copy(G.vel);
    if (this.fase === 'porta') { this.ov.addScaledVector(this.o, -2.2 * dt).addScaledVector(ac, -0.8 * dt).multiplyScalar(Math.exp(-dt * 0.55)); this.o.addScaledVector(this.ov, dt).clampLength(0, 2.6); }
    const sota = G.pos.clone().add(this.o).setY(G.pos.y - PENJA + this.o.lengthSq() * 0.1);
    let recta = 1;          // quant penja recta sota la guarda (mentre s'aixeca, encara no)
    // amarrada a la boia: sura (i mentre la mànega hi arriba, també)
    if (this.fase === 'va' || this.fase === 'beu' || this.fase === 'agafa' || this.fase === 'porta' && this.mou && this.mou.t < 0) {
      this.barca.pas(dt, null, 0); if (this.mou) { this.mou.t += dt / 3.4; this.mou.de.copy(this.barca.pos); }
    } else {
      if (this.mou) {
        const agafa = this.fase !== 'deixa'; this.mou.t = Math.min(1, this.mou.t + dt / (agafa ? 3.4 : 2.6)); const k = M.smootherstep(this.mou.t, 0, 1), cap = agafa ? sota : LLIT, r = agafa ? G.rumb : GIR_LLIT;
        this.barcaP.copy(this.mou.de).lerp(cap, k); this.barcaR = this.mou.r0 + Math.atan2(Math.sin(r - this.mou.r0), Math.cos(r - this.mou.r0)) * k;
        // agafant-la: primer surt de l'aigua recta amunt, i després, per sobre de la boia, va a sota de la guarda
        if (agafa) { const lloc = M.smootherstep(this.mou.t, 0.3, 1), y = M.smootherstep(this.mou.t, 0, 0.6); this.barcaP.set(M.lerp(this.mou.de.x, cap.x, lloc), M.lerp(this.mou.de.y, Math.max(cap.y, this.mou.de.y), y) + Math.sin(Math.PI * k) * 2, M.lerp(this.mou.de.z, cap.z, lloc)); recta = lloc; }
        if (this.mou.t >= 1) this.mou = null;
      } else if (this.fase === 'porta') { this.barcaP.copy(sota); this.barcaR += Math.atan2(Math.sin(G.rumb - this.barcaR), Math.cos(G.rumb - this.barcaR)) * (1 - Math.exp(-dt * 1.2)); }
      this.barca.posa('cavallets', this.barcaP, this.barcaR);
      if (this.fase === 'porta') { const u = Y.clone().lerp(G.pos.clone().sub(this.barcaP).normalize(), recta * recta).normalize(); this.barca.grup.quaternion.setFromUnitVectors(Y, u).multiply(new THREE.Quaternion().setFromAxisAngle(Y, this.barcaR)); }
    }
    // la mànega: a la boia, a la barca, o recollida; quan canvia, el cap hi va des d'on era
    const on = penjada ? 'barca' : this.fase === 'beu' || this.fase === 'agafa' ? 'boia' : null, panxa = G.pos.clone().setY(G.pos.y - 2.5);
    if (on !== this.lligada) { this.capDe.copy(this.lligada ? this.cap : panxa).sub(G.pos); this.lligada = on; this.canvi = 0; }
    this.canvi = Math.min(1, this.canvi + dt / 1.1); const u = M.smootherstep(this.canvi, 0, 1); if (on !== 'barca') for (const c of this.cordes) c.visible = false; if (!on && this.canvi >= 1) { this.manega.amaga(); return; }
    this.barca.grup.updateMatrixWorld(true); const cap = on === 'barca' ? Volta.GANXO.clone().applyMatrix4(this.barca.grup.matrixWorld) : on === 'boia' ? ACOBLA : panxa;
    // (surt del costat de la boia quan beu, i de la panxa quan porta la barca)
    const deBoia = on === 'boia' ? 1 : on === 'barca' ? 1 - u : 0, a = panxa.lerp(surtManega(G.pos), deBoia); this.cap.copy(this.capDe).add(G.pos).lerp(cap, u);
    if (on === 'barca') this.cordes.forEach((c, i) => { const q = Volta.NUSOS[i].clone().applyMatrix4(this.barca.grup.matrixWorld), d = this.cap.clone().sub(q); c.visible = u > 0.8; c.position.copy(q).addScaledVector(d, 0.5); c.scale.y = d.length(); c.quaternion.setFromUnitVectors(Y, d.normalize()); });
    const l = a.distanceTo(this.cap), ta = DOC_DIR.clone().multiplyScalar(-0.9 * deBoia).setY(-0.5 - 0.3 * l * (1 - deBoia)), arriba = on === 'barca' ? V(0, 1, 0).applyQuaternion(this.barca.grup.quaternion).multiplyScalar(0.3 * l * u + 0.3) : V(0, 1.1 * u + 0.1, 0);
    this.manega.posa(dt, a, ta, this.cap, arriba, on === 'barca' && !this.mou ? 0.5 : 1);
  }

  /** El final del vol: sense cartell (2026-12-24), es desa el temps i es passa sol a l'epíleg. I després dels crèdits de l'epíleg, «Fi» i la taula de
   *  temps de tot el joc (part.ts, taulaTemps). */
  private mostraFi() {
    alliberaRatoli(); const e = document.getElementById('fi')!;
    if (this.epileg) { e.innerHTML = `<h1>${T.vol.fiEpileg}</h1>${taulaTemps()}<button onclick="location.reload()">${T.ui.torna}</button>`; e.classList.add('hi'); return; }
    if (this.desa) { desaTemps('vol', { vol: this.t }); desaVol(''); posaZona('epileg'); passaA('epileg', location.pathname); } else passaA('epileg', location.pathname + '?inici=epileg');
  }

}
