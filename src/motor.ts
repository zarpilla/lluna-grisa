/** El renderer, compartit per les proves (proves.html) i la Lluna Gris (index.html): WebGPU amb la gràfica que presenta i, si falla, WebGL2. */
import * as THREE from 'three/webgpu';

const Q = new URLSearchParams(location.search);

/**
 * Quines gràfiques es proven a WebGPU, per ordre. A Linux, en portàtils amb dues gràfiques (Intel + NVIDIA), WebGPU només pot presentar
 * el canvas si pinta amb la mateixa gràfica amb què Chrome compon la finestra; si no, surten errors de validació i la pantalla queda
 * en negre. Amb el Chrome de sèrie la que compon és la integrada; amb ANGLE sobre Vulkan, la potent. Cap preferència no va bé en tots
 * dos casos (i sense preferència Chrome dona la potent), així que a Linux es prova primer la integrada i després la potent.
 */
function preferencies(): ('high-performance' | 'low-power')[] {
  const g = Q.get('gpu');
  if (g === 'alta') return ['high-performance'];
  if (g === 'baixa') return ['low-power'];
  return /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) ? ['low-power', 'high-performance'] : ['high-performance'];
}
const PREFS = preferencies();
const INTENT = Math.min(Number(Q.get('intent') ?? 0) || 0, PREFS.length - 1);

/** Si WebGPU falla en arrencar o als primers fotogrames, es torna a carregar la pàgina amb la gràfica següent i, al final, amb WebGL2. */
let recarregant = false;
function webgpuHaFallat(motiu: string) {
  if (Q.has('webgl') || recarregant) return;
  recarregant = true;
  motiu = motiu.split('\n')[0];
  const q = new URLSearchParams(location.search);
  if (INTENT + 1 < PREFS.length) q.set('intent', String(INTENT + 1));
  else { q.delete('intent'); q.set('webgl', ''); q.set('sensewebgpu', ''); }
  console.warn(`Lluna Grisa: WebGPU ha fallat amb ${PREFS[INTENT]} (${motiu}); torno a provar amb ${q.has('webgl') ? 'WebGL2' : PREFS[INTENT + 1]}`);
  location.replace(location.pathname + '?' + q.toString().replace(/=(&|$)/g, '$1') + location.hash);
}

/** `confia()` deixa de vigilar els errors de WebGPU (es crida quan ja han anat bé els primers fotogrames). */
export async function creaRenderer(): Promise<{ renderer: THREE.WebGPURenderer; backend: string; confia: () => void }> {
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: Q.has('webgl'), powerPreference: PREFS[INTENT] });
  let vigila = true;
  const onError = renderer.onError.bind(renderer);
  renderer.onError = (e: any) => { onError(e); if (vigila && e.api === 'WebGPU') webgpuHaFallat(e.message); };
  const onDeviceLost = renderer.onDeviceLost.bind(renderer);
  renderer.onDeviceLost = (e: any) => { onDeviceLost(e); if (vigila && e.api === 'WebGPU') webgpuHaFallat('dispositiu perdut: ' + e.message); };
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.appendChild(renderer.domElement);
  try { await renderer.init(); } catch (e: any) { webgpuHaFallat(e?.message ?? String(e)); throw e; }
  const backend = (renderer.backend as any).isWebGPUBackend ? 'WebGPU' : Q.has('sensewebgpu') ? 'WebGL2 (WebGPU ha fallat)' : 'WebGL2';
  return { renderer, backend, confia: () => { vigila = false; } };
}
