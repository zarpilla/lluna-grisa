/**
 * El pròleg (1644; el guió, a _esbossos/lluna-grisa/guio.md): l'Iri s'acosta massa a una cosa que brilla. La Llavor que surt de la ruta, el vol arran de
 * cràters (vol.ts: es pilota amb el ratolí i la W), la pluja al vidre, la vàlvula que es crema i la caiguda, amb el fre (la E). Un minut. Acaba en negre, i
 * la vall comença com sempre, amb l'Iri dins del casc. Cap cara: només veus.
 * El carrega joc.ts en començar una partida, i no desa res. Com a prova, amb ?proleg; =fora, =carlinga, =prop, =cau, =para o =boira, més endavant.
 *
 * Es va provar de veure'n trossos en gravat, com les pistes (gravat.ts), i l'usuari va preferir la vista real (2026-12-29). Per
 * comparar: ?gravat=fre (el fre i el paracaigudes que s'obre), =cop (anant i venint, des que falla la vàlvula) o =tot (i la lluna, abans).
 *
 * Són dues escenes: el que és lluny (espai.ts, en unitats de lluna) i el que és a prop (prop.ts, en metres), amb la càmera girada igual.
 */
import * as THREE from 'three/webgpu';
import { convertToTexture, dot, float, mix, mx_noise_float, pass, screenUV, smoothstep, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { creaRenderer } from '../../motor';
import { esborra } from '../desa';
import { opcions } from '../opcions';
import { entraFora, passaA } from '../part';
import { posaControls, posaSalta } from '../pausa';
import { Resolucio } from '../quadre';
import { So } from '../so';
import { BATEC, PAMPALLUGA, PAMPALLUGA_E, POLSOS } from '../so-avaria';
import { acabaDeReprendre, despres, tempsJoc } from '../temps';
import { T, Veus, type Linia } from '../veus';
import { Espai, SOL } from './espai';
import { Gravat } from './gravat';
import { AIGUA, AIRE, FORCA, PRESSIO, Prop, RUMB } from './prop';
import { MusicaVol } from './musica-vol';
import { ARRIBA, ATURA, Vol } from './vol';

const Q = new URLSearchParams(location.search), el = (id: string) => document.getElementById(id)!, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp, lerp, smootherstep } = THREE.MathUtils;
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000)), INICI = Q.get('proleg') || '';
if (Q.has('nou')) esborra();

el('estat').textContent = T.ui.proleg.carrega; el('ajuda').style.animation = 'none';      // (1804: la portada torna a ser la imatge de l'Iri amb la Llavor, com a la resta del joc)
const { renderer, confia } = await creaRenderer(T.ui.grafica); renderer.setClearColor(0x000000, 0); renderer.toneMappingExposure = 1.15;
const espai = new Espai(), prop = new Prop(); await Promise.all([espai.carrega(), prop.carrega()]);
const veus = new Veus(), so = new So(), musica = new MusicaVol();

