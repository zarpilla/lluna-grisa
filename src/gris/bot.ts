/** ?bot: juga la prova sencera sola, amb les mateixes tecles que una persona (camina, corre els trossos llargs, toca i tria; torna a la nau i va a la presa amb bicicleta). Serveix per saber que
 *  es pot acabar i per veure quant dura. ?bot=perdut s'equivoca a posta: cable, vàlvula seca, pressió i fletxa al revés.
 *  &fins=FASE s'atura (i posa `arribat`) quan el guió arriba a aquesta fase (nau, treu, poble, munta, acte2, antena, goma, acte3...): per provar
 *  només el principi d'un canvi sense jugar-ho tot. */
import * as THREE from 'three/webgpu';
import type { Bruna, Entrada } from '../bruna';
import { CASA, NAU, POBLE } from './mides';
import type { Guio } from './guio';
import { aPresa } from './zones';
import { CAMINS } from './cami';
import { aEscola } from './escola';
import type { Tria, Veus } from './veus';
import type { Zona } from './lloc';

type Pas = { ves: [number, number]; r?: number } | { aBici: true } | { toca: string } | { fase: string } | { espera: number } | { si: () => boolean } | { marca: string };
const C = (u: number, v: number, r = 0.35): Pas => ({ ves: [CASA.x + u, CASA.z + v], r });

