/**
 * El vol de la Llavor al pròleg, fet com el de Vesper: el ratolí (o A/D) empeny el morro i la nau hi va amb inèrcia i s'hi inclina; el gas obre la vista
 * i enganxa el cap al seient. Vola arran de lluna, resseguint el relleu, i no pas de cara a una bola llunyana: el que passa pels costats és el que fa
 * velocitat. No es pot xocar ni perdre's: si no es toca res, hi va sola.
 *
 * Tot en unitats de lluna (espai.ts), menys el cap de l'Iri, que va en metres dins la carlinga (`ull`, `ulls`): és una molla, i cada sotrac l'empeny.
 */
import * as THREE from 'three/webgpu';
import { RADI, type Espai } from './espai';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
/** Soroll suau d'una dimensió, de −1 a 1: `k` en tria un altre. */
const atzar = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
const soroll = (t: number, k: number) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(atzar(i, k), atzar(i + 1, k), u); };

/** De creuer i a fons (unitats de lluna per segon), i el més a prop de la vall que hi va abans que falli tot. */
const CREUER = 17, FONS = 32; export const ARRIBA = 140; /** Quants segons s'arrossega per terra. */ export const ATURA = 1.7;

export class Vol {
  readonly pos = V(); readonly nas = new THREE.Quaternion(); vel = CREUER;
  /** La palanca (−1 a 1): la mou el ratolí i torna sola al mig. */ readonly palanca = { x: 0, y: 0 };
  /** Cap a on va respecte de la vall, i quant s'hi inclina. */ rumb = 0; capcineig = 0; tomb = 0; /** 0–1 */ gas = 0.3;
  /** Quant tremola tot de fons (0–1). */ tremolor = 0;
  /** El cap de l'Iri dins la carlinga: on és (metres) i com gira. */ readonly ull = V(); readonly ulls = new THREE.Euler(0, 0, 0, 'YXZ');
  onSotrac: (k: number) => void = () => {};
  private vR = 0; private vT = 0; private vC = 0; private cau = -1; private vUll = V(); private vUlls = V(); private t = 0; private B = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private E = new THREE.Euler(0, 0, 0, 'YXZ'); private baixada = 0; private seguent = 0;

  constructor(private espai: Espai, private az: number) { this.comenca(435); }
  /** A `d` unitats de la vall (seguint el terra) i ja volant. */
  comenca(d: number): void { const a = d / RADI; this.pos.set(Math.sin(a) * Math.sin(this.az), Math.cos(a), Math.sin(a) * Math.cos(this.az)); this.pos.multiplyScalar(this.espai.terra(this.pos) + this.volAlt(d)); this.rumb = 0.10; this.vR = this.vT = this.vC = this.tomb = 0; this.cau = -1; this.actitud(); }
  /** Seguint el terra, quant falta fins al mig de la vall. */
  get dist(): number { return Math.acos(clamp(this.pos.y / this.pos.length(), -1, 1)) * RADI; }
  get alt(): number { return this.pos.length() - this.espai.terra(this.pos); }
  /** Arran de cràters; i a l'última carena puja, que es vegi la vall de cop. */
  private volAlt(d: number): number { return lerp(56, 24, smoothstep(d, ARRIBA + 10, 270)); }

  /** Un sotrac: empeny el cap i la nau, cap a on sigui. */
  sotrac(k: number): void {
    const r = () => Math.random() * 2 - 1; this.vUll.add(V(r() * 0.35, (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.35), r() * 0.2).multiplyScalar(k)); this.vUlls.add(V(r() * 0.55, r() * 0.3, r() * 0.75).multiplyScalar(k)); this.vR += r() * 0.10 * k; this.vT += r() * 0.5 * k; this.vC += r() * 0.12 * k; this.onSotrac(k);
  }
  /** Sotracs que venen quan volen, `n` per segon si fa no fa. */
  private sotrega(dt: number, n: number, k: number): void { this.seguent -= dt * n; if (this.seguent < 0) { this.seguent = 0.35 + Math.random() * 1.3; this.sotrac(k * (0.45 + Math.random() * 0.75)); } }

