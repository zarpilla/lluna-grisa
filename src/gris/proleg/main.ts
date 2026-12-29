/**
 * El pròleg (1644; el guió, a _esbossos/lluna-grisa/guio.md): l'Iri s'acosta massa a una cosa que brilla. Un pla de la Llavor davant la lluna, la carlinga
 * per dins (es mira i s'hi va amb el ratolí i la W), la pluja al vidre, la vàlvula que es crema i la caiguda, amb el fre (la E). Acaba en negre, i la vall
 * comença com sempre, amb l'Iri dins del casc. Cap cara: només veus.
 * El carrega joc.ts en començar una partida, i no desa res. Com a prova, amb ?proleg; =fora, =carlinga, =prop, =cau, =para o =boira, més endavant.
 *
 * A estones es veu en gravat, com les pistes (gravat.ts): primer només la lluna, després només la carlinga i, quan tot falla, tot, anant i venint. Per
 * comparar: ?gravat=no (com abans), =cop (només quan falla la vàlvula) o =tot (el de sèrie).
 *
 * Són dues escenes: el que és lluny (espai.ts, en unitats de lluna) i el que és a prop (prop.ts, en metres), amb la càmera girada igual.
 */
import * as THREE from 'three/webgpu';
import { convertToTexture, dot, mix, mx_noise_float, pass, screenUV, smoothstep, time, uniform, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { creaRenderer } from '../../motor';
import { esborra } from '../desa';
import { Musica } from '../musica';
import { opcions } from '../opcions';
import { entraFora, passaA } from '../part';
import { posaControls } from '../pausa';
import { Resolucio } from '../quadre';
import { So } from '../so';
import { acabaDeReprendre, despres, tempsJoc } from '../temps';
import { T, Veus, type Linia } from '../veus';
import { Espai, SOL } from './espai';
import { Gravat } from './gravat';
import { AIGUA, AIRE, FORCA, PRESSIO, Prop, RUMB } from './prop';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp, lerp, smootherstep } = THREE.MathUtils;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000)), INICI = Q.get('proleg') || '';
if (Q.has('nou')) esborra();

el('estat').textContent = T.ui.proleg.carrega; el('ajuda').style.animation = 'none';      // (1804: la portada torna a ser la imatge de l'Iri amb la Llavor, com a la resta del joc)
const { renderer, confia } = await creaRenderer(T.ui.grafica); renderer.setClearColor(0x000000, 0); renderer.toneMappingExposure = 1.15;
const espai = new Espai(), prop = new Prop(); await Promise.all([espai.carrega(), prop.carrega()]);
const veus = new Veus(), so = new So(), musica = new Musica();

// ---- El quadre: el que és lluny, la boira, i a sobre el que és a prop; tot, amb un pèl de resplendor ----
const boira = uniform(0), llampec = uniform(0), dreta = uniform(V()), amunt = uniform(V()), endavant = uniform(V());
const pLluny = pass(espai.scene, espai.camera, { samples: 4 }), pProp = pass(prop.scene, prop.camera, { samples: 4 });
// la boira: més espessa com més lluny, clara cap al sol i amb núvols que passen
const cx = screenUV.x.sub(0.5).mul(2), cy = screenUV.y.sub(0.5).mul(-2), cap3 = endavant.add(dreta.mul(cx)).add(amunt.mul(cy)).normalize(), nuvol = mx_noise_float(cap3.mul(3.1).add(vec3(0, time.mul(0.35), 0))).mul(0.6).add(mx_noise_float(cap3.mul(8.5).add(vec3(time.mul(0.1), time.mul(0.9), 0))).mul(0.32));
const cel = mix(vec3(0.27, 0.32, 0.37), vec3(0.58, 0.64, 0.70), smoothstep(-0.7, 0.5, cap3.y)).mul(nuvol.mul(0.38).add(1)).add(vec3(1, 0.66, 0.42).mul(dot(cap3, uniform(SOL)).max(0).pow(5)).mul(0.65));
const zLluny = pLluny.getViewZNode().negate(), fons = mix(pLluny.rgb, cel, boira.mul(mix(0.52, 1, smoothstep(6, 200, zLluny))).mul(nuvol.mul(0.25).add(1)).clamp(0, 1)), junt = convertToTexture(vec4(fons.mul(pProp.a.oneMinus()).add(pProp.rgb), 1));
const tub = new THREE.RenderPipeline(renderer), vora = screenUV.sub(0.5).length();
const real = vec4(junt.rgb.add(bloom(junt, 0.42, 0.55, 1.0).rgb).mul(smoothstep(1.05, 0.35, vora).mul(0.35).add(0.65)).add(vec3(1, 0.85, 0.7).mul(llampec)), 1); tub.outputNode = real;
const grav = new Gravat(renderer, prop.scene, prop.camera, real, fons, zLluny, espai.vall, boira), GRAVAT = Q.get('gravat') ?? 'tot';
const qualitat = new Resolucio(renderer, { vores: 'mostres' }, [espai.scene, prop.scene]);

