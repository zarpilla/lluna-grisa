/**
 * El mesurador de cabal de la Kessel (1770, models/mesurador.py): un peu a la riba amb una esfera, i un molinet que gira a dins del riu. L'agulla marca zero.
 * Si li donen un cop, puja a la xifra de debò, s'hi està un moment i torna a caure.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import T from './text/ca.json';
import { MESURADOR } from './mides';

/** On és el centre de l'esfera i on gira el molinet (com a mesurador.py: l'esfera mira a +z, el riu és a −z). */
const ESFERA = new THREE.Vector3(0, 1.36, 0.105), MOLINET = new THREE.Vector3(0, -0.08, -1.85), ZERO = 2.1;

export class Mesurador {
  readonly grup = new THREE.Group(); readonly esfera: THREE.Vector3;
  private t = -1; private fins = 0; private v = 0;
  constructor(private p: Record<'peu' | 'agulla' | 'molinet', THREE.Mesh>, alcada: (x: number, z: number) => number, mon: RAPIER.World) {
    const g = this.grup, { x, z, gir } = MESURADOR; g.position.set(x, alcada(x, z), z); g.rotation.y = gir; p.peu.position.set(0, 0, 0); p.agulla.position.copy(ESFERA); p.molinet.position.copy(MOLINET); g.add(p.peu, p.agulla, p.molinet, placa());
    g.updateMatrixWorld(true); this.esfera = g.localToWorld(ESFERA.clone()); this.pas(0);
    mon.createCollider(RAPIER.ColliderDesc.cuboid(0.27, 0.9, 0.27).setTranslation(x, g.position.y + 0.8, z).setFriction(0.8));
  }
  /** Si l'agulla es mou (o és amunt): fins que no torna a zero, no se n'hi pot donar cap més. */
  get puja(): boolean { return this.t >= 0; }
  cop(fins: number): void { this.t = 0; this.fins = fins; }
  pas(dt: number): void {
    this.p.molinet.rotation.y += dt * 3.4;
    if (this.t >= 0) {
      this.t += dt; const t = this.t - 0.06, amunt = t < 0 ? Math.sin(this.t * 60) * 0.02 : t < 3.6 ? this.fins * (1 - Math.exp(-t * 5) * Math.cos(t * 9)) + Math.sin(t * 23) * 0.008 : this.fins * Math.max(0, 1 - ((t - 3.6) / 0.35) ** 2);
      this.v = amunt; if (t > 4.4) { this.t = -1; this.v = 0; }
    }
    this.p.agulla.rotation.z = ZERO - this.v * 2 * ZERO;
  }
}

/** La placa de sota l'esfera, amb el text del joc. */
function placa(): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = 150; const g = c.getContext('2d')!; g.fillStyle = '#c9c3b2'; g.fillRect(0, 0, 512, 150); g.fillStyle = '#2b2a27'; g.textAlign = 'center'; g.textBaseline = 'middle';
  T.retols.mesurador.forEach((l, i) => { g.font = `700 ${i ? 34 : 50}px system-ui, sans-serif`; g.fillText(l, 256, i ? 112 : 54, 480); });
  g.globalAlpha = 0.35; g.strokeStyle = '#6b4a30'; g.lineWidth = 5; g.strokeRect(3, 3, 506, 144); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.07), new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.7 })); m.position.set(0, 1.155, 0.0965); m.receiveShadow = true; return m;
}