export class Bot {
  private i = 0; private t = 0; private parat = 0; private passos: Pas[];
  avaria = '';
  /** ?fins=: la fase on s'atura; `arribat`, quan hi és. */
  readonly fins = new URLSearchParams(location.search).get('fins'); arribat = false;
  constructor(private b: Bruna, private g: Guio, private v: Veus, private perdut: boolean, accio: (id: string) => boolean) {
    this.prem = accio;
    const n = (id: string): Pas => ({ ves: [g.accions.find((a) => a.id === id)!.on.x, g.accions.find((a) => a.id === id)!.on.z], r: id === 'diposit' ? 2.3 : 1.95 });
    const casa: Pas[] = [C(0.6, 4.4, 0.4), { toca: 'portaFora' }, { ves: [CASA.x + 7.4, CASA.z + 4.6] }, C(6.3, 2.72, 0.4), { toca: 'escalaPuja' }, { si: () => b.estat === 'terra' && b.pos.y > CASA.y + 3 }, C(2.2, 2.4, 0.4), C(2.6, -1.2), { toca: 'trapa' }, { espera: 1 }, C(2.9, -3.2, 0.3), C(4.0, -3.15, 0.3), C(4.0, 0.9)];
    const regs: Pas[] = perdut
      ? [C(2.0, -0.6), { toca: 'ganxo' }, { toca: 'ganxoAgafa' }, C(0.8, 0.9, 0.2), C(-1.1, -1.9), { toca: 'bomba' }, { toca: 'bombaTreu' }, C(0.8, 0.9, 0.2), C(2.6, -0.9), { toca: 'armari' }, { toca: 'clauTanca' }, C(0.8, 0.9, 0.2), C(-1.1, -1.9), { toca: 'bombaTreu' }, C(-2.9, -2.0), { toca: 'aixetaObre' }]
      : [C(2.0, -1.8), { toca: 'capsa' }, C(2.6, -0.9), { toca: 'armari' }, { toca: 'clauTanca' }, C(0.8, 0.9, 0.2), C(-1.1, -1.9), { toca: 'bomba' }, C(-2.9, -2.0), { toca: 'aixetaObre' }];
    const P = (l: number, k: number, r = 0.4): Pas => { const p = aPresa(l, 0, k); return { ves: [p.x, p.z], r }; };
    const puja: Pas[] = [{ aBici: true }, { toca: 'bici' }, { si: () => b.estat === 'bici' }, { espera: 1.5 }], baixa: Pas[] = [{ toca: 'biciBaixa' }, { si: () => b.estat === 'terra' }];
    const cami: Pas[] = CAMINS[0].filter((_, i) => i >= 12 && i % 5 === 0).map(([x, z]) => ({ ves: [x, z], r: 2.5 }));      // (el camí, des de la sortida del poble)
    const antena: Pas[] = [...puja, { ves: [40, 60], r: 4 }, ...cami, P(98, 0, 4), P(88, 0, 2), P(74, 0, 2), P(62, 0, 2), P(50, 0, 2.5), ...baixa, P(42.4, -1.6),
      ...(perdut ? [{ toca: 'maneta' }, P(40.6, -2.1), { toca: 'palanca' }, P(36.6, -2.1), { toca: 'rodaObre' }, { espera: 3 }] as Pas[] : []), P(37.7, -2.1), { toca: 'purgaTanca' }, ...(perdut ? [] : [P(36.6, -2.1), { toca: 'rodaObre' }] as Pas[]), P(40.6, -2.1), { si: () => g.pistaId === 'palanca' }, { toca: 'palanca' }, P(42.4, -1.8),
      ...Array.from({ length: perdut ? 4 : 5 }, (): Pas[] => [{ espera: 1.6 }, { toca: 'maneta' }]).flat()];
    // l'acte 3: el desguàs (el perdut, primer la palanca). El llac baixa a mitges i l'escala de la porta s'acaba dins l'aigua (1395): en bicicleta per la
    // riba fins a «La Puntual», s'avara, i a rem fins a l'escala. Amb ?inici=desguas, el bot comença a la marca.
    const W = (x: number, z: number, r = 2.5): Pas => ({ ves: [x, z], r }), pot = (id: string) => (): boolean => g.accions.find((a) => a.id === id)!.si();
    const desguas: Pas[] = [{ espera: 2 }, { ves: [NAU.x + 1, NAU.z + 7] }, { ves: [NAU.x - 6, NAU.z + 4] }, { ves: [NAU.x - 6, NAU.z - 1] }, ...puja, { ves: [40, 60], r: 4 }, ...cami, P(98, 0, 4), P(88, 0, 2), P(74, 0, 2), P(62, 0, 2), P(48, 0, 2), P(14, 0, 2), ...baixa, { marca: 'desguas' }, ...(perdut ? [P(5, -2.9), { toca: 'desObre' }, { espera: 2 }] as Pas[] : []), P(3, -2.9), { toca: 'desOmple' }, { si: () => g.pistaId === 'desObre' }, P(5, -2.9), { toca: 'desObre' },
      ...puja, P(48, 0, 2), P(62, 0, 2), P(74, 0, 2), P(88, 0, 2), P(98, 0, 4), W(349, -168), W(341, -150), W(343, -127), W(351, -104), W(345, -86), W(320, -79, 2), ...baixa, W(309.6, -85.3, 1.2), { toca: 'barcaAvara' }, { si: () => b.estat === 'barca' }, { espera: 1 },
      P(13, 18, 2.5), P(10.2, 8.8, 1.5), { si: pot('barcaBaixa') }, { toca: 'barcaBaixa' }, { si: () => g.vist.has('des-fet') && !g.vista && !g.negre }, P(8, 6.7, 0.5), P(5.5, 4.6), { si: pot('portaPresa') }, { toca: 'portaPresa' }];
    // l'escola: buidar l'aula (el perdut, primer cap al carrer), la goma de la porta, i a la nau
    const E = (x: number, z: number, r = 0.4): Pas => { const p = aEscola(x, 0, z); return { ves: [p.x, p.z], r }; };
    const escola: Pas[] = [P(50, 0, 1), ...puja, P(62, 0, 2), P(74, 0, 2), P(88, 0, 2), P(98, 0, 4), ...[...cami].reverse(), E(24, 9, 3), E(11, 10, 2), ...baixa,
      ...(perdut ? [E(-3.0, 5.2), { toca: 'portaAula' }] as Pas[] : []), E(9.3, 5.6, 0.6), ...(perdut ? [E(9.1, 2.9, 0.3), E(9.35, 2.0, 0.3), { toca: 'hortsPuja' }, { toca: 'hortsBaixa' }] as Pas[] : [E(9.1, 2.9, 0.3), { toca: 'carrerBaixa' }, E(9.6, 1.9, 0.3), { toca: 'hortsPuja' }] as Pas[]),
      E(9.2, 0.2, 0.3), E(7.8, 0.1, 0.3), { toca: 'rodaAula' }, ...(perdut ? [{ espera: 5 }, { toca: 'rodaAulaT' }, { espera: 2 }, { toca: 'rodaAula' }] as Pas[] : []), { si: () => g.aulaBuida }, E(9.2, 0.2, 0.3), E(9.6, 2.6, 0.4), E(9.3, 5.6, 0.6), E(-3.0, 5.2), { toca: 'portaAula' }, { espera: 1.5 }, E(-3.08, 3, 0.3), E(-1.8, -2.2), { toca: 'marcaAula' }, { espera: 3 }, E(-1.8, 2.7), E(5.0, 2.9), E(5.2, 1.5), { toca: 'pissarra' }, { espera: 3 }, E(5.0, 2.9), E(-1.8, 2.7), E(-3.08, 2.9, 0.3), E(-3.08, 5.2), { toca: 'gomaAula' },
      ...puja, E(11, 12, 2), { ves: [35, -36.5], r: 1.2 }, { ves: [30, -35], r: 1.5 }, { ves: [POBLE.x + 1, POBLE.z + 7], r: 1.5 }, { ves: [POBLE.x - 10.5, POBLE.z + 7], r: 1.5 }, { ves: [POBLE.x - 10.5, POBLE.z + 14], r: 1.5 }, { ves: [POBLE.x - 9.8, POBLE.z + 44], r: 2 }, { ves: [POBLE.x - 9.8, POBLE.z + 62], r: 2 }, { ves: [NAU.x - 4, NAU.z - 12], r: 2.5 }, ...baixa, { ves: [NAU.x - 6, NAU.z + 4] }, { ves: [NAU.x + 1, NAU.z + 7] }, n('diposit'), { ves: [NAU.x + 2.0, NAU.z + 3.6], r: 0.35 }, { toca: 'tapa' }];
    this.passos = [
      { espera: 5 }, n('diposit'), { toca: 'diposit' }, n('motor'), { toca: 'motor' }, { ves: [NAU.x + 1, NAU.z + 7] }, { ves: [NAU.x - 6, NAU.z + 4] }, { ves: [NAU.x - 6, NAU.z - 1] }, n('engega'), { toca: 'engega' }, { ves: [NAU.x - 5, NAU.z - 1] }, n('agulla'), { fase: 'treu' }, { toca: 'treu' }, { si: () => !g.radio },
      { ves: [POBLE.x - 9.8, POBLE.z + 62], r: 1.5 }, { ves: [POBLE.x - 10, POBLE.z + 40], r: 3 }, { ves: [POBLE.x - 6, POBLE.z + 10.6], r: 0.5 }, { toca: 'tauler' }, { ves: [POBLE.x - 3.5, POBLE.z + 10.6], r: 1 }, { ves: [POBLE.x + 1.2, POBLE.z + 4.2], r: 0.6 }, { toca: 'gota' }, { ves: [POBLE.x + 4, POBLE.z], r: 1 },
      ...casa, ...regs, { si: () => g.pressio === 0 }, C(-1.1, -1.9), { toca: 'bombaTreu' }, C(-0.3, 2.2), { toca: 'portaDins' }, { espera: 1 }, C(-0.2, 5, 0.6), ...puja,
      { ves: [POBLE.x - 4, POBLE.z], r: 1.5 }, { ves: [POBLE.x - 10.5, POBLE.z + 7], r: 1.5 }, { ves: [POBLE.x - 10.5, POBLE.z + 14], r: 1.5 }, { ves: [POBLE.x - 9.8, POBLE.z + 44], r: 2 }, { ves: [POBLE.x - 9.8, POBLE.z + 62], r: 2 }, { ves: [NAU.x - 4, NAU.z - 12], r: 2 }, ...baixa, { ves: [NAU.x - 5, NAU.z - 1] }, n('agulla'), { fase: 'munta' }, { toca: 'munta' }, { fase: 'engega' }, n('engega'), { toca: 'engega' }, { fase: 'antena' }, ...antena, { fase: 'goma' }, ...escola, { fase: 'acte3' }, ...desguas, { si: () => g.acabat },
    ];
    this.comencaA();
  }
  /** ?inici=X: si hi ha una marca X, el bot hi comença (per provar un acte sense jugar els d'abans). */
  private comencaA(): void { const ini = new URLSearchParams(location.search).get('inici'), k = this.passos.findIndex((p) => 'marca' in p && p.marca === ini); if (k >= 0) this.i = k; }
  private ref = { p: new THREE.Vector3(), t: 0 }; private costat = 0; private banda = 1;
  private prem: (id: string) => boolean;
  get pas(): string { return `${this.i}/${this.passos.length} ${JSON.stringify(this.passos[this.i] ?? 'fi')}`; }

