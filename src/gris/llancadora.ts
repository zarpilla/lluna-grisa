/**
 * Una llançadora de la Kessel (models/llancadora.py): les tres de Nimbus, la 6 al taller de Cabal i la de la Vet al pròleg de la part 3 (1512, 1491, 1625).
 * L'origen és a terra, al mig; el morro (la cabina) mira a −x; uns 5,4 × 3,5 × 3,3 m. El número és de three, i per això pot ser qualsevol.
 */
import * as THREE from 'three/webgpu';
import { carregaPeces } from './peces';

function numero(n: string): THREE.MeshStandardNodeMaterial {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!;
  g.fillStyle = '#e8e1cf'; g.font = '700 200px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 140);
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.6})`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 6, 1 + Math.random() * 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}

/** La planta del cos (caixes.ts, prisma): el morro, cap a −x, i la cua sobresurten del dipòsit (1696). */
export const PLANTA: [number, number][] = [[-3.35, -0.85], [-3.35, 0.85], [-2.75, 1.4], [-2.0, 1.72], [2.2, 1.72], [3.3, 1.5], [3.3, -1.5], [2.2, -1.72], [-2.0, -1.72], [-2.75, -1.4]];

let model: Promise<THREE.Mesh> | null = null;

/** `lluny`: només es veu de lluny, amb les textures petites (la vall ja en té moltes). El model hi arriba quan s'ha baixat. */
export function llancadora(n = '6', lluny = false): THREE.Group {
  const grup = new THREE.Group(); grup.name = 'llancadora-' + n;
  model ??= carregaPeces('llancadora', 'llancadora', ['llancadora'], { costat: lluny ? 1024 : undefined }).then((p) => p.llancadora);
  void model.then((m) => grup.add(m.clone()));
  const num = numero(n);
  for (const z of [-1.552, 1.552]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), num); p.position.set(-0.43, 1.85, z); p.rotation.y = z > 0 ? 0 : Math.PI; p.receiveShadow = true; grup.add(p); }
  return grup;
}
