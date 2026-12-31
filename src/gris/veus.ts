/** El que es diu: línies d'una en una (E o clic, la següent) i tries amb els números. Caminar no s'atura mai. */
import T from './text/ca.json';
import { cancella, despres, tempsJoc } from './temps';
import { dient } from './boca';
import { Locucio, type Dient } from './locucio';

export type Linia = keyof typeof T.linies;
export type Tria = keyof typeof T.tries;
/** (1813) Les que avisen d'un perill: no es poden passar. El moment que fa clicar de nervis és el que feia perdre la instrucció. */
const PERILL = new Set<Linia>(['i-pas2', 'i-ajup', 'v-ajup', 'i-ajup2', 'pr-torn2', 'pr-torn3', 'pr-timbre2', 'ba-gira', 'ci-sup-armari', 'te-amaga', 'te-sup-v', 'vo-h2', 'v-pe-gira', 'v-pe-peu', 'v-pe-crida']);
const CALLA = 800;      // (ms) el que triga a tornar el rètol de la E quan acaben de parlar
const el = (id: string) => document.getElementById(id)!;

export class Veus {
  private cua: Promise<unknown> = Promise.resolve();
  private passa: (() => void) | null = null;
  private respon: ((t: Tria | null) => void) | null = null;
  private opcions: Tria[] = [];
  /** Totes les línies dites (per a la prova automàtica). */
  readonly dites: string[] = [];
  onLinia: (qui: string) => void = () => {};

