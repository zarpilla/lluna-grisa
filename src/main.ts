/**
 * Tèbia · proves tècniques (fase 0 del pla, _esbossos/tebia/pla.md).
 *
 * Una sola escena amb les quatre proves: el terreny en streaming, la Bruna, el cel amb la densitat de l'aire i l'herba.
 *   ?webgl          força WebGL2 (per comparar amb WebGPU)
 *   ?gpu=alta       demana a WebGPU només la gràfica potent; ?gpu=baixa, només la integrada (per defecte, vegeu preferencies())
 *   ?demo           la Bruna corre 1 km en línia recta sola, l'aire passa d'humit a sec, i al final surten les mesures
 *   ?herba=0        sense herba; ?herba=512 una graella més petita (512² brins)
 *   ?g=3.4          la gravetat
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Atmosfera } from './atmosfera';
import { Terreny } from './terreny';
import { Roques } from './roques';
import { Herba } from './herba';
import { Bruna, type Entrada } from './bruna';
import { Mesures } from './mesures';
import { Fn, vec3, mix, positionWorld, mx_noise_float, time, float, smoothstep, cameraPosition, length } from 'three/tsl';
import { cs } from './tsl';

const Q = new URLSearchParams(location.search);
const DEMO = Q.has('demo');
const N_HERBA = Number(Q.get('herba') ?? 1024);
/** On comença (un prat amb parets de roca a tocar, mirant cap al llac) i el recorregut de la demo (1 km en línia recta). */
const LLOC = new THREE.Vector3(-280, 0, -100);
const INICI = new THREE.Vector3(-480, 0, 120), FINAL = new THREE.Vector3(520, 0, 120);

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
  console.warn(`Tèbia: WebGPU ha fallat amb ${PREFS[INTENT]} (${motiu}); torno a provar amb ${q.has('webgl') ? 'WebGL2' : PREFS[INTENT + 1]}`);
  location.replace(location.pathname + '?' + q.toString().replace(/=(&|$)/g, '$1') + location.hash);
}

const estat = document.getElementById('estat')!;
const posaEstat = (s: string) => { estat.textContent = s; };

