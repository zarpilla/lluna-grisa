/**
 * El vestit de la Kessel: volar a poc a poc amb brolladors, agafar-se a qualsevol cosa i sortir-ne disparada, i portar un bloc de gel que pesa.
 * Només el moviment (sense pantalla ni models), perquè es pugui provar amb Node (proves/vestit.mjs). El guió: _esbossos/lluna-grisa/guio-exteriors.md, «El vestit».
 *   No xoca: com més a prop té una cosa, més a poc a poc s'hi pot acostar.
 *   Si es deixa anar tot, s'atura sola; però després d'un impuls, surant, triga molt més: és el que el fa valer.
 *   La zona: fins a 54 m de la cosa més propera, res; de 54 a 74, perd força; a 74, la torna (2155: de dret cap a la 4 en són 46).
 */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';

export interface Ordres { endavant: number; costat: number; amunt: number; fons: boolean; /** E, mantinguda */ agafa: boolean }
/** Tot el que es pot afinar jugant (window.__nimbus.v.k). */
export const VALORS = {
  vel: 5.5, velFons: 9.5, arrenca: 0.8, frena: 0.9,
  impuls: 14, impulsMin: 6, carrega: 0.6, toc: 0.16, sura: 9,
  abast: 3.2, cos: 0.85, acosta: 1.5,
  velGel: 3.6, velGelFons: 5.2, arrencaGel: 2.4, frenaGel: 3.4,
  lliure: 54, limit: 74, torna: 11, finsA: 33,
};
export type Estat = 'vola' | 'agafada' | 'torna';
export interface Proper { p: THREE.Vector3; n: THREE.Vector3; d: number }

/** Un bloc de gel solt. */
export class Gel { readonly vel = new THREE.Vector3(); readonly gir = new THREE.Vector3(0.1, 0.25, 0.05); /** Quant fa que l'ha agafat (s). */ mans = 0; /** Mentre surt amb el raig, on va i quant li falta (1 a 0); encara no es pot agafar. */ surt: { de: THREE.Vector3; a: THREE.Vector3; t: number } | null = null; constructor(readonly pos: THREE.Vector3) {} }