// ---- El quadre: el que és lluny, la boira, i a sobre el que és a prop; tot, amb un pèl de resplendor ----
const boira = uniform(0), llampec = uniform(0), dreta = uniform(V()), amunt = uniform(V()), endavant = uniform(V());
const pLluny = pass(espai.scene, espai.camera, { samples: 4 }), pProp = pass(prop.scene, prop.camera, { samples: 4 });
// la boira: més espessa com més lluny, clara cap al sol i amb núvols que passen
const cx = screenUV.x.sub(0.5).mul(2), cy = screenUV.y.sub(0.5).mul(-2), cap3 = endavant.add(dreta.mul(cx)).add(amunt.mul(cy)).normalize(), nuvol = mx_noise_float(cap3.mul(3.1).add(vec3(0, time.mul(0.35), 0))).mul(0.6).add(mx_noise_float(cap3.mul(8.5).add(vec3(time.mul(0.1), time.mul(0.9), 0))).mul(0.32));
const cel = mix(vec3(0.27, 0.32, 0.37), vec3(0.58, 0.64, 0.70), smoothstep(-0.7, 0.5, cap3.y)).mul(nuvol.mul(0.38).add(1)).add(vec3(1, 0.66, 0.42).mul(dot(cap3, uniform(SOL)).max(0).pow(5)).mul(0.65));
// (un reflex del sol en un sol píxel de la nau pot ser centenars de cops més clar que la resta, i la resplendor en feia un flaix blanc)
const sostre = uniform(5);
const zLluny = pLluny.getViewZNode().negate(), boirina = (z: any) => boira.mul(mix(0.52, 1, smoothstep(6, 200, z))).mul(nuvol.mul(0.25).add(1)).clamp(0, 1), dVall = uniform(400);
// (davant del cel, el raig porta la boira que hi ha fins a la vall, i no la del cel: si no, es tallava a la línia de les muntanyes)
// la pols que aixeca la nau quan s'arrossega, i com es va fent fosc
const pols = uniform(0), fosc = uniform(0), terra = vec3(0.34, 0.29, 0.245).mul(mx_noise_float(cap3.mul(5).add(vec3(0, time.mul(1.6), time.mul(3)))).mul(0.55).add(mx_noise_float(cap3.mul(17).add(vec3(time.mul(2), time.mul(5), 0))).mul(0.3)).add(0.8));
const fons = mix(pLluny.rgb.mul(boirina(mix(zLluny, dVall, smoothstep(4000, 5000, zLluny))).oneMinus()).add(cel.mul(boirina(zLluny))), terra, pols).mul(fosc.oneMinus()), junt = convertToTexture(vec4(fons.mul(pProp.a.oneMinus()).add(pProp.rgb.min(vec3(sostre))), 1));
const tub = new THREE.RenderPipeline(renderer), vora = screenUV.sub(0.5).length();
// el cop al cap, que el vidre no es trenca: l'Iri hi veu doble i desenfocat (cada imatge, quatre mostres), i les parpelles se li tanquen un instant
const doble = uniform(new THREE.Vector2()), borros = uniform(0), parpella = uniform(0), mostra = (s: number, x: number, y: number) => (junt as any).sample(screenUV.add(doble.mul(s)).add(vec2(x, y).mul(borros)).clamp(0.001, 0.999)).rgb;
const vist = [-1, 1].flatMap((s) => [mostra(s, 0.0025, 0.0015), mostra(s, -0.0011, 0.0044), mostra(s, -0.0025, -0.0015), mostra(s, 0.0011, -0.0044)]).reduce((a, b) => a.add(b)).mul(1 / 8);
const obert = float(1).sub(parpella).mul(0.95), ull = smoothstep(obert, obert.sub(0.34), screenUV.y.sub(0.5).abs().mul(2).add(screenUV.x.sub(0.5).pow(2).mul(0.5))), ulls = mix(float(1), ull, smoothstep(0, 0.12, parpella));
const real = vec4(vist.add(bloom(junt, 0.42, 0.55, 1.0).rgb).mul(smoothstep(1.05, 0.35, vora).mul(0.35).add(0.65)).add(vec3(1, 0.85, 0.7).mul(llampec)).mul(ulls), 1); tub.outputNode = real;
const grav = new Gravat(renderer, prop.scene, prop.camera, real, fons, zLluny, espai.vall, boira), GRAVAT = Q.get('gravat') ?? 'no', MOLT = GRAVAT === 'tot' || GRAVAT === 'cop';
const qualitat = new Resolucio(renderer, { vores: 'mostres' }, [espai.scene, prop.scene]);

