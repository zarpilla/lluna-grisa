/**
 * La persecució de l'acte 4 (la fugida), només les regles: on va el llum de la guarda, si veu l'Iri i què en sap. Sense three, perquè
 * proves/persecucio.ts la pugui simular. El que es veu i se sent és a persecucio.ts; el que es diu, a guio.ts (pasPersecucio).
 *   ve        surt de darrere la presa i s'hi acosta          segueix   la veu, i el llum l'empaita (s'embala: si gira de cop, se'n surt)
 *   busca     l'ha perduda (boira, cases) i escombra on era    escorta   ha confirmat la moto: el llum va amb ella, encara que l'Iri ja no hi sigui
 *   marxa     se'n torna                                       fi
 */
export type EstatP = 'espera' | 've' | 'segueix' | 'busca' | 'escorta' | 'marxa' | 'fi';
export type FetP = 'veu' | 'perd' | 'retroba' | 'confirma' | 'vista' | 'plega';
export interface P2 { x: number; z: number }
export interface Presa extends P2 { vx: number; vz: number; /** a la moto (si no, a peu) */ moto: boolean; /** hi ha una paret entre la guarda i ella */ tapada: boolean; /** és dins d'un banc de boira */ boira: boolean; /** hi ha cases a prop: si la perd aquí, plega abans */ poble: boolean; /** encara és dalt de la presa */ dalt?: boolean }
/** El radi del llum a terra (m); quant s'embala; quants segons de llum calen per confirmar la moto, o per veure que hi ha algú; i quant triga a oblidar-ho. */
export const RADI = 6.5, LLUM = { max: 18.5, accel: 4, tira: 1.4, avanca: 0 }, CONFIRMA = { moto: 4, peu: 2.4 }, OBLIDA = 0.9;
/** Quant triga a perdre-la sense veure-la, a tornar-la a veure amb el llum a sobre, i a plegar quan la busca entre les cases (s). */
const PERD = 1.4, RETROBA = 0.35, PLEGA = 11, ESCORTA = 8, OBERT = 80;

