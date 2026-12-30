/**
 * Les guardes de la Kessel que passen per la vall abans que l'Iri entri a la presa. Cap no la veu: si la veiessin, l'haurien d'agafar, i no hi hauria joc (decidit
 * per l'usuari, 1870). Miren on toca el llum; arriben per darrere, li passen a prop i se'n van d'esquena, i el llum no se li acosta mai.
 *   travessa(MUNTANYES)  la primera, en deixar la Llavor: molt lluny, arran de les muntanyes      travessa()  la de l'acte 2, per sobre del llac (1814)
 *   travessa(RIBA)       la segona, una estona després: ressegueix la riba del llac, davant del poble, i torna el silenci
 *   comenca              la del poble, quan l'Iri surt de la casa amb la vàlvula (1788): surt de darrere la teulada i s'atura una estona, girada
 *   ronda                cada cinc minuts, més o menys, per on és ella (1870)
 */
import * as THREE from 'three/webgpu';
import { length, positionLocal, smoothstep, uniform } from 'three/tsl';
import RAPIER from '@dimforge/rapier3d-compat';
import { carregaGlb } from './glb';
import { Motors } from './motors';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** A quina alçada mira, el radi del feix a terra, i quant s'aparta de l'Iri (m): la del poble i les rondes. */
const ALT = 14, FEIX = 8, APARTA_POBLE = 19, APARTA = 32;
/** (1814) El camí de la que creua el llac: del congost, per sobre de la presa, i a ponent (x, alçada, z). */
const LLAC: [number, number, number][] = [[400, 95, -470], [268, 52, -242], [165, 40, -185], [40, 36, -245], [-130, 42, -270], [-420, 75, -315], [-700, 170, -340]];
/** (1870) El de la primera, arran de les muntanyes del nord, de ponent cap al congost. */
export const MUNTANYES: [number, number, number][] = [[-395, 150, -150], [-330, 128, -255], [-190, 112, -350], [40, 104, -395], [215, 100, -385], [345, 96, -400], [440, 120, -520]];
/** La segona, al primer acte: surt de la presa, ressegueix la riba per davant del poble, escombrant l'aigua, i se'n va a ponent. Més a poc a poc que les altres. */
export const RIBA: [number, number, number][] = [[400, 95, -470], [268, 52, -242], [185, 36, -175], [105, 32, -160], [25, 32, -178], [-70, 34, -195], [-190, 48, -225], [-330, 105, -275], [-520, 175, -330]];
/** On va, quanta estona s'hi està (s) i a quina velocitat (m/s). */
interface Parada { p: THREE.Vector3; s: number; v: number }

