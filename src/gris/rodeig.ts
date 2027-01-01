/**
 * (1922) Per quin costat es volta el que tapa l'objectiu de la pista (la nau, una casa). Abans la fletxa sortia de la banda de la pantalla on queia el punt,
 * i canviava de costat a mig camí. Aquí, al voltant de l'objectiu, es fa una graella del que hi topa i els metres que en separen cada casella caminant: la
 * fletxa va al tros de camí més llunyà que l'Iri té al davant. Com que els metres només depenen de l'objectiu, no canvia de costat pel camí.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';

const F = RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, PAS = 0.5, N = 68, VEINS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export class Rodeig {
  private on = new THREE.Vector3(1e9, 0, 0); private lliure = new Uint8Array(N * N); private h = new Float32Array(N * N); private m = new Float32Array(N * N); private fet = -1; /** On era l'Iri quan s'ha fet: lluny d'ella no hi ha terra on topar. */ private des = new THREE.Vector3();
  constructor(private mon: RAPIER.World, private terra: (x: number, z: number) => number, /** Per on es pot passar, però no s'hi ha d'enviar ningú. */ private vedat: (x: number, z: number) => boolean = () => false) {}
  private x(i: number): number { return this.on.x + (i % N + 0.5 - N / 2) * PAS; }
  private z(i: number): number { return this.on.z + (Math.floor(i / N) + 0.5 - N / 2) * PAS; }
  private casella(x: number, z: number): number { const a = Math.floor((x - this.on.x) / PAS + N / 2), b = Math.floor((z - this.on.z) / PAS + N / 2); return a < 1 || b < 1 || a > N - 2 || b > N - 2 ? -1 : b * N + a; }
  /** La casella on s'hi pot ser més propera, fins a `r` caselles. */
  private aprop(x: number, z: number, r: number): number { const c = this.casella(x, z); let q = -1, d = Infinity; if (c < 0) return q; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const i = this.casella(x + a * PAS, z + b * PAS); if (i < 0 || !this.lliure[i]) continue; const v = Math.hypot(this.x(i) - x, this.z(i) - z); if (v < d) { d = v; q = i; } } return q; }
  /** La graella: on hi cap (l'Iri fa uns 60 cm d'ample), i els metres fins a l'objectiu. */
  private fes(on: THREE.Vector3, y: number): void {
    this.on.copy(on); const bola = new RAPIER.Ball(0.32), q = { x: 0, y: 0, z: 0, w: 1 };
    // el terra de debò (amb els cavallons, les roques i les parets) és el que troba un raig des de dalt; entre dues caselles, un esglaó de més de mig metre no es passa
    for (let i = 0; i < N * N; i++) { const x = this.x(i), z = this.z(i), t = this.terra(x, z), h = (Number.isNaN(t) || Math.abs(t - y) > 5 ? y : t) + 2.2, c = this.mon.castRay(new RAPIER.Ray({ x, y: h, z }, { x: 0, y: -1, z: 0 }), 5, true, F);
      this.h[i] = c ? h - c.timeOfImpact : h - 5; this.lliure[i] = +!(this.vedat(x, z) || [this.h[i] + 0.85, h - 1].some((v) => this.mon.intersectionWithShape({ x, y: v, z }, q, bola, F))); }
    this.m.fill(Infinity); const fi = this.aprop(on.x, on.z, 6); if (fi < 0) return; this.m[fi] = 0; const cua: number[][] = [[fi]];
    for (let n = 0; n < cua.length; n++) for (const i of cua[n] ?? []) { if (Math.floor(this.m[i] / PAS * 2) < n) continue; const a = i % N, b = (i - a) / N;
      for (const [da, db] of VEINS) { if (a + da < 0 || a + da >= N || b + db < 0 || b + db >= N) continue; const j = i + da + db * N; if (!this.lliure[j] || Math.abs(this.h[j] - this.h[i]) > 0.5 * Math.hypot(da, db) || da && db && !(this.lliure[i + da] && this.lliure[i + db * N])) continue;
        const v = this.m[i] + PAS * Math.hypot(da, db); if (v < this.m[j] - 1e-4) { this.m[j] = v; (cua[Math.floor(v / PAS * 2)] ??= []).push(j); } } }
  }
  private recte(x0: number, z0: number, j: number): boolean { const x1 = this.x(j), z1 = this.z(j), l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 0.25); for (let k = 0; k <= n; k++) { const u = k / Math.max(1, n); if (u * l < 0.6) continue; const i = this.casella(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u); if (i < 0 || !this.lliure[i]) return false; } return true; }
  /** El punt per on es volta (al món), o null si hi pot anar de dret (o si no se sap). Es pot cridar cada fotograma; la graella es refà si l'objectiu canvia de lloc, cada 6 m o cada 20 s. */
  mira(p: THREE.Vector3, desti: THREE.Vector3, ara: number): THREE.Vector3 | null {
    if (this.fet < 0 || this.on.distanceToSquared(desti) > 0.25 || ara - this.fet > 20000 || ara < this.fet || this.des.distanceTo(p) > 6) { this.fes(desti, p.y); this.fet = ara; this.des.copy(p); }
    let i = this.aprop(p.x, p.z, 3); if (i < 0 || !Number.isFinite(this.m[i])) return null; let lluny = i;
    while (this.m[i] > 0) { let s = i; for (const [da, db] of VEINS) { const j = i + da + db * N; if (this.m[j] < this.m[s] && (!da || !db || this.lliure[i + da] && this.lliure[i + db * N])) s = j; } if (s === i) break; i = s; if (this.recte(p.x, p.z, i)) lluny = i; }
    return this.m[lluny] === 0 ? null : new THREE.Vector3(this.x(lluny), p.y, this.z(lluny));
  }
}
