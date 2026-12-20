/**
 * El que passa a la prova: què es pot tocar, en quin estat és cada cosa i les converses amb la Vet. El pla és a
 * _esbossos/tebia/pla-gris.md («La prova de 10 minuts»).
 *
 * El trencaclosques de la casa: la vàlvula bona és a la bomba de la cuina i té pressió. Cal tancar la clau de pas (a l'armari de
 * sota l'escala, seguint el tub blau) i obrir l'aixeta de la pica perquè es buidi. Les altres dues vàlvules no serveixen.
 */
import * as THREE from 'three/webgpu';
import type { Atmosfera } from '../atmosfera';
import type { Bruna } from '../bruna';
import { ESCALA } from './escala';
import { NAU, POBLE } from './mides';
import type { Lloc, Zona } from './lloc';
import type { So } from './so';
import { T, type Linia, type Tria, type Veus } from './veus';

export interface Accio { id: string; nom: keyof typeof T.accions; on: THREE.Vector3; abast: number; zona: Zona; si: () => boolean; fes: () => void }
export type Tram = keyof typeof T.ui.trams;
export const AIRE = { inici: 0.85, final: 0.4 };
const espera = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));

export class Guio {
  readonly accions: Accio[] = [];
  readonly sobre = new Set<keyof typeof T.coses>();
  readonly vist = new Set<string>();
  /** Si la Vet sent i es fa sentir. */
  radio = false;
  motor = 0;
  pressio = 1; pas = true; aixeta = false;
  trams: Partial<Record<Tram, number>> = {};
  acabat = false;
  /** Quan és cert, la càmera mira la presa (el final). */
  finalT = -1;
  private fase: 'nau' | 'conversa' | 'treu' | 'poble' | 'tornada' | 'munta' | 'engega' | 'final' = 'nau';
  private t = 0; private tTram = 0; private gotaT = 0; private gotaY = 0; private xop = 0; private reobre = 0; private provaSegona = false;
  private converses = 0; private aigua0 = 0;

  constructor(private l: Lloc, private veus: Veus, private so: So, private atm: Atmosfera, private bruna: Bruna, inici: string | null) {
    this.aigua0 = atm.aigua.value as number;
    this.feAccions();
    this.pintaSobre();
    if (inici && ['poble', 'casa', 'cuina', 'entrada', 'escola', 'hort', 'presa', 'final'].includes(inici)) { this.fase = 'poble'; this.sobre.add('vella'); this.pintaSobre(); }
    else if (inici === 'tornada') { this.fase = 'poble'; this.sobre.add('vella'); this.agafaBona(true); }
    else void this.obertura();
  }
  get onEs(): string { return this.fase; }

  private async obertura() { await espera(2.5); await this.veus.diu('i-desperta'); await espera(1.2); await this.veus.diu('i-crida'); }
  private acabaTram(n: Tram) { if (this.trams[n] === undefined) { this.trams[n] = this.t - this.tTram; this.tTram = this.t; } }
  private veu(id: string, ...l: Linia[]) { const nou = !this.vist.has(id); this.vist.add(id); void this.veus.comenta(...l); if (nou && this.fase === 'conversa') this.veus.retira(); }