// ---- On és la nau: al voltant de la vall, i a quina distància ----
/** De cara a la vall amb el sol per l'esquerra i Hèlix al darrere. */
const AZ = 0.708, EL = 0.575, nau = new Vol(espai, AZ), nasQ = nau.nas; nau.onSotrac = (k) => { if (e.pla !== 'dins' || e.acabat) return; so.cop(70 + Math.random() * 60, 0.22, Math.min(0.9, 0.5 * k)); if (Math.random() < 0.6) so.cop(1500 + Math.random() * 2200, 0.05, Math.min(0.3, 0.12 * k)); };
const  capQ = new THREE.Quaternion(), M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), mira = V();
type Pla = 'portada' | 'fora' | 'dins' | 'para' | 'res';
const e = { pla: 'portada' as Pla, t: 0, tPla: 0, cau: -1, /** segons des que ha tocat a terra (−1: encara no) */ xoc: -1, boira: 0, potFre: false, freT: 0, freFet: false, plou: 0, acabat: false, ajuda: 0, /** mentre no passi res, no arriba fins al raig */ xerra: false, /** s'ha dit gairebé tot: hi va més de pressa encara que no es toqui la W */ pressa: false };
const posaPla = (p: Pla) => { e.pla = p; e.tPla = 0; prop.mostra(p === 'dins' ? 'dins' : p === 'fora' || p === 'para' ? 'fora' : 'res'); prop.canti.visible = p === 'fora'; };
const pos = (az: number, elv: number, d: number, o = V()) => o.set(Math.cos(elv) * Math.sin(az), Math.sin(elv), Math.cos(elv) * Math.cos(az)).multiplyScalar(d).add(espai.vall);
const negre = (si: boolean, s = 0.6) => { const f = el('foscor'); f.style.transition = `opacity ${s}s`; f.classList.toggle('fora', !si); f.classList.toggle('negre', si); };

/** On cau a la pantalla (de 0 a 1, de dalt a baix) un punt de la carlinga: des d'allà s'escampa la tinta. */
const desDe = (p: THREE.Vector3) => { const v = p.clone().applyMatrix4(prop.carlinga.matrixWorld).project(prop.camera); grav.centre.value.set(clamp(v.x * 0.5 + 0.5, 0, 1), clamp(0.5 - v.y * 0.5, 0, 1)); }, desDelRaig = () => { const v = espai.vall.clone().project(espai.camera); grav.centre.value.set(clamp(v.x * 0.5 + 0.5, 0, 1), clamp(0.5 - v.y * 0.5, 0, 1)); };
/** Gravat i realitat, anant i venint mentre la nau cau: els segons de cadascun, començant pel gravat. Mai més de dos canvis per segon, que no faci pampallugues. */
const batec = async (temps: number[], viu: () => boolean) => { let si = true; for (const s of temps) { if (!viu() || e.acabat) return; if (MOLT) grav.va(si ? 1 : 0, si ? 1 : 0); so.cop(si ? 210 : 420, 0.12, 0.35); nau.sotrac(0.9); si = !si; await espera(s); } };

// ---- Les tecles i el ratolí ----
const tecles = new Set<string>(); posaControls(() => 'proleg');
const engega = () => { so.engega(); so.repren(); if (!Q.has('sensemusica')) musica.engega(); };
window.addEventListener('keydown', (v) => { tecles.add(v.code); if (v.repeat || el('portada')) return; if (v.code === 'Enter' || v.code === 'NumpadEnter') void surt(); if (v.code === 'KeyE' && !e.potFre) veus.avanca(); });
window.addEventListener('keyup', (v) => tecles.delete(v.code)); window.addEventListener('blur', () => tecles.clear());
renderer.domElement.addEventListener('mousedown', () => { if (el('portada') || e.acabat) return; veus.avanca(); if (!document.pointerLockElement) void renderer.domElement.requestPointerLock()?.catch?.(() => {}); });
window.addEventListener('mousemove', (v) => { if (!document.pointerLockElement || e.pla !== 'dins') return; const k = 0.0034 * opcions.ratoli, p = nau.palanca; p.x = clamp(p.x + v.movementX * k, -1, 1); p.y = clamp(p.y - v.movementY * k, -1, 1); });
window.addEventListener('resize', mida); function mida(): void { for (const c of [espai.camera, prop.camera]) { c.aspect = innerWidth / innerHeight; c.updateProjectionMatrix(); } renderer.setSize(innerWidth, innerHeight); }

/** Cap a la vall (part.ts): el títol, i l'Iri que es desperta dins del casc. */
async function surt(): Promise<void> {
  if (e.acabat) return; e.acabat = true; negre(true, 0.5); so.ambient(0, { vent: 0, dins: true, bomba: 0, radio: 0, aigua: 0, motor: 0 }); musica.talla(0.12); await espera(0.7);
  try { sessionStorage.setItem('lluna-grisa-proleg', 'fet'); } catch { /* res */ }
  const n = new URLSearchParams(); for (const k of ['gris', 'sensemusica', 'veus']) if (Q.has(k)) n.set(k, Q.get(k)!); passaA('inici', location.pathname + (n.size ? `?${n}` : ''));
}

