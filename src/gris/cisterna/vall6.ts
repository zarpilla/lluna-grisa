/**
 * (1979) La vall negada vista des de la llançadora 6, al final de la part 2: el terreny, l'aigua, les cases, la presa i el raig de debò (els de la part 3),
 * sense res del que des de l'aire no es veu: ni herba, ni ombres, ni física, i amb les textures petites. En metres, amb les coordenades de la vall.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { exp, float, mx_noise_float, smoothstep, time, uv, vec3 } from 'three/tsl';
import { Atmosfera } from '../../atmosfera';
import { Bruna } from '../../bruna';
import { Terreny } from '../../terreny';
import { feAigua } from '../../aigua';
import { Acabat } from '../acabat';
import { Cami } from '../cami-joc';
import { GIR_ESCOLA, aEscola } from '../escola';
import { carregaGlb } from '../glb';
import { AIRE } from '../guio';
import { IriReal } from '../iri-real';
import { CASA, PRESA } from '../mides';
import { GRIS } from '../paleta';
import { carregaPeces } from '../peces';
import { feRaig } from '../raig';
import { RIUADA, costatLlac, mascaraRiuada } from '../riuada';
import { textures } from '../textures';
import { alCongost } from '../vall';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** On és el nivell de l'aigua: el mateix que a la part 3 (negada.ts). */
export const AIGUA = RIUADA.cop;

/** El camí del pilot automàtic: ve del sud per damunt de la carena, passa pel costat del poble, gira cap a la presa i se'n va pel congost, cap a Cabal. */
const CAMI = new THREE.CatmullRomCurve3([V(-250, 330, 690), V(-190, 252, 470), V(-128, 168, 310), V(-62, 104, 170), V(-6, 72, 40), V(48, 62, -80), V(140, 66, -178), V(248, 78, -262),
  ...[10.4, 12, 13.5, 15].map((i) => { const p = alCongost(i); return V(p.x, 74, p.z); })], false, 'centripetal');
const LLARG = CAMI.getLength();
/** Ja a dins del congost: aquí s'acaba el vol (metres de camí). */
export const FI = 1130;
/** On és i cap on va, a `s` metres del començament. */
export const alCami = (s: number, pos: THREE.Vector3, cap: THREE.Vector3): void => { const u = THREE.MathUtils.clamp(s / LLARG, 0, 1); CAMI.getPointAt(u, pos); CAMI.getTangentAt(u, cap); if (s > LLARG) pos.addScaledVector(cap, s - LLARG); };

/** On és l'Iri, a la teulada de l'escola: dreta, amb el llum del casc encès, com al començament de la part 3 (negada.ts); i on s'amaga, a l'altra banda de la xemeneia. */
const DRETA = aEscola(-0.5, 4.35, 0.5), XEMENEIA = aEscola(-4.6, 4.12, -1.6), AMAGA = aEscola(-4.3, 4.35, -2.75);
/** La seva cara: cap on mira la llançadora quan baixa. */
export const IRI6 = DRETA.clone().setY(DRETA.y + 1.3);
/** Una entrada quieta, per als moviments de l'Iri. */
const RES = { x: 0, z: 0, esprint: false, camina: true };