export class Regles {
  estat: EstatP = 'espera'; /** El llum, a terra. */ x = 0; z = 0; vx = 0; vz = 0; /** Quant en sap (0–1). */ conf = 0; /** Ara mateix la té al llum. */ toca = false;
  t = 0; vegades = 0; private cega = 0; private veig = 0; private on: P2 & { vx: number; vz: number } = { x: 0, z: 0, vx: 0, vz: 0 }; private fase = 0; /** Quant fa que l'ha vist: els primers segons confirma més a poc a poc, que hi hagi temps d'entendre què passa. */ private primera = 0;
  comenca(de: P2): void { this.estat = 've'; this.t = 0; this.x = de.x; this.z = de.z; this.vx = this.vz = 0; this.conf = this.primera = 0; }
  marxa(): void { if (this.estat !== 'fi') { this.estat = 'marxa'; this.t = 0; this.toca = false; } }
  private va(dt: number, x: number, z: number, vx: number, vz: number, max: number, accel: number): void {
    // (s'hi acosta només tan de pressa com pugui frenar: si no, amb l'Iri quieta, hi feia voltes i no l'acabava de tocar mai)
    const dx = x - this.x, dz = z - this.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l * LLUM.tira, Math.sqrt(1.3 * accel * l)); let ux = vx + dx / l * s, uz = vz + dz / l * s; const u = Math.hypot(ux, uz); if (u > max) { ux *= max / u; uz *= max / u; }
    let ax = ux - this.vx, az = uz - this.vz; const a = Math.hypot(ax, az), m = accel * dt; if (a > m) { ax *= m / a; az *= m / a; }
    this.vx += ax; this.vz += az; this.x += this.vx * dt; this.z += this.vz * dt;
  }
  pas(dt: number, p: Presa): FetP | null {
    if (this.estat === 'espera' || this.estat === 'fi') return null; this.t += dt; const veu = !p.tapada && !p.boira, d = Math.hypot(p.x - this.x, p.z - this.z); this.toca = false;
    if (this.estat === 'marxa') { this.conf = Math.max(0, this.conf - dt); return null; }
    if (this.estat === 'escorta') { this.va(dt, p.x, p.z, p.vx, p.vz, LLUM.max, LLUM.accel * 2); this.toca = p.moto; return null; }      // (qui la crida, hi passa la posició de la moto)
    if (this.estat === 've') {
      this.va(dt, p.x, p.z, p.vx, p.vz, 27, 22); if (d > RADI * 1.5 && this.t < 14) return null; this.estat = veu ? 'segueix' : 'busca'; this.t = 0; this.cega = this.veig = 0; this.on = { x: p.x, z: p.z, vx: p.vx, vz: p.vz }; return veu ? 'veu' : null;
    }
    const dins = veu && d < RADI; this.toca = dins;
    this.primera += dt; this.conf = dins ? this.conf + dt * (this.primera < 5 ? 0.6 : 1) / (p.moto ? CONFIRMA.moto : CONFIRMA.peu) : Math.max(0, this.conf - dt * OBLIDA / CONFIRMA.moto);
    if (p.dalt && p.moto) this.conf = Math.min(this.conf, 0.9);      // (1946) dalt de la presa no la confirma: la moto tornaria a la caseta, que és allà mateix, i no hi ha riba on saltar
    if (this.conf >= 1) { this.conf = 1; this.vegades++; if (p.moto) { this.estat = 'escorta'; this.t = 0; return 'confirma'; } this.marxa(); return 'vista'; }
    if (this.estat === 'segueix') {
      if (veu) { this.cega = 0; this.on = { x: p.x, z: p.z, vx: p.vx, vz: p.vz }; } else if ((this.cega += dt) > PERD) { this.estat = 'busca'; this.t = 0; this.veig = 0; this.fase = 0; return 'perd'; }
      this.va(dt, this.on.x + this.on.vx * LLUM.avanca, this.on.z + this.on.vz * LLUM.avanca, this.on.vx, this.on.vz, p.moto ? LLUM.max : 8, p.moto ? LLUM.accel : 8); return null;
    }
    // busca: continua cap on anava quan l'ha perduda, i fa vuits al voltant, cada cop més amples; l'instint li fa una mica de cas
    this.fase += dt; const l = Math.min(3, this.t) * 0.8, ample = Math.min(20, 6 + this.t * 1.6), g = 0.02 * dt * 60 * 0.35;
    this.on.x += (p.x - this.on.x) * g * 0.6; this.on.z += (p.z - this.on.z) * g * 0.6;
    this.va(dt, this.on.x + this.on.vx * l + Math.sin(this.fase * 0.9) * ample, this.on.z + this.on.vz * l + Math.sin(this.fase * 1.43 + 1) * ample, 0, 0, p.moto ? 15 : 10, 12);
    // una moto a camp obert es veu encara que el llum no la toqui; a peu, només amb el llum
    this.veig = dins ? this.veig + dt : veu && p.moto && !p.poble && d < OBERT ? this.veig + dt * 0.45 : 0; if (this.veig > RETROBA) { this.estat = 'segueix'; this.cega = 0; this.t = 0; return 'retroba'; }
    if (this.t > (p.poble ? PLEGA : PLEGA * 3)) { this.marxa(); return 'plega'; }
    return null;
  }
  /** L'escorta s'ha acabat (la moto se n'ha anat sola): la busca on va saltar. */
  busca(on: P2): void { this.estat = 'busca'; this.t = 0; this.conf = 0; this.fase = 0; this.veig = 0; this.on = { x: on.x, z: on.z, vx: 0, vz: 0 }; }
  get escortat(): boolean { return this.estat === 'escorta' && this.t > ESCORTA; }
}

/** Els bancs de boira del llac (x, z, radi): de la presa al poble per ponent, una mica més llarg que anant de dret. */
export const BANCS: [number, number, number][] = [[136, -210, 19], [66, -178, 18]];
export const aLaBoira = (x: number, z: number): boolean => BANCS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r * 0.88);