async function main() {
  posaEstat('Preparant el motor…');
  await RAPIER.init();
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: Q.has('webgl'), powerPreference: PREFS[INTENT] });
  // la xarxa de seguretat: vigila els errors de WebGPU des que arrenca fins als primers fotogrames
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

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.15, 6000);
  const fisica = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const atm = new Atmosfera(scene);
  const ter = new Terreny(scene, atm, fisica);
  posaEstat('Baixant el món…');
  await ter.inicia();
  const roques = new Roques(scene, atm, fisica);
  await roques.inicia();
  const herba = N_HERBA > 0 ? new Herba(atm, ter, N_HERBA, 102.4 / N_HERBA) : null;
  if (herba) scene.add(herba.mesh);
  scene.add(feAigua(ter, atm));

  // espera els trossos del voltant de l'inici abans de deixar-la caure
  const COMENCA = DEMO ? INICI : LLOC;
  camera.position.copy(COMENCA).add(new THREE.Vector3(0, 40, 6));
  posaEstat('Carregant el voltant…');
  const t0 = performance.now();
  while (true) {
    ter.actualitza(camera.position, COMENCA);
    const h = ter.alcada(COMENCA.x, COMENCA.z);
    if (!Number.isNaN(h) && ter.pendents === 0 && ter.trossos.size > 40) { COMENCA.y = h; break; }
    await new Promise((r) => setTimeout(r, 30));
  }
  const tCarrega = performance.now() - t0;
  const bruna = new Bruna(fisica);
  await bruna.inicia(scene, COMENCA.clone().add(new THREE.Vector3(0, 0.3, 0)));
  ter.actualitza(camera.position, bruna.pos);
  roques.actualitza(bruna.pos);
  fisica.step();
  // compila els materials abans de començar (si no, el primer cop que es veu cada cosa fa una estrebada)
  posaEstat('Compilant els shaders…');
  await renderer.compileAsync(scene, camera);
  estat.remove();

  // ---- Les tecles i el ratolí ----
  const tecles = new Set<string>();
  window.addEventListener('keydown', (e) => { tecles.add(e.code); if (e.code === 'BracketLeft' || e.code === 'BracketRight') e.preventDefault(); });
  window.addEventListener('keyup', (e) => tecles.delete(e.code));
  let yaw = DEMO ? Math.PI * 1.5 : -1.17, pitch = -0.12, dist = 5.5;
  renderer.domElement.addEventListener('click', () => renderer.domElement.requestPointerLock());
  window.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== renderer.domElement) return;
    yaw -= e.movementX * 0.0025; pitch = THREE.MathUtils.clamp(pitch - e.movementY * 0.0022, -1.2, 0.9);
  });
  window.addEventListener('wheel', (e) => { dist = THREE.MathUtils.clamp(dist + e.deltaY * 0.005, 2.5, 14); });
  window.addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

  (window as any).__dbg = { renderer, scene, camera, atm, ter, bruna, herba, vista: (y: number, p: number, d: number) => { yaw = y; pitch = p; dist = d; } };
  const panell = new Panell(atm, backend);
  const mesures = new Mesures();
  const demo = DEMO ? { t: 0, durada: (FINAL.x - INICI.x) / ESPRINT_DEMO } : null;

  const camPos = new THREE.Vector3().copy(bruna.pos).add(new THREE.Vector3(5, 3, 0));
  const mira = new THREE.Vector3();
  const rellotge = new THREE.Timer();
  let frame = 0;
  renderer.setAnimationLoop(() => {
    rellotge.update();
    const dtReal = rellotge.getDelta(), dt = Math.min(dtReal, 1 / 20);
    mesures.afegeix(dtReal * 1000);
    frame++;
    if (frame === 120) vigila = false;

    if (demo) {
      demo.t += dt;
      const k = Math.min(1, demo.t / demo.durada);
      const x = INICI.x + (FINAL.x - INICI.x) * k, z = INICI.z;
      const h = ter.alcada(x, z);
      if (!Number.isNaN(h)) bruna.teletransporta(new THREE.Vector3(x, h, z));
      // la Bruna «corre» (sense física, per mesurar el streaming i no si se n'enfila)
      bruna.vel.set(ESPRINT_DEMO, 0, 0); (bruna as any).rumb = Math.PI / 2; (bruna as any).anima(dt);
      atm.posa(1 - k);
      yaw = Math.PI / 2 + Math.PI * 0.85 + Math.sin(demo.t * 0.3) * 0.25;
      if (k >= 1 && !mesures.acabat) acabaDemo(mesures, ter, backend, tCarrega, renderer);
    } else {
      const e: Entrada = {
        z: (tecles.has('KeyW') || tecles.has('ArrowUp') ? 1 : 0) - (tecles.has('KeyS') || tecles.has('ArrowDown') ? 1 : 0),
        x: (tecles.has('KeyD') || tecles.has('ArrowRight') ? 1 : 0) - (tecles.has('KeyA') || tecles.has('ArrowLeft') ? 1 : 0),
        salta: tecles.has('Space'), esprint: tecles.has('ShiftLeft') || tecles.has('ShiftRight'), camina: tecles.has('ControlLeft') || tecles.has('KeyC'),
      };
      if (tecles.has('BracketLeft')) atm.posa(atm.densitat - dt * 0.25);
      if (tecles.has('BracketRight')) atm.posa(atm.densitat + dt * 0.25);
      bruna.pas(dt, e, yaw);
    }
    fisica.step();

    // la càmera: darrere la Bruna, sense entrar a terra ni a les roques
    mira.lerp(new THREE.Vector3(bruna.pos.x, bruna.pos.y + 1.45, bruna.pos.z), 1 - Math.exp(-dt * 14));
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    let d = dist;
    const hit = fisica.castRay(new RAPIER.Ray(mira, dir), dist + 0.3, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
    if (hit) d = Math.max(0.8, hit.timeOfImpact - 0.3);
    camPos.copy(mira).addScaledVector(dir, d);
    const hT = ter.alcada(camPos.x, camPos.z); if (!Number.isNaN(hT)) camPos.y = Math.max(camPos.y, hT + 0.4);
    camera.position.copy(camPos); camera.lookAt(mira);

    ter.actualitza(camera.position, bruna.pos);
    if (frame % 15 === 0) roques.actualitza(bruna.pos);
    herba?.actualitza(camera.position);
    atm.segueix(bruna.pos);
    renderer.render(scene, camera);
    if (frame % 10 === 0) panell.mostra(mesures, ter, bruna, renderer, roques.ambFisica);
  });
}
const ESPRINT_DEMO = 8;

