/**
 * Els recordatoris (2026-12-24): quan la jugadora fa estona que no avança i és lluny d'on ha d'anar, algú li recorda el pla. Explorar està bé.
 *   Qui    mentre la Vet la sent (acte 1 abans del tall, i de l'antena fins al final de l'acte 4), la Vet per ràdio, impacient; si no, l'Iri en veu alta.
 *   Quan   al cap d'uns 3,5 minuts sense cap fita nova del guió (una cosa tocada, un objecte, una fase) ni cap tros de món nou, si l'objectiu de la
 *          pista (guio.pista, la de la Q) és a més de LLUNY metres. Mai durant una conversa, una escena, una tria o una targeta.
 *   Escala el primer, el què; el segon, on; el tercer, que la Q dona una pista (amb un rètol, #recordaQ). Tres com a molt per acte.
 * A les parts de la Vet i a l'hangar (1622), cada grup de pistes hi fa d'acte (grupDe): «rc-<grup>-que|on|q-<i|v>».
 * Cada frase surt un sol cop per partida (desa.ts, recordats). Les frases són a text/ca.json: «rc-<grup>-que|on-<i|v>» i «rc-<acte>-q-<i|v>»
 * (i, l'Iri; v, la Vet). Si un grup no té la frase de qui parla ara, aquell pas se salta.
 *   ?recorda=10     els segons sense avançar abans d'un recordatori (per provar-ho)
 */
import type * as THREE from 'three/webgpu';
import { T, type Linia, type Veus } from './veus';
import { marcaRecordat, recordats } from './desa';
import { tempsJoc } from './temps';

/** Els grups d'objectius: el text de la pista (guio.pista) que hi va. 'bici' depèn de l'acte. */
const GRUPS: Record<string, string[]> = {
  nau: ['nau', 'toca', 'toca-gira', 'toca-cremat', 'toca-agulla', 'toca-diposit', 'treu', 'munta', 'engega'],
  valvula: ['poble', 'gota', 'casa', 'escala', 'escalaOberta', 'trapa', 'bomba', 'bombaQuieta', 'bombaQuieta0', 'provaBomba', 'tub', 'clau', 'aixeta', 'afluixa'],
  torna: ['surt', 'torna', 'biciTorna'],
  antena: ['antena', 'maneta', 'entra', 'purga', 'palanca', 'plat'],
  escola: ['escola', 'portaEscola', 'portaEscola2', 'biciEscola', 'portaAula', 'finestraAula', 'comportes', 'comportes2', 'desguas', 'gomaAula'],
  tapa: ['tapa'],
  desguas: ['desguasPresa', 'desPalanca', 'desIguala', 'desObre'],
  porta: ['portaPresa', 'portaRoda', 'barcaEscala', 'barcaPuja', 'barca', 'barca0', 'barcaSec'],
  fuig: ['a4Nau', 'a4Nau2', 'a4Casc', 'a4Engega'],
  nbarca: ['n-corda', 'n-ganxo', 'n-estira', 'n-puja'],
  nrem: ['n-rema0', 'n-rema', 'n-baixa', 'n-entra', 'n-llanterna', 'n-retol', 'n-valvula'],
  // (1622) les parts de la Vet i l'hangar: cada grup hi fa d'acte (tres com a molt cadascun), amb el seu «-q-»
  cfiltre: ['ci-filtre', 'ci-filtre2'], cmoll: ['ci-moll', 'ci-ruta'], ccant: ['ci-bomba', 'ci-bomba-acob', 'ci-bomba-tots', 'ci-tornada', 'ci-trapa'],      // (1874: que se'n va, només quan ja ho ha decidit)
  cmanega: ['ci-manega', 'ci-racord', 'ci-motiu0', 'ci-motiu', 'ci-firma', 'ci-ombra', 'ci-ombra2'],
  cvesteix: ['ci-uniforme0', 'ci-uniforme', 'ci-caixa', 'ci-porta', 'ci-porta2'],
  // (1895: 'ci-hangar' i 'ci-hangar2' no hi són: les frases d'aquest grup parlen de la 6, i encara no l'ha vista)
  cnimbus: ['ci-tres', 'ci-falta-va', 'ci-falta-va2', 'ci-falta-vp', 'ci-falta-ap', 'ci-falta-ap2', 'ci-falta-v', 'ci-falta-a', 'ci-falta-p', 'ci-vella', 'ci-vella0', 'ci-adaptador', 'ci-adaptador2', 'ci-posa', 'ci-posa2', 'ci-aigua', 'ci-resclosa', 'ci-gel', 'ci-escolta', 'ci-quadre', 'ci-control'],
  tserveis: ['te-interfon', 'te-surt', 'te-lavabo'],
  tescolta: ['te-sirena0', 'te-sirena', 'te-registre', 'te-quadre', 'te-quadre2'],
  tmoll: ['te-targeta', 'te-existencies', 'te-existencies0', 'te-canal', 'te-moll3', 'te-moll4'],
  hpurga: ['ha-quadre', 'ha-comporta', 'ha-tornaq', 'ha-buida', 'ha-embus', 'ha-purga'],
  hcursa: ['ha-precinte', 'ha-reixa', 'ha-cursa', 'ha-volta', 'ha-roda', 'ha-bomba'],
  hfinal: ['ha-final0', 'ha-final', 'ha-paper'],
};
/** (1622) A la cisterna, la terminal i l'hangar, l'«acte» és el grup de la pista d'ara: el nom que han de donar com a `acte()`. */
export const grupDe = (pista: string | null): string | null => (pista ? Object.keys(GRUPS).find((g) => GRUPS[g].includes(pista)) ?? null : null);
const BICI: Record<string, string> = { a2: 'antena', a3: 'desguas' };
/** Quants segons sense avançar, i a quants metres de l'objectiu comença a ser «lluny». */
const ESPERA = 210, LLUNY = 30, CEL = 20, PER_ACTE = 3;

