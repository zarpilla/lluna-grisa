/** Coses petites que es duen a la mà dreta mentre es fan servir: la targeta de l'hangar i la pinça de tallar precintes. */
import * as THREE from 'three/webgpu';
import type { Bruna } from '../bruna';

/** La pinça de tallar, estirada a terra: els mànecs cap a +x, la boca a l'origen. */
export function fePinca(): THREE.Group {
  const g = new THREE.Group(), fe = new THREE.MeshStandardNodeMaterial({ color: '#4c5257', roughness: 0.35, metalness: 0.9 }), mang = new THREE.MeshStandardNodeMaterial({ color: '#b02a1e', roughness: 0.6 });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.018), mang); b.position.set(0.12, 0.006, s * 0.02); b.rotation.y = -s * 0.12;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.012), fe); p.position.set(0.035, 0.006, s * 0.006); g.add(b, p);
  }
  return g;
}

/** El lector de targetes de la porta de l'hangar, d'esquena a la paret (mira a +z): la caixa, la ranura i el pilot, vermell fins que obre. */
export function feLector(): { g: THREE.Group; obre: (si: boolean) => void } {
  const g = new THREE.Group(), M = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardNodeMaterial({ color, roughness, metalness }), b = (x: number, y: number, z: number, m: THREE.Material, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const ferro = M('#4a4f52', 0.55, 0.6), fosc = M('#141618', 0.8), pilot = M('#2a0a08', 0.4);
  b(0.2, 0.3, 0.1, ferro, 0, 0, 0.05); b(0.16, 0.2, 0.015, M('#6d7376', 0.45, 0.5), 0, -0.02, 0.105); b(0.12, 0.014, 0.02, fosc, 0, -0.01, 0.106); b(0.14, 0.03, 0.03, ferro, 0, -0.04, 0.12); b(0.026, 0.026, 0.012, pilot, 0.055, 0.115, 0.104); b(0.03, 0.9, 0.03, ferro, 0, 0.6, 0.02);
  const obre = (si: boolean) => { pilot.emissive.set(si ? '#30ff70' : '#ff3018'); pilot.emissiveIntensity = 2.5; }; obre(false); return { g, obre };
}

/** Una cosa que va amb els dits de la mà dreta, de cara endavant, mentre `ensenya` no digui prou. `des`: del punt per on l'agafa fins a l'origen, cap endavant (m); `gir`, el de la cosa. */
export class ALaMa {
  private dura = 0; private cami = false;
  constructor(pare: THREE.Object3D, private o: THREE.Object3D, private des: number, private gir: number) { o.visible = false; pare.add(o); }
  /** `cami`: la porta mentre hi va; si se'n desdiu, la desa. */
  ensenya(segons: number, cami = false): void { this.dura = segons; this.cami = cami; }
  pas(dt: number, qui: Bruna): void {
    this.dura = this.cami && !qui.anant ? 0 : Math.max(0, this.dura - dt); const dit = qui.os('R Finger2') ?? qui.os('R Hand'); this.o.visible = this.dura > 0 && !!dit && qui.grup.visible; if (!this.o.visible) return;
    dit!.getWorldPosition(this.o.position); const r = qui.rumb; this.o.position.x += Math.sin(r) * this.des; this.o.position.z += Math.cos(r) * this.des; this.o.rotation.set(0, r + this.gir, 0);
  }
}