export class Passada {
  activa = false;
  /** Creua el llac o les muntanyes, lluny. */ lluny = false; /** Fa la ronda (si no, és la del poble). */ deRonda = false; /** Ja ha deixat l'Iri enrere: se li veu l'esquena. */ passat = false;
  /** Si entre l'una i l'altra hi ha alguna cosa. */ tapada = false; /** Mentre la càmera se la mira, va més a poc a poc. */ lenta = false;
  /** L'alçada del terreny, o de l'aigua (main.ts); NaN on no n'hi ha de carregat. */ alcada: (x: number, z: number) => number = () => NaN;
  private llum = uniform(1);
  /** La taca a terra: quant s'hi veu i on comença a fondre's. A l'herba (les rondes), més fluixa i amb la vora tova: sobre el prat semblava un paper. */ private tacaF = uniform(1); private tacaV = uniform(0.9);
  readonly grup = new THREE.Group();
  private motors: Motors | null = null; private con: THREE.Mesh; private taca: THREE.Mesh; private parades: Parada[] = []; private i = 0; private quieta = 0; private t = 0; private abans = V(0, 0, 0);
  private v = V(0, 0, 0); private rumb = 0; private terra = 0;
  private raig = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });

  constructor(private escena: THREE.Scene, private mon: RAPIER.World) {
    const m = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ffe9bd'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });      // (només per fora: des de dins, el que s'ha de veure clar és el terra)
    m.opacityNode = smoothstep(-1.05, 0, positionLocal.y).mul(0.22).add(0.05).mul(this.llum) as any;
    this.con = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 40, 1, true).translate(0, -0.5, 0), m); this.con.renderOrder = 5;      // (la punta, a la panxa de la guarda)
    const mt = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#ffe2a6'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    mt.opacityNode = smoothstep(1, this.tacaV, length(positionLocal.xz)).mul(0.3).mul(this.tacaF).mul(this.llum) as any; this.taca = new THREE.Mesh(new THREE.CircleGeometry(1, 56).rotateX(-Math.PI / 2), mt); this.taca.scale.setScalar(FEIX); this.taca.renderOrder = 4;
    this.grup.visible = this.con.visible = this.taca.visible = false; escena.add(this.grup, this.con, this.taca);
  }
  async carrega(): Promise<void> {
    const gl = await carregaGlb.loadAsync('models/guarda.glb'); gl.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    this.motors = new Motors(gl.scene, false); this.grup.add(gl.scene);
  }
  /** La del poble: ve del nord, surt per sobre de la casa (`on`, davant de la porta, que mira al sud), s'atura girada cap a la plaça i se'n va cap a la presa. */
  comenca(on: THREE.Vector3): void {
    const p = (x: number, z: number, s: number, v: number): Parada => ({ p: V(on.x + x, 0, on.z + z), s, v });
    this.engega(p(20, -170, 0, 0).p, [p(20, -30, 0, 24), p(20, 24, 4, 11), p(34, 46, 2.5, 7), p(300, 20, 0, 30)], on.y, false);
  }
  /** Comença una ronda: per darrere de l'Iri (`b`, que mira cap a `rumb`), li passa pel costat i s'allunya per davant. `evita`: on no van (x, z, metres). */
  ronda(b: THREE.Vector3, rumb: number, evita: [number, number, number][]): boolean {
    let millor: THREE.Vector3[] | null = null, m = Infinity;
    for (let k = 0; k < 24; k++) for (const c of [-1, 1]) {
      const a = k * Math.PI / 12, dx = Math.sin(a), dz = Math.cos(a), P = [[-210, 44], [-20, 40], [70, 46], [330, 90]].map(([l, q]) => V(b.x + dx * l + dz * q * c, 0, b.z + dz * l - dx * q * c)); for (const w of P) w.clampLength(0, 415);      // (dins de la vall: més enllà hi ha les muntanyes)
      const net = P[0].distanceTo(b) > 170 && P[3].distanceTo(b) > 215 && Math.hypot(P[2].x - b.x, P[2].z - b.z) > 60 && P.slice(1).every((q, i) => [0, 0.25, 0.5, 0.75, 1].every((t) => { const w = P[i].clone().lerp(q, t); return evita.every(([x, z, r]) => Math.hypot(w.x - x, w.z - z) > r); }));
      const nota = -Math.cos(a - rumb) + Math.random() * 0.25; if (net && nota < m) { m = nota; millor = P; }
    }
    if (!millor) return false;
    this.engega(millor[0], [{ p: millor[1], s: 0, v: 24 }, { p: millor[2], s: 1.5, v: 13 }, { p: millor[3], s: 0, v: 28 }], b.y, true); this.abans.copy(b); return true;
  }
  private engega(de: THREE.Vector3, parades: Parada[], terra: number, deRonda: boolean): void {
    this.activa = true; this.deRonda = deRonda; this.lluny = this.passat = this.lenta = false; this.tapada = true; this.parades = parades; this.i = 0; this.quieta = this.t = 0; this.terra = terra; this.llum.value = 1;
    this.tacaF.value = deRonda ? 0.42 : 1; this.tacaV.value = deRonda ? 0.6 : 0.9; const h = this.alcada(de.x, de.z);
    this.grup.position.copy(de).setY((Number.isNaN(h) ? terra : h) + 60); this.v.copy(parades[0].p).sub(de).setY(0).setLength(24); this.rumb = Math.atan2(this.v.x, this.v.z); this.grup.visible = true;
  }
  /** (1814) Creua el llac i se'n va; (1870) o ressegueix les muntanyes. */
  travessa(cami = LLAC, v = 30): void {
    this.vel = v; this.deRonda = false; this.tacaF.value = 1; this.tacaV.value = 0.9; const p = cami.map((q) => V(...q)); this.activa = this.lluny = true; this.tapada = true; this.t = 0; this.i = 1; this.parades = p.map((q) => ({ p: q, s: 0, v: 30 }));
    this.grup.position.copy(p[0]); this.v.copy(p[1]).sub(p[0]).setLength(v); this.rumb = Math.atan2(this.v.x, this.v.z); this.grup.visible = true; this.llum.value = 1;
  }
  private vel = 30;
  private creua(dt: number, nivell: number, cap: THREE.Vector3): 'res' | 'fi' {
    const G = this.grup.position, q = this.parades[this.i].p; this.t += dt; this.v.lerp(q.clone().sub(G).setLength(this.vel), 1 - Math.exp(-dt * 0.9));
    const e = V(G.x - cap.x, 0, G.z - cap.z), dC = e.length(); if (dC < 60) this.v.addScaledVector(e, (60 - dC) * 1.2 * dt / Math.max(dC, 0.01)); G.addScaledVector(this.v, dt);      // (si l'Iri és a la riba, hi passa de lluny)
    const r = Math.atan2(this.v.x, this.v.z) - this.rumb, gir = Math.atan2(Math.sin(r), Math.cos(r)); this.rumb += gir * (1 - Math.exp(-dt * 1.6)); this.grup.rotation.set(0.2, this.rumb + Math.PI, THREE.MathUtils.clamp(-gir * 0.6, -0.35, 0.35), 'YXZ'); this.motors?.pas(dt, 0.8);
    if (G.distanceTo(q) < 40 && ++this.i >= this.parades.length) { this.acaba(); return 'fi'; }
    // el feix, a l'aigua (o a la presa): va escombrant el llac
    this.raig.origin = { x: G.x, y: G.y - 2, z: G.z }; this.raig.dir = { x: 0, y: -1, z: 0 }; const t = this.mon.castRay(this.raig, 120, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC), h = this.alcada(G.x, G.z), y = Math.max(nivell, t ? G.y - 2 - t.timeOfImpact : Number.isNaN(h) ? nivell : h), l = G.y - 1.2 - y;
    this.con.visible = this.taca.visible = G.x < 285 && G.x > -330; this.taca.quaternion.identity(); this.taca.position.set(G.x, y + 0.12, G.z); this.con.position.set(G.x, G.y - 1.2, G.z); this.con.scale.set(FEIX * 1.06, l * 1.06, FEIX * 1.06); return 'res';
  }
  /** Quant se sent el motor (0–1). */
  so(b: THREE.Vector3): number { return this.activa ? THREE.MathUtils.clamp((this.lluny ? 0.95 : 1.15) - this.grup.position.distanceTo(b) / (this.lluny ? 330 : 170), this.lluny ? 0.12 : 0, 1) : 0; }

  /** Cada fotograma: `cap`, el cap de l'Iri; `fora`, si és a l'aire lliure; `nivell`, el de l'aigua. */
  pas(dt: number, cap: THREE.Vector3, fora: boolean, nivell: number): 'res' | 'fi' {
    if (!this.activa) return 'res';
    if (this.lluny) return this.creua(dt, nivell, cap);
    const G = this.grup.position, ultima = this.i === this.parades.length - 1, q = this.parades[this.i]; this.t += dt;
    // fins que no l'ha passada, la ruta es mou amb l'Iri (corre, va en bicicleta)
    if (this.deRonda && !this.passat) { const x = cap.x - this.abans.x, z = cap.z - this.abans.z; for (const p of this.parades.slice(0, -1)) { p.p.x += x; p.p.z += z; } if (this.t > 30) { this.passat = true; this.i = this.parades.length - 1; } } this.abans.copy(cap);
    const v = V(q.p.x - G.x, 0, q.p.z - G.z), d = v.length(); v.multiplyScalar(0.9).clampLength(0, this.lenta ? q.v * 0.55 : q.v);
    // el llum no se li acosta mai: si l'Iri hi va, la guarda se'n va cap a l'altra banda
    const e = V(G.x - cap.x, 0, G.z - cap.z), dCap = e.length(), marge = this.deRonda ? APARTA : APARTA_POBLE; e.divideScalar(Math.max(dCap, 0.01));
    if (dCap < marge + 6) { const cap_ = v.dot(e), vol = (marge + 6 - dCap) * 1.6; if (cap_ < vol) v.addScaledVector(e, vol - cap_); }
    const k = 1 - Math.exp(-dt * 1.8); this.v.x += (v.x - this.v.x) * k; this.v.z += (v.z - this.v.z) * k;
    // l'alçada: la del terreny, mirant també una mica endavant; de lluny, més amunt
    const h = Math.max(...[0, 1, 2].map((s) => this.alcada(G.x + this.v.x * s, G.z + this.v.z * s)).filter((x) => !Number.isNaN(x)), -Infinity); if (h > -Infinity) this.terra = h;
    const y = this.terra + ALT + 46 * THREE.MathUtils.smoothstep(dCap, 90, 230); this.v.y += (THREE.MathUtils.clamp((y - G.y) * 0.8, -14, 16) - this.v.y) * (1 - Math.exp(-dt * 2.2)); G.addScaledVector(this.v, dt);
    // endavant ja és d'esquena; aturada, o si s'aparta, també li gira l'esquena
    if (!this.passat && (this.deRonda ? this.v.x * e.x + this.v.z * e.z > 0 && dCap < 90 : this.i >= 1 && this.v.x * e.x + this.v.z * e.z > 0)) this.passat = true;
    const s = Math.hypot(this.v.x, this.v.z), on = this.passat && (s < 4 || dCap < marge + 4) ? Math.atan2(e.x, e.z) : s > 1.2 ? Math.atan2(this.v.x, this.v.z) : this.rumb, a = on - this.rumb, gir = Math.atan2(Math.sin(a), Math.cos(a));
    this.rumb += gir * (1 - Math.exp(-dt * 1.7)); this.grup.rotation.set(0.05 + s * 0.006, this.rumb + Math.PI, THREE.MathUtils.clamp(-gir * 0.4, -0.3, 0.3), 'YXZ'); this.motors?.pas(dt, 0.45 + s * 0.015);
    if (d < (ultima ? 25 : q.s ? 4 : 16) || !ultima && dCap < marge + 6 && d < 25) { if (ultima) { this.acaba(); return 'fi'; } if ((this.quieta += dt) > q.s) { this.quieta = 0; this.i++; } }
    if (this.passat && dCap > 240) { this.acaba(); return 'fi'; }
    // el feix, dret avall fins a terra
    this.raig.origin = { x: G.x, y: G.y - 2, z: G.z }; this.raig.dir = { x: 0, y: -1, z: 0 }; const t = this.mon.castRayAndGetNormal(this.raig, 120, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC), al = this.alcada(G.x, G.z);
    if (t && t.normal.y > 0.8) this.taca.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(t.normal.x, t.normal.y, t.normal.z)), 1 - Math.exp(-dt * 6));      // (la taca, inclinada com el terra)
    const sol = t ? G.y - 2 - t.timeOfImpact : Number.isNaN(al) ? this.terra : al, l = G.y - 1.2 - sol; this.con.visible = this.taca.visible = dCap < 200; this.taca.position.set(G.x, sol + 0.06, G.z); this.con.position.set(G.x, G.y - 1.2, G.z); this.con.scale.set(FEIX * 1.06, l * 1.06, FEIX * 1.06);
    this.tapada = !fora || dCap < 90 && this.tapa(G, cap); return 'res';
  }
  /** Que se'n vagi ja (comença una escena, o l'Iri puja a la barca). */
  deixa(): void { if (this.deRonda) { this.i = this.parades.length - 1; this.passat = true; } }
  private tapa(de: THREE.Vector3, cap: THREE.Vector3): boolean {
    const o = V(de.x, de.y - 2, de.z), d = cap.clone().setY(cap.y - 0.6).sub(o), n = d.length(); this.raig.origin = o; this.raig.dir = d.divideScalar(n);
    return !!this.mon.castRay(this.raig, n - 0.25, true, RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC);
  }
  acaba(): void { this.activa = this.lluny = this.deRonda = false; this.grup.visible = this.con.visible = this.taca.visible = false; }
  /** Quan ja no n'ha de passar cap més. */
  allibera(): void {
    this.acaba(); this.escena.remove(this.grup, this.con, this.taca);
    this.grup.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { for (const x of Object.values(m)) if (x instanceof THREE.Texture) x.dispose(); m.dispose(); } } });
  }
}
