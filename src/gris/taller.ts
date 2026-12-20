/** El taller amb l'acabat definitiu (models/taller.py): la mateixa manera de fer que la cuina, que li deixa les eines i la llum (cuina.ts). */
import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { Cuina, Cuinat } from './cuina';
import { CASA } from './mides';

export class Taller {
  readonly grup = new THREE.Group(); readonly feixos = new THREE.Group();
  mats!: Record<'fix' | 'mat' | 'metall', THREE.Material>;
  tex!: Cuinat; entorn!: THREE.Texture;

  constructor(private c: Cuina) {}
  async carrega(): Promise<void> { this.tex = await this.c.carrega('taller'); }

  inicia(): void {
    const { c, tex: t } = this, C = c.lloc.casa;
    const fix = t.nodes.get('fix')!; fix.material = c.matFix(t, uniform(1)); fix.castShadow = fix.receiveShadow = true; this.grup.add(fix, this.feixos);
    this.grup.position.set(CASA.x, CASA.y, CASA.z); c.scene.add(this.grup);
    this.entorn = c.entorn(t, 2.4, 1.3, -0.4);
    const mat = c.viu(this.entorn, { map: t.mobils, roughness: 0.75, side: THREE.DoubleSide }), metall = c.viu(this.entorn, { map: t.mobils, roughness: 0.45, metalness: 0.35 });
    for (const [nom, solta, m] of [['armari', C.armari, mat], ['clau', C.clau, metall], ['capsa', C.capsa, mat], ['ganxo', C.ganxo, metall]] as const) {
      const o = t.nodes.get(nom)!; o.material = m; o.castShadow = o.receiveShadow = true; c.penja(solta, o);
    }
    this.mats = { fix: fix.material as THREE.Material, mat, metall };
  }
}