  private feAccions() {
    const { nau, poble, casa } = this.l, N = 2.2;
    const a = (id: string, nom: Accio['nom'], on: THREE.Vector3, zona: Zona, si: () => boolean, fes: () => void, abast = 1.7) => this.accions.push({ id, nom, on, zona, si, fes, abast });
    const alaNau = () => this.fase === 'nau' || this.fase === 'conversa';
    a('engega', 'engega', nau.engega, 'fora', () => alaNau() || this.fase === 'engega', () => {
      if (this.fase === 'engega') { void this.final(); return; }
      this.so.to(60, 190, 1.2, 0.2); this.veu('gira', 'i-engega');
    }, N);
    a('motor', 'motor', nau.motor, 'fora', alaNau, () => this.veu('cremat', 'i-motor'), N);
    a('agulla', 'agulla', nau.agulla, 'fora', alaNau, () => this.veu('agulla', 'i-agulla'), N);
    a('diposit', 'diposit', nau.diposit, 'fora', alaNau, () => { this.so.to(150, 120, 0.5, 0.3); this.veu('diposit', 'i-diposit'); }, N + 0.3);
    a('treu', 'treu', nau.agulla, 'fora', () => this.fase === 'treu', () => void this.trauVella(), N);
    a('munta', 'munta', nau.agulla, 'fora', () => this.fase === 'munta', () => void this.munta(), N);

    a('plats', 'plats', poble.plats, 'fora', () => true, () => this.veu('plats', 'i-plats'), 2);
    a('botiga', 'botiga', poble.botiga, 'fora', () => true, () => this.veu('botiga', 'i-botiga'), 2);
    a('escola', 'escola', poble.escola, 'fora', () => true, () => this.veu('escola', 'i-escola'), 2);
    a('tauler', 'tauler', poble.tauler, 'fora', () => true, () => this.veu('tauler', 'i-tauler'), 2);
    a('gota', 'gota', poble.aixeta, 'fora', () => !this.sobre.has('bona'), () => this.veu('gota', 'i-gota'), 2);

    const p = casa.portaCasa.mesh.position.clone().add(new THREE.Vector3(0.55, 0, 0));
    a('portaFora', 'portaFora', p.clone().add(new THREE.Vector3(0, 0, 0.9)), 'fora', () => !this.vist.has('portaOberta'), () => { this.so.cop(200, 0.15, 0.4); this.veu('porta', 'i-porta', 'i-porta2'); }, 2.6);
    a('portaDins', 'portaDins', p, 'cuina', () => !this.vist.has('portaOberta'), () => {
      casa.portaCasa.mesh.rotation.y = -1.9; casa.portaCasa.solida(false); casa.pols.forEach((x) => x.posa(false)); casa.polsDins.posa(true);
      this.so.cop(300, 0.7, 0.4); this.veu('portaOberta', 'i-baldo');
    });
    // l'escala de mà: l'única manera de pujar al terrat
    const e = ESCALA, alTerrat = () => this.bruna.pos.y > e.dalt.y - 1;
    a('escalaPuja', 'puja', e.peu.clone().add(new THREE.Vector3(-0.3, 1.2, 0)), 'fora', () => !alTerrat() && this.bruna.estat === 'terra', () => this.bruna.puja(e, true), 1.6);
    a('escalaBaixa', 'baixa', e.dalt.clone().add(new THREE.Vector3(0.7, 0.6, 0)), 'fora', () => alTerrat() && this.bruna.estat === 'terra', () => this.bruna.puja(e, false), 1.5);
    const obreTrapa = () => { casa.trapa.mesh.rotation.z = -1.75; casa.trapa.solida(false); this.so.cop(160, 0.4, 0.5); };
    const trapa = casa.trapa.mesh.position.clone().add(new THREE.Vector3(-0.75, 0, 0));
    a('trapa', 'trapa', trapa, 'fora', () => !this.vist.has('trapa'), () => { obreTrapa(); this.veu('trapa', 'i-trapa'); }, 2.6);
    a('trapaDins', 'trapa', trapa.clone().add(new THREE.Vector3(0, -1.2, 0.3)), 'taller', () => !this.vist.has('trapa'), () => { obreTrapa(); this.vist.add('trapa'); }, 1.9);      // des de l'escala

    a('llibreta', 'llibreta', casa.llibreta, 'cuina', () => true, () => this.veu('llibreta', 'i-llibreta'));
    a('cadira', 'cadira', casa.cadira, 'cuina', () => true, () => this.veu('cadira', 'i-cadira'), 1.1);
    a('bomba', 'bomba', casa.valvula.mesh.position, 'cuina', () => !this.vist.has('bomba'), () => this.veu('bomba', 'i-bomba'));
    a('bombaTreu', 'bombaTreu', casa.valvula.mesh.position, 'cuina', () => this.vist.has('bomba') && !this.sobre.has('bona'), () => this.afluixa());
    a('aixetaObre', 'aixetaObre', casa.aixeta.mesh.position, 'cuina', () => !this.aixeta, () => this.giraAixeta(true));
    a('aixetaTanca', 'aixetaTanca', casa.aixeta.mesh.position, 'cuina', () => this.aixeta, () => this.giraAixeta(false));
    a('capsa', 'capsa', casa.capsa.mesh.position, 'taller', () => true, () => this.veu('capsa', 'i-capsa'));
    a('ganxo', 'ganxo', casa.ganxo.mesh.position, 'taller', () => !this.vist.has('ganxo'), () => this.veu('ganxo', 'i-ganxo'));
    a('ganxoAgafa', 'ganxoAgafa', casa.ganxo.mesh.position, 'taller', () => this.vist.has('ganxo') && !this.sobre.has('seca'), () => { casa.ganxo.posa(false); this.sobre.add('seca'); this.pintaSobre(); this.veu('seca', 'i-ganxo-pren'); });
    a('armari', 'armari', casa.armari.mesh.position.clone().add(new THREE.Vector3(0, 0, 0.5)), 'taller', () => !this.vist.has('armari'), () => { casa.armari.mesh.rotation.y = -1.7; casa.clau.posa(true); this.so.cop(500, 0.12, 0.3); this.veu('armari', 'i-armari'); });
    a('clauTanca', 'clauTanca', casa.clau.mesh.position, 'taller', () => this.vist.has('armari') && this.pas, () => this.giraClau(false));
    a('clauObre', 'clauObre', casa.clau.mesh.position, 'taller', () => this.vist.has('armari') && !this.pas && !this.sobre.has('bona'), () => this.giraClau(true));
  }