// (l'avís de la Retorn, sempre a la vista: abans sortia uns segons i els subtítols l'amagaven; i el mateix, al menú de pausa)
const salta = document.createElement('button'); salta.id = 'salta'; salta.type = 'button'; salta.tabIndex = -1; salta.className = 'hud'; salta.innerHTML = T.ui.proleg.salta; document.body.append(salta);
salta.addEventListener('click', () => void surt()); posaSalta(T.ui.proleg.saltaMenu, () => void surt());

// ---- L'escena ----
const diu = (...l: Linia[]) => veus.diu(...l), fins = async (f: () => boolean) => { while (!f() && !e.acabat) await espera(0.05); }, ja = (p: string) => ['fora', 'carlinga', 'prop', 'cau', 'para', 'boira'].indexOf(INICI) >= ['fora', 'carlinga', 'prop', 'cau', 'para', 'boira'].indexOf(p);
async function escena(): Promise<void> {
  if (!ja('carlinga')) {      // 1 · la Llavor surt de la ruta: passa arran de càmera i se'n va cap a la lluna
    negre(true, 0.5); await espera(0.7); so.cop(1900, 0.12, 0.12); void musica.comenca().then(() => musica.nivells(1, 0, 0, 0.7)); void diu('pl-ruta'); await espera(0.9); if (e.acabat) return; posaPla('fora'); negre(false, 0.7); await fins(() => e.tPla > 3.9); await diu('pl-mica'); await fins(() => e.tPla > 6.5); if (e.acabat) return;
    negre(true, 0.12); await espera(0.2);
  }
  posaPla('dins'); nau.comenca(ja('prop') ? ARRIBA + 30 : 435); nau.sotrac(1); e.xerra = true; negre(false, 0.25); void musica.comenca();
  if (!ja('prop')) {      // 2 · arran de cràters: es pilota, i el que es diu va pel que s'ha volat, no per rellotge
    e.ajuda = 8; await espera(2.6); if (GRAVAT === 'tot') { desDelRaig(); grav.va(0, 1, 0.9); } await diu('pl-brilla'); await espera(0.3); void diu('pl-nobrilla'); await espera(0.9); desDelRaig(); grav.va(0, 0, 0.8); await fins(() => !veus.parlant);
    await espera(0.6); await fins(() => nau.dist < 335); await diu('pl-sembla'); await espera(0.25); await diu('pl-no'); await espera(0.5); e.pressa = true; await diu('pl-mentida'); await espera(0.3); e.plou = 0.5; await diu('pl-nomes'); await fins(() => nau.dist < ARRIBA + 45);
  }
  if (e.acabat) return;
  if (!ja('cau')) {      // 3 · gotes al vidre, i sotracs: aquí hi ha aire
    e.plou = Math.max(e.plou, 0.5); await espera(0.7); e.plou = 1; await diu('pl-plou'); radio = 1; e.plou = 1.6; void diu('pl-tall'); await espera(1.7);
  } else { e.plou = 1.6; for (let i = 0; i < 170; i++) prop.gota(); }
  if (e.acabat) return;
  // 4 · la vàlvula
  radio = 0; musica.talla(); llampec.value = 0.9; so.avaria(); nau.peta(); prop.corrent = 0; prop.alarma = 1; prop.motor = 0; e.cau = 0; Object.assign(prop.rellotges, { [AIGUA]: 0.0, [FORCA]: 0.0, [PRESSIO]: 0.22 }); prop.roig(1, 1);
  const ambG = GRAVAT !== 'no'; let batega = true; if (!ja('para')) void batec([1.1, 0.9, 0.7, 1.0, 0.6, 0.8, 0.6, 9], () => batega);
  if (!ja('para')) {
    await espera(1.1); await diu('pl-ara-no'); await espera(0.5); await diu('pl-vent'); await espera(0.2); batega = false; e.potFre = true; prop.freCrida = 1; if (ambG) { prop.roig(0, 1); prop.roig(1, 0); grav.alarma.value = 0; desDe(V(0.27, 0.30, -0.50)); grav.va(1, 1, 0.7); } void diu('pl-fre'); const limit = tempsJoc() + 14000; await fins(() => e.freFet || tempsJoc() > limit); if (e.acabat) return; e.potFre = false; prop.freCrida = 0;
    if (!e.freFet) for (let k = 0; k < 12; k++) { prop.fre = Math.max(prop.fre, k / 11); await espera(0.03); }      // (si no l'estira, l'estirada de la caiguda ho fa sola: cap atzucac)
    so.cop(320, 0.2, 0.7); await espera(0.45);
  }
  if (!ja('boira')) {      // 5 · per fora, el paracaigudes
    posaPla('para'); void musica.piano(); if (ambG) { grav.va(1, 1); despres(() => { if (e.pla !== 'para') return; grav.centre.value.set(0.62, 0.55); grav.va(0, 0, 0.5); }, 1100); } so.cop(140, 0.9, 0.9); so.cop(520, 0.35, 0.5); await espera(BAIXA); if (e.acabat) return;
  }
  // 6 · la boira, i a terra
  posaPla('dins'); grav.va(0, 0); grav.alarma.value = 1; prop.roig(0, 0); nau.penja(); so.cop(90, 0.7, 0.7); e.cau = Math.max(e.cau, 20); await espera(1.1); if (MOLT) { grav.centre.value.set(0.5, 0.45); grav.va(1, 1, 1.2); tancaT = 0; } await espera(2.6); if (e.acabat) return;
  // 7 · toca a terra, s'hi arrossega i s'atura. Silenci, tot es fa fosc, i el pilot d'alarma batega, fa una pampalluga i s'apaga
  musica.talla(); e.xoc = 0; so.xoc(ATURA); nau.xoca(); await espera(ATURA); if (e.acabat) return; e.plou = 0; await espera(5.1); if (e.acabat) return; negre(true, 0.3); await espera(0.7); await surt();
}
/** La Cantimplora al primer pla, en metres i respecte de la càmera: on és, cap on va (m/s) i cap on mira. */
const RUTA = { de: V(34, 19, -105), va: V(1.9, 0.25, -1.0), gir: new THREE.Euler(0.10, -1.12, -0.06, 'YXZ') };
/** Quants segons dura la baixada amb paracaigudes, per fora. */
const BAIXA = 7.6;
let radio = 0, tocs = 0, /** des de quan la tinta ho va tapant tot, al final (−1: encara no) */ tancaT = -1;