  /** Volant. `empeny`: la W; `calma`: encara s'ha d'esperar algú, i la nau no arriba al final. */
  vola(dt: number, empeny: boolean, pressa: boolean, calma: boolean): void {
    const d = this.dist, p = this.palanca, abans = this.vel, lliure = 1 - 0.7 * Math.abs(p.x);
    this.gas = damp(this.gas, empeny ? 1 : 0.32, 5, dt); const topall = calma ? lerp(3, FONS, smoothstep(d, ARRIBA - 35, ARRIBA + 110)) : FONS; this.vel = damp(this.vel, Math.min(topall, empeny ? FONS : pressa ? 23 : CREUER), empeny ? 1.5 : 0.9, dt);
    // el morro: el que mana la palanca, i si no, cap al raig, sense pressa
    this.vR = damp(this.vR, -p.x * 0.62 - clamp(this.rumb, -0.6, 0.6) * (0.35 * lliure + 1.6 * smoothstep(Math.abs(this.rumb), 0.35, 0.8)), 2.6, dt); this.rumb = clamp(this.rumb + this.vR * dt, -0.95, 0.95);
    const h = this.alt, vol = clamp((this.volAlt(d) - h) / 45, -0.16, 0.30) + p.y * 0.16; this.vC = damp(this.vC, (vol - this.capcineig) * 2.2, 5, dt); this.capcineig += this.vC * dt;
    this.vT = damp(this.vT, (this.vR * 1.05 - this.tomb) * 5, 6, dt); this.tomb += this.vT * dt;
    this.mou(dt, this.capcineig); const sota = 13 - this.alt; if (sota > 0) { this.pos.addScaledVector(this.pos.clone().normalize(), sota * Math.min(1, dt * 6)); this.capcineig += sota * dt * 0.03; }
    // vibra sempre una mica, més amb gas; i com més a prop de la vall, més sotracs: aire on no n'hi hauria d'haver
    const aire = 1 - smoothstep(d, ARRIBA, 330); this.tremolor = damp(this.tremolor, 0.19 + 0.21 * this.gas + 0.24 * aire, 3, dt); this.sotrega(dt, 0.22 + 0.35 * this.gas + 1.7 * aire, 0.18 + 0.44 * aire);
    this.cap(dt, (this.vel - abans) / Math.max(dt, 1e-3)); this.actitud();
  }
  /** Ha petat la vàlvula: cau, tomba i la palanca hi pot ben poc. */
  peta(): void { this.cau = 0; this.capcineig = this.capcineig * 0.55 - 0.13; this.vT += 2.6; this.vC += 0.35; this.sotrac(2.6); }
  /** Dins la boira i dins la vall, penjada del paracaigudes: falta ben poc per tocar a terra. */
  penja(): void { const a = 0.0155; this.pos.set(Math.sin(a) * Math.sin(this.az), Math.cos(a), Math.sin(a) * Math.cos(this.az)); this.pos.multiplyScalar(this.espai.terra(this.pos) + 6.5); this.vel = 0.9; this.rumb = 0.42; this.vR = 0; this.cau = 100; this.tomb = 0.15; this.vT = 0; this.capcineig = -0.35; this.sotrac(1.6); }
  /** Toca a terra: s'hi arrossega ATURA segons i un segon cop l'atura. */
  xoca(): void { this.cau = 200; this.vel = 2.2; this.capcineig = -0.16; this.vC = 0.9; this.vT = 1.1; this.sotrac(3); this.vUll.z -= 1.3; this.vUlls.x -= 1.1; }
  private arrossega(dt: number): void {
    const c = this.cau - 200, va = c < ATURA, k = clamp(1 - c / ATURA, 0, 1);
    if (!va && this.vel) { this.vel = 0; this.sotrac(2.6); this.vUll.z -= 1.5; this.vUlls.x -= 1.4; }
    if (va) { this.vel = 2.2 * k; this.mou(dt, 0); this.sotrega(dt, 9, 0.9 + 0.7 * k); }
    // queda de tort, amb el morro una mica avall
    this.vT = damp(this.vT, (0.15 - this.tomb + (va ? soroll(this.t * 3, 51) * 0.10 : 0)) * 6, 6, dt); this.tomb += this.vT * dt; this.vC = damp(this.vC, (-0.05 - this.capcineig + (va ? soroll(this.t * 4, 52) * 0.05 : 0)) * 7, 6, dt); this.capcineig += this.vC * dt; this.tremolor = damp(this.tremolor, va ? 1.5 : 0, va ? 12 : 7, dt);
  }
  cauS(dt: number): void {
    if (this.cau >= 200) { this.cau += dt; this.arrossega(dt); this.cap(dt, 0); this.actitud(); return; }
    this.cau += dt; const c = this.cau, p = this.palanca, penjada = c >= 100, k = penjada ? 0 : smoothstep(c, 0, 5);
    if (penjada) { this.vT = damp(this.vT, (Math.sin(this.t * 1.9) * 0.22 - this.tomb) * 3, 3, dt); this.tomb += this.vT * dt; this.capcineig = damp(this.capcineig, -0.3 + Math.sin(this.t * 1.4) * 0.07, 2, dt); this.tremolor = damp(this.tremolor, 0.7, 4, dt); this.sotrega(dt, 1.8, 0.8); this.mou(dt, 0); this.pos.addScaledVector(this.pos.clone().normalize(), -Math.min(1.25 * dt, Math.max(0, this.alt - 1.4))); }
    else {
      // tomba empesa pel vent; la palanca l'aguanta una mica, però sense motor no la redreça
      this.vT += dt * (soroll(this.t * 0.9, 41) * 4.5 + 1.1 - p.x * 3.2 - this.vT * 0.75); this.tomb += this.vT * dt; this.vC = damp(this.vC, (-0.42 + soroll(this.t * 0.8, 42) * 0.30 + p.y * 0.16 - this.capcineig) * 2, 3, dt); this.capcineig += this.vC * dt; this.vR = damp(this.vR, soroll(this.t * 0.7, 43) * 0.7 - this.rumb * 0.8 - p.x * 0.25, 2, dt); this.rumb += this.vR * dt;
      this.tremolor = damp(this.tremolor, 0.65 + 0.35 * k, 3, dt); this.sotrega(dt, 2.4 + 1.6 * k, 0.9 + 0.5 * k); this.vel = damp(this.vel, 7, 0.6, dt); this.baixada = damp(this.baixada, 5.2, 0.5, dt);
      const u = this.pos.clone().normalize(); if (this.dist > 34) this.mou(dt, 0); this.pos.addScaledVector(u, -Math.min(this.baixada * dt, Math.max(0, this.alt - 14)));
    }
    this.cap(dt, 0); this.actitud();
  }

