/**
 * Models de Blender amb llum de debò (models/metall.py, cou_oclusio): color, normal, rugositat i oclusió, sense llum cuita. Serveixen igual a la vall,
 * a la cisterna, a la terminal i a l'hangar. Cada carpeta de public/ té un <carpeta>.glb i un joc de textures per atles.
 */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Les peces d'un atles, per nom. `costat`: les textures, reduïdes a aquesta mida (si només es veu de lluny). */
export async function carregaPeces(carpeta: string, atles: string, noms: string[], o: { costat?: number; metall?: number } = {}): Promise<Record<string, THREE.Mesh>> {
  const tex = async (n: string, srgb = false) => {
    const blob = await fetch(`${carpeta}/${atles}${n}.webp`).then((r) => { if (!r.ok) throw new Error(`${carpeta}/${atles}${n}: ${r.status}`); return r.blob(); });
    const im = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(o.costat ? { resizeWidth: o.costat, resizeHeight: o.costat, resizeQuality: 'high' as const } : {}) });
    const t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t;
  };
  const [glb, map, normalMap, roughnessMap, aoMap] = await Promise.all([new GLTFLoader().loadAsync(`${carpeta}/${carpeta}.glb`), tex('', true), tex('_n'), tex('_r'), tex('_o')]);
  const m = new THREE.MeshStandardNodeMaterial({ map, normalMap, roughnessMap, aoMap, metalness: o.metall ?? 0.12 });
  return Object.fromEntries(noms.map((n) => { const p = glb.scene.getObjectByName(n) as THREE.Mesh; p.removeFromParent(); p.material = m; p.castShadow = p.receiveShadow = true; return [n, p]; }));
}