// ---- On és la nau: al voltant de la vall, i a quina distància ----
/** De cara a la vall amb el sol per l'esquerra i Hèlix al darrere. */
const AZ = 0.708, EL = 0.575, LLUNY = 2600, PROP = 150;
const nau = { az: AZ, el: EL, dist: LLUNY, guinyada: 0, capcineig: 0, tomb: 0, vel: 0 }, cap = { x: 0, y: 0 }, nasQ = new THREE.Quaternion(), capQ = new THREE.Quaternion(), M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), mira = V();
type Pla = 'portada' | 'fora' | 'dins' | 'para' | 'res';
const e = { pla: 'portada' as Pla, t: 0, tPla: 0, cau: -1, sotrac: 0, boira: 0, potFre: false, freT: 0, freFet: false, plou: 0, acabat: false, ajuda: 0, /** ja s'ha dit tot: la Llavor hi va més de pressa encara que no es toqui la W */ pressa: false };
const posaPla = (p: Pla) => { e.pla = p; e.tPla = 0; prop.mostra(p === 'dins' ? 'dins' : p === 'fora' || p === 'para' ? 'fora' : 'res'); };
const pos = (az: number, elv: number, d: number, o = V()) => o.set(Math.cos(elv) * Math.sin(az), Math.sin(elv), Math.cos(elv) * Math.cos(az)).multiplyScalar(d).add(espai.vall);
const negre = (si: boolean, s = 0.6) => { const f = el('foscor'); f.style.transition = `opacity ${s}s`; f.classList.toggle('fora', !si); f.classList.toggle('negre', si); };

/** On cau a la pantalla (de 0 a 1, de dalt a baix) un punt de la carlinga: des d'allà s'escampa la tinta. */
const desDe = (p: THREE.Vector3) => { const v = p.clone().applyMatrix4(prop.carlinga.matrixWorld).project(prop.camera); grav.centre.value.set(clamp(v.x * 0.5 + 0.5, 0, 1), clamp(0.5 - v.y * 0.5, 0, 1)); }, desDelRaig = () => { const v = espai.vall.clone().project(espai.camera); grav.centre.value.set(clamp(v.x * 0.5 + 0.5, 0, 1), clamp(0.5 - v.y * 0.5, 0, 1)); };
/** Gravat i realitat, anant i venint mentre la nau cau: els segons de cadascun, començant pel gravat. Mai més de dos canvis per segon, que no faci pampallugues. */
const batec = async (temps: number[], viu: () => boolean) => { let si = true; for (const s of temps) { if (!viu() || e.acabat) return; grav.va(si ? 1 : 0, si ? 1 : 0); so.cop(si ? 210 : 420, 0.12, 0.35); e.sotrac = Math.max(e.sotrac, 0.8); si = !si; await espera(s); } };