  /** La direcció de la vall, arran de terra, girada `rumb`. */
  private endavant(): THREE.Vector3 { const u = this.pos.clone().normalize(), f = this.espai.vall.clone().sub(this.pos); f.addScaledVector(u, -f.dot(u)).normalize(); return f.applyAxisAngle(u, this.rumb); }
  private mou(dt: number, puja: number): void { const f = this.endavant(), u = this.pos.clone().normalize(), abans = this.pos.clone(), cap0 = f.clone(); this.pos.addScaledVector(f, this.vel * Math.cos(puja) * dt).addScaledVector(u, this.vel * Math.sin(puja) * dt); const r = u.dot(this.pos); if (r > 0 && !puja) this.pos.setLength(abans.length()); 
    // (la vall canvia de costat a mesura que s'hi passa: el rumb és respecte d'ella, i el morro no ha de girar per això)
    const n = this.pos.clone().normalize(), g = this.espai.vall.clone().sub(this.pos); g.addScaledVector(n, -g.dot(n)).normalize(); this.rumb = Math.atan2(n.dot(g.clone().cross(cap0)), g.dot(cap0)); }
  /** El morro: l'horitzó de la lluna, que des d'aquí dalt queda avall, una mica per sobre del mig del vidre. */
  private actitud(): void {
    const u = this.pos.clone().normalize(), f = this.endavant(), x = f.clone().cross(u).normalize(), z = f.clone().negate(), cau = Math.acos(clamp(RADI / Math.max(RADI, this.pos.length()), -1, 1));
    this.B.makeBasis(x, u, z); this.nas.setFromRotationMatrix(this.B).multiply(this.Q.setFromEuler(this.E.set((this.cau < 0 ? this.capcineig * 0.55 - 0.13 * (1 - smoothstep(this.dist, ARRIBA, 230)) : this.capcineig) - cau - 0.03, 0, this.tomb)));
  }
  /** El cap: la molla del coll, el que s'endarrereix amb el gas i els girs, i la vibració, que és del buc i li arriba esmorteïda. */
  private cap(dt: number, empenta: number): void {
    this.t += dt; const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, on = V(this.vR * 0.030, -Math.abs(this.vR) * 0.008, clamp(empenta * 0.0045, -0.03, 0.05)), gir = V(clamp(empenta * 0.0016, -0.01, 0.02), 0, -this.vR * 0.05);
    for (let i = 0; i < n; i++) { this.vUll.addScaledVector(this.ull.clone().sub(on), -170 * h).multiplyScalar(Math.exp(-11 * h)); this.ull.addScaledVector(this.vUll, h); const g = V(this.ulls.x, this.ulls.y, this.ulls.z); this.vUlls.addScaledVector(g.clone().sub(gir), -150 * h).multiplyScalar(Math.exp(-10 * h)); g.addScaledVector(this.vUlls, h); this.ulls.set(g.x, g.y, g.z); }
    this.ull.clampLength(0, this.cau >= 200 ? 0.13 : 0.07);
  }
  /** La vibració d'ara, de −1 a 1 per la seva força: ràpida i sense ritme (dues capes de soroll). `k` tria l'eix. */
  vibra(k: number): number { return (soroll(this.t * 23, k) * 0.65 + soroll(this.t * 11, k + 9) * 0.5) * this.tremolor; }
}