function pas(dt: number): void {
  e.t += dt; e.tPla += dt; const t = e.t, cau = e.cau >= 0;
  llampec.value = damp(llampec.value, 0, 5, dt);
  if (tancaT >= 0) { tancaT += dt; grav.tinta.value = smootherstep(tancaT, 0.9, 2.8); }
  // ---- la nau ----
  if (e.pla === 'dins') {
    // la palanca: el ratolí l'empeny i torna sola al mig; o les tecles
    const p = nau.palanca, lat = (tecles.has('KeyD') || tecles.has('ArrowRight') ? 1 : 0) - (tecles.has('KeyA') || tecles.has('ArrowLeft') ? 1 : 0); p.x = damp(p.x, lat, lat ? 5 : 1.5, dt); p.y = damp(p.y, 0, 1.3, dt);
    if (!cau) {
      nau.vola(dt, tecles.has('KeyW') || tecles.has('ArrowUp'), e.pressa, e.xerra); prop.gas = nau.gas;
      Object.assign(prop.rellotges, { [RUMB]: 0.5 - nau.rumb * 0.6, [FORCA]: 0.16 + nau.vel / 32 * 0.62, [AIGUA]: 0.71 - 0.10 * (1 - nau.dist / 435), [AIRE]: 0.83, [PRESSIO]: 0.55 + nau.gas * 0.2 });
    } else {
      nau.cauS(dt); const c = e.cau; prop.rellotges[AIGUA] = Math.max(0, Math.sin(c * 31) * 0.012); prop.rellotges[AIRE] = 0.5 + Math.sin(c * 2) * 0.1; prop.rellotges[RUMB] = 0.5 + Math.sin(c * 1.1) * 0.4;
    }
  }
  if (cau) e.cau += dt;
  e.boira = !cau ? 0 : e.pla === 'para' ? 0.80 : prop.para.visible ? 0.84 : 0.58 * smootherstep(e.cau, 2.5, 10); boira.value = damp(boira.value, e.boira, e.tPla < 0.1 ? 60 : 1.2, dt); prop.boira(boira.value, fosc.value); espai.net.value = clamp(1 - boira.value * 1.7, 0, 1);
  espai.forca.value = 0.62 + 0.10 * Math.sin(t * 0.6);

  // ---- el xoc ----
  if (e.xoc >= 0) {
    e.xoc += dt; const x = e.xoc, q = x - ATURA; pols.value = x < ATURA ? 0.72 * smootherstep(x, 0, 0.22) + 0.25 * smootherstep(x, 0.3, ATURA) : 0.97; fosc.value = smootherstep(q, 0.1, 2.0); prop.tomba = smootherstep(x, 0.02, 0.3) * 0.25 + smootherstep(q, 0, 0.35) * 0.75;
    // els ulls: es tanquen de cop a cada topada i es tornen a obrir; amb la segona, més a poc a poc, i hi veu doble fins just abans dels dos pilots
    const tanca = (s: number, dura: number, obre: number) => (s < 0 ? 0 : 1 - smootherstep(s, dura, dura + obre)), k1 = Math.exp(-x * 2.6), k2 = q < 0 ? 0 : Math.exp(-q * 1.3) * (1 - smootherstep(q, 1.2, 1.9));
    parpella.value = Math.max(tanca(x, 0.05, 0.22), tanca(q, 0.13, 0.55)); borros.value = k1 * 1.3 + k2 * 1.9; const d = k1 * 0.016 + k2 * 0.030; doble.value.set(d * (1 + 0.25 * Math.sin(x * 7)), d * 0.35 * Math.sin(x * 4.3 + 1));
    if (q > 0) {
      // un batec que encara encén la carlinga; després, a les fosques, només els dos pilots: un pols, l'esquerre fa una pampalluga i s'apaga, i el dret, sol, un altre pols i el mateix
      const pols1 = (s: number) => (q < s ? 0 : smootherstep(q, s, s + 0.10) * Math.exp(-Math.max(0, q - s - 0.18) * 3.4) * smootherstep(s + 1.1 - q, 0, 0.3)), espurna = (l: number[][]) => l.find(([a, b]) => q >= a && q < b)?.[2] ?? 0;
      prop.batec = pols1(BATEC); prop.pilots[0] = q < PAMPALLUGA_E[0][0] ? pols1(POLSOS[0]) : espurna(PAMPALLUGA_E); prop.pilots[1] = q < PAMPALLUGA[0][0] ? Math.max(pols1(POLSOS[0]), pols1(POLSOS[1]) * 0.85) : espurna(PAMPALLUGA);
    }
  }

  // ---- la pluja i el fre ----
  if (e.plou && e.pla === 'dins') { tocs -= dt; if (tocs < 0) { const n = e.plou < 1 ? 1 : e.plou < 1.5 ? 2 : 5; for (let i = 0; i < n; i++) prop.gota(); tocs = (e.plou < 1 ? 0.16 + Math.random() * 0.34 : 0.05 + Math.random() * 0.1); so.cop(2600 + Math.random() * 2600, 0.03, 0.05 + Math.random() * 0.09); if (Math.random() < 0.4) so.to(1500 + Math.random() * 900, 900, 0.04, 0.02); } }
  prop.plou = damp(prop.plou, !e.plou ? 0 : cau ? 7 : 0.6, 1, dt);
  if (e.potFre && !e.freFet) { const abans = prop.fre; prop.fre = clamp(prop.fre + dt * (tecles.has('KeyE') ? 1.7 : -2.5), 0, 1); if (!abans && prop.fre) so.cop(1300, 0.06, 0.25); if (prop.fre >= 1) e.freFet = true; }

  // ---- les càmeres ----
  const C = espai.camera, P = prop.camera;
  if (e.pla === 'dins' || e.pla === 'res') {
    // el buc vibra sencer; el cap, esmorteït i pel seu compte: és la diferència entre l'un i l'altre el que es nota
    const w = (k: number) => nau.vibra(k), u = nau.ulls, p = nau.palanca; C.position.copy(nau.pos); prop.carlinga.position.set(w(1) * 0.0060, w(2) * 0.0080, 0).applyQuaternion(nasQ); prop.carlinga.quaternion.copy(nasQ).multiply(capQ.setFromEuler(E.set(w(3) * 0.006, 0, w(4) * 0.007)));
    C.quaternion.copy(nasQ).multiply(capQ.setFromEuler(E.set(u.x + p.y * 0.10 + w(5) * 0.0100, u.y - p.x * 0.24 + w(6) * 0.0070, u.z + w(7) * 0.0065))); P.position.copy(nau.ull).add(V(0, 0, 0.02)).applyQuaternion(nasQ);
  } else {
    // la portada (la lluna sola), la Llavor que passa, i el paracaigudes amb el raig al darrere
    const para = e.pla === 'para', u = e.tPla; if (para) {
      // baixa cap a dins de la vall: les muntanyes de l'altra banda comencen per sota i acaben més altes que la càmera
      const k = Math.min(1, u / BAIXA), a = AZ + 0.5 - k * 0.10, d = lerp(25, 16, k); C.position.set(Math.sin(a) * d, 0, Math.cos(a) * d).add(espai.vall); C.position.y += lerp(31, 4.6, 1 - (1 - k) ** 1.35);
    } else pos(AZ - 0.05 + u * 0.0016, EL, (e.pla === 'fora' ? 2850 : 3300) - u * 9, C.position);
    M.lookAt(C.position, mira.copy(espai.vall).add(V(0, para ? (C.position.y - espai.vall.y) * 0.80 : 0, 0)), C.up); C.quaternion.setFromRotationMatrix(M).multiply(capQ.setFromEuler(E.set(para ? 0 : 0.10, para ? -0.42 : e.pla === 'fora' ? -0.13 : 0.37, para ? Math.sin(u * 1.1) * 0.012 : 0))); P.position.set(0, 0, 0);
    // per fora, la càmera se'n va cap a l'esquerra mentre la nau avança: la lluna llisca per davant d'Hèlix, i la nau, que és a tocar, encara més
    const va = e.pla === 'fora' ? smootherstep(u, -1.5, 9) - smootherstep(0, -1.5, 9) : 0; if (va) { C.position.add(V(-420 * va, 0, 0).applyQuaternion(C.quaternion)); C.quaternion.multiply(capQ.setFromEuler(E.set(0, 0.045 * va, 0))); }
    // la Cantimplora, lluny, que segueix la ruta: la Llavor se'n va cap a una altra banda
    if (e.pla === 'fora') { const n = prop.canti; n.position.set(RUTA.de.x + RUTA.va.x * u, RUTA.de.y + RUTA.va.y * u, RUTA.de.z + RUTA.va.z * u).applyQuaternion(C.quaternion); n.quaternion.copy(C.quaternion).multiply(capQ.setFromEuler(RUTA.gir)); }
    if (e.pla === 'fora') { const k = u / 7.4, z = -4.2 - 62 * k ** 1.7 * 1.6, n = prop.nau; n.position.set(lerp(5.6, -3.2, Math.min(1, k * 1.05)) + 0.9 * va - z * 0.10 * va, lerp(-2.9, -2.4, k) + z * 0.115 * smootherstep(k, 0, 0.9), z).applyQuaternion(C.quaternion); n.quaternion.copy(C.quaternion).multiply(capQ.setFromEuler(E.set(0.02 - 0.10 * smootherstep(k, 0.05, 0.8), 0.20 - k * 0.14, 0.16 - k * 0.22 + Math.sin(u * 0.7) * 0.02))); prop.motor = 1 - 0.8 * smootherstep(k, 0.25, 0.7); }
    if (para) { const n = prop.nau, o = Math.min(1, u / 0.55), k = o < 1 ? 0.12 + 0.9 * o * o : 1 + 0.12 * Math.exp(-(u - 0.55) * 3) * Math.cos((u - 0.55) * 11); prop.obrePara(k); n.position.set(lerp(-1.5, -4.2, u / BAIXA) + Math.sin(u * 1.3) * 0.5, lerp(-1.8, -5.2, u / BAIXA), -26).applyQuaternion(C.quaternion); n.quaternion.copy(C.quaternion).multiply(capQ.setFromEuler(E.set(-0.95 + Math.sin(u * 1.7) * 0.05, 0.55, Math.sin(u * 1.3) * 0.10))); }
  }
  { const f = e.pla !== 'dins' ? 66 : 66 + (cau ? 7 : nau.gas * 9 - 2); if (Math.abs(C.fov - f) > 0.01) for (const c of [C, P]) { c.fov = e.tPla < 0.1 ? f : damp(c.fov, f, 3.5, dt); c.updateProjectionMatrix(); } }
  C.updateMatrixWorld(); { const m = C.matrixWorld.elements, h = Math.tan(C.fov * Math.PI / 360); dreta.value.set(m[0], m[1], m[2]).multiplyScalar(h * C.aspect); amunt.value.set(m[4], m[5], m[6]).multiplyScalar(h); endavant.value.set(-m[8], -m[9], -m[10]); } P.quaternion.copy(C.quaternion); P.updateMatrixWorld(); prop.neva = (e.pla === 'dins' || e.pla === 'para') && e.xoc < ATURA;
  dVall.value = C.position.distanceTo(espai.vall); espai.pas(); prop.pas(dt, t, { nas: e.pla === 'dins' ? nasQ : C.quaternion, velocitat: e.xoc >= 0 ? 3.2 * Math.max(0.1, 1 - e.xoc / ATURA) : e.pla === 'para' ? 0.7 : cau ? 2.2 : nau.vel / 15, guinyada: nau.palanca.x * 0.7, capcineig: nau.palanca.y * 0.5, tremolor: e.pla === 'dins' ? nau.tremolor : 0 });

  // ---- el so i els rètols ----
  const dins = e.pla === 'dins', callat = e.pla === 'portada' || e.acabat; if (!callat) so.ambient(dt, { vent: e.xoc >= 0 ? 0 : cau ? Math.min(1.6, 0.25 + e.cau * 0.12) * (dins ? 7 : 1) : 0, dins, bomba: 0, radio: radio + (veus.parlant ? 0.12 : 0), aigua: e.plou && dins ? (cau ? 0.7 : 0.15) : 0, motor: 0 }); so.nau(dins ? nau.gas : 0.8 * Math.max(0, 1 - e.tPla / 5), callat || e.xoc >= 0 ? 0 : cau ? (dins ? 1 : 0.35) : dins ? nau.tremolor * 0.5 : 0, callat || cau ? 0 : dins ? 1 : e.pla === 'fora' ? Math.max(0, 1 - e.tPla / 5) : 0);
  // la música: el pols empeny amb el gas i amb l'acostament, i el tema entra quan apareix la vall
  if (dins && !cau && !e.acabat) { const a = 1 - smootherstep(nau.dist, ARRIBA, 400); musica.nivells(1, 0.42 + 0.30 * nau.gas + 0.35 * a, smootherstep(ARRIBA + 95 - nau.dist, 0, 55), 0.6); }
  e.ajuda -= dt; const aj = dins && e.ajuda > 0 ? T.ui.proleg.ajuda : ''; if (el('ajuda').innerHTML !== aj) el('ajuda').innerHTML = aj;
  salta.classList.toggle('hi', !el('portada') && !e.acabat && e.xoc < 0);      // (a les fosques del final, no)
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
if (Q.has('proleg')) (window as any).proleg = { RUTA, grav, e, nau, prop, espai, tecles, veus, so, musica, sostre };
await entraFora(renderer.domElement, engega);
// (1804) la imatge es fon cap al negre amb què comença l'escena: a sota ja és tot fosc, i la lluna no es veu fins que toca
{ const p = el('portada'); negre(true, 0); p.style.transition = 'opacity .9s'; p.style.pointerEvents = 'none'; p.style.opacity = '0'; await espera(0.95); p.remove(); }
void escena();