  entrada(dt: number, _z: Zona): { e: Entrada; yaw: number } {
    const e: Entrada = { x: 0, z: 0, esprint: false, camina: true }; let yaw = 0;
    this.t += dt;
    if (this.fins && (this.arribat ||= this.g.onEs === this.fins)) return { e, yaw };
    if (this.b.anant) { this.t = 0; return { e, yaw }; }          // (s'acosta a l'element que ha tocat: moure's li cancel·lava l'acció)
    if (this.g.intro) return { e, yaw };                          // l'obertura (el casc): només mira
    const ops = this.v.triant;
    if (ops.length) {
      const vol: Tria[] = this.perdut ? ['cable', 'cremat', 'gira', 'seca', 'bona', 'seca-no', 'motor-f'] : ['gira', 'cremat', 'goma', 'bona', 'motor-f'];
      let o = vol.find((x) => ops.includes(x));
      if (this.perdut && ops.includes('diposit-f') && !this.v.dites.includes('v-reves')) o = 'diposit-f';
      if (o) this.v.numero(ops.indexOf(o) + 1);
    }
    const p = this.passos[this.i]; if (!p) return { e, yaw };
    const seguent = () => { this.i++; this.t = 0; };
    if ('marca' in p) seguent();
    else if ('espera' in p) { if (this.t > p.espera) seguent(); }
    else if ('si' in p) { if (p.si()) seguent(); }
    else if ('fase' in p) { if (this.g.onEs === p.fase) seguent(); }
    else if ('toca' in p) { if (this.prem(p.toca)) seguent(); else if (this.t > 4) this.avaria = `no troba «${p.toca}»`; }
    else {
      const on = this.g.accions.find((a) => a.id === 'bici')!.on, [x, z] = 'ves' in p ? p.ves : [on.x, on.z], dx = x - this.b.pos.x, dz = z - this.b.pos.z, d = Math.hypot(dx, dz);
      if (d < ('ves' in p ? p.r ?? 0.5 : 1.4)) seguent(); else { yaw = Math.atan2(-dx, -dz); e.z = 1; e.camina = d < (this.b.estat === 'bici' ? 14 : 6); }
      // si no avança (la bicicleta aparcada al mig, per exemple), fa un tros de costat
      if (this.b.pos.distanceTo(this.ref.p) > 0.5) { this.ref.p.copy(this.b.pos); this.ref.t = this.t; } else if (this.t < this.ref.t) this.ref.t = this.t; else if (this.t - this.ref.t > 2.5 && this.b.estat === 'terra') { this.costat = 1.1; this.banda *= -1; this.ref.t = this.t; }
      if (this.costat > 0 && e.z) { this.costat -= dt; yaw += this.banda * 1.5; }
      this.parat = this.t; if (this.parat > 120) this.avaria = `no arriba a ${[x, z].map(Math.round)} (és a ${this.b.pos.x.toFixed(1)}, ${this.b.pos.y.toFixed(1)}, ${this.b.pos.z.toFixed(1)})`;
    }
    return { e, yaw };
  }
}
