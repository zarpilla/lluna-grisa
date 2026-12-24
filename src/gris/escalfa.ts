/**
 * (1635) L'estrebada de 1 a 3 segons en començar cada part: el primer fotograma havia de pujar totes les textures a la gràfica (uns 100 ms cada atles
 * de 4096²) i compilar els materials, i es feia quan la portada ja havia marxat. Ara es pinta tot un cop darrere la portada, i s'espera que els
 * fotogrames tornin a anar de pressa.
 */
import * as THREE from 'three/webgpu';

const fotograma = () => new Promise<number>((r) => { requestAnimationFrame(() => r(performance.now())); setTimeout(() => r(performance.now()), 250); });      // (amb la pestanya amagada no n'arriben: que no s'hi quedi)

/** El que només surt als estils dibuixats (dibuix.ts) escriu a sortides que el quadre realista no té: pintat aquí, WebGPU falla. */
const nomesDibuix = (o: THREE.Object3D) => !!((o as THREE.Mesh).material as THREE.NodeMaterial | undefined)?.mrtNode;
/** `pintes`: cada manera de pintar que es farà servir (la vall en té dues: les vores amb mostres o amb FXAA). */
export async function escalfa(renderer: THREE.WebGPURenderer, scene: THREE.Scene, ...pintes: (() => void)[]): Promise<void> {
  // també el que ara és amagat o no es veu des d'aquí. Els llums es queden com són: n'hi hauria més, i es compilaria tot per a uns llums que no hi són
  const com: [THREE.Object3D, boolean, boolean][] = [];
  const mostra = (o: THREE.Object3D): boolean => {
    let llum = !!(o as THREE.Light).isLight; for (const f of o.children) llum = mostra(f) || llum;
    com.push([o, o.visible, o.frustumCulled]); o.frustumCulled = false; if (!llum) o.visible = !nomesDibuix(o); return llum;
  };
  mostra(scene);
  try { for (const p of pintes) { p(); await fotograma(); } } finally { for (const [o, v, f] of com) { o.visible = v; o.frustumCulled = f; } }
  // els fotogrames ja van de pressa quan la gràfica encara té els materials a la cua, i llavors s'encalla al cap d'una estona: s'espera que acabi
  const cua = (renderer.backend as any).device?.queue as { onSubmittedWorkDone(): Promise<unknown> } | undefined, fi = performance.now() + 6000;
  let bons = 0, abans = await fotograma();
  while (bons < 3 && performance.now() < fi) {
    pintes[pintes.length - 1](); if (cua) await Promise.race([cua.onSubmittedWorkDone(), new Promise((r) => setTimeout(r, 6000))]);
    const ara = await fotograma(); bons = ara - abans < 80 ? bons + 1 : 0; abans = ara;
  }
}
