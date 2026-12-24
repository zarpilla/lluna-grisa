/** Els primers plans dels exteriors (cabal/main.ts, nimbus/main.ts): la càmera hi salta d'un tall, s'hi mou a poc a poc i després torna darrere de qui es porta. */
import * as THREE from 'three/webgpu';

export type Vista = [pos: THREE.Vector3, mira: THREE.Vector3];
export class Pla {
  private de: Vista | null = null; private a: Vista | null = null; private t = 0; private dura = 1; private obre = 50; private segueix: (() => Vista) | null = null; private abans = 0;
  /** Hi ha un pla posat. */
  get hi(): boolean { return !!this.de || !!this.segueix; }
  /** Mentre n'hi ha, la pàgina ho sap (`html.pla`): els requadres d'ajuda i del vestit s'amaguen. */
  private avisa(): void { document.documentElement.classList.toggle('pla', this.hi); }
  /** De `de` a `a` en `dura` segons (sense `a`, quiet). */
  posa(de: Vista, a: Vista | null = null, dura = 5, obre = 50): void { this.segueix = null; this.de = de; this.a = a; this.t = 0; this.dura = dura; this.obre = obre; }
  /** Un pla que es calcula a cada fotograma (segueix una cosa que es mou). */
  va(f: () => Vista, obre = 50): void { this.de = this.a = null; this.segueix = f; this.obre = obre; }
  treu(): void { this.de = this.a = this.segueix = null; }
  /** Posa la càmera on toca. Fals si no hi ha pla. En treure'l, torna a l'obertura d'abans. */
  pas(dt: number, camera: THREE.PerspectiveCamera): boolean {
    this.avisa();
    const obre = (f: number) => { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } };
    if (!this.hi) { if (this.abans) { obre(this.abans); this.abans = 0; } return false; }
    if (!this.abans) this.abans = camera.fov; obre(this.obre);
    if (this.segueix) { const [p, m] = this.segueix(); camera.position.copy(p); camera.lookAt(m); return true; }
    this.t += dt; const u = Math.min(1, this.t / this.dura), k = u * u * (3 - 2 * u), [p, m] = this.de!, b = this.a ?? this.de!; camera.position.lerpVectors(p, b[0], k); camera.lookAt(new THREE.Vector3().lerpVectors(m, b[1], k)); return true;
  }
}
