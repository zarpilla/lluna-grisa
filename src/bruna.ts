/**
 * El personatge: el controlador de Rapier i l'animació. A la prova de la Lluna Gris (gris/) camina, corre i puja escales de mà
 * (`puja`), i prou. A la prova vella del món obert (proves.html, `lliure`) també salta amb la gravetat de la Tèbia i s'enfila a
 * qualsevol paret prou dreta (terreny o roca) mentre li quedi resistència.
 *
 * El model és models/bruna.py (Blender): esquelet de Rocketbox i les seves animacions de captura de moviment (dreta,
 * camina, corre, esprinta), que es barregen segons la velocitat amb una fase de passa compartida (bruna.json diu la
 * velocitat de cada animació i en quin moment hi va el peu esquerre davant). A l'aire, el cicle de córrer s'atura al
 * moment de vol; a la paret, els braços i les cames es posen per programa (`apunta`).
 *
 * Estats: a terra, a l'aire, a la paret, «pujant» (el moment de passar per damunt de la vora quan
 * s'acaba la paret), «escala» (de mà; fa sola tot el tros: s'hi acosta, puja o baixa, i en surt) i «graons» (una escala de
 * casa: es mou per la línia de l'escala i posa cada peu al seu graó; `pasGraons`).
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Trena } from './trena';
import { Mirada } from './mirada';
import { carregaGlb } from './gris/glb';
import { AlsUlls } from './gris/als-ulls';
import { Boca } from './gris/boca';
import { fitxer } from './fitxers';

export const GRAVETAT = Number(new URLSearchParams(location.search).get('g') ?? 3.4);
const ALCADA = 1.62, RADI = 0.3, MIG = ALCADA / 2 - RADI;          // càpsula: 1,62 m
/** Quant fan, dretes i sense els monyos (m), i quant fan els models. La càpsula no canvia: passen pels mateixos llocs. */
const FAN = { iri: 1.625, 'iri-real': 1.68, vet: 1.70 }, MODEL = 1.625;
const CORRE = 4.2, ESPRINT = 6.5, CAMINA = 1.5, SALT = 2.1;         // m/s (les del mocap: 1,1 / 3 / 5); salt en metres
const ENFILA = 1.5, RESIST = 10;                                     // m/s a la paret; segons de resistència
const SOLA = 0.03;                                                   // el controlador la deixa 3 cm amunt del terra (l'offset): el model hi baixa
const PARET = 0.62;                                                  // normal.y per sota de la qual és paret (52°, on ja no hi pot caminar)

export type Estat = 'terra' | 'aire' | 'paret' | 'pujant' | 'escala' | 'graons' | 'bici' | 'barca';
export interface Entrada { x: number; z: number; /** només a la prova lliure */ salta?: boolean; esprint: boolean; camina: boolean; /** com frena el terra: 1, normal */ terra?: number; /** velocitat màxima (m/s), als interiors */ maxim?: number }

/** Una escala de mà: on posa els peus per començar, on queda dreta a dalt, cap on mira, quants graons té i fins on arriba la barana. */
export interface Escala { peu: THREE.Vector3; dalt: THREE.Vector3; rumb: number; graons: number; barana: number }
export const PAS = 0.3;                                              // entre graó i graó

/** Una escala de graons. `peu`: a terra, just sota la primera contrapetja i al mig del camí; `dir`: cap on puja. `barana`: de l'eix del camí fins a la barana (no s'hi agafa: 1829). */
export interface Graons { peu: THREE.Vector3; dir: THREE.Vector3; n: number; alt: number; fons: number; barana: THREE.Vector3 }
/** Dalt de la bicicleta (gris/bici.ts): on han d'anar el cul, les mans i els pedals (esquerra i dreta, al món), com està inclinada, quant hi és ja (w, 0–1) i quant té el peu esquerre a terra. */
/** Un peu mentre hi puja o en baixa: on és el turmell (al món), quant hi va (`w`), quant va ja cap al pedal o el reposapeus (`fi`) i si és enlaire (`vola`, amb el genoll cap a `pol` i la punta `punta` radians avall). */
export interface PeuMunta { on: THREE.Vector3; w: number; fi: number; vola: number; pol: THREE.Vector3; punta?: number }
/** Mentre hi puja o en baixa (munta.ts): el pes de cada mà, cada peu (l'esquerre primer), quant s'ajup endavant i quant decanta els malucs (radians; negatiu, cap a la seva esquerra); `colzes`: quant els té enrere, arran del cos, en lloc d'oberts (0–1); `malucs`: quant es doblega endavant des dels malucs (radians). */
export interface Munta { mans: [number, number]; peus: [PeuMunta, PeuMunta]; ajup: number; tomba?: number; colzes?: number; malucs?: number }
export interface Muntada { seient: THREE.Vector3; mans: [THREE.Vector3, THREE.Vector3]; pedals: [THREE.Vector3, THREE.Vector3]; gir: THREE.Quaternion; w: number; peu: number; terra: THREE.Vector3; talo: [number, number]; munta?: Munta | null; /** (1967) els punys són drets, com els d'un volant d'avió: els palmells es miren i els dits els volten */ punys?: boolean; /** (1979) quant han girat els punys amb el volant (cap a la seva dreta) i cap on té girat el cap: cap a l'esquerra i cap avall */ volta?: number; cap?: [number, number] }
const RECOLZA = 0.58;                                                // quina part de la passa té el peu al graó
const GRAO = 0.36, PUJA = 0.85;                                      // dels graons a l'eix del cos; m/s a l'escala
const ESGLAO = 0.25;                                                   // el que puja caminant: un graó. Una cadira o un banc, no (1695)
const PEU_BAIX = 0.32, PEU_ALT = 0.26;                                   // (1806) fins on busca terra cada peu, per sota i per sobre d'on és el cos
const VORA = 0.55, MARGE = 0.2, VOLER = 0.9;                         // desnivell que l'atura; on té la punta dels peus; segons empenyent fins que s'hi deixa anar

const Y = new THREE.Vector3(0, 1, 0);
const LOCO = ['dreta', 'camina', 'corre', 'esprinta'] as const, MANERES = ['camina', 'camina2', 'camina3'] as const;   // (les maneres de caminar es van barrejant)
type Info = Record<string, { velocitat: number; durada: number; esquerre: number; vol: number }>;
/** (1390) Els gestos de tocar coses, de mocap (trossos de clips de Rocketbox: models/iri_real/a6.py i models/vet/v6.py). Cada clip va de
 *  quiet fins que la mà hi arriba (`toca`, fracció del clip); llavors s'hi està una mica i torna enrere pel mateix camí, o bé (`segueix`:
 *  estirar, empènyer) el clip continua fins al final i es fon. `mans`: les que, a sobre del mocap, acaben d'anar a l'element (IK). */
const GESTOS: Record<string, { mans: 0 | 1 | 2; toca: number; segueix?: boolean }> = {
  g_ajup: { mans: 1, toca: 1 }, g_taula: { mans: 2, toca: 1 }, g_pit: { mans: 2, toca: 1 }, g_agafa: { mans: 1, toca: 1 }, g_alt: { mans: 1, toca: 1 },
  g_estira: { mans: 0, toca: 0.2, segueix: true }, g_empeny: { mans: 0, toca: 0.3, segueix: true },
};
/** Les maneres d'estar quieta de cadascuna: amb quina freqüència surt cada una i quants segons passen entre l'una i l'altra. L'Iri és inquieta (s'espolsa, mira
 *  al voltant); la Vet, reposada (canvis de pes llargs i pauses). dreta2, 5, 7 i 8: canvis de pes; dreta3: mira al voltant; dreta4: respira; dreta6: s'espolsa. */
const QUIETES: Record<'iri' | 'vet', { surt: Record<string, number>; pausa: [number, number] }> = {
  iri: { surt: { dreta2: 1, dreta3: 2.5, dreta4: 0.3, dreta5: 2, dreta6: 1.8, dreta7: 1, dreta8: 1 }, pausa: [2.5, 7] },
  vet: { surt: { dreta2: 1.2, dreta3: 0.8, dreta4: 0.4, dreta5: 0.8, dreta6: 0.4, dreta7: 3, dreta8: 3 }, pausa: [4.5, 11] },
};
const MIRA = 'mira';                                // (no és cap clip: només s'ho mira)
/** (2026-12-31) Quant obre els braços quan està dreta i quieta (graus, de mínim a màxim), a sobre dels de la captura, que van enganxats al cos: cada cop que s'atura, un de nou per a cada braç.
 *  Amb el vestit, més: és ample, i les bosses del cinturó entraven a la màniga. */
const OBRE: Record<string, [number, number]> = { vet: [2, 4], 'iri-real': [2, 4], vestit: [5, 7] };
/** I caminant (graus); corrent, gens. */
const OBRE_CAMINA = 3;
const ESPOLSA = 'dreta6', CADA_ESPOLSA = 45;      // (s) un gest tan clar, si es repeteix de seguida, es nota
const TOCA = 0.45;                                                     // quan hi arriba la mà (s): sons-accions.ts, MA
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();

