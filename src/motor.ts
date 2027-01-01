/** El renderer, compartit per les proves (proves.html) i la Lluna Gris (index.html): WebGPU amb la gràfica que presenta i, si falla, WebGL2. */
import * as THREE from 'three/webgpu';
import { toca } from './gris/temps';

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
/** (1534) El que ja ha fallat en aquesta pestanya: en canviar de zona la pàgina es torna a carregar sense `?intent`, i no cal tornar a provar
 *  (ni a fer clicar la portada dos cops). Per pestanya: si la gràfica canvia, una pestanya nova ho torna a provar tot. */
const RECORDA = 'lluna-grisa-intent';
const recordat = (() => { try { return sessionStorage.getItem(RECORDA) ?? ''; } catch { return ''; } })();
if (recordat === 'webgl' && !Q.has('webgl') && !Q.has('gpu')) { Q.set('webgl', ''); Q.set('sensewebgpu', ''); }
const INTENT = Math.min(Math.max(Number(Q.get('intent') ?? 0) || 0, Q.has('gpu') ? 0 : Number(recordat) || 0), PREFS.length - 1);

/** Si WebGPU falla en arrencar o als primers fotogrames, es torna a carregar la pàgina amb la gràfica següent i, al final, amb WebGL2. */
let recarregant = false;
function webgpuHaFallat(motiu: string) {
  if (Q.has('webgl') || Q.has('sensecanvi') || recarregant) return;      // (?sensecanvi: per veure l'error a la consola)
  recarregant = true;
  motiu = motiu.split('\n')[0];
  const q = new URLSearchParams(location.search);
  if (INTENT + 1 < PREFS.length) q.set('intent', String(INTENT + 1));
  else { q.delete('intent'); q.set('webgl', ''); q.set('sensewebgpu', ''); }
  try { sessionStorage.setItem(RECORDA, q.has('webgl') ? 'webgl' : String(INTENT + 1)); } catch { /* res */ }
  try { sessionStorage.setItem('lluna-grisa-webgpu', `${PREFS[INTENT]}: ${motiu}`); } catch { /* res */ }      // (es perd amb la recàrrega: per saber-ho després)
  // si es venia d'una altra part, que en tornar a carregar encara ho sàpiga (gris/part.ts): si no, sortia la portada i calia un clic
  const part = document.documentElement.dataset.part; if (part) try { sessionStorage.setItem('lluna-grisa-part', part); } catch { /* res */ }
  console.warn(`Lluna Grisa: WebGPU ha fallat amb ${PREFS[INTENT]} (${motiu}); torno a provar amb ${q.has('webgl') ? 'WebGL2' : PREFS[INTENT + 1]}`);
  location.replace(location.pathname + '?' + q.toString().replace(/=(&|$)/g, '$1') + location.hash);
}

/** Els textos de quan la gràfica falla (els posa qui crida: el joc els té a text/ca.json). */
export interface AvisosGrafica { perduda: string; sense: string; torna: string }
const AVISOS: AvisosGrafica = { perduda: 'The graphics context was lost.', sense: 'The browser does not allow using the graphics card.', torna: 'Reload' };

/** Un cartell a sobre de tot, amb un botó per tornar a carregar (1383): sense, la pàgina es quedava en blanc per sempre. */
export function avisGrafica(text: string): void {
  if (document.getElementById('avis-grafica')) return;
  const d = document.createElement('div'); d.id = 'avis-grafica';
  d.style.cssText = 'position:fixed;inset:0;z-index:20;display:grid;place-content:center;gap:22px;justify-items:center;padding:0 12vw;background:#0b0d10;color:#eef0f1;font:20px/1.5 system-ui,sans-serif;text-align:center';
  const p = document.createElement('p'); p.style.margin = '0'; p.textContent = text;
  const b = document.createElement('button'); b.textContent = AVISOS.torna; b.style.cssText = 'font:inherit;color:inherit;background:transparent;border:1px solid #eef0f188;border-radius:6px;padding:9px 26px;cursor:pointer';
  b.addEventListener('click', () => location.reload());
  d.append(p, b); document.body.append(d); document.exitPointerLock?.();
}

/** `confia()` deixa de vigilar els errors de WebGPU (es crida quan ja han anat bé els primers fotogrames). */
export async function creaRenderer(avisos?: AvisosGrafica): Promise<{ renderer: THREE.WebGPURenderer; backend: string; confia: () => void }> {
  if (avisos) Object.assign(AVISOS, avisos);
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: Q.has('webgl'), powerPreference: PREFS[INTENT] });
  // amb el menú de pausa obert, el bucle de la part no fa cap fotograma (gris/temps.ts)
  // (2026) si la finestra ha canviat de mida mentre es carregava, la part encara no escoltava `resize`: l'avís es torna a donar al primer fotograma
  let w = innerWidth, h = innerHeight, mesurat = false; addEventListener('resize', () => { if (mesurat) { w = innerWidth; h = innerHeight; } });
  const mida = () => { if (!mesurat) { mesurat = true; if (w !== innerWidth || h !== innerHeight) { w = innerWidth; h = innerHeight; dispatchEvent(new Event('resize')); } } };
  const bucle = renderer.setAnimationLoop.bind(renderer); renderer.setAnimationLoop = (f) => bucle(f && ((...a: Parameters<typeof f>) => { mida(); if (toca()) f(...a); }));
  let vigila = true;
  // en sortir de la pàgina (cada canvi de part recarrega), allibera la gràfica: si el navegador la desa sencera per tornar-hi (bfcache),
  // no s'hi queden les textures ni el context; i si s'hi torna, es recarrega (1482)
  // (en destruir-la salta «dispositiu perdut»: sortint, no és cap error i no s'ha de canviar a WebGL)
  let sortint = false;
  addEventListener('pagehide', () => { sortint = true; vigila = false; try { renderer.setAnimationLoop(null); renderer.dispose(); } catch { /* res */ } });
  addEventListener('pageshow', (e) => { if ((e as PageTransitionEvent).persisted) location.reload(); });
  const onError = renderer.onError.bind(renderer);
  renderer.onError = (e: any) => { if (sortint) return; onError(e); if (vigila && e.api === 'WebGPU') webgpuHaFallat(e.message); };
  const onDeviceLost = renderer.onDeviceLost.bind(renderer);
  // Si es perd mentre es juga (o amb WebGL, en qualsevol moment): sovint és la memòria de la gràfica (1383, 1384). La partida es desa
  // sola en sortir de la pàgina, així que n'hi ha prou de tornar a carregar.
  renderer.onDeviceLost = (e: any) => { if (sortint) return; onDeviceLost(e); if (vigila && e.api === 'WebGPU') webgpuHaFallat('dispositiu perdut: ' + e.message); else avisGrafica(AVISOS.perduda); };
  renderer.domElement.addEventListener('webglcontextlost', () => { if (!sortint) avisGrafica(AVISOS.perduda); });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.appendChild(renderer.domElement);
  try { await renderer.init(); } catch (e: any) {
    webgpuHaFallat(e?.message ?? String(e));
    // amb WebGL tampoc no hi ha context (el navegador el bloqueja després d'haver-lo perdut, o no en té): que ho digui amb paraules
    if (!recarregant) { avisGrafica(AVISOS.sense); console.error(e); return new Promise(() => {}); }
    throw e;
  }
  const backend = (renderer.backend as any).isWebGPUBackend ? 'WebGPU' : Q.has('sensewebgpu') ? 'WebGL2 (WebGPU ha fallat)' : 'WebGL2';
  return { renderer, backend, confia: () => { vigila = false; } };
}