/** L'aigua del llac: un pla amb el nivell que mana l'atmosfera (baixa quan l'aire marxa). */
function feAigua(ter: Terreny, atm: Atmosfera): THREE.Mesh {
  const L = ter.info.llac;
  const g = new THREE.PlaneGeometry(L.rx * 2.6, L.rz * 2.6, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.06, metalness: 0.0, transparent: true });
  m.colorNode = Fn(() => {
    const ona = mx_noise_float(positionWorld.xz.mul(0.08).add(time.mul(0.05))).mul(0.5).add(0.5);
    return mix(cs(0.10, 0.20, 0.26), cs(0.20, 0.32, 0.36), ona);
  })();
  m.opacityNode = Fn(() => mix(float(0.55), float(0.92), smoothstep(5, 80, length(positionWorld.sub(cameraPosition)))))();
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(L.x, 0, L.z);
  mesh.onBeforeRender = () => { mesh.position.y = atm.aigua.value as number; mesh.visible = (atm.aigua.value as number) > L.fons + 0.05; };
  return mesh;
}

function acabaDemo(m: Mesures, ter: Terreny, backend: string, tCarrega: number, renderer: THREE.WebGPURenderer) {
  m.acabat = true;
  const r = m.resum();
  const t = ter.temps.slice().sort((a, b) => a - b);
  const res = {
    backend, gpu: (renderer.backend as any).adapter?.info?.description ?? (renderer.backend as any).adapter?.info?.device ?? '',
    pantalla: `${innerWidth}×${innerHeight}@${Math.min(devicePixelRatio, 1.5)}`, herba: N_HERBA,
    carrega_inicial_ms: Math.round(tCarrega), ...r,
    trossos_carregats: ter.carregats, tros_ms_mitjana: Math.round(t.reduce((a, b) => a + b, 0) / Math.max(1, t.length)), tros_ms_p95: Math.round(t[Math.floor(t.length * 0.95)] ?? 0),
    crides: renderer.info.render.drawCalls, triangles: renderer.info.render.triangles,
  };
  (window as any).__tebia = { resultat: res };
  console.log('RESULTAT', JSON.stringify(res));
  const el = document.createElement('pre'); el.id = 'resultat'; el.textContent = JSON.stringify(res, null, 2); document.body.appendChild(el);
}

class Panell {
  private el = document.getElementById('panell')!;
  private densitat = document.getElementById('densitat') as HTMLInputElement;
  constructor(private atm: Atmosfera, private backend: string) {
    this.densitat.addEventListener('input', () => atm.posa(Number(this.densitat.value) / 100));
  }
  mostra(m: Mesures, ter: Terreny, b: Bruna, r: THREE.WebGPURenderer, cossos: number) {
    const s = m.finestra();
    if (document.activeElement !== this.densitat) this.densitat.value = String(Math.round(this.atm.densitat * 100));
    this.el.textContent =
      `${this.backend} · ${s.fps.toFixed(0)} fps · ${s.mitjana.toFixed(1)} ms (pitjor ${s.pitjor.toFixed(0)} ms)\n` +
      `trossos ${ter.trossos.size} (+${ter.pendents}) · crides ${r.info.render.drawCalls} · triangles ${(r.info.render.triangles / 1e6).toFixed(2)} M\n` +
      `roques amb física ${cossos} · ${b.estat} · resistència ${'▮'.repeat(Math.ceil(b.resistencia))}${'▯'.repeat(Math.max(0, b.resistMax - Math.ceil(b.resistencia)))}\n` +
      `aire ${(this.atm.densitat * 100).toFixed(0)}% · x ${b.pos.x.toFixed(0)} z ${b.pos.z.toFixed(0)} alt ${b.pos.y.toFixed(1)} m`;
  }
}

main().catch((e) => { posaEstat('Error: ' + (e?.message ?? e)); console.error(e); });
