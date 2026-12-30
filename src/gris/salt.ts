/**
 * El salt de la Llavor (el final de l'acte 4): l'Iri tanca la bombolla, la nau s'arrenca del solc, vola fins al poble negat, hi amara, l'aigua la clava contra
 * l'escola (hi arriba planejant i s'hi atura al costat) i s'enfonsa. Aquí hi ha la nau i la càmera; què s'hi diu i quan, a guio.ts (salt).
 *
 * El model és el del lloc de l'accident (models/nau.py), que és d'una peça i té la bombolla oberta: se'n separen el marc i els pistons per la forma que tenen
 * (`separa`), i així es pot tancar. Tot va en els eixos de la nau: x a la dreta, y amunt, z cap a popa.
 */
import * as THREE from 'three/webgpu';
import { cameraPosition, dot, exp, float, mix, normalWorld, positionWorld, smoothstep, uniform, uv, vec3 } from 'three/tsl';
import type { Bruna, Muntada } from '../bruna';
import type { Estela } from './estela';
import type { So } from './so';
import { Vapor } from './vapor';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp, lerp } = THREE.MathUtils, S = THREE.MathUtils.smoothstep, atzar = (a = 1) => (Math.random() * 2 - 1) * a;
/** Com queda clavada (models/nau.py, POSE), i com s'obre la bombolla (carlinga: gira `OBERTA` al voltant de la frontissa i se separa una mica). */
const POSE = new THREE.Matrix4().compose(V(0, 0.75, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.16, 0.35, 0.12, 'YXZ')), V(1, 1, 1)), OBERTA = 0.92, FRONTISSA = V(0, 0.86, -2.05), SEPARA = V(0, 0.03, 0.02);
const obertura = (k: number) => new THREE.Matrix4().makeTranslation(FRONTISSA.clone().addScaledVector(SEPARA, k)).multiply(new THREE.Matrix4().makeRotationX(OBERTA * k)).multiply(new THREE.Matrix4().makeTranslation(FRONTISSA.clone().negate()));
/** El pistó de cada banda, amb la bombolla oberta: del casc (`PEU`) al marc (`CAP`). */
const PEU = V(0, 0.78, -2.35), CAP = V(0, 1.30, -2.02), BEINA = [V(0, 0.62, -2.45), V(0, 1.02, -2.2)], PISTO_X = 0.42;
/** Les seccions del davant del casc (models/nau.py, SEC): z, mig ample, mig alt, centre, exponent. */
const SEC = [[-4.02, 0.02, 0.02, -0.05, 2], [-3.98, 0.2, 0.18, -0.05, 2], [-3.88, 0.42, 0.38, -0.04, 2], [-3.6, 0.74, 0.66, -0.02, 2], [-3.2, 0.89, 0.79, 0, 2.05], [-2.8, 0.96, 0.86, 0, 2.1], [-2.2, 1, 0.885, 0, 2.2], [-1.7, 1.01, 0.88, 0, 2.5], [-1.45, 1.04, 0.86, 0.01, 3.2], [-1.2, 1.07, 0.83, 0.03, 4], [0, 1.075, 0.825, 0.04, 4.4]];
/** A quina alçada és el casc a (x, z). */
function casc(x: number, z: number): number {
  let i = 0; while (i < SEC.length - 2 && SEC[i + 1][0] < z) i++; const A = SEC[i], B = SEC[i + 1], t = clamp((z - A[0]) / (B[0] - A[0]), 0, 1), [a, c, y, n] = [1, 2, 3, 4].map((k) => lerp(A[k], B[k], t));
  return y + c * Math.max(0, 1 - Math.min(1, Math.abs(x) / a) ** n) ** (1 / n);
}
/** De la nau clavada, quins triangles són de la bombolla (1), dels pistons (2) o de la resta (0). */
function separa(g: THREE.BufferGeometry): [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry] {
  const p = g.attributes.position, idx = g.index!.array, inv = POSE.clone().invert(), tanca = obertura(1).invert(), q = V(), c = V(), quin = new Uint8Array(p.count), R = V();
  const aProp = (a: THREE.Vector3, b: THREE.Vector3, r: number) => { const u = R.copy(b).sub(a), t = clamp(((q.y - a.y) * u.y + (q.z - a.z) * u.z) / u.lengthSq(), 0, 1); return Math.hypot(Math.abs(q.x) - PISTO_X, q.y - a.y - u.y * t, q.z - a.z - u.z * t) < r; };
  for (let i = 0; i < p.count; i++) {
    q.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(inv); if (q.z < -4.4 || q.z > -0.9 || q.y < 0.55) continue;      // (oberta, la punta del marc passa per damunt del morro)
    if (aProp(PEU, CAP, 0.024) || aProp(BEINA[0], BEINA[1], 0.036)) { quin[i] = 2; continue; }
    if (q.y < casc(q.x, q.z) + 0.018) continue;      // (el que toca al casc és del casc)
    c.copy(q).applyMatrix4(tanca); const a = Math.atan2(c.x / 0.592, -(c.z + 2.96) / 0.933), y0 = casc(0.575 * Math.sin(a), -2.96 - 0.915 * Math.cos(a)) + 0.05, r = Math.hypot(c.x / 0.592, (c.z + 2.96) / 0.933), h = (c.y - y0) / (1.12 - y0);
    if (h > -0.2 && Math.abs(Math.hypot(r, Math.max(0, h)) - 1) < 0.13 || Math.abs(c.x) < 0.07 && Math.abs(c.z + 2.96) < 0.1 && c.y > 1) quin[i] = 1;      // (el marc, i el tac de dalt de tot)
  }
  const t: number[][] = [[], [], []]; for (let k = 0; k < idx.length; k += 3) { const [a, b, d] = [idx[k], idx[k + 1], idx[k + 2]]; t[quin[a] === quin[b] && quin[b] === quin[d] ? quin[a] : 0].push(a, b, d); }
  return t.map((ix) => { const n = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) n.setAttribute(k, g.attributes[k]); n.setIndex(ix); return n; }) as [THREE.BufferGeometry, THREE.BufferGeometry, THREE.BufferGeometry];
}
/** La tovera de cada motor (z), i on és cada motor. */
const TOVERA = 2.5, MOTOR = 2.03;