export class Vestit {
  readonly k = { ...VALORS };
  readonly pos = new THREE.Vector3(); readonly vel = new THREE.Vector3();
  estat: Estat = 'vola';
  /** Encara va amb l'empenta d'un impuls (els brolladors no la frenen fins que se'n toca un). */
  sura = false;
  /** Agafada: on té les mans, cap a on surt la paret, quanta estona fa i quina força té l'impuls (0–1). */
  readonly ma = new THREE.Vector3(); readonly nMa = new THREE.Vector3(0, 1, 0); agafT = 0; forca = 0;
  gel: Gel | null = null;
  readonly proper: Proper = { p: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0), d: 1e3 };
  /** Quina part de la força li queda (la zona), quants cops l'ha tornada i les dades de la volta. */
  zona = 1; tornades = 0; impulsos = 0; metres = 0; litres = 0; maxima = 0; brolla = 0;
  onAgafa: (v: number) => void = () => {}; onImpuls: (v: number) => void = () => {}; onTorna: (n: number) => void = () => {}; onFrena: (v: number) => void = () => {};
  /** Una cosa que passa davant seu i que també es pot agafar (l'escotilla ja és d'una nau; els blocs, no). */
  private frenat = 0; private ajuda = false; private calAnar = false;

  constructor(private mon: RAPIER.World) {}

  posa(p: THREE.Vector3): void { this.pos.copy(p); this.vel.set(0, 0, 0); this.estat = 'vola'; this.sura = false; this.mira(); }
  /** Comença agafada a una porta: s'hi queda fins que es prem E i es deixa anar. */
  agafaPorta(): void { this.mira(); this.estat = 'agafada'; this.calAnar = true; this.ma.copy(this.proper.p); this.nMa.copy(this.proper.n); this.agafT = 0; this.forca = 0.35; }

  /** La cosa sòlida més propera a un punt. */
  busca(p: THREE.Vector3, a: Proper): Proper {
    const h = this.mon.projectPoint(p, false, 4 | 8);      // (EXCLUDE_KINEMATIC | EXCLUDE_SENSORS: el cos de la Vet no compta)
    if (!h) { a.d = 1e3; return a; }
    a.p.set(h.point.x, h.point.y, h.point.z); a.n.subVectors(p, a.p); a.d = a.n.length(); if (a.d > 1e-5) a.n.divideScalar(a.d); else a.n.set(0, 1, 0);
    if (h.isInside) { a.d = -a.d; a.n.negate(); } return a;
  }
  private mira(): void { this.busca(this.pos, this.proper); }

  /** `cap`: cap on mira la càmera (unitari). */
  pas(dt: number, o: Ordres, cap: THREE.Vector3): void {
    const { k } = this; this.brolla = 0; this.mira();
    this.zona = THREE.MathUtils.clamp((k.limit - this.proper.d) / (k.limit - k.lliure), 0, 1);
    if (this.estat === 'agafada') { this.agafada(dt, o, cap); return; }
    if (this.estat === 'torna') { if (this.proper.d < k.finsA) this.estat = 'vola'; else this.vel.lerp(this.proper.n.clone().multiplyScalar(-k.torna), 1 - Math.exp(-dt / 0.9)); }
    else {
      if (this.proper.d >= k.limit) { this.estat = 'torna'; this.sura = false; this.tornades++; this.onTorna(this.tornades); }
      // agafar-se: amb la E premuda i una cosa a l'abast, hi estira les mans i s'hi arramba
      if (o.agafa && !this.gel && !this.ajuda && this.proper.d < k.abast) { this.agafat(); return; }
      if (!o.agafa) this.ajuda = false;
      this.brolladors(dt, o, cap);
    }
    this.mou(dt);
  }

  private agafat(): void {
    const v = this.vel.length(); this.estat = 'agafada'; this.sura = false; this.ma.copy(this.proper.p); this.nMa.copy(this.proper.n); this.agafT = 0; this.calAnar = false;
    this.forca = THREE.MathUtils.clamp(v / this.k.impuls, 0, 0.8); this.onAgafa(v);      // (qui hi arriba de pressa en surt de pressa: de dipòsit en dipòsit sense parar-se)
  }

  private agafada(dt: number, o: Ordres, cap: THREE.Vector3): void {
    const { k } = this; this.agafT += dt;
    if (this.calAnar) { if (o.agafa) { this.calAnar = false; this.agafT = 0; } } else this.forca = Math.min(1, this.forca + dt / k.carrega);
    // s'hi arramba, amb una molla que no rebota
    const on = this.ma.clone().addScaledVector(this.nMa, 0.72); this.vel.copy(on.sub(this.pos)).multiplyScalar(1 - Math.exp(-dt * 7)).divideScalar(dt);
    this.pos.addScaledVector(this.vel, dt); this.treu(0.45);
    if (this.calAnar || o.agafa) return;
    this.estat = 'vola'; this.ajuda = false;
    if (this.agafT < k.toc) { this.vel.copy(this.nMa).multiplyScalar(0.8); return; }      // un toc: només se'n deixa anar
    this.vel.copy(this.direccio(cap)).multiplyScalar(THREE.MathUtils.lerp(k.impulsMin, k.impuls, this.forca)); this.sura = true; this.impulsos++; this.onImpuls(this.vel.length());
  }
  /** Cap on sortirà: cap on mira, però mai contra la paret on és agafada (llavors, arran). */
  direccio(cap: THREE.Vector3): THREE.Vector3 { const d = cap.clone(), c = d.dot(this.nMa); if (c < 0.18) d.addScaledVector(this.nMa, 0.18 - c); return d.normalize(); }

  private brolladors(dt: number, o: Ordres, cap: THREE.Vector3): void {
    const { k, gel } = this, dreta = new THREE.Vector3(-cap.z, 0, cap.x).normalize();
    const v = cap.clone().multiplyScalar(o.endavant).addScaledVector(dreta, o.costat); v.y += o.amunt; const l = v.length(), toca = l > 0.05; if (l > 1) v.divideScalar(l);
    this.brolla = toca ? (o.fons ? 1 : 0.6) : this.sura ? 0 : Math.min(0.4, this.vel.length() * 0.1); this.litres += this.brolla * dt * 0.012;
    if (this.sura) {
      // surant amb l'empenta: gairebé no perd velocitat; els brolladors la giren (sense treure-li l'empenta) i enrere frenen
      const s = this.vel.length(); this.vel.multiplyScalar(Math.exp(-dt / k.sura));
      if (o.endavant < 0 || s < k.vel * 0.8) { this.sura = false; return; }
      if (toca) { const dir = this.vel.clone().normalize().addScaledVector(v, dt * 1.5).normalize(); this.vel.copy(dir.multiplyScalar(this.vel.length())); }
      return;
    }
    const max = gel ? (o.fons ? k.velGelFons : k.velGel) : o.fons ? k.velFons : k.vel; v.multiplyScalar(max);
    if (this.zona < 1) { const f = v.dot(this.proper.n); if (f > 0) v.addScaledVector(this.proper.n, -f * (1 - Math.max(0.3, this.zona))); }      // cap enfora, cada cop menys
    this.vel.lerp(v, 1 - Math.exp(-dt / (toca ? (gel ? k.arrencaGel : k.arrenca) : gel ? k.frenaGel : k.frena)));
  }

  /** Avança sense xocar mai: a trossos curts, i cap a la cosa més propera no pot anar més de pressa que el que li permet frenar. */
  private mou(dt: number): void {
    const { k } = this, r = this.gel ? 1.5 : k.cos, trossos = Math.max(1, Math.ceil(this.vel.length() * dt / 0.25)), h = dt / trossos, abans = this.vel.length(), P = this.proper;
    for (let i = 0; i < trossos; i++) {
      for (let j = 0; j < 3; j++) {      // (als racons hi ha més d'una cosa a prop)
        this.busca(this.pos, P); const c = -this.vel.dot(P.n), max = Math.max(0, (P.d - r) * k.acosta * (this.sura ? 1.9 : 1)); if (c <= max) break;
        this.vel.addScaledVector(P.n, c - max); if (P.d < r) this.pos.addScaledVector(P.n, r - P.d);
      }
      this.pos.addScaledVector(this.vel, h); this.treu(0.5); this.metres += this.vel.length() * h;
    }
    this.maxima = Math.max(this.maxima, this.vel.length());
    this.frenat -= dt; if (abans - this.vel.length() > 2.5 && this.frenat <= 0) { this.frenat = 1; this.onFrena(abans); }
  }

  /** Si s'ha ficat en un racó entre dues coses, la'n treu: fins a `m` metres de la més propera. */
  private treu(m: number): void { for (let j = 0; j < 8; j++) { this.busca(this.pos, this.proper); if (this.proper.d >= m) return; this.pos.addScaledVector(this.proper.n, m - this.proper.d + 0.01); } }

  // ---- El gel ----
  /** El bloc més proper, si s'hi arriba. */
  abastGel(gs: Gel[], abast = 2.5): Gel | null { let m: Gel | null = null, d = abast; for (const g of gs) { const x = g.surt ? 1e9 : g.pos.distanceTo(this.pos); if (x < d) { d = x; m = g; } } return m; }
  agafaGel(g: Gel): void { this.gel = g; g.mans = 0; this.sura = false; this.ajuda = true; this.vel.lerp(g.vel, 0.6); }      // (l'estrebada: el que pesa és ell)
  deixaGel(): Gel | null { const g = this.gel; if (g) g.vel.copy(this.vel); this.gel = null; this.ajuda = true; return g; }
  /** El que porta va al davant; els altres suren i s'aturen a poc a poc. */
  pasGel(dt: number, gs: Gel[], davant: THREE.Vector3): void {
    const q: Proper = { p: new THREE.Vector3(), n: new THREE.Vector3(), d: 0 };
    for (const g of gs) {
      if (g.surt) { const s = g.surt; s.t = Math.min(1, s.t + dt / 1.9); g.pos.lerpVectors(s.de, s.a, 1 - (1 - s.t) ** 2); if (s.t === 1) g.surt = null; continue; }      // (surt amb el raig i es va frenant)
      if (g === this.gel) { g.mans += dt; const f = 1 - Math.exp(-dt * 6 * Math.min(1, 0.15 + g.mans)); g.vel.copy(this.vel); g.pos.lerp(this.pos.clone().addScaledVector(davant, 1.02), f).addScaledVector(this.vel, dt * (1 - f)); continue; }      // (pesa: se l'acosta a poc a poc)
      g.vel.multiplyScalar(Math.exp(-dt / 9)); this.busca(g.pos, q); const c = -g.vel.dot(q.n); if (q.d < 1.3 && c > 0) g.vel.addScaledVector(q.n, c * 1.4);
      if (q.d > 34) { const f = g.vel.dot(q.n); if (f > 0) g.vel.addScaledVector(q.n, -f); }      // mai no se'n va
      g.pos.addScaledVector(g.vel, dt);
    }
  }
}