  // ---- La casa ----
  private giraClau(obre: boolean) {
    this.pas = obre; this.so.cop(700, 0.4, 0.2);
    if (!obre) void this.veus.comenta(this.aixeta ? 'i-tanca-buida' : 'i-tanca');
  }
  private giraAixeta(obre: boolean) {
    this.aixeta = obre; this.l.casa.aixeta.mesh.rotation.y = obre ? 1.4 : 0; this.so.cop(1200, 0.1, 0.2);
    if (obre && this.pas) void this.veus.comenta('i-raja');
  }
  private afluixa() {
    if (this.pressio > 0.05) { this.xop = 1.1; this.so.cop(2600, 0.9, 0.5); void this.veus.comenta(this.vist.has('xop') ? 'i-pressio2' : 'i-pressio'); this.vist.add('xop'); return; }
    this.agafaBona(false);
  }
  private agafaBona(muda: boolean) {
    this.l.casa.valvula.posa(false); this.sobre.add('bona'); this.pintaSobre(); this.pressio = 0; this.pas = false; this.aixeta = false; this.l.poble.gota.visible = false;
    if (!muda) { this.acabaTram('casa'); void this.veus.diu('i-bona', 'i-bona2'); }
  }

  // ---- Les converses ----
  private async primera() {
    this.fase = 'conversa'; this.radio = true; this.converses++;
    if (this.converses === 1) await this.veus.diu('v-hola', 'i-hola', 'v-aterrat'); else await this.veus.diu('v-torna-hi');
    const dit = new Set<string>();
    while (!(this.vist.has('dit-gira') && this.vist.has('dit-goma'))) {
      const ops = (['gira', 'cremat', 'diposit', 'agulla'] as const).filter((o) => this.vist.has(o) && !dit.has(o) && !this.vist.has('dit-' + (o === 'cremat' ? 'goma' : o)));
      const r = await this.veus.tria(...ops, 'nose');
      if (!r) continue;                                             // ha mirat una cosa nova: torna a oferir les opcions
      if (r === 'nose') { await this.veus.diu('v-no-se'); this.radio = false; this.fase = 'nau'; this.reobre = this.t + 14; return; }
      dit.add(r);
      if (r === 'cremat') {
        await this.veus.diu('v-cremat');
        let q: Tria | null = null; while (!q) q = await this.veus.tria('goma', 'cable');
        if (q === 'goma') { this.vist.add('dit-goma'); await this.veus.diu('v-goma'); } else { this.vist.add('dit-goma'); await this.veus.diu('v-cable', 'i-cable', 'v-goma'); }
      } else { this.vist.add('dit-' + r); await this.veus.diu(({ gira: 'v-gira', diposit: 'v-diposit', agulla: 'v-agulla' } as const)[r as 'gira']); }
      if (!(this.vist.has('dit-gira') && this.vist.has('dit-goma'))) await this.veus.diu('v-que-mes');
    }
    await this.veus.diu('v-diagnosi'); this.fase = 'treu';
  }
  private async trauVella() {
    this.fase = 'poble'; this.sobre.add('vella'); this.pintaSobre(); this.so.cop(800, 0.2, 0.3);
    await this.veus.diu('i-treta', 'v-membrana', 'i-xiclet', 'v-busca', 'i-poble', 'v-poble');
    this.radio = false; this.acabaTram('nau');
    await this.veus.diu('i-tall'); await espera(1.5); await this.veus.diu('i-tall2');
  }
  private async segona() {
    this.fase = 'tornada'; this.radio = true; this.acabaTram('tornada');
    await this.veus.diu('v-segona');
    while (true) {
      const ops: Tria[] = []; if (this.sobre.has('seca')) ops.push('seca'); if (this.sobre.has('bona')) ops.push('bona');
      const r = await this.veus.tria(...ops); if (!r) continue;
      if (r === 'bona') break;
      await this.veus.diu('v-prem', 'i-cruix', 'v-galetes'); this.sobre.delete('seca'); this.pintaSobre();
      if (!this.sobre.has('bona')) { this.radio = false; this.fase = 'poble'; this.provaSegona = true; return; }
    }
    await this.veus.diu('i-cuina', 'v-gent', 'i-gent', 'v-serveixi'); this.fase = 'munta';
  }
  private async munta() {
    this.fase = 'final'; let r: Tria | null;
    do { r = await this.veus.tria('diposit-f', 'motor-f'); if (r === 'diposit-f') { this.so.cop(180, 0.5, 0.5); await this.veus.diu('i-enreres', 'v-reves', 'i-reves', 'v-cap-on'); } } while (r !== 'motor-f');
    this.sobre.clear(); this.pintaSobre(); this.so.cop(800, 0.2, 0.3);
    await this.veus.diu('v-engega'); this.fase = 'engega';
  }
  private async final() {
    this.fase = 'final'; this.so.to(60, 240, 2.2, 0.25); this.motor = 1;
    for (const m of this.l.nau.llums) m.visible = true;
    await this.veus.diu('i-encen', 'k-informa', 'k-gracies');
    this.finalT = 0;
    await this.veus.diu('i-cel', 'v-veus', 'i-vent'); while (this.finalT < 17) await espera(0.2);
    await this.veus.diu('i-aigua', 'v-porta', 'i-kessel'); this.radio = false; await espera(2.5);
    this.acabaTram('final'); this.acabat = true;
  }

