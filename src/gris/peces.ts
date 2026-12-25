/**
 * Models de Blender amb llum de debò (models/metall.py, cou_oclusio): color, normal, rugositat i oclusió, sense llum cuita. Serveixen igual a la vall,
 * a la cisterna, a la terminal i a l'hangar. Cada carpeta de public/ té un <carpeta>.glb i un joc de textures per atles.
 */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Els models, un sol cop cadascun (n'hi ha amb més d'un atles). Alguns van comprimits: eines/comprimeix.mjs. */
const carregador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), models = new Map<string, Promise<THREE.Group>>();
const model = (carpeta: string) => { let m = models.get(carpeta); if (!m) models.set(carpeta, m = carregador.loadAsync(`${carpeta}/${carpeta}.glb`).then((g) => g.scene)); return m; };

/** Les peces d'un atles, per nom. `costat`: les textures, reduïdes a aquesta mida (si només es veu de lluny). */
export async function carregaPeces(carpeta: string, atles: string, noms: string[], o: { costat?: number; metall?: number } = {}): Promise<Record<string, THREE.Mesh>> {
  const tex = async (n: string, srgb = false) => {
    const blob = await fetch(`${carpeta}/${atles}${n}.webp`).then((r) => { if (!r.ok) throw new Error(`${carpeta}/${atles}${n}: ${r.status}`); return r.blob(); });
    const im = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(o.costat ? { resizeWidth: o.costat, resizeHeight: o.costat, resizeQuality: 'high' as const } : {}) });
    const t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
  };
  const [escena, map, normalMap, roughnessMap, aoMap] = await Promise.all([model(carpeta), tex('', true), tex('_n'), tex('_r'), tex('_o')]);
  const m = new THREE.MeshStandardNodeMaterial({ map, normalMap, roughnessMap, aoMap, metalness: o.metall ?? 0.12 });
  return Object.fromEntries(noms.map((n) => { const p = escena.getObjectByName(n)!.clone() as THREE.Mesh; p.material = m; p.castShadow = p.receiveShadow = true; return [n, p]; }));
}