export class Bruna {
  readonly grup = new THREE.Group();
  private cos = new THREE.Group();
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  estat: Estat = 'aire';
  resistencia = RESIST;
  readonly resistMax = RESIST;
  private esc: { e: Escala; amunt: boolean; pas: 0 | 1 | 2; t: number; de: THREE.Vector3; rumb: number; fi?: () => void } | null = null;
  private tram: { g: Graons; d: number; v: number; s: number; costat: THREE.Vector3; dy: number; parell: number; on: number | null; gir: number; baixa: number } | null = null;
  /** A la vora d'un desnivell: quanta estona fa que s'hi empeny, si ja s'hi ha deixat anar, i el pes del balanceig. */
  private voraT = 0; private deixaAnar = false; private balanc = 0;
  /** (1806) Cada peu al seu terra: quant puja o baixa, quant es retira de la vora (x, z) i com s'inclina la sola; `w`, el pes, i `baixa`, el que s'ajup el cos. */
  private sola = { w: 0, baixa: 0, peus: [0, 1].map(() => ({ y: 0, x: 0, z: 0, n: new THREE.Vector3(0, 1, 0) })) };
  /** Les cames tal com les deixa el mocap: el mesclador no torna a escriure un os si el clip no ha canviat, i el que s'hi afegeix a sobre s'acumularia. */
  private cames: { o: THREE.Bone; q: THREE.Quaternion }[] = [];
  private pesGraons = 0; private peuAlt = 0.09; private peuLlarg = 0.13; private peuCau = -0.5; private rellotge = Math.random() * 100;
  /** Als interiors ni s'enfila ni salta. */
  aDins = false;
  /** (1705) Amb qui parla o què mira: el cap s'hi gira (fins on pot) i els ulls s'hi claven. Null: el que li ve de gust. */
  atenta: THREE.Vector3 | null = null; private alsUlls: AlsUlls | null = null;
  /** (1809) Una cosa que es mira una estona, sense tocar-la (allarga). */
  private ullada = { t: 0, on: new THREE.Vector3() };
  /** (1701) El cap: cap on el té girat, amb quina velocitat, cap on el vol i quant s'hi està. */
  private gira = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, espera: 1.5 };
  /** Quieta una estona, de tant en tant fa una altra manera d'estar dreta (QUIETES) i torna a la de sempre. `abans`: l'última que ha fet; `gest`: quant fa que no s'espolsa. */
  private quieta = { t: 0, proper: 3, n: '', u: 0, w: 0, fins: 0, abans: '', gest: 20 };
  /** Els braços una mica oberts (OBRE): els graus que els toquen quieta (l'esquerre primer), els que tenen ara, i si ja els ha triat per a la pròxima parada. */
  private obre = { g: [0, 0], ara: [0, 0], triat: false };
  /** L'Iri porta el vestit amb casc, i no la caçadora (ho diu IriReal.posa). */
  get ambVestit(): boolean { return this.ambVestit_; } set ambVestit(v: boolean) { if (v !== this.ambVestit_) { this.ambVestit_ = v; this.triaObre(); } }
  private ambVestit_ = false;
  private triaObre(): void { const G = OBRE[this.ambVestit_ ? 'vestit' : this.qui]; if (G) this.obre.g = this.obre.g.map(() => G[0] + Math.random() * (G[1] - G[0])); }
  /** Sense variants de quieta (durant les converses: res que distregui). */
  quietaFixa = false;
  /** Porta alguna cosa a la mà: quieta, no s'espolsa. */
  mansPlenes = false;
  private gest = { t: 1, on: new THREE.Vector3() };   // allarga el braç cap a un punt (agafar, obrir): t de 0 a 1
  /** (1688) Un mànec agafat amb les dues mans mentre no sigui null (la palanca de la bomba): el punt es mou i les mans el segueixen. */
  agafat: THREE.Vector3 | null = null; private agafa = { w: 0, on: new THREE.Vector3() };
  /** (1390) El gest de mocap que fa (GESTOS): on és del clip (`u`, s), la fase (0 hi va, 1 s'hi està, 2 torna o es fon), el pes i si s'ha tallat. */
  private gesto: { n: string; u: number; fase: 0 | 1 | 2; t: number; w: number; v: number; on: THREE.Vector3; talla: boolean; aguanta?: boolean } | null = null;
  /** (1674) Ajupida mentre sigui cert (amagar-se): el gest de collir de terra, aturat a baix i sense allargar la mà. */
  ajupida = false;
  /** (1886) El que té a les mans (`agafat`) és tan baix que s'hi ha de quedar ajupida: ho diu `Mans` (gris/palanca.ts); les palanques, no, que pugen i baixen. */
  agafaBaix = false;
  /** Estirar una corda amb les dues mans: `w` el pes (0 res), `on` on són les mans (al món) i `enrere` quant es tira el cos enrere (0–1). */
  readonly tiba = { w: 0, on: new THREE.Vector3(), enrere: 0 };
  /** Una cosa petita al palmell de les dues mans, una al costat de l'altra (`w`, 0–1), a `on`. On ha quedat el sot de les mans, `sot`. */
  readonly portant = { w: 0, on: new THREE.Vector3(), sot: new THREE.Vector3() };
  /** (1850) La mà dreta, que agafa una cosa petita que li donen: `on`, on es troben els dits i el polze (al món). La força, `w`, la mou qui ho fa servir. */
  readonly pinca = { w: 0, on: new THREE.Vector3() };
  /** (1891) Asseguda (als rems), una mà (`i`: 0, l'esquerra) deixa el que té i va a `on` (el canell), amb el cos que s'hi tomba. */
  readonly abasta = { w: 0, i: 1 as 0 | 1, on: new THREE.Vector3() };
  /** Cap on mira (radians, 0 = +z). Posar-lo és de cop, i atura el que estigués girant: a la vista, millor `giraCap`. */
  get rumb(): number { return this.rumb_; } set rumb(r: number) { this.rumb_ = r; this.girA = null; }
  private rumb_ = 0; private girA: { r: number; v: number } | null = null;
  /** (1883, 1888) Es gira cap a `r` a poc a poc, com a molt a `v` rad/s, mentre no camini (caminar mana). */
  giraCap(r: number, v = 4): void { this.girA = { r, v }; }
  /** Com `giraCap`, cap a un punt. */
  giraCapA(p: { x: number; z: number }, v = 4): void { if (Math.hypot(p.x - this.pos.x, p.z - this.pos.z) > 0.15) this.giraCap(Math.atan2(p.x - this.pos.x, p.z - this.pos.z), v); }
  /** Treure's el casc: de 0 a 1 (null, si no). Les mans hi van, el desenrosca, l'aixeca i el baixa fins a la panxa, i allà el té. */
  casc: number | null = null;
  /** (2073) El casc, deixat en un lloc del món (el centre de la closca), girat `rumb` i una mica `inclinat` endavant; les mans queden lliures. */
  cascA: { p: THREE.Vector3; rumb: number; inclinat: number } | null = null;
  private cascRepos: { p: THREE.Vector3; q: THREE.Quaternion; /** com està girat al món, amb el model en repòs i mirant cap a +z */ m: THREE.Quaternion } | null = null;
  private normal = new THREE.Vector3();             // de la paret on és
  private pujada = { t: 0, de: new THREE.Vector3(), a: new THREE.Vector3() };
  private saltAbans = false;
  private terraT = 0;                               // quanta estona fa que trepitja terra (per recuperar resistència)
  private noAgafa = 0;                              // després d'esgotar-se, una estona sense poder-se agafar
  private ossos = new Map<string, THREE.Bone>();
  private trena: Trena | null = null;
  private ulls: Mirada | null = null;
  /** Els llavis, si el model té les formes (models/boca/): de moment, només l'Iri realista. */
  private boca: Boca | null = null;
  private mixer!: THREE.AnimationMixer;
  private accions = new Map<string, THREE.AnimationAction>();
  private info!: Info;
  /** (1920) Quantes petjades ha fet: una cada cop que un peu toca a terra caminant (so.ts en fa el so). */
  petjades = 0; private petjadaT = 0;
  private fase = 0; private faseParet = 0; private aireT = 0; private velSuau = 0;
  private pesAire = 0; private pesParet = 0;
  private body!: RAPIER.RigidBody; private col!: RAPIER.Collider; private kcc!: RAPIER.KinematicCharacterController;

  constructor(private mon: RAPIER.World, private qui: 'iri' | 'iri-real' | 'vet' = 'iri', private lliure = false) {}
  /** Quantes vegades el model: el que se li posa a la cara o a les mans, també. */
  get mida(): number { return FAN[this.qui] / MODEL; }

  async inicia(scene: THREE.Scene, on: THREE.Vector3): Promise<void> {
    const [gltf, info] = await Promise.all([carregaGlb.loadAsync(`models/${this.qui}.glb`), fetch(fitxer(`models/${this.qui}.json`)).then((r) => r.json())]);
    const g = gltf.scene, mida = this.mida; this.info = Object.fromEntries(Object.entries(info as Info).map(([n, x]) => [n, { ...x, velocitat: x.velocitat * mida }]));      // (la cama més llarga fa la passa més llarga)
    this.cos.scale.setScalar(mida); this.cos.add(g); this.grup.add(this.cos); scene.add(this.grup);
    g.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
      if ((o as THREE.Bone).isBone) this.ossos.set(o.name.replace(/^Bip01_?/, '').replace(/_/g, ' ').trim(), o as THREE.Bone);
    });
    { const c = this.ossos.get('Casc'); this.grup.updateMatrixWorld(true); if (c) this.cascRepos = { p: c.position.clone(), q: c.quaternion.clone(), m: c.getWorldQuaternion(new THREE.Quaternion()) }; } this.trena = Trena.de(this.ossos); this.ulls = Mirada.de(g, this.ossos); this.boca = Boca.de(g, this.qui === 'vet' ? 'vet' : 'iri');
    { const p = this.ossos.get('L Foot')!.getWorldPosition(new THREE.Vector3()), d = this.ossos.get('L Toe0')!.getWorldPosition(new THREE.Vector3()); this.peuAlt = p.y; this.peuLlarg = Math.hypot(d.x - p.x, d.z - p.z); this.peuCau = (d.y - p.y) / this.peuLlarg; }
    this.mixer = new THREE.AnimationMixer(g);
    for (const c of ['L', 'R']) for (const n of ['Thigh', 'Calf', 'Foot', 'Toe0']) { const o = this.ossos.get(`${c} ${n}`); if (o) this.cames.push({ o, q: o.quaternion.clone() }); }
    // (1869) i l'esquena, el cap i els braços: si el clip està aturat (la mà a la clau de pas), el mixer no els torna a escriure, i el gir del cap se sumava a cada fotograma
    for (const n of ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['L', 'R'].flatMap((c) => ['Clavicle', 'UpperArm', 'Forearm', 'Hand'].map((k) => `${c} ${k}`))]) { const o = this.ossos.get(n); if (o) this.cames.push({ o, q: o.quaternion.clone() }); }
    for (const clip of gltf.animations) this.accions.set(clip.name, this.mixer.clipAction(clip));
    const corre = gltf.animations.find((c) => c.name === 'corre')!.clone(); corre.name = 'aire';
    this.accions.set('aire', this.mixer.clipAction(corre));
    for (const a of this.accions.values()) { a.play(); a.setEffectiveWeight(0); a.timeScale = 0; }
    this.body = this.mon.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(on.x, on.y + ALCADA / 2, on.z));
    this.col = this.mon.createCollider(RAPIER.ColliderDesc.capsule(MIG, RADI).setFriction(0), this.body);
    const k = this.kcc = this.mon.createCharacterController(0.03);
    k.setUp({ x: 0, y: 1, z: 0 });
    k.setMaxSlopeClimbAngle((52 * Math.PI) / 180);
    k.setMinSlopeSlideAngle((58 * Math.PI) / 180);
    k.enableAutostep(this.lliure ? 0.5 : ESGLAO, 0.25, false);
    k.enableSnapToGround(0.5);
    k.setSlideEnabled(true);
    this.pos.copy(on);
  }

  /** Posa la Bruna en un lloc (la demo i el començament). */
  teletransporta(p: THREE.Vector3): void {
    this.body.setNextKinematicTranslation({ x: p.x, y: p.y + ALCADA / 2, z: p.z });
    this.body.setTranslation({ x: p.x, y: p.y + ALCADA / 2, z: p.z }, true);
    this.pos.copy(p); this.vel.set(0, 0, 0); this.estat = 'terra';
  }

  /** Un os de l'esquelet (per penjar-hi coses a la mà). */
  os(nom: string): THREE.Bone | undefined { return this.ossos.get(nom); }

  /** Es gira cap a `p` i hi allarga la mà. Amb la família de l'acció (sons-accions.ts), un gest de mocap segons què és i a quina alçada
   *  (1390); sense (les escenes), el braç amb IK. Torna si hi va la mà (si només s'ho mira o hi parla, no). */
  allarga(p: THREE.Vector3, fam?: string): boolean {
    if (fam === 'res') return false;
    if (this.estat === 'terra') this.giraCapA(p, 9);
    if (this.agafat) return false;
    const n = fam ? this.triaGesto(p, fam) : null;
    if (n === MIRA) { this.ullada.t = 1.8; this.ullada.on.copy(p); return false; }
    if (!n) { this.gest.t = 0; this.gest.on.copy(p); return true; }
    if (this.gesto && this.gesto.n !== n) this.accions.get(this.gesto.n)!.setEffectiveWeight(0);
    const G = GESTOS[n], dur = this.info[n].durada;
    this.gest.t = 1; this.gesto = { n, u: 0, fase: 0, t: 0, w: this.gesto?.n === n ? this.gesto.w : 0, v: THREE.MathUtils.clamp((G.toca * dur) / TOCA, 0.8, 2.4), on: p.clone(), talla: false };
    return true;
  }
  /** Quin gest fa per tocar `p`: ajupida si és a terra, enfilant la mà si és alt; entremig, segons què és (rodes i aixetes amb les dues mans,
   *  palanques i baldes estirant, portes empenyent, la resta amb una mà). */
  private triaGesto(p: THREE.Vector3, fam: string): string | null {
    const dy = p.y - this.pos.y; if (fam === 'mira') return MIRA;      // (1809, 1884) mirar no és tocar, sigui a l'alçada que sigui
    if (this.estat !== 'terra' || fam === 'cap' || fam === 'escala' || (fam === 'munta' && dy >= 0.6)) return null;
    // (1809) una porta s'obre dreta, encara que el punt sigui a la frontissa, arran de terra; els baldons d'una cosa que és a terra (la maleta), ajupida
    const obre = fam === 'porta' || (fam === 'baldo' && dy >= 0.35);
    const n = dy < 0.6 && !obre ? 'g_ajup' : dy > 1.75 ? 'g_alt'
      : fam === 'palanca' || fam === 'baldo' ? 'g_estira' : fam === 'porta' || fam === 'trapa' ? 'g_empeny'
      : fam === 'roda' || fam === 'aixeta' ? (dy < 1.15 ? 'g_taula' : 'g_pit') : dy < 1.2 ? 'g_agafa' : 'g_alt';
    return this.accions.has(n) && this.info[n] ? n : null;
  }
  /** (1390) Una acció sobre un element: si és a més de `d`, primer hi camina (fins a `d`, o fins on la deixin passar), s'hi gira i llavors la fa i hi
   *  allarga la mà (amb el gest de la família `fam`). Qualsevol tecla de moure's ho atura (i l'acció no es fa). (1882) `fes` es crida quan la mà hi
   *  arriba, no en començar el gest: res no passa abans de tocar-ho. Si només és mirar o parlar, de seguida i des d'on és. */
  acosta(on: THREE.Vector3, fes: () => void, d = 0.7, fam?: string): void {
    if (this.pendent) return;
    if (this.estat !== 'terra' || fam === 'mira' || fam === 'res' || Math.hypot(on.x - this.pos.x, on.z - this.pos.z) <= d + 0.15) { this.anar = null; this.enTocar(on, fes, fam); return; }
    this.anar = { on: on.clone(), d, fes, t: 0, quiet: 0, de: this.pos.clone(), fam };
  }
  /** El gest, i `fes` quan la mà hi és (TOCA). Mentrestant no camina: si no, el gest es talla i la cosa passaria sense la mà. */
  private enTocar(on: THREE.Vector3, fes: () => void, fam?: string): void {
    if (fam === 'escala' || !this.allarga(on, fam) || this.estat !== 'terra') { fes(); return; }
    this.vel.x = this.vel.z = 0; this.pendent = { t: 0, fes };
  }
  private pendent: { t: number; fes: () => void } | null = null;
  /** Just mentre es crida el `fes` d'un gest: la mà acaba d'arribar. Qui hi mira si es pot fer no ha de tornar a comptar si algú parla. */
  tocant = false;
  /** Camina fins a `on` i llavors fa `fes`, sense allargar la mà i sense que les tecles ho aturin (per pujar a la bici o a la barca). */
  vesI(on: THREE.Vector3, fes: () => void): void {
    if (this.estat !== 'terra' || Math.hypot(on.x - this.pos.x, on.z - this.pos.z) < 0.25) { this.anar = null; fes(); return; }
    this.anar = { on: on.clone(), d: 0.12, fes, t: 0, quiet: 0, de: this.pos.clone(), tossut: true };
  }
  /** Té una cosa dreta a tocar, de cara, cap a (x, z)? */
  private topaDavant(x: number, z: number): boolean {
    return [0.35, 0.7].some((y) => { const h = this.mon.castRayAndGetNormal(new RAPIER.Ray({ x: this.pos.x, y: this.pos.y + y, z: this.pos.z }, { x, y: 0, z }), RADI + 0.08, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.col);
      return !!h && Math.abs(h.normal.y) < 0.5 && h.normal.x * x + h.normal.z * z < -0.7; });
  }
  /** Si va cap a fer una acció, o la mà encara no hi ha arribat (acosta). */
  get anant(): boolean { return !!this.anar || !!this.pendent; }
  private anar: { on: THREE.Vector3; d: number; fes: () => void; t: number; quiet: number; de: THREE.Vector3; fam?: string; tossut?: boolean } | null = null;

  /** Puja o baixa una escala de mà, tota sola. */
  puja(e: Escala, amunt: boolean, fi?: () => void): void {
    if (this.estat !== 'terra') return;
    this.gest.t = 1; this.estat = 'escala'; this.esc = { e, amunt, pas: 0, t: 0, de: this.pos.clone(), rumb: this.rumb, fi };
  }

  /** Tres trossos: anar fins a l'escala, els graons, i sortir-ne. */
  private pasEscala(dt: number): void {
    const s = this.esc!, { e } = s, capdamunt = e.peu.clone().setY(e.dalt.y), a = s.amunt ? [e.peu, capdamunt, e.dalt] : [capdamunt, e.peu, null], on = a[s.pas]!;
    const d = s.de.distanceTo(on), v = s.pas === 1 ? PUJA : 1.15, durada = Math.max(0.25, d / v), abans = this.pos.clone();
    s.t += dt; const k = Math.min(1, s.t / durada); this.pos.lerpVectors(s.de, on, k);
    this.vel.copy(this.pos).sub(abans).divideScalar(Math.max(dt, 1e-4));
    // de cara a la paret abans d'arribar-hi; si baixa, hi va d'esquena
    if (s.pas === 0) this.rumb = girVers(this.rumb, e.rumb, dt * (s.amunt ? 7 : 9));
    else this.rumb = girVers(this.rumb, e.rumb, dt * 12);
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + ALCADA / 2, z: this.pos.z });
    if (k < 1) return;
    s.t = 0; s.de.copy(this.pos);
    if (s.pas === (s.amunt ? 2 : 1)) { this.estat = 'terra'; this.vel.set(0, 0, 0); this.esc = null; s.fi?.(); } else s.pas++;
  }

  /** On és, en metres al llarg d'una escala de graons (0: la primera contrapetja). */
  llarg(g: Graons): number { return (this.pos.x - g.peu.x) * g.dir.x + (this.pos.z - g.peu.z) * g.dir.z; }

  /** Puja (1), baixa (-1) o s'atura (0) en una escala de graons. Quan s'atura, acaba la passa: sempre queda amb un peu a cada graó. */
  pasGraons(dt: number, g: Graons, sentit: -1 | 0 | 1, corre: boolean, fins = Infinity): void {
    const alçada = (d: number) => g.peu.y + SOLA + g.alt * THREE.MathUtils.clamp((d + g.fons / 2) / g.fons, 0, g.n), cim = g.n * g.fons - 0.1;
    if (this.estat !== 'graons' || !this.tram) {
      const d = this.llarg(g), costat = this.pos.clone().sub(g.peu).addScaledVector(g.dir, -d).setY(0), amunt = Math.sin(this.rumb) * g.dir.x + Math.cos(this.rumb) * g.dir.z > 0;
      // comença amb el peu que li toca segons la passa que portava
      const fe = fraccio((d + g.fons / 2) / (2 * g.fons) + RECOLZA / 2), vol = amunt ? this.fase : fraccio(RECOLZA - this.fase);
      this.tram = { g, d, v: (this.vel.x * g.dir.x + this.vel.z * g.dir.z) * 0.5, s: 0, costat, dy: this.pos.y - alçada(d), parell: Math.abs(fraccio(fe - vol + 0.5) - 0.5) > 0.25 ? 1 : 0, on: null, gir: 0, baixa: 0 }; this.estat = 'graons'; this.gest.t = 1;
    }
    const t = this.tram, max = THREE.MathUtils.clamp(g.fons * 2, 0.58, 0.76) * (corre ? 1.6 : 1);      // (1829) unes dues passes per segon, també als graons fondos
    if (sentit) { if (sentit !== t.s) t.gir = 0; t.s = sentit; t.on = null; }
    const volRumb = Math.atan2(g.dir.x * t.s, g.dir.z * t.s); if (t.s) {
      // (1807) mitja volta a mitja escala: cap a la banda que deixa el peu de més amunt a la banda de dalt (cap a l'altra, les cames es creuarien)
      const falta = Math.atan2(Math.sin(volRumb - this.rumb), Math.cos(volRumb - this.rumb));
      if (!t.gir && Math.abs(falta) > 2) t.gir = (this.graoPeu(0) > this.graoPeu(1) ? -1 : 1) * (t.s < 0 ? 1 : -1);
      if (t.gir && Math.sign(falta) !== t.gir && Math.abs(falta) > 0.1) this.rumb += t.gir * dt * 5; else { this.rumb = girVers(this.rumb, volRumb, dt * (t.gir ? 5 : 7)); if (Math.abs(falta) < 0.1) t.gir = 0; }
    }
    let obj = sentit * max * (t.s ? Math.max(0, Math.cos(this.rumb - volRumb)) : 1);
    if (!sentit) {                                                   // fins al proper lloc on té tots dos peus posats
      const k = t.d / g.fons + t.v * 0.3; t.on ??= (t.v > 0.05 ? Math.ceil(k) : t.v < -0.05 ? Math.floor(k) : Math.round(k)) * g.fons; obj = THREE.MathUtils.clamp((t.on - t.d) * 5, -0.5, 0.5);
    }
    if (t.d >= fins && obj > 0) obj = 0;
    t.v += (obj - t.v) * (1 - Math.exp(-dt * 10)); t.d += t.v * dt; t.costat.clampLength(0, Math.max(t.costat.length() - dt * 0.4, g.barana.length() - 0.38, 0.05));      // (1829) puja per on hi entra, sense fregar la barana
    t.dy *= Math.exp(-dt * 10);
    const abans = this.pos.clone(); this.pos.copy(g.peu).addScaledVector(g.dir, t.d).add(t.costat).setY(alçada(t.d) + t.dy);
    this.vel.copy(this.pos).sub(abans).divideScalar(Math.max(dt, 1e-4));
    this.body.setNextKinematicTranslation({ x: this.pos.x, y: this.pos.y + ALCADA / 2, z: this.pos.z });
    if (t.d < -0.3 && t.s < 0 || t.d > cim && t.s > 0) { this.estat = 'terra'; this.vel.setY(0); }
    this.anima(dt);
  }

  /** `yaw`: cap on mira la càmera, per fer les tecles relatives a la càmera. */
  pas(dt: number, e: Entrada, yaw: number): void {
    if (this.pendent) { const p = this.pendent; p.t += dt; if (p.t >= TOCA) { this.pendent = null; this.tocant = true; p.fes(); this.tocant = false; } }
    if (this.estat === 'escala') { this.pasEscala(dt); this.anima(dt); return; }
    const salta = this.lliure && !!e.salta && !this.saltAbans && !this.aDins; this.saltAbans = !!e.salta;
    if (this.estat !== 'terra') this.terraT = 0;
    this.noAgafa = Math.max(0, this.noAgafa - dt);
    const fw = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), dr = new THREE.Vector3(-fw.z, 0, fw.x);
    const vol = fw.multiplyScalar(e.z).add(dr.multiplyScalar(e.x));
    if (vol.lengthSq() > 1) vol.normalize();
    if (this.ajupida) this.anar = null; if (this.pendent) vol.set(0, 0, 0);
    if (this.anar) {                                                  // (1390) cap a l'element d'una acció: camina fins a tocar-lo i la fa
      const a = this.anar; a.t += dt;
      if (vol.lengthSq() > 0.01 && !a.tossut || this.estat !== 'terra') this.anar = null;
      else {
        const dx = a.on.x - this.pos.x, dz = a.on.z - this.pos.z, h = Math.hypot(dx, dz);
        // (1808) si una taula o una paret no l'hi deixa acostar més, fa l'acció d'on és. Compta el que s'hi acosta, no el que es mou: de cara a la taula hi
        // lliscava uns mil·límetres, no comptava com a quieta i caminava sense moure's de lloc fins a 2,5 s. I si ja hi toca, ni una passa
        const guanya = Math.hypot(a.on.x - a.de.x, a.on.z - a.de.z) - h; a.quiet = a.t > 0.2 && guanya < 0.35 * dt ? a.quiet + dt : 0; a.de.copy(this.pos);
        if (h <= a.d || a.t > 2.5 || a.quiet > 0.08 || (h < 1.6 && this.topaDavant(dx / h, dz / h))) { this.anar = null; this.vel.x = this.vel.z = 0; if (a.tossut) a.fes(); else this.enTocar(a.on, a.fes, a.fam); if ((this.estat as Estat) !== 'terra') { this.anima(dt); return; } }      // (1704) pujar una escala de mà ja és un altre estat: si continués caminant, tornaria a «terra»
        else { vol.set(dx / h, 0, dz / h); e = { ...e, camina: true, esprint: false }; }
      }
    }
    let mou = new THREE.Vector3();

    if (this.estat === 'pujant') {
      const p = this.pujada; p.t += dt / 0.45;
      const k = Math.min(1, p.t), s = k * k * (3 - 2 * k);
      // primer amunt, després endavant
      const nou = new THREE.Vector3().copy(p.de).lerp(p.a, s); nou.y = p.de.y + (p.a.y - p.de.y) * Math.min(1, k * 1.6);
      this.body.setNextKinematicTranslation({ x: nou.x, y: nou.y + ALCADA / 2, z: nou.z });
      this.pos.copy(nou);
      if (k >= 1) { this.estat = 'terra'; this.vel.set(0, 0, 0); }
      this.anima(dt);
      return;
    }

    if (this.estat === 'paret') {
      this.resistencia -= dt * (vol.lengthSq() > 0.01 ? 1 : 0.35);
      const amunt = Y.clone().addScaledVector(this.normal, -this.normal.y).normalize();
      const costat = new THREE.Vector3().crossVectors(amunt, this.normal).normalize();
      // a la paret, W és amunt i A/D de costat (respecte de la càmera, però dins del pla de la paret)
      const iy = e.z, ix = new THREE.Vector3(-Math.sin(yaw + Math.PI / 2), 0, -Math.cos(yaw + Math.PI / 2)).dot(costat) > 0 ? e.x : -e.x;
      const v = amunt.multiplyScalar(iy * ENFILA).add(costat.multiplyScalar(ix * ENFILA * 0.8));
      this.vel.copy(v);
      mou = v.clone().multiplyScalar(dt).addScaledVector(this.normal, -0.6 * dt);
      if (salta && this.resistencia > 1.2) {                        // salt de paret: una estirada amunt
        this.resistencia -= 1.2; this.vel.copy(Y).multiplyScalar(4.2).addScaledVector(this.normal, 0.4); this.estat = 'aire';
      }
      if (this.resistencia <= 0 || (e.z < -0.5 && this.aTerraSotaPeus())) {
        if (this.resistencia <= 0) this.noAgafa = 1.5;
        this.estat = 'aire'; this.vel.copy(this.normal).multiplyScalar(1.2);
      }
      this.faseParet += (Math.abs(iy) + Math.abs(ix) * 0.7) * dt * 1.6;
    } else {
      const terra = this.estat === 'terra';
      const max = Math.min(e.maxim ?? Infinity, (e.camina ? CAMINA : e.esprint ? ESPRINT : CORRE) * (e.terra ?? 1));
      const obj = vol.clone().multiplyScalar(max);
      const acc = terra ? 30 : 6;
      const hv = new THREE.Vector3(this.vel.x, 0, this.vel.z);
      // a la prova lliure arrenca de cop; a la vall, agafa i deixa la velocitat amb una mica de pes
      hv.lerp(obj, 1 - Math.exp(-dt * (this.lliure || !terra ? acc * 0.35 : obj.lengthSq() > hv.lengthSq() ? 5 : 8)));
      this.vel.x = hv.x; this.vel.z = hv.z;
      if (terra) {
        this.vel.y = -0.5;
        if (salta) { this.vel.y = Math.sqrt(2 * GRAVETAT * SALT); this.estat = 'aire'; this.aireT = 0; }
        this.terraT += dt;
        if (this.terraT > 0.5) this.resistencia = Math.min(RESIST, this.resistencia + dt * 4);
      } else {
        this.vel.y = Math.max(-25, this.vel.y - GRAVETAT * dt);
        this.aireT += dt;
      }
      mou = this.vel.clone().multiplyScalar(dt);
      if (terra && !this.lliure) this.guardaVora(mou, vol, dt); else { this.voraT = 0; this.deixaAnar = false; }
      if (vol.lengthSq() > 0.01) this.rumb = girVers(this.rumb, Math.atan2(vol.x, vol.z), dt * (this.lliure ? 10 : e.camina ? 7 : 9));
      // anant cap a una paret, s'hi agafa
      if (this.lliure && vol.lengthSq() > 0.25 && !this.aDins && this.resistencia > 1 && this.noAgafa <= 0) {
        const pr = this.paretDavant(new THREE.Vector3(Math.sin(this.rumb), 0, Math.cos(this.rumb)));
        if (pr && (this.estat === 'aire' || pr.dist < 0.4)) { this.normal.copy(pr.n); this.estat = 'paret'; this.vel.set(0, 0, 0); }
      }
    }

    const dret = this.estat === 'terra' && !this.lliure && vol.lengthSq() < 1e-4 && this.massaDret(mou, dt);
    if (this.estat === 'terra' && !this.lliure && !dret) this.surtDelCantell(mou, dt);
    this.kcc.computeColliderMovement(this.col, mou, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS);
    let m = this.kcc.computedMovement();
    // de cara a l'aresta d'un brancal o d'una cantonada, el controlador no la fa lliscar i s'atura en sec: si a peu gairebé no avança, prova
    // la mateixa passa girada una mica a cada costat i es queda la que va més lluny (1475)
    if (this.estat === 'terra' && !this.lliure) {
      const vol = Math.hypot(mou.x, mou.z);
      if (vol > 0.004 && Math.hypot(m.x, m.z) < vol * 0.35) {
        let millor = Math.hypot(m.x, m.z), tria = mou;
        for (const a of [0.45, -0.45, 0.85, -0.85]) {
          const c = Math.cos(a), sn = Math.sin(a), prova = new THREE.Vector3(mou.x * c + mou.z * sn, mou.y, -mou.x * sn + mou.z * c);
          this.kcc.computeColliderMovement(this.col, prova, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS); const n = this.kcc.computedMovement(), d = Math.hypot(n.x, n.z);
          if (d > millor + 0.002 && d > vol * 0.4) { millor = d; tria = prova; }
        }
        this.kcc.computeColliderMovement(this.col, tria, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS); m = this.kcc.computedMovement();      // (que el controlador es quedi amb la triada)
      }
    }
    // (1802) quieta en un pendent: la petita empenta cap avall que l'enganxa a terra, el controlador la torna lliscada costa avall (uns 7 cm/s, sense aturar-se
    // mai). Si no va enlloc i ja és a terra, es queda on és. Si el terra baixa sota els peus (un muntacàrregues), m.x i m.z són zero i el segueix com sempre
    if (this.estat === 'terra' && !this.lliure && !dret && vol.lengthSq() < 1e-4 && Math.hypot(mou.x, mou.z) < 0.1 * dt && this.kcc.computedGrounded() && Math.abs(m.y) < 0.02 && Math.hypot(m.x, m.z) > 1e-6) {
      m = { x: 0, y: 0, z: 0 }; this.vel.x = this.vel.z = 0;
    }
    const t = this.body.translation();
    this.body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z });
    this.pos.set(t.x + m.x, t.y + m.y - ALCADA / 2, t.z + m.z);

    if (this.estat === 'paret') {
      this.rumb = Math.atan2(-this.normal.x, -this.normal.z);
      const pr = this.paretDavant(this.normal.clone().negate(), 1.0);
      if (!pr) {
        // s'ha acabat la paret: si pujava, passa per damunt de la vora; si no, cau
        if (this.vel.y > 0.1) this.vora(); else { this.estat = 'aire'; this.vel.set(0, 0, 0); }
      } else if (pr.n.y >= PARET + 0.15) { this.estat = 'terra'; }
      else this.normal.lerp(pr.n, 0.3).normalize();
    } else {
      // ha topat amb una paret massa dreta per caminar-hi, anant-hi de cara: s'hi agafa
      if (this.lliure && vol.lengthSq() > 0.25 && !this.aDins && this.resistencia > 1 && this.noAgafa <= 0) {
        for (let i = 0; i < this.kcc.numComputedCollisions(); i++) {
          const c = this.kcc.computedCollision(i); if (!c) continue;
          const n = new THREE.Vector3(c.normal1.x, c.normal1.y, c.normal1.z);
          const cap = new THREE.Vector3(vol.x, 0, vol.z).normalize();
          if (n.y < PARET && n.y > -0.3 && n.dot(cap) < -0.35) { this.normal.copy(n); this.estat = 'paret'; this.vel.set(0, 0, 0); break; }
        }
      }
      const aterra = this.estat !== 'paret' && this.kcc.computedGrounded();
      if (this.estat === 'paret') { /* acaba d'agafar-s'hi */ }
      else if (aterra && this.vel.y <= 0) { if (this.estat !== 'terra') { this.deixaAnar = false; this.voraT = 0; } this.estat = 'terra'; }
      else if (!aterra && this.estat === 'terra') { this.estat = 'aire'; this.aireT = 0; this.vel.y = 0; }
      if (this.estat === 'aire' && m.y > mou.y + 0.0001 && this.vel.y > 0) this.vel.y = 0;    // (s'ha donat un cop al cap)
    }
    this.anima(dt);
  }

  /** Raig des del pit cap a `dir`: hi ha paret? */
  private paretDavant(dir: THREE.Vector3, abast = 0.7): { n: THREE.Vector3; dist: number } | null {
    const t = this.body.translation();
    for (const alt of [0.25, -0.35]) {
      const ray = new RAPIER.Ray({ x: t.x, y: t.y + alt, z: t.z }, { x: dir.x, y: dir.y, z: dir.z });
      const h = this.mon.castRayAndGetNormal(ray, RADI + abast, true, undefined, undefined, this.col);
      if (h && h.normal.y < PARET) return { n: new THREE.Vector3(h.normal.x, h.normal.y, h.normal.z), dist: h.timeOfImpact - RADI };
    }
    return null;
  }
  /**
   * A la vora d'un desnivell de més de VORA no hi passa sense voler: s'hi atura amb els peus a terra ferm (llisca pel costat si
   * pot) i, mentre s'empeny cap al buit, es balanceja. Si s'hi insisteix una estona (VOLER), s'hi deixa anar (el trampolí).
   */
  private guardaVora(mou: THREE.Vector3, vol: THREE.Vector3, dt: number): void {
    const L = Math.hypot(mou.x, mou.z), empeny = vol.lengthSq() > 0.2;
    if (!empeny) { this.voraT = 0; this.deixaAnar = false; }                     // (sense tecles, l'empenta que porta tampoc no la tira)
    if (L < 1e-5 || this.deixaAnar) return;
    // hi ha terra a la punta dels peus, cap on va i també una mica de biaix (si no, anant en diagonal s'acosta de costat a la vora)
    const ferm = (dx: number, dz: number) => {
      const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
      return [0, 0.87, -0.87].every((a) => { const c = Math.cos(a), sn = Math.sin(a), x = this.pos.x + dx + (ux * c - uz * sn) * MARGE, z = this.pos.z + dz + (ux * sn + uz * c) * MARGE;
        return !!this.mon.castRay(new RAPIER.Ray({ x, y: this.pos.y + 0.5, z }, { x: 0, y: -1, z: 0 }), 0.5 + VORA, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.col); });
    };
    if (ferm(mou.x, mou.z)) { this.voraT = Math.max(0, this.voraT - dt * 2); return; }
    // (1483) amb una barana o una paret al davant (a l'alçada del maluc) no hi ha cap vora: ja l'atura el cos, i no cal balancejar-se
    if (this.mon.castRay(new RAPIER.Ray({ x: this.pos.x, y: this.pos.y + 0.6, z: this.pos.z }, { x: mou.x / L, y: 0, z: mou.z / L }), RADI + MARGE + 0.25, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.col)) { this.voraT = 0; return; }
    // al costat de la vora: el tros del moviment que no hi va
    const x = Math.abs(mou.x) > 1e-5 && ferm(mou.x, 0), z = Math.abs(mou.z) > 1e-5 && ferm(0, mou.z);
    const kx = x && (!z || Math.abs(mou.x) >= Math.abs(mou.z)) ? 1 : 0, kz = z && !kx ? 1 : 0;
    mou.x *= kx; mou.z *= kz; this.vel.x *= kx; this.vel.z *= kz;
    if (empeny) this.voraT += dt;
    if (this.voraT > VOLER) this.deixaAnar = true;
  }
  /**
   * La càpsula té el cul rodó i s'aguanta en un cantell amb el centre ja enfora: els peus quedarien enlaire. Si sota el centre no hi ha
   * terra a l'altura dels peus, llisca cap al costat més baix (baixa el graó o cau).
   */
  private surtDelCantell(mou: THREE.Vector3, dt: number): void {
    const alt = (dx: number, dz: number) => { const h = this.mon.castRay(new RAPIER.Ray({ x: this.pos.x + dx, y: this.pos.y + 0.3, z: this.pos.z + dz }, { x: 0, y: -1, z: 0 }), 2, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.col); return h ? this.pos.y + 0.3 - h.timeOfImpact : this.pos.y - 2; };
    const sota = alt(0, 0); if (sota > this.pos.y - 0.06) return;
    // si camina cap al terra alt, puja un graó: ja hi arribarà. Si se l'empeny (més de pressa del que camina), rellisca de costat i no entra mai (1656)
    { const l = Math.hypot(mou.x, mou.z); if (l > 0.1 * dt) { const d = alt((mou.x / l) * (RADI + 0.05), (mou.z / l) * (RADI + 0.05)); if (d > sota + 0.02 && d > this.pos.y - 0.12) return; } }
    const r = 0.22, xa = alt(r, 0), xb = alt(-r, 0), za = alt(0, r), zb = alt(0, -r), gx = xa - xb, gz = za - zb, g = Math.hypot(gx, gz);
    // al peu d'una rampa la càpsula ja toca el pendent i s'aixeca uns centímetres: el terra de pujada és més amunt que els peus, no és cap cantell (1508)
    if (Math.max(xa, xb, za, zb) > this.pos.y + 0.03) return;
    // en un pendent la càpsula toca més amunt del centre i el terra de sota queda RADI·(1/cos − 1) per sota dels peus: això no és cap
    // cantell (si no, a partir d'uns 24° l'empenta avall valia el que camina i no podia pujar la vora del solc, darrere la nau)
    // (fins al pendent que pot pujar, 52°: un cantell de debò hi fa un salt més gran i continua lliscant)
    const pendent = Math.min(g / (2 * r), Math.tan((52 * Math.PI) / 180)); if (sota > this.pos.y - 0.06 - RADI * (Math.hypot(1, pendent) - 1)) return;
    const dx = g > 0.02 ? -gx / g : Math.sin(this.rumb), dz = g > 0.02 ? -gz / g : Math.cos(this.rumb);
    mou.x += dx * 1.4 * dt; mou.z += dz * 1.4 * dt;
  }
  /** (1806) Quieta en una cara massa dreta per aguantar-s'hi (el costat d'una roca), o penjada entre la cara i el terra: en rellisca fins on pugui estar dreta. */
  private massaDret(mou: THREE.Vector3, dt: number): boolean {
    const sota = (x: number, z: number) => this.mon.castRayAndGetNormal(new RAPIER.Ray({ x, y: this.pos.y + 0.3, z }, { x: 0, y: -1, z: 0 }), 1.5, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.col);
    // (al pendent més dret que pot pujar, 52°, el terra de sota el centre de la càpsula queda 19 cm avall)
    const h = sota(this.pos.x, this.pos.z); if (!h || h.normal.y < 0.05) return false; const cara = h.normal.y < 0.55; if (!cara && h.timeOfImpact < 0.3 + 0.26) return false;
    let x = h.normal.x, z = h.normal.z;
    if (!cara) { const a = (dx: number, dz: number) => sota(this.pos.x + dx, this.pos.z + dz)?.timeOfImpact ?? 1.5; x = a(0.28, 0) - a(-0.28, 0); z = a(0, 0.28) - a(0, -0.28); }      // (cap on el terra és més avall)
    const l = Math.hypot(x, z); if (l < 0.02) return false;
    mou.x += (x / l) * 1.4 * dt; mou.z += (z / l) * 1.4 * dt; mou.y -= 2 * dt; return true;
  }
  private aTerraSotaPeus(): boolean {
    const t = this.body.translation();
    return !!this.mon.castRay(new RAPIER.Ray({ x: t.x, y: t.y, z: t.z }, { x: 0, y: -1, z: 0 }), ALCADA / 2 + 0.15, true, undefined, undefined, this.col);
  }
  /** Passa per damunt de la vora: busca el terra just a l'altra banda i hi va en un moviment. */
  private vora(): void {
    const t = this.body.translation(), dins = this.normal.clone().negate().setY(0).normalize();
    const desde = new THREE.Vector3(t.x, t.y + ALCADA, t.z).addScaledVector(dins, 0.7);
    const h = this.mon.castRay(new RAPIER.Ray(desde, { x: 0, y: -1, z: 0 }), ALCADA * 1.5, true, undefined, undefined, this.col);
    if (!h) { this.estat = 'aire'; this.vel.set(0, 0, 0); return; }
    const y = desde.y - h.timeOfImpact;
    this.pujada = { t: 0, de: this.pos.clone(), a: new THREE.Vector3(desde.x, y + 0.02, desde.z) };
    this.estat = 'pujant';
  }

  // ---- L'animació ----

  private anima(dt: number): void {
    const enGraons = this.estat === 'graons'; this.pesGraons += ((enGraons ? 1 : 0) - this.pesGraons) * (1 - Math.exp(-dt * 9));
    const hv = enGraons ? Math.min(1.2, Math.abs(this.tram!.v) * 2.2) : Math.hypot(this.vel.x, this.vel.z), aGraons = this.esc?.pas === 1, terra = this.estat === 'terra' || enGraons || (this.estat === 'escala' && !aGraons);
    this.velSuau += ((terra ? hv : 0) - this.velSuau) * Math.min(1, dt * 8);
    const v = this.velSuau, I = this.info;
    // pesos de la locomoció: entre les dues animacions més properes per velocitat
    // (caminar sol va fins a CAMINA: si comencés a barrejar-s'hi el córrer, faria una mena de trot)
    const vs = LOCO.map((n) => (n === 'camina' ? Math.max(CAMINA, I[n].velocitat) : I[n].velocitat));
    const pes = new Map<string, number>(LOCO.map((n) => [n, 0]));
    let i = 0; while (i < vs.length - 2 && v > vs[i + 1]) i++;
    const k = THREE.MathUtils.clamp((v - vs[i]) / (vs[i + 1] - vs[i]), 0, 1);
    pes.set(LOCO[i], 1 - k); pes.set(LOCO[i + 1], k);
    // la fase de passa, compartida: avança amb la freqüència barrejada, escalada perquè els peus no rellisquin
    let vb = 0, fq = 0;
    for (const n of LOCO) { const w = pes.get(n)!; if (n === 'dreta') continue; vb += w * I[n].velocitat; fq += w / I[n].durada; }
    const enrere = this.esc && !this.esc.amunt ? -1 : 1, mitja = () => Math.floor(this.fase * 2), peu = mitja(); this.petjadaT += dt;
    if (vb > 0.05) this.fase = (this.fase + 1 + enrere * dt * fq * Math.min(1.6, v / vb) / Math.max(0.05, 1 - pes.get('dreta')!)) % 1;
    if (enGraons) {                                                  // els braços van amb les cames de l'escala
      const f = this.passaGraons(0).f, vol = Math.cos(this.rumb) * this.tram!.g.dir.z + Math.sin(this.rumb) * this.tram!.g.dir.x > 0 ? f : fraccio(RECOLZA - f);
      this.fase = fraccio(this.fase + (fraccio(vol - this.fase + 0.5) - 0.5) * (1 - Math.exp(-dt * 12)));
    }
    if (mitja() !== peu && v > 0.35 && this.petjadaT > 0.16 && (this.estat === 'terra' || enGraons)) { this.petjades++; this.petjadaT = 0; }
    for (const n of [...LOCO, 'camina2', 'camina3']) {
      const a = this.accions.get(n); if (!a) continue;
      a.time = n === 'dreta' ? (a.time + dt) % I.dreta.durada : ((this.fase + I[n].esquerre) % 1) * I[n].durada;
    }
    // a l'aire, el moment de vol de córrer; a la paret, la pose dreta i a sobre els braços i les cames
    const paret = this.estat === 'paret' || this.estat === 'pujant' || (this.estat === 'escala' && aGraons);
    this.pesAire += ((this.estat === 'aire' && this.aireT > 0.08 ? 1 : 0) - this.pesAire) * Math.min(1, dt * 10);
    this.pesParet += ((paret ? 1 : 0) - this.pesParet) * Math.min(1, dt * 10);
    this.accions.get('aire')!.time = I.corre.vol;
    const resta = (1 - this.pesAire) * (1 - this.pesParet);
    // cap passa no és igual que l'altra: tres maneres de caminar que es barregen a poc a poc, sense repetir-se
    this.rellotge += dt; const x = this.rellotge, ona = (a: number, b: number, c: number) => 0.5 + 0.5 * Math.sin(x * a + c) * Math.cos(x * b + c * 2.3);
    const m2 = this.accions.has('camina2') ? 0.6 * ona(0.53, 0.19, 1) : 0, m3 = this.accions.has('camina3') ? 0.7 * ona(0.37, 0.23, 4) * (1 - m2) : 0;
    for (const n of LOCO) this.accions.get(n)!.setEffectiveWeight(pes.get(n)! * resta * (n === 'camina' ? 1 - m2 - m3 : 1) + (n === 'dreta' ? this.pesParet * (1 - this.pesAire) : 0));
    this.accions.get('camina2')?.setEffectiveWeight(pes.get('camina')! * resta * m2); this.accions.get('camina3')?.setEffectiveWeight(pes.get('camina')! * resta * m3);
    this.accions.get('aire')!.setEffectiveWeight(this.pesAire);
    this.variaQuieta(dt, pes.get('dreta')! * resta);
    this.fesGesto(dt, hv);
    this.alsUlls?.desfes(); this.mescla();
    this.grup.position.copy(this.pos).y -= SOLA;
    if (this.girA) { const G = this.girA, f = Math.atan2(Math.sin(G.r - this.rumb_), Math.cos(G.r - this.rumb_)), k = dt * Math.min(G.v, Math.max(0.6, Math.abs(f) * 8)); if (Math.abs(f) <= k) { this.rumb_ = G.r; this.girA = null; } else this.rumb_ += Math.sign(f) * k; }
    this.grup.rotation.set(0, this.rumb, 0);
    this.cos.position.set(0, 0, this.lliure ? this.pesParet * 0.12 : 0);
    this.cos.rotation.x = 0;
    this.mira(dt, v); this.relaxa(1 - this.pesParet); this.obreBracos(dt, pes.get('dreta')! * resta, pes.get('camina')! * resta);
    if (this.tram && this.pesGraons > 0.01) this.alsGraons(this.pesGraons, dt); else if (!enGraons) this.tram = null;
    if (this.pesParet > 0.01) { if (this.lliure) this.enfila(this.pesParet); else if (this.esc) this.aLEscala(this.esc.e, this.pesParet); }
    this.peusATerra(dt, v);
    this.balanceja(dt);
    this.treuCasc();
    this.estiraCorda(); this.alPalmell(); this.pincaDreta();
    this.gestoMans();
    if (this.gest.t < 1) {
      this.gest.t = Math.min(1, this.gest.t + dt / 0.9);
      const w = Math.sin(this.gest.t * Math.PI);
      this.grup.updateMatrixWorld(true);
      const d = this.gest.on.clone().sub(this.pos).setY(this.gest.on.y - this.pos.y - 1.3 * this.mida).applyQuaternion(this.grup.quaternion.clone().invert()).normalize();
      this.apunta('R UpperArm', 'R Forearm', d.x - 0.15, d.y - 0.25, d.z, w); this.apunta('R Forearm', 'R Hand', d.x, d.y + 0.1, d.z, w);
    }
    this.alManec(dt);
    this.acaba(dt, v);
  }
  private mescla(): void {
    for (const c of this.cames) c.o.quaternion.copy(c.q);
    this.mixer.update(0);
    for (const c of this.cames) c.q.copy(c.o.quaternion);
  }
  /** (1806) El terra a (x, z), a l'abast d'un peu: a quina alçada és respecte del cos i cap on s'inclina. */
  private terraPeu(x: number, z: number, base: number): { y: number; n: THREE.Vector3 } | null {
    const h = this.mon.castRayAndGetNormal(new RAPIER.Ray({ x, y: base + 0.5, z }, { x: 0, y: -1, z: 0 }), 0.5 + PEU_BAIX, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, this.col);
    if (!h || h.normal.y < 0.45 || h.timeOfImpact < 0.5 - PEU_ALT) return null;      // (res, una paret, o una cosa massa alta)
    return { y: 0.5 - h.timeOfImpact, n: new THREE.Vector3(h.normal.x, h.normal.y, h.normal.z) };
  }
  /**
   * (1806) El mocap trepitja sempre un terra pla. En un pendent, damunt d'una roca o a la vora d'un desnivell, cada peu busca el seu terra: hi puja o hi
   * baixa (el cos s'ajup fins que el de més avall hi arriba), s'hi inclina i, si a sota no hi ha res, es retira cap on n'hi ha. En pla no canvia res.
   */
  private peusATerra(dt: number, v: number): void {
    const s = this.sola, S = THREE.MathUtils.smoothstep, vol = this.estat === 'terra' && !this.lliure ? 1 - 0.4 * S(v, 2.5, 5) : 0;
    s.w += (vol - s.w) * (1 - Math.exp(-dt * 10)); const w = s.w * (1 - this.pesGraons) * (1 - this.pesParet) * (1 - this.pesAire);
    if (w < 0.01) { s.baixa = 0; for (const p of s.peus) { p.y = p.x = p.z = 0; p.n.set(0, 1, 0); } return; }
    this.grup.updateMatrixWorld(true);
    const base = this.pos.y - SOLA, k = 1 - Math.exp(-dt * (v > 0.3 ? 20 : 9)), quieta = 1 - S(v, 0.15, 0.6), L = this.peuLlarg;
    const peus = (['L', 'R'] as const).map((c, i) => {
      const p = s.peus[i], o = this.ossos.get(`${c} Foot`)!, F = o.getWorldPosition(new THREE.Vector3()), f = this.ossos.get(`${c} Toe0`)!.getWorldPosition(new THREE.Vector3()).sub(F).setY(0).normalize();
      const mira = (x: number, z: number) => ({ t: this.terraPeu(x, z, base), d: this.terraPeu(x + f.x * L, z + f.z * L, base) });      // el taló i els dits
      let x = 0, z = 0, { t, d } = mira(F.x, F.z);
      // a la vora, sense res a sota: el lloc ferm més proper cap a l'altra banda del cos
      if (!t && !d && quieta > 0.5) for (const a of [0.4, 0.8, 1.2, 1.6]) {
        const ax = (this.pos.x - F.x) * a, az = (this.pos.z - F.z) * a, m = mira(F.x + ax, F.z + az); if (m.t) { x = ax; z = az; ({ t, d } = m); break; }
      }
      const n = new THREE.Vector3(0, 1, 0); let y = 0;
      if (t || d) {
        const T = (t ?? d)!, l = new THREE.Vector3(f.z, 0, -f.x), pend = -T.n.dot(f) / T.n.y, costat = THREE.MathUtils.clamp(-T.n.dot(l) / T.n.y, -0.4, 0.4); let puja = t && d ? (d.y - t.y) / L : 0; y = T.y;
        // un graó o un cantell (el terra no fa pendent però els dits i el taló són a alçades diferents): el peu, pla a la part de dalt
        if (Math.abs(puja) > 0.6 && puja * pend < 0.2) { y = Math.max(t!.y, d!.y); puja = 0; }
        puja = THREE.MathUtils.clamp(puja, -0.7, 0.7); n.addScaledVector(f, -puja).addScaledVector(l, -costat).normalize();
      }
      p.y += (y - p.y) * k; p.x += (x * quieta - p.x) * k; p.z += (z * quieta - p.z) * k; p.n.lerp(n, k).normalize();
      const posat = 1 - S(F.y - base - this.peuAlt, 0.03, 0.16);      // (el peu que és a l'aire no fa ajupir el cos, i s'inclina menys)
      return { c, p, o, F, f, posat, q: o.getWorldQuaternion(new THREE.Quaternion()) };
    });
    s.baixa += (THREE.MathUtils.clamp(Math.min(...peus.map((u) => u.p.y * u.posat)), -PEU_BAIX, 0) - s.baixa) * (1 - Math.exp(-dt * 10));
    if (Math.abs(s.baixa) < 0.002 && peus.every(({ p }) => Math.abs(p.y) + Math.abs(p.x) + Math.abs(p.z) < 0.003 && p.n.y > 0.9998)) return;
    this.cos.position.y += s.baixa * w; this.grup.updateMatrixWorld(true);
    for (const { c, p, o, F, f, posat, q } of peus) {
      const on = F.clone(); on.x += p.x * w; on.z += p.z * w; on.y += (p.y + this.peuAlt * (1 / p.n.y - 1)) * w;
      // el genoll, cap on ja el tenia (i si la cama és dreta, cap on mira el peu)
      const a = this.ossos.get(`${c} Thigh`)!.getWorldPosition(new THREE.Vector3()), g = this.ossos.get(`${c} Calf`)!.getWorldPosition(new THREE.Vector3()), e = F.clone().setY(F.y + s.baixa * w).sub(a).normalize(), pol = g.sub(a); pol.addScaledVector(e, -pol.dot(e)).addScaledVector(f, 0.02);
      this.doblega(`${c} Thigh`, `${c} Calf`, `${c} Foot`, on, pol, 1);
      Q2.setFromUnitVectors(Y, p.n); Q.identity().slerp(Q2, w * (0.4 + 0.6 * posat)).multiply(q); o.parent!.getWorldQuaternion(PARE).invert(); o.quaternion.copy(PARE).multiply(Q); o.updateMatrixWorld(true);
    }
  }
  /** (1688) Fa lliscar el cos cap a `p` (posar-se bé davant d'una màquina), a poc a poc. */
  arrossega(p: THREE.Vector3, dt: number): void {
    const t = this.body.translation(), dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz); if (d < 0.01) return;
    const k = Math.min(1, (dt * 0.7) / d); this.body.setTranslation({ x: t.x + dx * k, y: t.y, z: t.z + dz * k }, true);
  }
  private alManec(dt: number): void {
    const A = this.agafa; if (this.agafat) A.on.copy(this.agafat); A.w = THREE.MathUtils.clamp(A.w + (this.agafat ? dt : -dt) * 4, 0, 1); if (A.w < 0.01) return;
    const r = this.rumb, f = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), esq = new THREE.Vector3(f.z, 0, -f.x), w = A.w * A.w * (3 - 2 * A.w); this.grup.updateMatrixWorld(true); this.inclina(A.on, w);
    for (const [c, s] of [['L', 1], ['R', -1]] as const) {
      this.doblega(`${c} UpperArm`, `${c} Forearm`, `${c} Hand`, A.on.clone().addScaledVector(esq, s * 0.075).addScaledVector(f, -0.075).setY(A.on.y + 0.045), esq.clone().multiplyScalar(s * 0.7).setY(-1), w);
      this.apuntaMon(`${c} Hand`, `${c} Finger2`, f.clone().setY(-0.35), w);
    }
  }
  /** (1390) El gest de mocap (allarga): avança el clip i el barreja amb la resta (que hi deixa lloc). Si es mou o deixa de ser a terra, es fon. */
  private fesGesto(dt: number, hv: number): void {
    // (1886) si té les mans en una cosa baixa (la vàlvula de la presa), s'hi queda ajupida fins que la deixa
    const baix = (this.ajupida || !!this.agafat && this.agafaBaix) && this.estat === 'terra' && this.accions.has('g_ajup') && !!this.info.g_ajup;
    if (baix && this.gesto?.n === 'g_ajup') this.gesto.aguanta = true;
    if (baix && !this.gesto?.aguanta) { if (this.gesto && this.gesto.n !== 'g_ajup') this.accions.get(this.gesto.n)!.setEffectiveWeight(0); this.gest.t = 1; this.gesto = { n: 'g_ajup', u: 0, fase: 0, t: 0, w: 0, v: THREE.MathUtils.clamp(this.info.g_ajup.durada / TOCA, 0.8, 2.4), on: this.pos.clone(), talla: false, aguanta: true }; }
    const g = this.gesto; if (!g) return;
    if (g.aguanta) { if (baix) { g.talla = false; if (g.fase === 2) g.fase = 0; g.t = 0; hv = 0; } else if (g.fase !== 2) g.fase = 2; }
    const G = GESTOS[g.n], a = this.accions.get(g.n)!, dur = this.info[g.n].durada;
    g.t += dt; if (hv > 0.4 || this.estat !== 'terra') g.talla = true;
    if (g.talla) g.w -= dt / 0.2;
    else if (g.fase === 0) { g.u += dt * g.v; g.w = Math.min(1, g.w + dt / 0.15); if (g.u >= dur) { g.u = dur; g.fase = G.segueix ? 2 : 1; g.t = 0; } }
    else if (g.fase === 1) { if (g.t > 0.3) g.fase = 2; }
    else if (G.segueix) g.w -= dt / 0.3;
    else { g.u -= dt * g.v * 0.8; g.w = Math.min(g.w, THREE.MathUtils.smoothstep(g.u / dur, 0, 0.25)); }
    if (g.w <= 0 || (g.fase === 2 && !G.segueix && g.u <= 0)) { a.setEffectiveWeight(0); this.gesto = null; return; }
    const w = THREE.MathUtils.smoothstep(g.w, 0, 1);
    for (const [n, x] of this.accions) if (n !== g.n) x.setEffectiveWeight(x.getEffectiveWeight() * (1 - w));
    a.setEffectiveWeight(w); a.time = Math.min(g.u, dur - 1e-3);
  }
  /** (1390) A sobre del gest, la mà (o les dues) acaba d'anar a l'element: com més a prop del contacte, més. */
  private gestoMans(): void {
    const g = this.gesto; if (!g || g.aguanta || this.estat !== 'terra') return; const G = GESTOS[g.n]; if (!G.mans) return;
    const k = 0.65 * THREE.MathUtils.smoothstep(g.w, 0, 1) * THREE.MathUtils.smoothstep(g.u / (this.info[g.n].durada * G.toca), 0.4, 1); if (k < 0.01) return;
    const r = this.rumb, esq = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r));
    this.grup.updateMatrixWorld(true); const K = k * (1 + 0.45 * this.inclina(g.on, k / 0.65));
    for (const [c, s] of (G.mans === 2 ? [['L', 1], ['R', -1]] : [['R', -1]]) as ['L' | 'R', number][]) {
      const T = g.on.clone().addScaledVector(esq, G.mans === 2 ? s * 0.1 : 0), P = esq.clone().multiplyScalar(s * 0.6).setY(-1);
      this.doblega(`${c} UpperArm`, `${c} Forearm`, `${c} Hand`, T, P, K);
    }
  }
  /** (1885) Si amb el braç estirat encara no arriba a `p` (hi ha un banc pel mig), inclina el cos endavant el que falta. Torna si li cal (0–1). */
  private inclina(p: THREE.Vector3, w: number): number {
    const e = this.ossos.get('R UpperArm')!.getWorldPosition(new THREE.Vector3()), falta = e.distanceTo(p) - 0.52 * this.mida; if (falta < 0.02) return 0;
    const r = this.rumb, esq = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r)), a = Math.min(0.62, falta * 1.7) * w;
    this.giraMon('Spine1', esq, a * 0.5); this.giraMon('Spine2', esq, a * 0.5); this.giraMon('Neck', esq, -a * 0.5); this.grup.updateMatrixWorld(true); return Math.min(1, falta * 5);      // (de l'os «Spine» pengen les cames)
  }
  /** Les dues mans a la corda (`tiba.on`), els colzes avall i el cos enrere. */
  private estiraCorda(): void {
    const w = this.estat === 'terra' ? this.tiba.w : 0; if (w < 0.01) return;
    const r = this.rumb, esq = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r)), cap = this.tiba.on.clone().sub(this.pos).setY(0).normalize();
    this.grup.updateMatrixWorld(true);
    if (this.tiba.enrere) { this.giraMon('Spine', esq, -0.28 * this.tiba.enrere * w); this.giraMon('Spine1', esq, -0.12 * this.tiba.enrere * w); } else this.inclina(this.tiba.on, w);
    for (const [c, s] of [['L', 1], ['R', -1]] as const) {
      const T = this.tiba.on.clone().addScaledVector(esq, s * 0.05).addScaledVector(cap, s * 0.07), P = esq.clone().multiplyScalar(s * 0.6).setY(-1);
      this.doblega(`${c} UpperArm`, `${c} Forearm`, `${c} Hand`, T, P, w);
    }
  }
  /** Les mans, palmells amunt i mig tancades, amb els dits que pugen per davant del que hi ha a sobre. */
  private alPalmell(): void {
    const { w, on, sot } = this.portant; if (w < 0.01 || this.estat !== 'terra') return;
    const r = this.rumb, f = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), esq = new THREE.Vector3(f.z, 0, -f.x), amunt = new THREE.Vector3(0, 0.95, 0).addScaledVector(f, -0.32).normalize(); this.grup.updateMatrixWorld(true); sot.set(0, 0, 0);
    for (const [c, s] of [['L', 1], ['R', -1]] as const) {
      const ma = `${c} Hand`, o = this.ossos.get(ma)!, dits = f.clone().multiplyScalar(0.75).addScaledVector(esq, -s * 0.66).addScaledVector(amunt, 0.05).normalize();
      dits.addScaledVector(amunt, -dits.dot(amunt)).normalize();
      this.doblega(`${c} UpperArm`, `${c} Forearm`, ma, on.clone().addScaledVector(esq, s * 0.1).addScaledVector(f, -0.075).addScaledVector(amunt, -0.03), esq.clone().multiplyScalar(s * 0.5).setY(-1), w);
      this.orientaMa(c, s, dits, amunt, w);
      for (const i of [1, 2, 3, 4]) { this.apuntaMon(`${c} Finger${i}`, `${c} Finger${i}1`, DIR.copy(dits).addScaledVector(amunt, 0.35), w); this.apuntaMon(`${c} Finger${i}1`, `${c} Finger${i}2`, DIR.copy(dits).multiplyScalar(0.7).addScaledVector(amunt, 0.9), w); }
      sot.add(o.getWorldPosition(A).lerp(this.ossos.get(`${c} Finger2`)!.getWorldPosition(B), 0.75)).addScaledVector(amunt, 0.022);
    }
    sot.multiplyScalar(0.5);
  }
  /** La mà sencera: cap on van els dits i cap on mira el palmell. */
  private orientaMa(c: 'L' | 'R', s: number, dits: THREE.Vector3, palmell: THREE.Vector3, w: number): void {
    const ma = `${c} Hand`, o = this.ossos.get(ma)!, d = this.eix(ma, `${c} Finger2`), t = this.eix(`${c} Finger4`, `${c} Finger1`), n = d.clone().cross(t).multiplyScalar(s).normalize(), M = (x: THREE.Vector3, y: THREE.Vector3) => new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y));
    const q = new THREE.Quaternion().setFromRotationMatrix(M(dits, palmell).multiply(M(d, n).invert())); Q2.identity().slerp(q, w); o.getWorldQuaternion(TMP); o.parent!.getWorldQuaternion(PARE).invert(); o.quaternion.copy(PARE.multiply(Q2).multiply(TMP)); o.updateMatrixWorld(true);
  }
  /** (1850) El palmell mira amunt i cap a dins, i els dits hi van per sota. */
  private pincaDreta(): void {
    const { w, on } = this.pinca; if (w < 0.01 || this.estat !== 'terra') return;
    const r = this.rumb, f = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), esq = new THREE.Vector3(f.z, 0, -f.x); this.grup.updateMatrixWorld(true);
    const dits = f.clone().addScaledVector(esq, 0.18).normalize(), palmell = new THREE.Vector3(0, 0.85, 0).addScaledVector(esq, 0.5); palmell.addScaledVector(dits, -palmell.dot(dits)).normalize();
    this.doblega('R UpperArm', 'R Forearm', 'R Hand', on.clone().addScaledVector(dits, -0.145).addScaledVector(palmell, -0.02), esq.clone().multiplyScalar(-0.45).setY(-1), w); this.orientaMa('R', -1, dits, palmell, w);
    for (const i of [1, 2, 3, 4]) { this.apuntaMon(`R Finger${i}`, `R Finger${i}1`, DIR.copy(dits).addScaledVector(palmell, 0.05 + 0.12 * (i - 1)), w); this.apuntaMon(`R Finger${i}1`, `R Finger${i}2`, DIR.copy(dits).addScaledVector(palmell, 0.3 + 0.3 * (i - 1)), w); }
  }
  /** A la vora: els braços oberts que van i vénen, el cos una mica enrere i el cap mirant avall. */
  private balanceja(dt: number): void {
    const vol = this.estat === 'terra' && this.voraT > 0.05 && !this.deixaAnar ? 1 : 0;
    this.balanc += (vol - this.balanc) * (1 - Math.exp(-dt * (vol ? 7 : 3.5))); const w = this.balanc; if (w < 0.01) return;
    const r = this.rumb, davant = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), esq = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r)), t = this.rellotge;
    const ona = Math.sin(t * 6.5) * 0.7 + Math.sin(t * 11.3 + 1) * 0.3;
    this.grup.updateMatrixWorld(true);
    this.giraMon('Spine', esq, -0.12 * w); this.giraMon('Spine1', esq, -0.06 * w); this.giraMon('Spine', davant, 0.07 * ona * w);
    this.giraMon('L UpperArm', davant, (0.9 + 0.3 * ona) * w); this.giraMon('R UpperArm', davant, -(0.9 - 0.3 * ona) * w);
    this.giraMon('L Forearm', davant, 0.25 * w); this.giraMon('R Forearm', davant, -0.25 * w);
    this.giraMon('Head', esq, 0.3 * w);
  }
  /** On té els ulls (al món): per a la càmera de dins del casc. */
  ull(): THREE.Vector3 { const c = this.ossos.get('Head'); return c ? c.localToWorld(new THREE.Vector3(0, 0, 0)).add(new THREE.Vector3(0, 0.1, 0)).addScaledVector(new THREE.Vector3(Math.sin(this.rumb), 0, Math.cos(this.rumb)), 0.1) : this.pos.clone().setY(this.pos.y + 1.55); }
  /** El casc a les mans (`casc`, 0–1). El casc és un os sol, fill de l'esquena: aquí es posa al món, i les mans l'agafen per fora, pels costats i una
   *  mica per sota. Primer puja fins que el cap n'és fora, després va endavant i al final baixa fins davant de la panxa: no travessa la cara. */
  private treuCasc(): void {
    const os = this.ossos.get('Casc'), r = this.cascRepos; if (!os || !r) return;
    os.position.copy(r.p); os.quaternion.copy(r.q);
    if (this.cascA) {
      const a = this.cascA, pare = os.parent!; this.grup.updateMatrixWorld(true); os.position.copy(pare.worldToLocal(a.p.clone()));
      os.quaternion.copy(pare.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(a.inclinat, a.rumb, 0, 'YXZ'))).multiply(r.m)); os.updateMatrixWorld(true); return;
    }
    const t = this.casc; if (t === null) return;
    const s = (a: number, b: number) => THREE.MathUtils.smootherstep(t, a, b), mans = s(0, 0.2), baixa = s(0.62, 0.92);
    const gir = (s(0.2, 0.32) - s(0.42, 0.62)) * 0.35, amunt = s(0.2, 0.32) * 0.015 + s(0.32, 0.56) * 0.265 - baixa * 0.645, endavant = s(0.48, 0.72) * 0.35, inclina = baixa * 0.4;
    this.grup.updateMatrixWorld(true);
    const P0 = os.getWorldPosition(new THREE.Vector3()), Q0 = os.getWorldQuaternion(new THREE.Quaternion()), G = this.grup.quaternion;
    const R = new THREE.Quaternion().setFromEuler(new THREE.Euler(inclina, gir, 0, 'YXZ')), Qd = G.clone().multiply(R).multiply(G.clone().invert()).multiply(Q0);
    const D = P0.clone().add(new THREE.Vector3(0, amunt, endavant).applyQuaternion(G));
    const pare = os.parent!; pare.updateMatrixWorld(true); os.position.copy(pare.worldToLocal(D.clone())); os.quaternion.copy(pare.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(Qd)); os.updateMatrixWorld(true);
    // la closca, vista des del casc (+x a la seva esquerra, +z la visera): un el·lipsoide. `sobre`: el punt de la superfície cap a `u`, a `h` metres per fora
    const H = Qd.clone().multiply(r.m.clone().invert()), Hi = H.clone().invert(), m = this.mida, C = D.clone().add(new THREE.Vector3(0, -0.02, 0.02).multiplyScalar(m).applyQuaternion(H)), E = new THREE.Vector3(0.151, 0.166, 0.163).multiplyScalar(m);
    const normal = (u: THREE.Vector3) => u.clone().divide(E).divide(E).normalize(), sobre = (u: THREE.Vector3, h: number) => u.clone().multiplyScalar(1 / u.clone().divide(E).length()).addScaledVector(normal(u), h);
    const alCasc = (p: THREE.Vector3) => p.clone().sub(C).applyQuaternion(Hi), alMon = (p: THREE.Vector3) => p.clone().applyQuaternion(H).add(C);
    const ang = THREE.MathUtils.lerp(1.45, 1.1, baixa), fora = 0.034 + (1 - mans) * 0.07;
    for (const [c, k] of [['L', 1], ['R', -1]] as const) {
      // el palmell, pla contra la closca; els dits, amunt mentre l'aixeca i més cap endavant quan el té davant
      const u = new THREE.Vector3(k * 0.86, -0.46, 0.02 - baixa * 0.3).normalize(), n = normal(u), dits = new THREE.Vector3(0, Math.sin(ang), Math.cos(ang)); dits.addScaledVector(n, -dits.dot(n)).normalize();
      const canell = alMon(sobre(u, fora).addScaledVector(dits, -0.055)), pol = new THREE.Vector3(k * THREE.MathUtils.lerp(1, 0.55, baixa), -1, THREE.MathUtils.lerp(0.25, -0.5, baixa)).applyQuaternion(G);
      this.doblega(`${c} UpperArm`, `${c} Forearm`, `${c} Hand`, canell, pol, mans);
      this.orientaMa(c, k, dits.clone().applyQuaternion(H), n.clone().applyQuaternion(H).negate(), mans);
      // els dits resseguint la closca, un os darrere l'altre; el polze, separat, cap a l'altra banda
      const costat = n.clone().cross(dits).multiplyScalar(-k);
      for (const i of [0, 1, 2, 3, 4]) {
        const cap = dits.clone().multiplyScalar(i ? 1 : 0.55).addScaledVector(costat, i ? (2.5 - i) * 0.1 : 0.85).normalize();
        for (const [de, a, llarg] of [[`${c} Finger${i}`, `${c} Finger${i}1`, 0.03], [`${c} Finger${i}1`, `${c} Finger${i}2`, 0.026], [`${c} Finger${i}2`, '', 0.024]] as const) {
          const o = this.ossos.get(de); if (!o) continue; const p = alCasc(o.getWorldPosition(new THREE.Vector3())), on = sobre(p.clone().addScaledVector(cap, llarg), i ? 0.015 : 0.018).sub(p).applyQuaternion(H);
          if (a) this.apuntaMon(de, a, on, mans); else this.apuntaPunta(o, on, mans);
        }
      }
    }
  }
  /** Com apuntaMon, per a l'últim os d'un dit, que no té cap fill: va cap on el portaria el d'abans si el dit fos recte. */
  private apuntaPunta(o: THREE.Bone, dir: THREE.Vector3, w: number): void {
    const q = o.getWorldQuaternion(new THREE.Quaternion()), ara = o.position.clone().normalize().applyQuaternion(q);
    const gira = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(ara, dir.clone().normalize()), w);
    o.quaternion.copy(o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(gira).multiply(q)); o.updateMatrixWorld(true);
  }
  /** El que va després de la pose: els ulls i la trena. */
  private acaba(dt: number, v: number): void {
    this.boca?.pas(dt);
    if (this.ulls) { this.grup.updateMatrixWorld(true); this.ulls.pas(dt, 1 - Math.min(1, v / 2), this.atenta ?? (this.ullada.t > 0 ? this.ullada.on : null)); }
    if (this.trena) {
      const { p } = this.trena; this.grup.updateMatrixWorld(true); this.trena.pas(dt);
      for (let i = 0; i < p.length - 1; i++) this.apuntaMon(`Trena${i + 1}`, `Trena${i + 2}`, DIR.subVectors(p[i + 1], p[i]), 1);
    }
  }

  // ---- La bicicleta ----
  /** El cos, allà on el porta la bicicleta o la barca (barca.ts): sense controlador, no topa amb res. */
  posaBici(p: THREE.Vector3, dt: number, estat: 'bici' | 'barca' = 'bici'): void {
    this.estat = estat; this.gest.t = 1; this.gesto = null; this.vel.copy(p).sub(this.pos).divideScalar(Math.max(dt, 1e-4)); this.pos.copy(p); const q = { x: p.x, y: p.y + ALCADA / 2, z: p.z }; this.body.setNextKinematicTranslation(q); this.body.setTranslation(q, true);
  }
  /** Mou el cos a una velocitat horitzontal, arran de terra. */
  mouBici(dt: number, vx: number, vz: number): void {
    this.estat = 'bici'; this.vel.set(vx, this.kcc.computedGrounded() ? -1 : Math.max(-20, this.vel.y - 9 * dt), vz);
    // de tant en tant, en un terreny pla i sense res al davant, el controlador diu que no s'hi passa (s'enganxa en una aresta del terra): si ha avançat
    // poc, ho torna a provar uns centímetres més amunt. Contra una paret de debò tampoc no hi passa, i llavors sí que s'atura
    const vull = this.vel.clone().multiplyScalar(dt), t = this.body.translation(), F = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, lluny = Math.hypot(vull.x, vull.z);
    this.kcc.computeColliderMovement(this.col, vull, F); let m = this.kcc.computedMovement();
    for (const puja of [0.02, 0.06]) {
      if (lluny < 0.01 || Math.hypot(m.x, m.z) > lluny * 0.55) break;
      this.kcc.computeColliderMovement(this.col, { x: 0, y: puja, z: 0 }, F); const a = this.kcc.computedMovement(), de = this.col.translation();
      this.col.setTranslation({ x: de.x + a.x, y: de.y + a.y, z: de.z + a.z }); this.kcc.computeColliderMovement(this.col, { x: vull.x, y: 0, z: vull.z }, F); const b = this.kcc.computedMovement(); this.col.setTranslation(de);
      if (Math.hypot(b.x, b.z) > Math.hypot(m.x, m.z)) m = { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
    }
    this.body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z }); this.pos.set(t.x + m.x, t.y + m.y - ALCADA / 2, t.z + m.z);
  }
  private variaQuieta(dt: number, pd: number): void {
    const q = this.quieta, I = this.info as Record<string, { durada: number }>, { surt, pausa } = QUIETES[this.qui === 'vet' ? 'vet' : 'iri'];
    const totes = Object.keys(surt).filter((n) => this.accions.has(n)); if (!totes.length) return;
    const quieta = pd > 0.9 && this.estat === 'terra' && (this.casc === null || this.casc >= 1) && !this.quietaFixa, espera = () => pausa[0] + Math.random() * (pausa[1] - pausa[0]);
    const lliures = !this.mansPlenes && !this.atenta && !this.agafat && !this.gesto && this.casc === null && this.tiba.w < 0.01 && this.portant.w < 0.01 && this.pinca.w < 0.01;
    q.gest += dt;
    // (1701) cada cop que s'atura torna a comptar: abans l'espera era la del compte vell, i després d'una estona caminant podia passar un minut sencer sense moure's
    if (!quieta) { q.t = 0; q.proper = espera(); } else q.t += dt;
    if (!q.n && quieta && q.t > q.proper) {
      const pot = totes.filter((n) => n !== q.abans && (n !== ESPOLSA || (lliures && q.gest > CADA_ESPOLSA))); let x = Math.random() * pot.reduce((t, n) => t + surt[n], 0);
      const n = pot.find((m) => (x -= surt[m]) < 0) ?? pot[0], D = I[n].durada; q.n = q.abans = n; q.u = 0;
      // dels clips llargs, cada cop un tros diferent; espolsar-se, sencer i un sol cop
      q.fins = n === ESPOLSA ? D + 1.4 : Math.min(D * (D < 5 ? 2 : 1), 14); this.accions.get(n)!.time = D > 20 ? Math.random() * (D - q.fins) : 0;
      if (n === ESPOLSA) q.gest = 0;
    }
    if (!q.n) return;
    const gest = q.n === ESPOLSA, D = I[q.n].durada, a = this.accions.get(q.n)!; q.u += dt; a.time = gest ? Math.min(a.time + dt, D - 1e-3) : (a.time + dt) % D;
    if (gest && !lliures) q.u = Math.max(q.u, q.fins - 1.4);      // si enmig del gest ha de fer una altra cosa amb les mans, ho deixa
    const vol = quieta && q.u < q.fins - 1.4 ? 1 : 0; q.w += (vol - q.w) * Math.min(1, dt * (!quieta || (gest && !lliures) ? 6 : gest ? 3 : 1.6));
    a.setEffectiveWeight(pd * q.w); const d = this.accions.get('dreta')!; d.setEffectiveWeight(d.getEffectiveWeight() * (1 - q.w));
    if (q.w < 0.01 && (q.u > q.fins || !quieta)) { a.setEffectiveWeight(0); q.n = ''; q.proper = q.t + espera(); }
  }
  /** Comença a pujar a la bici o a la barca: es guarda la postura que té, perquè el canvi es fongui. Torna on té els turmells (l'esquerre primer), al món. */
  comencaMunta(): [THREE.Vector3, THREE.Vector3] {
    this.grup.updateMatrixWorld(true); this.postura.t = 0; this.postura.q.clear(); for (const [n, o] of this.ossos) if (n !== 'Casc' && !n.startsWith('Trena')) this.postura.q.set(o, o.quaternion.clone());
    return [this.ossos.get('L Foot')!.getWorldPosition(new THREE.Vector3()), this.ossos.get('R Foot')!.getWorldPosition(new THREE.Vector3())];
  }
  private postura = { t: 1, q: new Map<THREE.Bone, THREE.Quaternion>() };
  /** A quina alçada té el turmell quan trepitja. */
  get turmell(): number { return this.peuAlt; }
  /** Asseguda: el cos parteix de la pose dreta, es doblega endavant (`inclina` vegades el de la bici; negatiu, enrere: als rems), i les mans i els peus van on toca. */
  animaBici(dt: number, m: Muntada, inclina = 1): void {
    const { w } = m; this.velSuau = 0; this.rellotge += dt; this.pesAire = this.pesParet = this.pesGraons = 0;
    for (const a of this.accions.values()) a.setEffectiveWeight(0);
    const d = this.accions.get('dreta')!; d.setEffectiveWeight(1); d.time = (d.time + dt) % this.info.dreta.durada; this.mescla();
    const F = this.postura; if (F.t < 1) { F.t = Math.min(1, F.t + dt / 0.3); const k = 1 - THREE.MathUtils.smoothstep(F.t, 0, 1); for (const [o, q] of F.q) o.quaternion.slerp(q, k); }
    this.grup.position.copy(this.pos).y -= SOLA; this.grup.quaternion.setFromAxisAngle(Y, this.rumb).slerp(m.gir, w); this.cos.position.set(0, 0, 0); this.cos.rotation.x = 0; this.grup.updateMatrixWorld(true);
    const pelvis = this.ossos.get('Pelvis')!.getWorldPosition(new THREE.Vector3()), q = this.grup.quaternion.clone().invert();
    this.cos.position.copy(m.seient).sub(pelvis).applyQuaternion(q).multiplyScalar(w); this.grup.updateMatrixWorld(true);
    const esq = new THREE.Vector3(1, 0, 0).applyQuaternion(this.grup.quaternion), davant = new THREE.Vector3(0, 0, 1).applyQuaternion(this.grup.quaternion), amunt = new THREE.Vector3(0, 1, 0).applyQuaternion(this.grup.quaternion), T = new THREE.Vector3(), P = new THREE.Vector3();
    const k = inclina * w; this.giraMon('Pelvis', esq, 0.14 * k); this.giraMon('Spine', esq, 0.10 * k); this.giraMon('Spine1', esq, 0.08 * k); this.giraMon('Neck', esq, -0.16 * k); this.giraMon('Head', esq, -0.12 * k); this.relaxa(1);
    const U = m.munta; if (U && U.ajup) { this.giraMon('Spine', esq, U.ajup * 0.6); this.giraMon('Spine1', esq, U.ajup * 0.4); this.giraMon('Head', esq, -U.ajup * 0.5); }
    if (U?.malucs) { this.giraMon('Pelvis', esq, U.malucs); this.giraMon('Neck', esq, -U.malucs * 0.3); this.giraMon('Head', esq, -U.malucs * 0.35); }
    if (U?.tomba) { this.giraMon('Pelvis', davant, U.tomba); this.giraMon('Spine', davant, -U.tomba * 0.5); this.giraMon('Head', davant, -U.tomba * 0.4); }
    if (m.cap) { this.giraMon('Neck', amunt, m.cap[0] * 0.4); this.giraMon('Head', amunt, m.cap[0] * 0.6); this.giraMon('Head', esq, m.cap[1]); }
    const B_ = this.abasta; if (B_.w > 0) for (const n of ['Spine', 'Spine1']) this.giraMon(n, davant, (B_.i ? 0.3 : -0.3) * B_.w);
    for (const [c, s, i] of [['L', 1, 0], ['R', -1, 1]] as const) {
      // la part davantera del peu, al pedal; parada, l'esquerre a terra
      const u = U?.peus[i], wp = u ? u.w : w, wm = U ? U.mans[i] : w, t = m.talo[i], peu = i ? 0 : m.peu, L = this.peuLlarg;
      T.copy(m.pedals[i]).addScaledVector(davant, -L * 0.85 * Math.cos(t)).addScaledVector(amunt, this.peuAlt - 0.01 - L * 0.85 * Math.sin(t));
      if (peu > 0.01) T.lerp(P.copy(m.terra).setY(m.terra.y + this.peuAlt), peu); if (u) T.lerp(u.on, 1 - u.fi);
      P.copy(davant).addScaledVector(esq, s * THREE.MathUtils.lerp(0.12, 0.4, peu)).addScaledVector(amunt, 0.2); if (u) P.normalize().lerp(u.pol, u.vola); this.doblega(`${c} Thigh`, `${c} Calf`, `${c} Foot`, T, P, wp);
      P.copy(davant).addScaledVector(esq, s * 0.08).addScaledVector(amunt, this.peuCau).applyAxisAngle(esq, u ? -t * (1 - peu) * u.fi + u.vola * (u.punta ?? 0.6) : -t * (1 - peu)); this.apuntaMon(`${c} Foot`, `${c} Toe0`, P, wp);
      // les mans, tancades als punys del manillar
      T.copy(m.mans[i]).addScaledVector(davant, -0.075).addScaledVector(amunt, 0.04); if (m.punys) T.addScaledVector(esq, s * 0.05).addScaledVector(amunt, -0.03); if (B_.w > 0 && B_.i === i) T.lerp(B_.on, B_.w); P.copy(amunt).multiplyScalar(-1).addScaledVector(esq, s * (0.65 - 0.45 * (U?.colzes ?? 0))).addScaledVector(davant, -0.35 - 0.95 * (U?.colzes ?? 0)); this.doblega(`${c} UpperArm`, `${c} Forearm`, `${c} Hand`, T, P, wm);
      P.copy(davant).addScaledVector(amunt, -0.22).addScaledVector(esq, -s * 0.12); this.apuntaMon(`${c} Hand`, `${c} Finger2`, P, wm);
      if (m.punys) { const e = this.eix(`${c} Hand`, `${c} Finger2`), k = this.eix(`${c} Finger1`, `${c} Finger4`).projectOnPlane(e).normalize(), avall = amunt.clone().multiplyScalar(-1).applyAxisAngle(davant, m.volta ?? 0).projectOnPlane(e).normalize();      // l'índex a dalt i el petit a baix
        this.giraMon(`${c} Hand`, e, Math.atan2(k.clone().cross(avall).dot(e), k.dot(avall)) * wm);
        for (const k of [1, 2, 3, 4]) { P.copy(davant).multiplyScalar(0.55).addScaledVector(esq, -s * 0.85); this.apuntaMon(`${c} Finger${k}`, `${c} Finger${k}1`, P, wm); P.copy(davant).multiplyScalar(-0.75).addScaledVector(esq, -s * 0.6); this.apuntaMon(`${c} Finger${k}1`, `${c} Finger${k}2`, P, wm); } }
      else for (const k of [1, 2, 3, 4]) { P.copy(davant).multiplyScalar(0.7).addScaledVector(amunt, -0.8); this.apuntaMon(`${c} Finger${k}`, `${c} Finger${k}1`, P, wm); P.copy(davant).multiplyScalar(-0.7).addScaledVector(amunt, -0.7); this.apuntaMon(`${c} Finger${k}1`, `${c} Finger${k}2`, P, wm); }
    }
    this.acaba(dt, 2);
  }

  /** A quina part de la passa és un peu (0: l'esquerre) i a quin graó s'està: es dedueix d'on és el cos, i així val amunt i avall. */
  private passaGraons(peu: 0 | 1): { k: number; f: number } {
    const { g, d, parell } = this.tram!, j = peu ^ parell, u = (d + g.fons / 2 - g.fons * j) / (2 * g.fons) + RECOLZA / 2, n = Math.floor(u); return { k: 2 * n + j, f: u - n };
  }

  /** A quina alçada de l'escala té un peu, en graons (el que és a l'aire, entremig). */
  private graoPeu(peu: 0 | 1): number { const { k, f } = this.passaGraons(peu); return k + 2 * THREE.MathUtils.smoothstep(Math.max(0, (f - RECOLZA) / (1 - RECOLZA)), 0.05, 0.97); }

  /** Els graons (1829): cada peu al seu; el maluc, tan alt com deixa la cama que aguanta, que es va estirant; i els braços, els de caminar.
   *  Pujant s'empeny amb la punta del peu de sota i el tronc s'inclina una mica. Baixant va dreta, el genoll de dalt es plega amb el taló
   *  enlaire i l'altra cama arriba estirada, amb la punta primer. */
  private alsGraons(w: number, dt: number): void {
    const t = this.tram!, { g } = t; if (this.estat !== 'graons') t.d = this.llarg(g);
    const S = THREE.MathUtils.smoothstep, L = this.peuLlarg, r = this.rumb, davant = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), esq = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r));
    const amunt = davant.dot(g.dir), puja = Math.max(0, amunt), baixa = Math.max(0, -amunt), mou = Math.min(1, Math.abs(t.v) / 0.4);
    // (1807) de través de l'escala, no de la persona: mentre es gira, el seu costat és l'eix de l'escala, i els peus se n'anaven tants graons amunt com en portava pujats
    const través = new THREE.Vector3(g.dir.z, 0, -g.dir.x), P = new THREE.Vector3();
    const graoY = (k: number) => g.peu.y + g.alt * THREE.MathUtils.clamp(k, 0, g.n);
    // el pes, cap al peu que aguanta
    const f0 = this.passaGraons(0).f; this.cos.position.x = 0.022 * w * mou * Math.sin(2 * Math.PI * (f0 - RECOLZA / 2 + 0.25)); this.cos.position.z = -0.03 * w * puja;
    this.grup.updateMatrixWorld(true);
    let sostre = 0; const peus = (['L', 'R'] as const).map((c, i) => {
      const s = i ? -1 : 1, { k, f } = this.passaGraons(i as 0 | 1), m = Math.max(0, (f - RECOLZA) / (1 - RECOLZA));
      const va = THREE.MathUtils.lerp(S(m, 0.05, 0.97), 1 - S((1 - m) ** 0.62, 0, 1), baixa);      // baixant, el peu de dalt surt de seguida endavant: si no, la cama es quedava enrere, plegada
      const x = (k + 2 * va) * g.fons - g.fons / 2, y = THREE.MathUtils.lerp(graoY(k), graoY(k + 2), S(m, 0, 0.72)) + 0.04 * Math.sin(m * Math.PI);
      const talo = 0.55 * S(f, 0.36, RECOLZA) * (1 - S(m, 0.05, 0.6)) * (0.35 + 0.65 * mou) + 0.6 * baixa * mou * (f < RECOLZA ? 1 - S(f, 0, 0.17) : S(m, 0.5, 1));
      // la punta del peu és el que es queda al graó; el turmell hi gira al voltant
      const on = g.peu.clone().addScaledVector(g.dir, x).addScaledVector(davant, L - 0.07).addScaledVector(través, s * 0.085 * esq.dot(través) + (this.pos.x - g.peu.x) * través.x + (this.pos.z - g.peu.z) * través.z)
        .addScaledVector(davant, -L * Math.cos(talo) + this.peuAlt * Math.sin(talo) * 0.4).setY(y + this.peuAlt + L * Math.sin(talo));
      // fins on pot pujar el maluc sense que aquesta cama deixi el graó
      const H = this.ossos.get(`${c} Thigh`)!.getWorldPosition(new THREE.Vector3()), K = this.ossos.get(`${c} Calf`)!.getWorldPosition(new THREE.Vector3()), F = this.ossos.get(`${c} Foot`)!.getWorldPosition(new THREE.Vector3());
      const cama = (H.distanceTo(K) + K.distanceTo(F)) * 0.982, lluny = Math.hypot(H.x - on.x, H.z - on.z), max = on.y + Math.sqrt(Math.max(0.01, cama * cama - lluny * lluny)) - H.y;
      sostre = Math.min(sostre, max * (f < RECOLZA ? 1 : 1 - S(m, 0, 0.3)));
      return { c, s, on, talo };
    });
    t.baixa += (THREE.MathUtils.clamp(sostre, -0.22, 0) - t.baixa) * (1 - Math.exp(-dt * 16)); this.cos.position.y = w * t.baixa; this.grup.updateMatrixWorld(true);
    const incl = w * (0.18 * puja * (0.4 + 0.6 * mou) - 0.03 * baixa); this.giraMon('Pelvis', esq, incl * 0.35); this.giraMon('Spine', esq, incl * 0.4); this.giraMon('Spine1', esq, incl * 0.25);
    this.giraMon('Neck', esq, w * (0.10 * baixa - 0.05 * puja)); this.giraMon('Head', esq, w * (0.12 * baixa - 0.02 * puja));      // baixant, mira on posa els peus
    for (const { c, s, on, talo } of peus) {
      P.copy(davant).addScaledVector(esq, s * 0.14); this.doblega(`${c} Thigh`, `${c} Calf`, `${c} Foot`, on, P, w);
      P.copy(davant).addScaledVector(esq, s * 0.10).setY(this.peuCau).applyAxisAngle(esq, talo); this.apuntaMon(`${c} Foot`, `${c} Toe0`, P, w); this.giraMon(`${c} Toe0`, esq, -talo * 0.8 * w);
    }
  }

  /** Mentre camina, el cap no va clavat: mira una mica cap aquí i cap allà. */
  private mira(dt: number, v: number): void {
    // (1701, 1705) parada, mira al voltant: s'hi gira, s'hi està una estona i torna; si parla amb algú, el mira. Una molla sense rebot, que no hi hagi cops
    this.ullada.t = Math.hypot(this.vel.x, this.vel.z) > 0.4 ? 0 : Math.max(0, this.ullada.t - dt);
    const c = this.gira, a = this.atenta ?? (this.ullada.t > 0 ? this.ullada.on : null), lliure = this.estat === 'terra' && this.pesParet < 0.01; c.espera -= dt;
    if (this.atenta && lliure) { c.tx = c.ty = 0; c.espera = 0.8; }      // (1853) d'això se n'encarrega als-ulls.ts, que compensa el moviment de repòs
    else if (a && lliure) { const dx = a.x - this.pos.x, dz = a.z - this.pos.z, y = Math.atan2(dx, dz) - this.rumb; c.tx = THREE.MathUtils.clamp(Math.atan2(Math.sin(y), Math.cos(y)), -0.95, 0.95); c.ty = THREE.MathUtils.clamp(-Math.atan2(a.y - this.pos.y - 1.55 * this.mida, Math.hypot(dx, dz)), -0.35, 0.35); c.espera = 0.8; }
    else if (!lliure || v > 0.3 || this.ajupida || this.agafat || this.gesto || this.quieta.n === ESPOLSA) { c.tx = c.ty = 0; c.espera = Math.max(c.espera, 1.2); }
    else if (c.espera < 0) { const torna = Math.abs(c.tx) > 0.2 && Math.random() < 0.55; c.tx = torna ? (Math.random() - 0.5) * 0.2 : (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.5); c.ty = torna ? 0 : -0.12 + Math.random() * 0.26; if (this.quietaFixa) { c.tx *= 0.3; c.ty *= 0.4; } c.espera = torna ? 2 + Math.random() * 3.5 : 1.2 + Math.random() * 2.6; }
    const W = a ? 5 : 3.6, h = Math.min(dt, 0.05); c.vx += (W * W * (c.tx - c.x) - 2 * W * c.vx) * h; c.vy += (W * W * (c.ty - c.y) - 2 * W * c.vy) * h; c.x += c.vx * h; c.y += c.vy * h;
    if (Math.abs(c.x) + Math.abs(c.y) > 0.004) {
      this.grup.updateMatrixWorld(true); this.giraMon('Spine1', Y, c.x * 0.12); this.giraMon('Neck', Y, c.x * 0.36); this.giraMon('Head', Y, c.x * 0.52);
      this.giraMon('Head', DIR2.set(Math.cos(this.rumb + c.x), 0, -Math.sin(this.rumb + c.x)), c.y);
    }
    if (this.atenta && lliure) (this.alsUlls ??= new AlsUlls(this.grup, false)).on = this.atenta; else if (this.alsUlls) this.alsUlls.on = null; this.alsUlls?.pas(dt, this.rumb);
    const x = this.rellotge, w = Math.min(1, v) * (1 - THREE.MathUtils.smoothstep(v, 2, 3.5)) * (1 - this.pesParet), g = (Math.sin(x * 0.41) * Math.sin(x * 0.17 + 1) * 0.30 + Math.sin(x * 0.93 + 2) * 0.04) * w; if (w < 0.01) return;
    this.grup.updateMatrixWorld(true); this.giraMon('Neck', Y, g * 0.45); this.giraMon('Head', Y, g * 0.55);
    this.giraMon('Head', DIR2.set(Math.cos(this.rumb), 0, -Math.sin(this.rumb)), (0.03 + Math.sin(x * 0.29 + 5) * 0.05) * w);
  }
  /** Els dits, mig plegats: els de la captura van estirats com una pala. */
  private relaxa(w: number): void {
    if (w < 0.01) return; this.grup.updateMatrixWorld(true);
    for (const [c, s] of [['L', 1], ['R', -1]] as const) {
      const palma = DIR2.set(Math.cos(this.rumb) * -s, 0, Math.sin(this.rumb) * s), d = this.eix(`${c} Hand`, `${c} Finger2`);
      for (const i of [1, 2, 3, 4]) for (const [a, b, k] of [[`${c} Finger${i}`, `${c} Finger${i}1`, 0.28 + i * 0.05], [`${c} Finger${i}1`, `${c} Finger${i}2`, 0.85 + i * 0.10]] as const) this.apuntaMon(a, b, DIR.copy(d).addScaledVector(palma, k), w * 0.85);
    }
  }
  /** Els braços una mica separats del cos, dreta i quieta (OBRE) i caminant (OBRE_CAMINA). Corrent, amb les mans ocupades o fent un gest, els de la captura. */
  private obreBracos(dt: number, dreta: number, camina: number): void {
    const o = this.obre; if (!OBRE[this.qui]) return; if (!o.g[0]) this.triaObre();
    if (dreta > 0.9) o.triat = false; else if (dreta < 0.3 && !o.triat) { this.triaObre(); o.triat = true; }
    const lliures = this.estat === 'terra' && !this.mansPlenes && !this.agafat && !this.gesto && this.gest.t >= 1 && !this.ajupida && this.casc === null && this.tiba.w < 0.01 && this.portant.w < 0.01 && this.pinca.w < 0.01 && this.quieta.n !== ESPOLSA;
    o.ara = o.ara.map((x, i) => x + ((lliures ? o.g[i] * dreta + OBRE_CAMINA * camina : 0) - x) * Math.min(1, dt * (lliures ? 4 : 7))); if (Math.max(...o.ara) < 0.02) return;
    this.grup.updateMatrixWorld(true); const davant = new THREE.Vector3(Math.sin(this.rumb), 0, Math.cos(this.rumb));
    this.giraMon('L UpperArm', davant, o.ara[0] * Math.PI / 180); this.giraMon('R UpperArm', davant, -o.ara[1] * Math.PI / 180);
  }
  /** Gira un os al voltant d'un eix del món (de fora: després de `pas`, per abaixar el cap en una escena). */
  giraMon(nom: string, eix: THREE.Vector3, angle: number): void {
    const o = this.ossos.get(nom); if (!o) return; Q2.setFromAxisAngle(eix, angle); o.getWorldQuaternion(TMP); o.parent!.getWorldQuaternion(PARE).invert(); o.quaternion.copy(PARE.multiply(Q2).multiply(TMP)); o.updateMatrixWorld(true);
  }
  private eix(a: string, b: string): THREE.Vector3 { return this.ossos.get(b)!.getWorldPosition(new THREE.Vector3()).sub(this.ossos.get(a)!.getWorldPosition(A)).normalize(); }

  /** Les mans i els peus als graons de debò: cada un s'hi està mentre el cos passa i salta al de dos graons més amunt, en creu. */
  private aLEscala(e: Escala, w: number): void {
    this.grup.updateMatrixWorld(true);
    const r = this.rumb, h = this.pos.y - e.peu.y, davant = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), esq = new THREE.Vector3(Math.cos(r), 0, -Math.sin(r)), T = new THREE.Vector3(), P = new THREE.Vector3();
    for (const [c, s] of [['L', 1], ['R', -1]] as const) for (const ma of [true, false]) {
      const o = (c === 'L') === ma ? 0 : 0.5, u = h / (2 * PAS) + o, n = Math.floor(u), f = u - n, m = THREE.MathUtils.smoothstep(f, 0.55, 1);
      let y = (n - o + m) * 2 * PAS + (ma ? 5 : 1) * PAS; const lluny = Math.sin(m * Math.PI) * (ma ? 0.07 : 0.10), top = e.graons * PAS;
      let ample = ma ? 0.13 : 0.10, prof = GRAO - (ma ? 0.045 : 0.13);
      if (ma && y > top) { ample = 0.21; prof = GRAO - 0.03; y = Math.min(y, e.barana - e.peu.y - 0.12); }      // passat l'últim graó, la barana
      y = Math.max(y, 0);
      T.copy(this.pos).setY(e.peu.y + y + (ma ? -0.03 : 0.085)).addScaledVector(davant, prof - lluny).addScaledVector(esq, s * ample);
      P.copy(davant).multiplyScalar(ma ? -0.35 : 1).addScaledVector(esq, s * (ma ? 0.6 : 0.35)).setY(ma ? -1 : 0.25);
      this.doblega(ma ? `${c} UpperArm` : `${c} Thigh`, ma ? `${c} Forearm` : `${c} Calf`, ma ? `${c} Hand` : `${c} Foot`, T, P, w);
      if (!ma) { P.copy(davant).setY(-0.35); this.apuntaMon(`${c} Foot`, `${c} Toe0`, P, w); } else { P.copy(davant).setY(0.75); this.apuntaMon(`${c} Hand`, `${c} Finger2`, P, w);
        for (const d of [1, 2, 3, 4]) { P.copy(davant).setY(-0.45); this.apuntaMon(`${c} Finger${d}`, `${c} Finger${d}1`, P, w); P.copy(davant).multiplyScalar(-0.35).setY(-1); this.apuntaMon(`${c} Finger${d}1`, `${c} Finger${d}2`, P, w); }   // tancats sobre el graó
      }
    }
  }
  /** Dos ossos (braç o cama) fins a un punt del món, amb el colze o el genoll cap a `pol`. */
  private doblega(a: string, b: string, c: string, on: THREE.Vector3, pol: THREE.Vector3, w: number): void {
    const oa = this.ossos.get(a), ob = this.ossos.get(b), oc = this.ossos.get(c); if (!oa || !ob || !oc) return;
    const S = oa.getWorldPosition(new THREE.Vector3()), E = ob.getWorldPosition(new THREE.Vector3()), M = oc.getWorldPosition(new THREE.Vector3()), l1 = S.distanceTo(E), l2 = E.distanceTo(M);
    const dir = on.clone().sub(S), d = THREE.MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.995); dir.normalize();
    const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), pp = pol.clone().addScaledVector(dir, -pol.dot(dir)).normalize();
    const colze = S.clone().addScaledVector(dir, l1 * cosA).addScaledVector(pp, l1 * Math.sqrt(Math.max(0, 1 - cosA * cosA))), ma = S.clone().addScaledVector(dir, d);
    this.apuntaMon(a, b, colze.clone().sub(S), w); this.apuntaMon(b, c, ma.sub(colze), w);
  }

  /** La pose de la paret: braços amunt i cames plegades, alternant amb el moviment (direccions al marc de la Bruna:
   * +x a la seva esquerra, +y amunt, +z endavant, cap a la paret). */
  private enfila(w: number): void {
    this.grup.updateMatrixWorld(true);
    const f = this.faseParet * Math.PI * 2;
    for (const [c, s, ph] of [['L', 1, 0], ['R', -1, Math.PI]] as const) {
      const p = Math.sin(f + ph);
      this.apunta(`${c} UpperArm`, `${c} Forearm`, s * 0.35, 1, 0.35 + p * 0.1, w);
      this.apunta(`${c} Forearm`, `${c} Hand`, s * 0.1, 1, 0.25 - p * 0.15, w);
      this.apunta(`${c} Thigh`, `${c} Calf`, s * 0.25, -0.35 + p * 0.45, 0.75, w);
      this.apunta(`${c} Calf`, `${c} Foot`, s * 0.05, -1, -0.05, w);
    }
  }

  /** Gira l'os `nom` perquè apunti (cap al fill) a la direcció (x, y, z) del marc de la Bruna, amb pes w. */
  private apunta(nom: string, fill: string, x: number, y: number, z: number, w: number): void {
    this.apuntaMon(nom, fill, DIR.set(x, y, z).applyQuaternion(this.grup.quaternion), w);
  }
  /** El mateix, amb la direcció en coordenades del món. */
  private apuntaMon(nom: string, fill: string, dir: THREE.Vector3, w: number): void {
    const o = this.ossos.get(nom), c = this.ossos.get(fill); if (!o || !c) return;
    o.getWorldPosition(A); c.getWorldPosition(B);
    B.sub(A).normalize();
    C.copy(dir).normalize();
    Q.setFromUnitVectors(B, C); Q2.identity().slerp(Q, w);
    // gir al món → local: q_local' = q_pare⁻¹ · Q · q_món
    o.getWorldQuaternion(TMP);
    o.parent!.getWorldQuaternion(PARE).invert();
    o.quaternion.copy(PARE.multiply(Q2).multiply(TMP));
    o.updateMatrixWorld(true);
  }
}

const fraccio = (x: number) => x - Math.floor(x);
const DIR2 = new THREE.Vector3(), DIR = new THREE.Vector3(), TMP = new THREE.Quaternion(), PARE = new THREE.Quaternion();

function girVers(a: number, b: number, k: number): number {
  let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, k);
}