export class Vall6 {
  private mon = new RAPIER.World({ x: 0, y: 0, z: 0 }); private iri = new Bruna(this.mon, 'iri-real'); private llum!: THREE.Sprite; private encesa = 1; private tIri = 0;
  /** Ha vist venir la nau i es pensa que és la Kessel: apaga el llum i corre cap a darrere la xemeneia («Me'n vaig amagar», part 4). */ amagada = false;
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.8, 6000);
  private atm = new Atmosfera(this.scene, GRIS); private ter = new Terreny(this.scene, this.atm, new RAPIER.World({ x: 0, y: 0, z: 0 }), 'mon-gris', new Cami()); private acabat!: Acabat;

  async carrega(renderer: THREE.WebGPURenderer): Promise<void> {
    const { atm, ter, scene } = this; atm.sol.castShadow = false; (atm.solDir.value as THREE.Vector3).set(-0.78, 0.5, 0.28).normalize(); atm.nivell = AIGUA; atm.posa(AIRE.inici);
    textures.posa(V(1e5, 0, 1e5));      // (lluny de tot: les petites)
    await ter.inicia(); this.acabat = new Acabat(atm, await textures.carrega('carrer/detall.webp', false));
    scene.add(feAigua(ter, atm), feAigua(ter, atm, { x: 0, z: 0, mida: ter.info.aigua?.mida ?? 1536, mascara: mascaraRiuada }));
    const raig = feRaig(scene); raig.raigForca.value = 0.95;      // (és la descàrrega del matí: la que l'Iri veu començar des de la teulada)
    // els esquitxos: les dues bombolles de la vall, des de dalt, semblaven un bolet; aquí, tres plomalls tous
    for (const o of raig.esquitxos) o.visible = false;
    for (const [x, y, w, h] of [[-214, 30, 90, 62], [-236, 24, 120, 34], [-190, 24, 130, 30]]) {
      const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false }), q = uv().sub(0.5).mul(2); m.colorNode = vec3(0.72, 0.78, 0.80);
      m.opacityNode = smoothstep(1, 0.1, q.length()).mul(mx_noise_float(vec3(q.mul(2.2), time.mul(0.5).add(x))).mul(0.5).add(0.6)).mul(0.6).clamp(0, 1); const o = new THREE.Sprite(m); o.position.set(x, y, -265); o.scale.set(w, h, 1); o.renderOrder = 3; scene.add(o);
    }
    const peces = async (zona: string, on: { x: number; y?: number; z: number }, atles: Record<string, string[]>) => {
      const glb = await carregaGlb.loadAsync(`${zona}/${zona}.glb`), g = new THREE.Group(); g.position.set(on.x, on.y ?? 0, on.z); scene.add(g);
      await Promise.all(Object.entries(atles).map(async ([a, noms]) => {
        const m = this.acabat.material(await textures.carrega(`${zona}/${a}.webp`, true), await textures.carrega(`${zona}/${a}_l.webp`, false), null, float(0.9), 0);
        for (const n of noms) { const o = glb.scene.getObjectByName(n) as THREE.Mesh; o.material = m; g.add(o); }
      }));
    };
    await Promise.all([peces('carrer', CASA, { prop: ['prop'], fons: ['fons'] }), peces('escola', CASA, { fora: ['fora'] }), peces('presa', PRESA, { mur: ['mur'], talus: ['talus'] })]);
    // l'Iri, i la xemeneia on s'amaga (teulada.py)
    const xem = (await carregaPeces('teulada', 'dalt', ['xemeneia'], { costat: 1024 })).xemeneia.clone(); xem.position.copy(XEMENEIA); xem.rotation.y = GIR_ESCOLA; scene.add(xem);
    this.mon.createCollider(RAPIER.ColliderDesc.cuboid(6.8, 0.1, 3.8).setTranslation(aEscola(0, 0, 0).x, DRETA.y - 0.13, aEscola(0, 0, 0).z).setRotation(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), GIR_ESCOLA)));
    await this.iri.inicia(scene, DRETA.clone()); const vestida = new IriReal(); vestida.casc = true; await vestida.inicia(this.iri, atm, renderer);
    const ml = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), r = uv().sub(0.5).mul(2).length(); ml.colorNode = vec3(1, 0.86, 0.62).mul(exp(r.mul(r).mul(-26)).mul(3).add(exp(r.mul(-5)).mul(0.5))).mul(smoothstep(1, 0.6, r));
    this.llum = new THREE.Sprite(ml); this.llum.renderOrder = 4; scene.add(this.llum); this.reinicia();
    // els trossos de terreny del recorregut
    for (const s of [120, 600, FI]) { const p = V(), c = V(); alCami(s, p, c); for (let k = 0; k < 400; k++) { ter.actualitza(p, V()); await new Promise((r) => setTimeout(r, 15)); if (!ter.pendents && k > 3) break; } }
    atm.segueix(V());
  }
  /** L'alçada d'on no pot baixar: el terra o l'aigua. */
  terra(x: number, z: number): number { const h = this.ter.alcada(x, z); return Number.isNaN(h) ? 0 : this.ter.esLlac(x, z) || costatLlac(x, z) ? Math.max(h, AIGUA) : h; }
  /** L'Iri torna a ser on era, dreta i amb el llum encès. */
  reinicia(): void { this.amagada = false; this.encesa = 1; this.tIri = 0; this.iri.ajupida = false; this.iri.teletransporta(DRETA); }
  /** L'Iri, a cada fotograma: mira la nau, i quan la té a sobre s'amaga. */
  pasIri(dt: number): void {
    const b = this.iri, n = this.camera.position, lluny = Math.hypot(n.x - DRETA.x, n.z - DRETA.z); let e = RES, cap = 0; this.tIri += dt;
    b.grup.visible = lluny < 400; this.encesa = THREE.MathUtils.damp(this.encesa, this.amagada ? 0 : 1, 14, dt);
    if (this.amagada) { const d = AMAGA.clone().sub(b.pos).setY(0); if (d.length() > 0.25) { e = { x: 0, z: 1, esprint: true, camina: false }; cap = Math.atan2(-d.x, -d.z); } else b.ajupida = true; }
    else b.giraCapA(n, 4);
    if (b.grup.visible) { b.pas(dt, e, cap); this.mon.timestep = Math.max(dt, 1e-3); this.mon.step(); }
    // (de lluny, el llum fa com a mínim uns píxels: és el que es veu primer)
    this.llum.position.copy(b.pos).setY(b.pos.y + 1.62); this.llum.position.addScaledVector(n.clone().sub(this.llum.position).normalize(), 0.35); this.llum.scale.setScalar(Math.max(0.9, lluny * 0.035) * (0.94 + 0.06 * Math.sin(this.tIri * 9)) * this.encesa); this.llum.visible = this.encesa > 0.02;
  }
  pas(): void { this.ter.actualitza(this.camera.position, V()); this.acabat.actualitza(); }
}