export interface FontRecordatori {
  /** L'acte d'ara ('a1'…'a4', 'p3'), o null si no n'hi ha cap (una prova, el vol). */
  acte(): string | null;
  /** Una empremta de les fites del guió: si canvia, la jugadora ha avançat. */
  fita(): string;
  /** L'objectiu d'ara: el text de la pista i on és. */
  objectiu(): { text: string; on: THREE.Vector3 | null } | null;
  /** Si ara passa alguna cosa (conversa, escena, tria, targeta, la pista oberta). */
  ocupat(): boolean;
  pos(): THREE.Vector3;
  /** Si la Vet la sent (i parla ella) o no (l'Iri, en veu alta). */
  vet(): boolean;
  /** La frase que hi va ara en lloc d'aquesta, o null si cap (1872). */
  versio?(id: string): string | null;
  /** (1895) A quants metres de l'objectiu ja és «lluny», on tot és a tocar (la cambra de bombes); null, com sempre. */
  lluny?(): number | null;
}

export class Recordatori {
  private quiet = 0; private fitaAra = ''; private readonly cels = new Set<string>(); private readonly dits: Set<string>;
  private readonly espera: number; private qFi = 0;
  constructor(private font: FontRecordatori, private veus: Veus, private readonly desa: boolean) {
    this.dits = desa ? recordats() : new Set();
    const q = Number(new URLSearchParams(location.search).get('recorda')); this.espera = q > 0 ? q : ESPERA;
  }
  /** La jugadora ha fet alguna cosa que no es veu al guió (ha demanat la pista): torna a comptar. */
  activitat(): void { this.quiet = 0; }

  pas(dt: number): void {
    const F = this.font, p = F.pos(), cel = `${Math.floor(p.x / CEL)},${Math.floor(p.z / CEL)}`, fita = F.fita();
    if (this.qFi && tempsJoc() > this.qFi) { this.qFi = 0; document.getElementById('recordaQ')?.classList.remove('hi'); }
    if (fita !== this.fitaAra || !this.cels.has(cel)) { this.fitaAra = fita; this.cels.add(cel); this.quiet = 0; return; }
    if (F.ocupat() || this.veus.parlant || this.veus.triant.length) return;
    this.quiet += dt; if (this.quiet < this.espera || !this.veus.callatFa(8000)) return;      // (que no s'enganxi al que s'acaba de dir pel camí)
    const acte = F.acte(), o = F.objectiu(); if (!acte || !o?.on || Math.hypot(o.on.x - p.x, o.on.z - p.z) < (F.lluny?.() ?? LLUNY)) return;
    const grup = o.text === 'bici' ? BICI[acte] : Object.keys(GRUPS).find((g) => GRUPS[g].includes(o.text)); if (!grup) return;
    if ([...this.dits].filter((d) => d.startsWith(`rc-${acte}-`) || GRUPS_ACTE[acte]?.some((g) => d.startsWith(`rc-${g}-`))).length >= PER_ACTE) return;
    const qui = F.vet() ? 'v' : 'i', passos = [`rc-${grup}-que-${qui}`, `rc-${grup}-on-${qui}`, `rc-${acte}-q-${qui}`].map((l) => (F.versio ? F.versio(l) : l));
    const id = passos.find((l): l is string => !!l && l in T.linies && !this.dits.has(l)); if (!id) return;
    this.quiet = 0; this.dits.add(id); if (this.desa) marcaRecordat(id);
    void this.veus.diu(id as Linia);
    if (id === passos[2]) { const e = document.getElementById('recordaQ'); if (e) { e.innerHTML = `<kbd>Q</kbd> ${T.ui.recordaQ}`; e.classList.add('hi'); this.qFi = tempsJoc() + 7000; } }
  }
}
/** Els grups de cada acte, per comptar-ne els recordatoris (tres com a molt per acte). */
const GRUPS_ACTE: Record<string, string[]> = { a1: ['nau', 'valvula', 'torna'], a2: ['antena', 'escola', 'tapa'], a3: ['desguas', 'porta'], a4: ['fuig'], p3: ['nbarca', 'nrem'],
  ...Object.fromEntries(['cfiltre', 'cmoll', 'ccant', 'cmanega', 'cvesteix', 'cnimbus', 'tserveis', 'tescolta', 'tmoll', 'hpurga', 'hcursa', 'hfinal'].map((g) => [g, [g]])) };
