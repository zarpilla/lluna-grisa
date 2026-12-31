/** Les ulleres de la Vet, del front als ulls i al revés. Són dins de la malla de la roba, lligades a l'os del cap: se'n mouen els vèrtexs
 *  (on van, baixades: models/vet/ulleres.py → public/vet/ulleres.json). */
import * as THREE from 'three/webgpu';
import { fitxer } from '../fitxers';

interface Tros { i: number[]; p: number[]; n: number[] }
export class Ulleres {
  private malles: { g: THREE.BufferGeometry; t: Tros; p0: Float32Array; n0: Float32Array }[] = []; private k = 0; private vol = 0;
  async inicia(grup: THREE.Object3D): Promise<void> {
    const d = await fetch(fitxer('vet/ulleres.json')).then((r) => r.json()) as { roba: Tros; vidres: Tros; total: number };
    grup.traverse((o) => {
      const nom = o.name.replace(/\.\d+$/, ''), t = nom === 'roba' ? d.roba : nom === 'vidres' ? d.vidres : null, g = (o as THREE.Mesh).geometry; if (!t || !g) return;
      const p = g.attributes.position, n = g.attributes.normal; if (nom === 'roba' && p.count !== d.total) { console.warn('Lluna Grisa: ulleres.json no és d\'aquest vet.glb (models/vet/ulleres.py)'); return; }
      const treu = (a: typeof p) => Float32Array.from(t.i.flatMap((i) => [a.getX(i), a.getY(i), a.getZ(i)])); this.malles.push({ g, t, p0: treu(p), n0: treu(n) });
    });
  }
  /** Abaixades o al front; `ja`, sense el gest. */
  posa(si: boolean, ja = false): void { this.vol = si ? 1 : 0; if (ja && this.k !== this.vol) { this.k = this.vol; this.mou(); } }
  get baixades(): boolean { return this.vol > 0; }
  pas(dt: number): void { if (this.k === this.vol) return; this.k = THREE.MathUtils.clamp(this.k + Math.sign(this.vol - this.k) * dt / 0.4, 0, 1); this.mou(); }
  private mou(): void {
    const k = THREE.MathUtils.smoothstep(this.k, 0, 1), arc = Math.sin(Math.PI * k) * 0.018;      // (de camí, una mica enfora: si no, travessarien el front)
    for (const { g, t, p0, n0 } of this.malles) {
      const p = g.attributes.position, n = g.attributes.normal, b = (a: number, c: number) => a + (c - a) * k;
      t.i.forEach((i, q) => { const x = q * 3; p.setXYZ(i, b(p0[x], t.p[x]), b(p0[x + 1], t.p[x + 1]), b(p0[x + 2], t.p[x + 2]) + arc); n.setXYZ(i, b(n0[x], t.n[x]), b(n0[x + 1], t.n[x + 1]), b(n0[x + 2], t.n[x + 2])); });
      p.needsUpdate = n.needsUpdate = true;
    }
  }
}