  // ---- Cada fotograma ----
  pas_(dt: number, zona: Zona): void {
    this.t += dt; const b = this.bruna.pos, { casa, poble } = this.l;
    const aLaNau = Math.hypot(b.x - NAU.x, b.z - NAU.z) < 16;
    // la ràdio: la primera passada, quan ja ha mirat la nau (o al cap d'una estona); la segona, quan torna amb alguna cosa
    if (this.fase === 'nau' && aLaNau && this.t > this.reobre && (this.converses ? this.vist.size : this.vist.size >= 2 || this.t > 50)) void this.primera();
    if (this.fase === 'poble' && aLaNau && !this.radio && (this.sobre.has('bona') || (this.sobre.has('seca') && !this.provaSegona))) void this.segona();
    if (zona !== 'fora') this.acabaTram('cami');
    if (zona === 'fora' && this.sobre.has('bona') && !this.vist.has('parada') && this.fase === 'poble' && this.trams.casa !== undefined && Math.hypot(b.x - POBLE.x, b.z - POBLE.z) < 17) { this.vist.add('parada'); void this.veus.diu('i-parada', 'i-parada2'); }

    // l'aigua de la casa
    const abans = this.pressio;
    if (this.pas) this.pressio = Math.min(1, this.pressio + dt); else if (this.aixeta) this.pressio = Math.max(0, this.pressio - dt / 3.5);
    if (abans > 0 && this.pressio === 0 && !this.sobre.has('bona')) void this.veus.comenta('i-buida');
    casa.agulla.mesh.rotation.z = THREE.MathUtils.lerp(2.1, -1.5, this.pressio) + (this.pas ? Math.sin(this.t * 9) * 0.06 : 0);
    this.xop = Math.max(0, this.xop - dt);
    casa.raig.posa(this.aixeta && this.pressio > 0);
    const bat = this.pas ? Math.max(0, Math.sin(this.t * 7)) * 0.02 : 0;
    casa.valvula.mesh.scale.setScalar(1 + bat * 3);
    if (!this.pas) casa.clau.mesh.rotation.x = Math.min(2.4, casa.clau.mesh.rotation.x + dt * 3); else casa.clau.mesh.rotation.x = Math.max(0, casa.clau.mesh.rotation.x - dt * 3);

    // la gota de la plaça (s'atura quan s'atura la bomba)
    const g = poble.gota, viva = this.pas && !this.sobre.has('bona');
    this.gotaT += dt;
    if (this.gotaY > 0) { this.gotaY -= dt * (1.2 + (1 - this.gotaY) * 2.5); if (this.gotaY <= 0) { const d = g.position.distanceTo(b); this.so.gota(zona === 'fora' ? Math.max(0, 1 - d / 22) : 0); } }
    else if (this.gotaT > 1.8 && viva) { this.gotaT = 0; this.gotaY = 1; }
    g.visible = this.gotaY > 0; g.position.copy(poble.aixeta); g.position.y = poble.aixeta.y - (1 - this.gotaY) * 0.95;

    // el final: l'aire se'n va i l'aigua baixa
    if (this.finalT >= 0) { this.finalT += dt; const S = THREE.MathUtils.smoothstep, abans = this.aigua0; this.atm.posa(Math.min(this.atm.densitat, THREE.MathUtils.lerp(AIRE.inici, AIRE.final, S(this.finalT, 1.5, 9))));
      // l'aigua baixa més tard que el cel, quan la càmera ja mira la presa
      this.atm.aigua.value = THREE.MathUtils.lerp(abans, this.atm.aigua.value as number, S(this.finalT, 11, 18)); }
    this.so.ambient(dt, { vent: this.atm.vent.value as number, dins: zona !== 'fora', bomba: zona !== 'fora' && this.pas ? 1 : 0, radio: this.radio ? 1 : 0, aigua: (this.aixeta && this.pressio > 0 && zona !== 'fora') || this.xop > 0 ? 1 : 0, motor: this.motor,
      passes: this.bruna.estat === 'graons' ? Math.abs(this.bruna.vel.y) * 2.4 : this.bruna.estat === 'terra' ? Math.hypot(this.bruna.vel.x, this.bruna.vel.z) : 0 });
  }
  /** L'esquitx de la bomba: quant (0–1) tapa la pantalla. */
  get esquitx(): number { return Math.min(1, this.xop); }

  /** El que es pot tocar ara: el més a prop de davant. */
  tria(zona: Zona): Accio | null {
    if (this.finalT >= 0) return null;
    const p = this.bruna.pos, r = this.bruna.rumb; let millor: Accio | null = null, m = Infinity;
    for (const a of this.accions) {
      if (a.zona !== zona || !a.si()) continue;
      const dx = a.on.x - p.x, dz = a.on.z - p.z, d = Math.hypot(dx, dz), dy = a.on.y - p.y;
      if (d > a.abast || dy < -1.2 || dy > 2.6) continue;
      const cara = d < 0.3 ? 1 : (dx * Math.sin(r) + dz * Math.cos(r)) / d, nota = d + (1 - cara) * 0.8;
      if (nota < m) { m = nota; millor = a; }
    }
    return millor;
  }
  toca(a: Accio): void { this.bruna.allarga(a.on); this.so.cop(1500, 0.04, 0.12); a.fes(); }

  private pintaSobre() { document.getElementById('sobre')!.innerHTML = [...this.sobre].map((s) => `<span>${T.coses[s]}</span>`).join(''); }
}