  /** Diu una línia darrere l'altra. Si en demanen unes altres mentrestant, s'esperen. */
  diu(...ids: Linia[]): Promise<void> {
    const k = this.tall, p = this.cua.then(async () => { for (const id of ids) { if (k !== this.tall) break; await this.una(id); } });
    this.cua = p; return p;
  }
  /** Un comentari del que s'acaba de tocar: si n'hi ha un de més nou, el vell calla (si no, s'acumulen i sonen tard). */
  comenta(...ids: Linia[]): Promise<void> {
    const k = this.tall, n = ++this.comentari; if (this.comentant) this.passa?.();
    const p = this.cua.then(async () => { for (const id of ids) { if (n !== this.comentari || k !== this.tall) break; this.comentant = true; await this.una(id); this.comentant = false; } });
    this.cua = p; return p;
  }
  /** Ha passat una cosa que no pot esperar (la persecució): calla qui parla i s'obliden les frases que feien cua. El que es demani després, sí que es diu. */
  talla(): void { this.tall++; this.passa?.(); }
  private tall = 0;
  private comentari = 0; private comentant = false;
  /** Les veus gravades, i si l'Iri porta el casc (guio.ts): la sentim des de dins. */
  private readonly locucio = new Locucio(); casc = false;
  private una(id: Linia | `t-${Tria}`): Promise<void> {
    const tria = id.startsWith('t-') && !(id in T.linies), [qui, text] = (tria ? ['iri', T.tries[id.slice(2) as Tria]] : T.linies[id as Linia]) as [keyof typeof T.noms, string];
    if (!tria) this.dites.push(id); this.onLinia(qui);
    el('peu').innerHTML = `<b class="${qui}">${T.noms[qui]}</b> ${text}`; el('peu').classList.add('hi'); this.desde = tempsJoc();
    const dura = 1500 + text.length * 58; dient.ara = { id, qui, text, t: this.desde, dura: dura / 1000 };
    return new Promise((r) => {
      let veu: Dient | null = null, dit = false;
      const fi = () => { if (dit) return; dit = true; cancella(t); veu?.para(); this.passa = null; dient.ara = null; this.ultima = { html: el('peu').innerHTML, t: tempsJoc() }; this.callaDes = tempsJoc(); this.eraComentari = this.comentant; el('peu').classList.remove('hi'); despres(r, 160); };
      let t = despres(fi, dura); this.passa = fi;
      // la gravació, si n'hi ha, arriba un instant després: el rètol ja hi és i ja es pot passar o tallar, i a partir d'aquí la línia dura el que dura la veu
      void this.locucio.diu(id, qui === 'vet' ? 'radio' : this.casc ? 'casc' : 'net', () => dit).then((v) => {
        if (!v) return; if (dit) { v.para(); return; }
        veu = v; cancella(t); t = despres(fi, v.dura * 1000 + 300); dient.ara = { id, qui, text, t: tempsJoc(), dura: v.dura + 0.3, ali: v.ali };
      });
    });
  }
  /** L'última línia dita: si una tria arriba just després, la pregunta es queda a la vista (1514). */
  private ultima = { html: '', t: -1e9 };
  get parlant(): boolean { return !!this.passa; }
  /** (2026-12-30) Entre una frase i la següent hi ha un instant que no parla ningú, i el rètol de la E hi feia una pampalluga. Es compta que encara parlen fins una mica
   *  després de l'última frase o de triar una resposta. `tapaAccio` no compta els comentaris, que deixen el rètol posat (1563); `totCallat` sí. */
  private callaDes = -1e9; private eraComentari = false;
  private acabaDeCallar(ms: number): boolean { return tempsJoc() - this.callaDes < ms; }
  get tapaAccio(): boolean { return this.parlant ? !this.comentant_ : !this.eraComentari && this.acabaDeCallar(CALLA); }
  /** Si fa `ms` que no parla ningú. */
  callatFa(ms: number): boolean { return !this.parlant && !this.acabaDeCallar(ms); }
  get totCallat(): boolean { return !this.parlant && !this.acabaDeCallar(CALLA); }
  /** (1545) La E passa la línia, però no la que acaba de sortir: les E de més d'una acció (girar una manovella) no se salten el començament d'una conversa. */
  avanca(): boolean { if (!this.passa && !this.eraComentari && this.acabaDeCallar(250)) return true;      /* (entre frase i frase, la E no fa l'acció: la feia baixar de la bici) */
    if (!this.passa || dient.ara && PERILL.has(dient.ara.id as Linia)) return false; if (tempsJoc() - this.desde > 600) this.passa(); return true; }
  private desde = 0;
  /** Si el que es diu ara és un comentari del que s'acaba de tocar (no una conversa): la E torna a tocar en lloc de passar-lo (1563). */
  get comentant_(): boolean { return this.comentant && !!this.passa; }
  /** (1611) El que s'ha tocat l'últim cop (id i nom de l'acció). Durant el seu comentari, la E només hi torna si és la mateixa acció (la manovella,
   *  1563), no si ara és la contrària (la clau de pas tancada ara diu «Obrir»): llavors passa el text. */
  tocat = '';
  retoca(sig: string | null): boolean { return this.comentant_ && sig === this.tocat; }

  /** Espera que es triï una resposta. Torna null si algú la retira (perquè hi ha opcions noves o la conversa s'ha acabat). */
  async tria(...ops: Tria[]): Promise<Tria | null> {
    await this.cua;
    this.opcions = ops;
    const peu = tempsJoc() - this.ultima.t < 600 && !this.passa;
    if (peu) { el('peu').innerHTML = this.ultima.html; el('peu').classList.add('hi'); }
    el('tries').innerHTML = ops.map((o, i) => `<li><kbd>${i + 1}</kbd> ${T.tries[o]}</li>`).join(''); el('tries').classList.add('hi');
    const k = this.tall, t = await new Promise<Tria | null>((r) => { this.respon = (t) => { this.respon = null; this.opcions = []; this.callaDes = tempsJoc(); this.eraComentari = false; el('tries').classList.remove('hi'); if (peu && !this.passa) el('peu').classList.remove('hi'); r(t); }; });
    // amb veus, el que es tria també es diu: si no, la Vet contesta un silenci
    if (t && await this.locucio.te(`t-${t}`)) { const p = this.cua.then(async () => { if (k === this.tall) await this.una(`t-${t}`); }); this.cua = p; await p; }
    return t;
  }
  get triant(): Tria[] { return this.opcions; }
  numero(n: number): void { const o = this.opcions[n - 1]; if (o) this.respon?.(o); }
  retira(): void { this.respon?.(null); }
}
export { T };