// ---- Les tecles i el ratolí ----
const tecles = new Set<string>(); posaControls(() => 'proleg');
const engega = () => { so.engega(); so.repren(); if (!Q.has('sensemusica')) { musica.engega(); musica.repren(); } };
window.addEventListener('keydown', (v) => { tecles.add(v.code); if (v.repeat || el('portada')) return; if (v.code === 'Enter' || v.code === 'NumpadEnter') void surt(); if (v.code === 'KeyE' && !e.potFre) veus.avanca(); });
window.addEventListener('keyup', (v) => tecles.delete(v.code)); window.addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { if (el('portada') || e.acabat) return; veus.avanca(); if (!document.pointerLockElement) void renderer.domElement.requestPointerLock()?.catch?.(() => {}); });
window.addEventListener('mousemove', (v) => { if (!document.pointerLockElement || e.pla !== 'dins') return; const k = 0.0019 * opcions.ratoli; cap.x = clamp(cap.x - v.movementX * k, -1.25, 1.25); cap.y = clamp(cap.y - v.movementY * k, -0.85, 0.65); });
window.addEventListener('resize', mida); function mida(): void { for (const c of [espai.camera, prop.camera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } renderer.setSize(innerWidth, innerHeight); }

/** Cap a la vall (part.ts): el títol, i l'Iri que es desperta dins del casc. */
async function surt(): Promise<void> {
  if (e.acabat) return; e.acabat = true; negre(true, 0.5); so.ambient(0, { vent: 0, dins: true, bomba: 0, radio: 0, aigua: 0, motor: 0, passes: 0 }); musica.posaVolum(0); await espera(0.7);
  try { sessionStorage.setItem('lluna-grisa-proleg', 'fet'); } catch { /* res */ }
  const n = new URLSearchParams(); for (const k of ['gris', 'sensemusica']) if (Q.has(k)) n.set(k, Q.get(k)!); passaA('inici', location.pathname + (n.size ? `?${n}` : ''));
}

// ---- L'escena ----
const diu = (...l: Linia[]) => veus.diu(...l), fins = async (f: () => boolean) => { while (!f() && !e.acabat) await espera(0.05); }, ja = (p: string) => ['fora', 'carlinga', 'prop', 'cau', 'para', 'boira'].indexOf(INICI) >= ['fora', 'carlinga', 'prop', 'cau', 'para', 'boira'].indexOf(p);
async function escena(): Promise<void> {
  if (!ja('fora')) { negre(true, 0.9); await espera(1.6); so.cop(1900, 0.12, 0.12); await diu('pl-ruta'); await espera(0.5); await diu('pl-mica'); await espera(0.9); if (e.acabat) return; }
  if (!ja('carlinga')) {      // 1 · la Llavor passa cap a la lluna
    posaPla('fora'); negre(false, 2.2); musica.posa('vall'); musica.aviat(3); await espera(3.6); await diu('pl-mirar'); await espera(0.4); await diu('pl-miro'); await fins(() => e.tPla > 11.5); if (e.acabat) return;
    negre(true, 0.25); await espera(0.35);
  }
  posaPla('dins'); negre(false, 0.5); if (!Q.has('sensemusica')) musica.posa('vall');
  if (!ja('prop')) {      // 2 · a la carlinga, i s'hi va
    e.ajuda = 9; await espera(3.2); await diu('pl-que'); await espera(0.5); await diu('pl-res'); await espera(1.6); if (GRAVAT === 'tot') { desDelRaig(); grav.va(0, 1, 1.1); } await diu('pl-brilla'); await espera(0.9); void diu('pl-nobrilla'); await espera(0.8); desDelRaig(); grav.va(0, 0, 0.9); await fins(() => !veus.parlant); await fins(() => nau.dist < 900);
    await espera(1.2); await diu('pl-sembla'); await espera(0.7); await diu('pl-no'); await espera(1.1); await diu('pl-mentida'); e.pressa = true; await fins(() => nau.dist < PROP * 1.25);
  } else nau.dist = PROP * 1.2;
  if (e.acabat) return;
  if (!ja('cau')) {      // 3 · gotes al vidre
    e.plou = 0.5; await espera(2.6); e.plou = 1; if (GRAVAT === 'tot') { grav.centre.value.set(0.5, 0); grav.va(1, 0, 0.8); } await diu('pl-plou'); await espera(0.7); grav.va(0, 0, 0.5); radio = 1; await diu('pl-tall'); await espera(1.4); e.plou = 1.6; await espera(1.2);
  } else { e.plou = 1.6; for (let i = 0; i < 170; i++) prop.gota(); }
  if (e.acabat) return;
  // 4 · la vàlvula
  radio = 0; musica.posaVolum(0); llampec.value = 0.9; so.avaria(); e.sotrac = 1; prop.corrent = 0; prop.alarma = 1; prop.motor = 0; e.cau = 0; Object.assign(prop.rellotges, { [AIGUA]: 0.0, [FORCA]: 0.0, [PRESSIO]: 0.22 }); prop.roig(1, 1);
  const ambG = GRAVAT !== 'no'; let batega = true; if (ambG && !ja('para')) void batec([1.3, 0.7, 0.9, 1.1, 0.6, 0.8, 0.6, 9], () => batega);
  if (!ja('para')) {
    await espera(1.6); await diu('pl-ara-no'); await espera(1.4); await diu('pl-vent'); await espera(0.8); batega = false; e.potFre = true; prop.freCrida = 1; if (ambG) { prop.roig(0, 1); prop.roig(1, 0); grav.alarma.value = 0; desDe(V(0.27, 0.30, -0.50)); grav.va(1, 1, 0.7); } void diu('pl-fre'); const limit = tempsJoc() + 14000; await fins(() => e.freFet || tempsJoc() > limit); if (e.acabat) return; e.potFre = false; prop.freCrida = 0;
    if (!e.freFet) for (let k = 0; k < 12; k++) { prop.fre = Math.max(prop.fre, k / 11); await espera(0.03); }      // (si no l'estira, l'estirada de la caiguda ho fa sola: cap atzucac)
    so.cop(320, 0.2, 0.7); await espera(0.45);
  }
  if (!ja('boira')) {      // 5 · per fora, el paracaigudes
    posaPla('para'); if (ambG) { grav.va(1, 1); despres(() => { if (e.pla !== 'para') return; grav.centre.value.set(0.62, 0.55); grav.va(0, 0, 0.5); }, 1100); } so.cop(140, 0.9, 0.9); so.cop(520, 0.35, 0.5); await espera(4.4); if (e.acabat) return;
  }
  // 6 · la boira, i a terra
  posaPla('dins'); grav.va(0, 0); grav.alarma.value = 1; prop.roig(0, 0); e.sotrac = 0.8; so.cop(90, 0.7, 0.7); e.cau = Math.max(e.cau, 20); await espera(2); if (ambG) { grav.centre.value.set(0.5, 0.45); grav.va(1, 1, 1.2); tancaT = 0; } await diu('pl-nomes'); await espera(0.9); if (e.acabat) return;
  llampec.value = 0.6; negre(true, 0.06); so.cop(60, 1.6, 1); so.cop(300, 0.9, 0.9); e.acabat = true; so.ambient(0, { vent: 0, dins: true, bomba: 0, radio: 0, aigua: 0, motor: 0, passes: 0 });
  await espera(0.5); so.cop(180, 0.6, 0.6); await espera(0.45); so.cop(800, 0.5, 0.3); await espera(0.7); so.cop(240, 0.4, 0.35); await espera(1.7); e.acabat = false; await surt();
}
let radio = 0, tocs = 0, /** des de quan la tinta ho va tapant tot, al final (−1: encara no) */ tancaT = -1;

function pas(dt: number): void {
  e.t += dt; e.tPla += dt; const t = e.t, cau = e.cau >= 0;
  e.sotrac = damp(e.sotrac, cau ? 0.32 : 0, cau ? 1.4 : 2, dt); llampec.value = damp(llampec.value, 0, 5, dt);
  if (tancaT >= 0) { tancaT += dt; grav.tinta.value = smootherstep(tancaT, 0.9, 2.8); }
  // ---- la nau ----
  if (e.pla === 'dins' && !cau) {
    const dona = tecles.has('KeyW') || tecles.has('ArrowUp'); prop.gas = damp(prop.gas, dona ? 1 : 0.25, 4, dt); nau.vel = damp(nau.vel, dona ? 0.10 : e.pressa ? 0.085 : 0.036, 1.6, dt); const v = nau.vel * smootherstep(nau.dist, PROP * 0.96, PROP * 1.7);
    nau.dist *= Math.exp(-dt * v); nau.guinyada = damp(nau.guinyada, clamp(cap.x * 0.6, -0.34, 0.34), 0.9, dt); nau.capcineig = damp(nau.capcineig, clamp(cap.y * 0.4, -0.05, 0.12), 0.9, dt);
    nau.az = clamp(nau.az - nau.guinyada * nau.vel * dt * 1.5, AZ - 0.24, AZ + 0.24); nau.el = clamp(nau.el + nau.capcineig * nau.vel * dt * 1.5, EL - 0.05, EL + 0.1); nau.tomb = damp(nau.tomb, nau.guinyada * 0.55 + Math.sin(t * 0.31) * 0.02, 1.4, dt);
    Object.assign(prop.rellotges, { [RUMB]: 0.5 - nau.guinyada, [FORCA]: 0.22 + prop.gas * 0.55, [AIGUA]: 0.71 - 0.12 * (1 - nau.dist / LLUNY), [AIRE]: 0.83 });
  } else if (cau) {
    e.cau += dt; const c = e.cau; nau.dist = damp(nau.dist, 46, 0.10, dt); nau.tomb += dt * (0.55 * Math.exp(-c * 0.12) * (e.pla === 'dins' && !prop.para.visible ? 1 : 0.1)); nau.guinyada = Math.sin(c * 0.9) * 0.16; nau.capcineig = -0.10 + Math.sin(c * 1.3) * 0.08;
    if (prop.para.visible && e.pla === 'dins') nau.tomb = damp(nau.tomb, Math.sin(c * 1.7) * 0.18, 3, dt); prop.rellotges[AIGUA] = Math.max(0, Math.sin(c * 31) * 0.012); prop.rellotges[AIRE] = 0.5 + Math.sin(c * 2) * 0.1; prop.rellotges[RUMB] = 0.5 + Math.sin(c * 1.1) * 0.4;
  }
  e.boira = !cau ? 0 : e.pla === 'para' ? 0.80 : prop.para.visible ? 0.97 : 0.62 * smootherstep(e.cau, 2, 13); boira.value = damp(boira.value, e.boira, e.tPla < 0.1 ? 60 : 1.2, dt); prop.boira(boira.value); espai.net.value = clamp(1 - boira.value * 1.7, 0, 1);
  espai.forca.value = 0.62 + 0.10 * Math.sin(t * 0.6);

  // ---- la pluja i el fre ----
  if (e.plou && e.pla === 'dins') { tocs -= dt; if (tocs < 0) { const n = e.plou < 1 ? 1 : e.plou < 1.5 ? 2 : 5; for (let i = 0; i < n; i++) prop.gota(); tocs = (e.plou < 1 ? 0.16 + Math.random() * 0.34 : 0.05 + Math.random() * 0.1); so.cop(2600 + Math.random() * 2600, 0.03, 0.05 + Math.random() * 0.09); if (Math.random() < 0.4) so.to(1500 + Math.random() * 900, 900, 0.04, 0.02); } }
  prop.plou = damp(prop.plou, !e.plou ? 0 : cau ? 7 : 0.6, 1, dt);
  if (e.potFre && !e.freFet) { const abans = prop.fre; prop.fre = clamp(prop.fre + dt * (tecles.has('KeyE') ? 1.7 : -2.5), 0, 1); if (!abans && prop.fre) so.cop(1300, 0.06, 0.25); if (prop.fre >= 1) e.freFet = true; }

  // ---- les càmeres ----
  const C = espai.camera, P = prop.camera, s = e.sotrac, tr = (k: number) => (Math.sin(t * (31 + k * 7)) + Math.sin(t * (47 + k * 5) + k)) * 0.5;
  if (e.pla === 'dins' || e.pla === 'res') {
    pos(nau.az, nau.el, nau.dist, C.position); M.lookAt(C.position, mira.copy(espai.vall), C.up); nasQ.setFromRotationMatrix(M).multiply(capQ.setFromEuler(E.set(nau.capcineig - 0.055 + tr(1) * 0.012 * s, nau.guinyada + tr(2) * 0.01 * s, nau.tomb + tr(3) * 0.012 * s)));
    prop.carlinga.quaternion.copy(nasQ); prop.carlinga.position.set(0, 0, 0); C.quaternion.copy(nasQ).multiply(capQ.setFromEuler(E.set(cap.y * 0.9 + tr(4) * 0.02 * s, cap.x * 0.9 + tr(5) * 0.02 * s, tr(6) * 0.014 * s)));
    P.position.set(tr(7) * 0.012 * s, tr(8) * 0.014 * s + Math.sin(t * 0.9) * 0.0015, 0.02).applyQuaternion(nasQ);
  } else {
    // la portada (la lluna sola), la Llavor que passa, i el paracaigudes amb el raig al darrere
    const para = e.pla === 'para', u = e.tPla; if (para) pos(AZ + 0.5 - u * 0.012, 0.30, 74 - u * 1.5, C.position); else pos(AZ - 0.05 + u * 0.0016, EL, (e.pla === 'fora' ? 2850 : 3300) - u * 9, C.position);
    M.lookAt(C.position, mira.copy(espai.vall).add(V(0, para ? 17 : 0, 0)), C.up); C.quaternion.setFromRotationMatrix(M).multiply(capQ.setFromEuler(E.set(para ? 0 : 0.10, para ? 0.10 : e.pla === 'fora' ? -0.13 : 0.37, para ? Math.sin(u * 1.1) * 0.012 : 0))); P.position.set(0, 0, 0);
    if (e.pla === 'fora') { const k = u / 13, z = -4.2 - 62 * k ** 1.7 * 1.6, n = prop.nau; n.position.set(lerp(5.6, -3.2, Math.min(1, k * 1.05)) , lerp(-2.9, -2.2, k), z).applyQuaternion(C.quaternion); n.quaternion.copy(C.quaternion).multiply(capQ.setFromEuler(E.set(0.02, 0.20 - k * 0.14, 0.16 - k * 0.22 + Math.sin(u * 0.7) * 0.02))); prop.motor = 1; }
    if (para) { const n = prop.nau, o = Math.min(1, u / 0.55), k = o < 1 ? 0.12 + 0.9 * o * o : 1 + 0.12 * Math.exp(-(u - 0.55) * 3) * Math.cos((u - 0.55) * 11); prop.obrePara(k); n.position.set(3.6 - u * 0.35, -2.6 - u * 0.9, -26).applyQuaternion(C.quaternion); n.quaternion.copy(C.quaternion).multiply(capQ.setFromEuler(E.set(-0.95 + Math.sin(u * 1.7) * 0.05, 0.55, Math.sin(u * 1.3) * 0.10))); }
  }
  C.updateMatrixWorld(); { const m = C.matrixWorld.elements, h = Math.tan(C.fov * Math.PI / 360); dreta.value.set(m[0], m[1], m[2]).multiplyScalar(h * C.aspect); amunt.value.set(m[4], m[5], m[6]).multiplyScalar(h); endavant.value.set(-m[8], -m[9], -m[10]); } P.quaternion.copy(C.quaternion); P.updateMatrixWorld(); prop.neva = e.pla === 'dins' && (nau.dist < 700 || cau) || e.pla === 'para';
  espai.pas(); prop.pas(dt, t, { nas: e.pla === 'dins' ? nasQ : C.quaternion, velocitat: cau ? 1.5 : 0.10 + nau.vel * 2.4, guinyada: nau.guinyada, capcineig: nau.capcineig });

  // ---- el so i els rètols ----
  const dins = e.pla === 'dins', callat = e.pla === 'portada' || e.acabat; if (!callat) so.ambient(dt, { vent: cau ? Math.min(1.6, 0.25 + e.cau * 0.12) * (dins ? 7 : 1) : 0, dins, bomba: 0, radio: radio + (veus.parlant ? 0.12 : 0), aigua: e.plou && dins ? (cau ? 0.7 : 0.15) : 0, motor: cau ? 0 : dins ? 0.55 + prop.gas * 0.5 : 0.3, passes: 0 }); musica.actualitza(false);
  e.ajuda -= dt; const aj = dins && e.ajuda > 0 ? T.ui.proleg.ajuda : e.pla === 'fora' && e.tPla > 1.5 && e.tPla < 8 ? T.ui.proleg.salta : ''; if (el('ajuda').innerHTML !== aj) el('ajuda').innerHTML = aj;
  el('accio').classList.toggle('hi', e.potFre && !e.freFet && !e.acabat); if (e.potFre) el('accio').innerHTML = `<kbd>E</kbd> ${T.accions.plFre}`;
}

const pintaGravat = (dt: number) => grav.pinta(dt, prop.nau.visible ? prop.nau : prop.carlinga, espai.camera.matrixWorld);

// ---- Tot a punt darrere la portada: cada pla, pintat un cop, que el primer fotograma no faci cap estrebada ----
for (const p of ['dins', 'para', 'fora', 'portada'] as Pla[]) { posaPla(p); prop.neva = true; prop.gota(); prop.obrePara(1); pas(1 / 60); tub.render(); if (GRAVAT !== 'no') for (const k of [0.5, 1]) { grav.va(k, k); pintaGravat(0); } await new Promise((r) => requestAnimationFrame(r)); }
grav.va(0, 0); prop.obrePara(0); prop.treuGotes(); boira.value = 0; let abans = performance.now(), frame = 0;
el('foscor').style.transition = 'opacity 1.6s'; el('foscor').classList.add('fora');
renderer.setAnimationLoop(() => {
  const ara = performance.now(), ms = acabaDeReprendre() ? 16 : ara - abans; abans = ara; if (++frame === 120) confia();
  qualitat.pas(ms, e.tPla < 0.5 || e.pla === 'portada'); const dt = Math.min(ms / 1000, 1 / 20); pas(dt); if (!pintaGravat(dt)) tub.render();
});
if (Q.has('proleg')) (window as any).proleg = { grav, e, nau, cap, prop, espai, tecles, veus };
await entraFora(renderer.domElement, engega);
// (1804) la imatge es fon cap al negre amb què comença l'escena: a sota ja és tot fosc, i la lluna no es veu fins que toca
{ const p = el('portada'); negre(true, 0); p.style.transition = 'opacity .9s'; p.style.pointerEvents = 'none'; p.style.opacity = '0'; await espera(0.95); p.remove(); }
void escena();