export class Salt {
  /** El mig del casc, al món, i com va: el rumb (0, cap a −z), el capcineig (el morro amunt) i el tomb. */
  readonly pos = V(); rumb = 0.35; cap = -0.16; tomb = 0.12; readonly vel = V();
  /** Quant empeny cada motor (0–1), l'esquerre i el dret, i quant és oberta la bombolla. */ readonly gas = [0, 0]; oberta = 1;
  /** L'Iri hi és a dins (main.ts no la mou). */ dins = true;
  readonly vista = { pos: V(), a: V(), fov: 45 };
  private grup = new THREE.Group(); private bombolla: THREE.Object3D[] = []; private pistons: THREE.Object3D; private foc = [uniform(0), uniform(0)]; private vapor: Vapor; private t = 0; private tremola = 0;
  private fa: { t: number; dura: number; f: (k: number, t: number, dt: number) => boolean | void; fi: () => void } | null = null; private bull = 0; private vC = 0; private vT = 0; private abans = V();
  private m: Muntada = { seient: V(), mans: [V(), V()], pedals: [V(), V()], gir: new THREE.Quaternion(), w: 1, peu: 0, terra: V(), talo: [0.35, 0.35] };

  constructor(escena: THREE.Scene, llavor: THREE.Object3D, private bruna: Bruna, private so: So, private estela: Estela, private nivell: () => number, private terra: (x: number, z: number) => number) {
    llavor.updateWorldMatrix(true, true); const W = llavor.matrixWorld.clone().multiply(POSE); this.pos.setFromMatrixPosition(W); this.abans.copy(this.pos);
    const nau = llavor.getObjectByName('nau') as THREE.Mesh, vidre = llavor.getObjectByName('vidre') as THREE.Mesh, inv = POSE.clone().invert(), [resta, marc, pist] = separa(nau.geometry);
    const fix = (o: THREE.Object3D, m: THREE.Matrix4) => { o.matrixAutoUpdate = false; o.matrix.copy(m); this.grup.add(o); return o; }, com = (g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, nau.material); m.castShadow = m.receiveShadow = true; return m; };
    nau.geometry = resta; fix(nau, inv); this.bombolla.push(fix(com(marc), inv), fix(vidre, inv)); this.pistons = fix(com(pist), inv); this.grup.rotation.order = 'YXZ'; escena.add(this.grup);
    // les flames, com les del pròleg (proleg/prop.ts): blaves, i més blanques a la boca
    [-1, 1].forEach((s, i) => {
      const suma = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, k: any = this.foc[i], m = new THREE.MeshBasicNodeMaterial({ ...suma, side: THREE.DoubleSide, fog: false }), v = uv().y.oneMinus();
      m.colorNode = vec3(0.35, 0.65, 1).mul(exp(v.oneMinus().mul(-5)).mul(0.5)).add(vec3(1, 0.85, 0.65).mul(exp(v.oneMinus().mul(-13)).mul(1.1))).mul(smoothstep(0, 0.5, v)).mul(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs().pow(2.2)).mul(k);
      const g = new THREE.CylinderGeometry(0.07, 0.44, 3.4, 28, 8, true); g.rotateX(Math.PI / 2); g.translate(0, 0, 1.7); const f = new THREE.Mesh(g, m); f.position.set(s * MOTOR, 0.07, 2.0); f.renderOrder = 6; f.name = 'foc' + i; this.grup.add(f);
      const b = new THREE.MeshBasicNodeMaterial({ ...suma }); b.colorNode = mix(vec3(2.2, 1.9, 1.5), vec3(0.2, 0.45, 0.95), smoothstep(0.1, 1, uv().sub(0.5).mul(2).length())).mul(k); const d = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), b); d.position.set(s * MOTOR, 0.07, 1.9); this.grup.add(d);
    });
    this.vapor = new Vapor(escena, 420, 1.1, 0.7); this.vapor.bufa(this.pos.clone().add(V(0, 1, 0)), V(), 0.01, 0.02, 1, 0.01);      // (que es compili ara, amb la pantalla en negre)
    this.posa(0);
  }
  /** Un punt de la nau, al món. */
  on(x: number, y: number, z: number): THREE.Vector3 { return this.grup.localToWorld(V(x, y, z)); }
  /** Fa `f` cada fotograma durant `dura` segons (`k`, 0–1; `t`, segons), o fins que torni cert. */
  fes(dura: number, f: (k: number, t: number, dt: number) => boolean | void): Promise<void> { return new Promise((fi) => { this.fa?.fi(); this.fa = { t: 0, dura, f, fi }; }); }

  // ---- Els plans ----
  /** De prop: l'Iri tanca la bombolla. */
  tanca(): Promise<void> {
    let clac = false; this.mira(this.on(-3.1, 1.75, -5.7), this.on(0.1, 0.72, -2.5), 40);
    return this.fes(3, (_, t) => {
      this.oberta = 1 - S(t, 0.7, 1.9) * (1 + 0.02 * Math.sin(t * 9)); if (t > 1.88) this.oberta = 0; if (!clac && t > 1.86) { clac = true; this.so.cop(420, 0.16, 0.45); this.so.cop(1500, 0.06, 0.2); this.vC -= 0.05; }
      this.mira(this.on(-3.1 + 0.12 * t, 1.75 - 0.03 * t, -5.7 + 0.1 * t), this.on(0.1, 0.72, -2.5), 40);
    });
  }
  /** De darrere, arran de terra: engega (el motor cremat, el dret, amb estossecs) i s'arrenca del solc. */
  arrenca(cam: THREE.Curve<THREE.Vector3>): Promise<void> {
    const c = this.on(6.6, 0, 6.8); c.y = Math.max(this.terra(c.x, c.z), this.terra(this.pos.x, this.pos.z)) + 1.0; const de = this.pos.clone(), a = this.pos.clone(); let s = 0, v = 0, ences = 0; this.mira(c, this.on(0.6, 0.5, 0), 48); this.so.to(38, 90, 1.6, 0.25);
    return this.fes(9, (_, t, dt) => {
      const tos = t < 1.5 ? 0.35 + 0.65 * +(Math.sin(t * 17) + Math.sin(t * 29) > 0) : 1; this.gas[0] = damp(this.gas[0], S(t, 0.2, 0.9) * (t > 2 ? 1 : 0.55), 7, dt); this.gas[1] = damp(this.gas[1], S(t, 0.7, 1.6) * tos * (t > 2 ? 1 : 0.55), 14, dt);
      if (!ences && t > 0.75) { ences = 1; this.so.cop(120, 0.5, 0.5); this.fum(this.on(MOTOR, 0.1, TOVERA + 0.4), 10, 2.5, 0.75); }
      this.tremola = S(t, 0.4, 2) * (1 - S(t, 2.6, 4)) * 0.045; this.pols(dt, S(t, 0.6, 2) * (1 - S(this.pos.y - de.y, 3, 12)));
      // primer es desenganxa del fang, de morro amunt; després tira endavant pel camí
      if (t > 2.1) { if (ences === 1) { ences = 2; this.so.cop(90, 0.9, 0.6); this.vC += 0.35; } v = Math.min(36, v + dt * (1.5 + 9 * S(t, 2.8, 4.6))); s += v * dt; }
      this.va(cam, s, v, dt, lerp(0.10, 0, S(t, 3.4, 5))); this.recorregut = s; this.v = v;
      a.lerp(this.pos, 1 - Math.exp(-dt * 7)); this.mira(c, a.clone().add(V(0, 0.3, 0)), lerp(48, 34, S(t, 3.4, 6))); return s > 46;
    });
  }
  private recorregut = 0; private v = 0; private caiguda = 0; private vCau = 0; private camR = 0;
  /** El vol, seguint-la per darrere. `falla`: a mig camí els motors callen (la vàlvula del ganxo); torna quan falten `resten` metres. */
  vola(cam: THREE.Curve<THREE.Vector3>, resten: number, falla: { calla: () => void; torna: () => void } | null): Promise<void> {
    const L = cam.getLength(); let f = 0, tf = 0; this.camR = this.rumb;
    return this.fes(30, (_, __, dt) => {
      const queda = L - this.recorregut, u = this.recorregut / L; if (falla && !f && u > 0.33) { f = 1; falla.calla(); this.vT += 1.3; } if (f === 1 && (tf += dt) > 3.2) { f = 2; falla!.torna(); this.vC += 0.9; this.fum(this.on(0, 0, TOVERA + 0.6), 14, 4, 0.6); }
      const mort = f === 1; for (const i of [0, 1]) this.gas[i] = damp(this.gas[i], mort ? 0 : (0.55 + 0.45 * S(queda, 60, 120)) * (i ? 0.86 + 0.14 * Math.sin(this.t * 31) : 1), mort ? 5 : 3, dt);
      if (mort) { this.vCau -= 3.4 * dt; if (Math.random() < dt * 24) this.fum(this.on(MOTOR, 0.1, TOVERA), 1, 1.5, 0.12); } else this.vCau += (-this.caiguda * 5 - this.vCau * 3.6) * dt; this.caiguda += this.vCau * dt;
      this.v = damp(this.v, Math.min(mort ? 24 : 36, Math.sqrt(2 * 7 * Math.max(0, queda)) + 2), 2.5, dt); this.recorregut += this.v * dt; this.va(cam, this.recorregut, this.v, dt, mort ? -0.28 : 0); this.tremola = mort ? 0.03 : 0.008; this.deixant(dt);
      this.camR += Math.atan2(Math.sin(this.rumb - this.camR), Math.cos(this.rumb - this.camR)) * (1 - Math.exp(-dt * 2)); const e = V(3.4, 3.1, 11 + this.v * 0.07).applyAxisAngle(V(0, 1, 0), this.camR);
      this.mira(this.pos.clone().add(e), this.pos.clone().add(V(-0.6, 0.5, -9).applyAxisAngle(V(0, 1, 0), this.rumb)), 52 + this.v * 0.25); return L - this.recorregut < resten;
    });
  }
  /** L'arribada: des de `c`, arran d'aigua. Baixa el morro amunt, l'aire dels motors ja mou l'aigua, i hi toca. */
  amara(cam: THREE.Curve<THREE.Vector3>, c: THREE.Vector3): Promise<void> {
    const L = cam.getLength(), a = this.pos.clone(); let toca = 0; this.mira(c, a, 52);
    return this.fes(14, (_, __, dt) => {
      const queda = Math.max(0, L - this.recorregut), n = this.nivell(); this.v = damp(this.v, toca ? Math.min(this.v, queda * 1.1) : Math.sqrt(2 * 7 * queda) + 2, toca ? 3 : 5, dt); this.recorregut = Math.min(L, this.recorregut + this.v * dt); this.caiguda = damp(this.caiguda, 0, 3, dt);
      const alt = this.pos.y - n; for (const i of [0, 1]) this.gas[i] = damp(this.gas[i], toca ? 0 : 0.62 + 0.38 * (1 - S(alt, 2, 9)), toca ? 1.6 : 4, dt);
      if (!toca) this.va(cam, this.recorregut, this.v, dt, 0.24 * (1 - S(alt, 1.5, 10))); else { this.va(cam, this.recorregut, this.v, dt, 0); this.sura(dt, toca += dt); }
      if (!toca && alt < 1.15) { toca = 0.001; this.vC -= 0.7; this.vT += 0.35; this.so.cop(160, 1.6, 0.7); this.so.cop(700, 1.1, 0.35); this.so.gota(1); this.xof(this.on(0, -0.5, 0.6), 1, this.vel); }
      this.ruixim(dt, alt); if (toca && toca < 2.4) this.bufada(dt, 1 - toca / 2.4);
      a.lerp(this.pos, 1 - Math.exp(-dt * 6)); this.mira(c, a.clone().add(V(0, 0.4, 0)), lerp(52, 46, S(alt < 12 ? 1 - alt / 12 : 0, 0, 1))); return toca > 2.8;
    });
  }
  /** Sura, esperant. */
  espera(dura: number, f?: (k: number) => void): Promise<void> { let t = 3; return this.fes(dura, (k, __, dt) => { this.sura(dt, t += dt); f?.(k); }); }
  /** L'aigua puja de cop i l'onada la clava dues vegades contra la paret que té a la dreta, a tocar d'`on`. Des de `c`. */
  empeny(on: THREE.Vector3, c: THREE.Vector3, puja: (k: number) => void): Promise<void> {
    const de = this.pos.clone().sub(on).setY(0), fora = de.clone().normalize(), d0 = de.length(), a = this.pos.clone(), CLAUS = [[0, d0], [1.1, d0 + 0.9], [2.1, 0], [3.1, 1.5], [4.0, 0], [4.7, 0.35], [5.4, 0.05]]; let cops = 0; this.mira(c, a, 46);
    return this.fes(6.2, (k, t, dt) => {
      puja(S(k, 0, 0.7)); const n = this.nivell(), i = Math.min(CLAUS.length - 2, CLAUS.findIndex((x, q) => q + 1 >= CLAUS.length || t < CLAUS[q + 1][0])), A = CLAUS[i < 0 ? CLAUS.length - 2 : i], B = CLAUS[(i < 0 ? CLAUS.length - 2 : i) + 1], u = clamp((t - A[0]) / (B[0] - A[0]), 0, 1), va = B[1] < A[1] ? u * u : 1 - (1 - u) ** 2;      // (cap a la paret, cada cop més de pressa; i en rebota)
      const d = lerp(A[1], B[1], va), onada = Math.sin(t * 3.1 - 1) * S(t, 0.2, 1) * (1 - 0.6 * S(t, 4, 6)); this.pos.set(on.x + fora.x * d, damp(this.pos.y, n + 0.35 + onada * 0.32, 8, dt), on.z + fora.z * d);
      this.molla(dt, 0.12 * Math.sin(t * 2.6 + 1) + 0.04, 0.20 * Math.sin(t * 3.1 + 0.6) * (1 - 0.7 * S(t, 4, 5)) + 0.12 * S(t, 3.9, 5));
      if (cops < 2 && t > [2.1, 4.0][cops]) { const f = cops ? 1 : 0.6; cops++; this.vT += 1.5 * f; this.so.xoc(0.4 * f); this.so.cop(95, 1.1, 0.7 * f); this.so.cop(260, 0.5, 0.45 * f); this.xof(this.on(MOTOR + 0.2, -0.2, 0.6), 0.75 * f, fora.clone().multiplyScalar(2)); this.tremola = 0.08 * f; if (cops === 2) this.fum(this.on(MOTOR, 0.5, 1.2), 12, 0.8, 0.6); }
      this.tremola = damp(this.tremola, 0, 4, dt); this.remou(dt, 1.4, 5); a.lerp(this.pos, 1 - Math.exp(-dt * 3)); this.mira(c.clone().setY(c.y + n - 16.9 + onada * 0.12), a.clone().add(V(0, 0.4, 0)), 46);
    });
  }
  /** Quieta contra la paret, amb la bombolla oberta (l'Iri ja n'ha sortit). Es va omplint. */
  surt(dura: number): Promise<void> { this.dins = false; this.oberta = 1; let t = 3; return this.fes(dura, (_, __, dt) => { this.sura(dt, t += dt, 0.35 - 0.1 * (t - 3), 0.12); this.remou(dt, 0.5, 2.5); }); }
  /** S'enfonsa de cua: rellisca de la paret, l'aigua hi entra i treu l'aire a glopades. La càmera la posa guio.ts. */
  enfonsa(cap_: THREE.Vector3): Promise<void> {
    const de = this.pos.clone(), n = this.nivell(), p0 = this.cap, t0 = this.tomb; let gemec = 0;
    return this.fes(8.5, (k, t, dt) => {
      if (gemec < 3 && t > [0.1, 1.9, 3.6][gemec]) { gemec++; this.so.to(130 - 25 * gemec, 52, 1.5, 0.16); this.so.cop(140, 1.2, 0.35); this.fum(this.on(-MOTOR + (gemec % 2) * 2 * MOTOR, 0.3, TOVERA - 0.4), 6, 1.6, 0.55); }
      const e = S(k, 0.03, 0.75), baix = (n - 14.0 + 0.35) * S(k, 0.10, 0.98) ** 2.1; this.pos.copy(de).addScaledVector(cap_, 3.4 * e).setY(de.y - baix + 0.06 * Math.sin(t * 2) * (1 - e));
      // la cua, on hi ha els motors, pesa més: el morro s'aixeca, i al final també se'n va avall
      const amunt = 0.62 * S(k, 0.08, 0.55) * (1 - 0.55 * S(k, 0.7, 1)); this.molla(dt, p0 * (1 - e) + amunt, t0 * (1 - e) - 0.30 * S(k, 0.1, 0.8), 6);
      // a cada motor, un últim estossec de llum per sota l'aigua
      this.gas[0] = t > 1.2 && t < 1.9 ? 0.25 * +(Math.sin(t * 47) > 0) : 0; this.gas[1] = t > 2.7 && t < 3.1 ? 0.2 * +(Math.sin(t * 53) > 0) : 0; this.bull = S(k, 0.05, 0.3);
    });
  }
  /** Ja és a baix: deixa de veure's, i encara en pugen bombolles una estona. */
  amaga(): void { this.grup.visible = false; this.minva = true; }
  private minva = false;

  // ---- Com es mou ----
  private mira(pos: THREE.Vector3, a: THREE.Vector3, fov: number): void { this.vista.pos.copy(pos); this.vista.a.copy(a); this.vista.fov = fov; if (this.tremola > 0.001) this.vista.a.add(V(atzar(), atzar(), atzar()).multiplyScalar(this.tremola * 0.8)); }
  /** A `s` metres del camí: hi mira, s'hi inclina als girs i hi alça el morro (`mes`). */
  private va(cam: THREE.Curve<THREE.Vector3>, s: number, v: number, dt: number, mes: number): void {
    const L = cam.getLength(), u = clamp(s / L, 0, 1), p = cam.getPointAt(u), d = cam.getTangentAt(clamp(u + 0.004, 0, 1)), k = S(v, 1, 9), r = Math.atan2(-d.x, -d.z), gira = Math.atan2(Math.sin(r - this.rumb), Math.cos(r - this.rumb)), abans = this.rumb;
    this.pos.copy(p); this.pos.y += this.caiguda; this.rumb += gira * k * (1 - Math.exp(-dt * 2.6)); const w = dt > 0 ? (this.rumb - abans) / dt : 0;
    this.molla(dt, lerp(this.cap * 0.2, Math.asin(clamp(d.y, -1, 1)) * 0.55, k) + mes, k * (clamp(w * 1.5, -0.6, 0.6) + 0.05 * Math.sin(this.t * 1.7)));
  }
  /** El capcineig i el tomb, amb pes. */
  private molla(dt: number, cap: number, tomb: number, k = 14): void { this.vC += ((cap - this.cap) * k - this.vC * Math.sqrt(k) * 1.2) * dt; this.vT += ((tomb - this.tomb) * k - this.vT * Math.sqrt(k) * 1.1) * dt; this.cap += this.vC * dt; this.tomb += this.vT * dt; }
  private sura(dt: number, t: number, alt = 0.35, tomb = 0): void { const n = this.nivell(), b = Math.exp(-t * 0.8); this.pos.y = damp(this.pos.y, n + alt + 0.05 * Math.sin(t * 1.6) - 0.32 * b * Math.cos(t * 3.2), 7, dt); this.molla(dt, 0.035 * Math.sin(t * 1.3) + 0.03, tomb + 0.05 * Math.sin(t * 1.05 + 1), 9); }

  // ---- El vapor, la pols i l'aigua ----
  private fum(p: THREE.Vector3, n: number, v: number, espes: number): void { const z = V(0, 0, 1).applyQuaternion(this.grup.quaternion); for (let k = 0; k < n; k++) this.vapor.bufa(p.clone().add(V(atzar(0.3), atzar(0.3), atzar(0.3))), z.clone().multiplyScalar(v * (0.6 + Math.random())).add(V(atzar(1.1), Math.random() * 1.3, atzar(1.1))), 0.5, 2.6, 1.9, espes); }
  private cada(dt: number, n: number): boolean { return Math.random() < dt * n; }
  /** En arrencar: el vapor que surt de les toveres rebota al fang i s'escampa enrere. */
  private pols(dt: number, k: number): void { for (const s of [-1, 1]) for (let q = 0; q < 2; q++) if (this.cada(dt, 26 * k * this.gas[s < 0 ? 0 : 1])) { const p = this.on(s * MOTOR + atzar(0.4), 0, TOVERA + 0.8 + Math.random() * 3), h = this.terra(p.x, p.z); p.y = Math.max(h + 1.1, Math.min(p.y, h + 1.6)); const z = V(s * (0.6 + Math.random()), 0, 2.4 + Math.random() * 2).applyAxisAngle(V(0, 1, 0), this.rumb); this.vapor.bufa(p, z.multiplyScalar(2.4).add(V(0, 1 + Math.random(), 0)), 0.5, 3.6, 2.4, 0.34); } }
  /** Volant, un fil de vapor darrere de cada tovera. */
  private deixant(dt: number): void { for (const i of [0, 1]) if (this.cada(dt, 34 * this.gas[i])) this.vapor.bufa(this.on((i ? 1 : -1) * MOTOR, 0.07, TOVERA + 2.6), this.vel.clone().multiplyScalar(0.35).add(V(atzar(0.4), atzar(0.4), atzar(0.4))), 0.4, 2, 1.5, 0.16); }
  /** Arran d'aigua, els motors n'aixequen ruixim. */
  private ruixim(dt: number, alt: number): void { const k = (1 - S(alt, 1.5, 9)) * this.gas[0], n = this.nivell(); if (this.cada(dt, 40 * k)) { const p = this.on(atzar(3), 0, 1 + Math.random() * 4); this.vapor.bufa(p.setY(n + 0.3), V(atzar(3), 0.8 + Math.random() * 1.5, atzar(3)).addScaledVector(this.vel, 0.2), 0.5, 3, 1.4, 0.3); } }
  /** Les toveres calentes a l'aigua: vapor blanc, espès. */
  private bufada(dt: number, k: number): void { for (const s of [-1, 1]) if (this.cada(dt, 30 * k)) this.vapor.bufa(this.on(s * MOTOR, 0, TOVERA - 0.2).setY(this.nivell() + 0.2), V(atzar(0.8), 1.8 + Math.random() * 1.6, atzar(0.8)), 0.5, 3, 2.2, 0.5 * k + 0.1); }
  /** Un cop a l'aigua: la columna, les gotes i les ones. */
  private xof(p: THREE.Vector3, k: number, v: THREE.Vector3): void {
    const n = this.nivell(); this.estela.esquitx(p.x, n, p.z, 2.6 * k, k, Math.round(150 * k), v);
    for (let q = 0; q < 46 * k; q++) { const a = Math.random() * 6.283, r = 1 + Math.random() * 1.8, e = 1.5 + Math.random() * 2.8; this.vapor.bufa(V(p.x + Math.cos(a) * r * 1.3, n + 0.15, p.z + Math.sin(a) * r * 1.3), V(Math.cos(a) * e, (2.2 + Math.random() * 4.2) * k, Math.sin(a) * e).addScaledVector(v, 0.3), 0.4, 2.3, 1.1, 0.42); }
  }
  /** L'aigua moguda al voltant de la nau. */
  private remou(dt: number, k: number, r: number): void { if (this.cada(dt, 20 * k)) { const a = Math.random() * 6.283, d = 1.5 + Math.random() * r; this.estela.camp.cop(this.pos.x + Math.cos(a) * d, this.pos.z + Math.sin(a) * d, 0.3 + Math.random() * 0.5, atzar(0.07 * k), 0.22 * k); } }
  /** L'aire que surt de la nau: borbolls d'escuma i gotes damunt d'on és. */
  private bombolles(dt: number): void {
    if (this.minva) this.bull = Math.max(0, this.bull - dt / 5); if (this.bull < 0.01) return; const n = this.nivell(), k = this.bull * (0.55 + 0.45 * Math.sin(this.t * 1.9) ** 2);
    for (let q = 0; q < 3; q++) if (this.cada(dt, 22 * k)) { const p = this.on(atzar(2.3), 0, -1.2 + atzar(2.6)); this.estela.camp.cop(p.x, p.z, 0.18 + Math.random() * 0.4, 0.05 + Math.random() * 0.06, 0.5); if (Math.random() < 0.35) this.estela.esquitx(p.x, n, p.z, 0.25, 0.28, 3, V()); if (Math.random() < 0.10) this.vapor.bufa(p.setY(n + 0.1), V(0, 0.7, 0), 0.3, 1.5, 1.2, 0.2); }
    if (this.cada(dt, 5 * k)) this.so.to(130 + Math.random() * 160, 320 + Math.random() * 260, 0.13, 0.05 * k);
  }
  /** El que en veu l'aigua de prop (estela.ts): on és, i quant hi bufa. Amb els motors parats, just perquè les ones no s'apaguin. */
  aire(E: Estela['guarda']): void { const alt = this.pos.y - this.nivell(), baix = alt < 14 && this.pos.z < 0; if (!baix) return; E.p.copy(this.pos); E.v.copy(this.vel); E.s = Math.max(0.021, (1 - S(alt, 1.5, 13)) * 0.95 * (this.gas[0] + this.gas[1]) / 2); }

  // ---- Cada fotograma ----
  private posa(dt: number): void {
    const q = this.tremola; this.grup.position.copy(this.pos).add(V(atzar(q), atzar(q), atzar(q))); this.grup.rotation.set(this.cap, this.rumb, this.tomb); const inv = POSE.clone().invert(), tanca = obertura(1).invert();
    for (const o of this.bombolla) { o.matrix.copy(obertura(this.oberta)).multiply(tanca).multiply(inv); o.matrixWorldNeedsUpdate = true; }
    this.bombolla[1].visible = this.on(0, this.oberta > 0.5 ? 1.5 : 1, -2.7).y > this.nivell() + 0.15;      // (el vidre es pinta després de l'aigua: a sota s'hi veuria per damunt)
    // els pistons: el peu, al casc, i la punta, seguint el marc
    { const cap = CAP.clone().applyMatrix4(tanca).applyMatrix4(obertura(this.oberta)), d0 = CAP.clone().sub(PEU), d1 = cap.sub(PEU), a0 = Math.atan2(d0.z, d0.y), a1 = Math.atan2(d1.z, d1.y), l = d1.length() / d0.length() * lerp(0.86, 1, this.oberta), R = (a: number) => new THREE.Matrix4().makeRotationX(a);
      this.pistons.matrix.makeTranslation(PEU).multiply(R(a1)).multiply(new THREE.Matrix4().makeScale(1, l, 1)).multiply(R(-a0)).multiply(new THREE.Matrix4().makeTranslation(PEU.clone().negate())).multiply(inv); this.pistons.matrixWorldNeedsUpdate = true; }
    this.foc.forEach((f, i) => { const g = this.gas[i]; f.value = g * (0.85 + 0.15 * Math.random()); this.grup.getObjectByName('foc' + i)!.scale.set(1, 1, 0.3 + 0.5 * g + 0.1 * Math.random() * g); }); this.grup.updateMatrixWorld(true);
    if (this.dins) {
      const m = this.m; m.seient.copy(this.on(0, 0.03, -2.72)); m.mans[0].copy(this.on(-0.36, 0.2, -3.06)); m.mans[1].copy(this.on(0.02, 0.13, -3)); m.pedals[0].copy(this.on(-0.13, -0.3, -3.42)); m.pedals[1].copy(this.on(0.13, -0.3, -3.42));
      m.gir.copy(this.grup.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI)); this.bruna.animaBici(dt, m, 0.2);
    }
  }
  pas(dt: number): void {
    if (dt <= 0) return; this.t += dt; const F = this.fa; if (F) { F.t += dt; const k = Math.min(1, F.t / F.dura); if (F.f(k, F.t, dt) || k >= 1) { if (this.fa === F) this.fa = null; F.fi(); } }
    this.vel.copy(this.pos).sub(this.abans).divideScalar(dt); this.abans.copy(this.pos); this.posa(dt); this.bombolles(dt);
    const g = Math.max(this.gas[0], this.gas[1]); this.so.nau(g, clamp(this.v / 36, 0, 1) * 0.5 * +(g > 0.02 || this.caiguda < -1), Math.min(1, g * 1.5));
  }
  /** El vapor mira a la càmera: després de moure-ho tot (main.ts). */
  pinta(dt: number, camera: THREE.Camera): void { this.vapor.pas(dt, camera, V(0.5, 0, -0.2)); }
}
