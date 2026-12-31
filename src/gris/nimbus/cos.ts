/** La Vet amb el vestit de la Kessel: com es posa el cos volant, agafada, disparada o amb el gel; i les peces rígides del vestit (models/nimbus.py, persona), cadascuna al seu os. */
import * as THREE from 'three/webgpu';
import { positionGeometry, smoothstep as smoothstepN, vec3 } from 'three/tsl';
import type { Bruna, Muntada } from '../../bruna';
import type { Acabat } from './acabat';
import type { Vestit } from './vestit';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), X = V(1, 0, 0), { damp, smoothstep, lerp, clamp } = THREE.MathUtils;
const kg = (a: number, b: number, l: number, dt: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-l * dt)); };

/** On posa els palmells contra el gel (des del maluc) i el gruix del guant. */
const PALMELL = { x: 0.24, y: 0.32, gruix: 0.045 };
/** El que no pot entrar a la paret, des del maluc, i quant fa de gruix: el casc, la motxilla (a banda i banda) i els malucs. */
const VOLUM: [THREE.Vector3, number][] = [[V(0, 0.68, 0.04), 0.23], [V(0.34, 0.42, -0.3), 0.16], [V(-0.34, 0.42, -0.3), 0.16], [V(0.34, 0.02, -0.3), 0.16], [V(-0.34, 0.02, -0.3), 0.16], [V(0, 0, 0), 0.2]];

export class Cos {
  readonly gir = new THREE.Quaternion(); /** cap on té el cos girat (el gel va al davant) */ readonly davant = V(0, 0, 1); rumb = 0;
  private incl = 0; private alca = 0; private empenta = 0; private agafa = 0; private porta = 0; private t = 0; /** saluda: el braç dret enlaire (0–1) */ saluda = 0; private bras = 0;
  private m: Muntada = { seient: V(), mans: [V(), V()], pedals: [V(), V()], gir: this.gir, w: 1, peu: 0, terra: V(), talo: [0.7, 0.7] };
  /** El bloc que porta (la malla), perquè les mans hi toquin on és de debò. */ gel: THREE.Object3D | null = null; private raig = new THREE.Raycaster(); private toc = [0.62, 0.62];
  private brolls: THREE.Mesh[] = []; private ossos = new Map<string, THREE.Object3D>(); private vestit = new THREE.Group(); private motxilla = new THREE.Group();
  private p = new Map<string, THREE.Object3D>();
  // agafada: amb una mà (o, mirant enfora o dreta a sobre d'una cosa, amb un peu) n'hi ha prou; la resta del cos, solt i fora de la paret
  private ma = [0, 0]; private peu = [0, 0]; private quina = 1; private lluny = 0.72; private era = false; private parets: THREE.Mesh[] = []; private nPalma = V(0, 0, 1); private raigs = 0;
  private tocs = [0, 1, 2].map(() => ({ de: V(1e9), g: 0, vist: 0, t: 0, prim: 0 }));

  constructor(private bruna: Bruna, scene: THREE.Scene, art: Acabat | null) {
    bruna.grup.traverse((o) => { if ((o as THREE.Bone).isBone) this.ossos.set(o.name.replace(/^Bip01_?/, '').replace(/[_ ]/g, ''), o); });
    const doll = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); doll.colorNode = vec3(0.75, 0.9, 1); doll.opacityNode = smoothstepN(0.02, 0.75, positionGeometry.z.negate()).oneMinus().pow(1.6).mul(0.38);
    // (el que hi ha a models/nimbus.py, motxilla: quatre brolladors a x ±0,36, y ±0,24, que tiren enrere i una mica enfora)
    for (const x of [-0.37, 0.37]) for (const y of [-0.24, 0.24]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.75, 14, 1, true).translate(0, -0.375, 0).rotateX(Math.PI / 2), doll); c.position.set(x, y, -0.36); c.rotation.y = x > 0 ? -0.36 : 0.36; this.motxilla.add(c); this.brolls.push(c); }
    if (art) {
      art.grup.traverse((o) => { if ((o as THREE.Mesh).isMesh) this.parets.push(o as THREE.Mesh); });
      this.motxilla.add(art.peces.motxilla.clone()); const posa = (n: string, k = n, e = 1) => { const g = new THREE.Group(), m = art.peces[n].clone(); m.scale.setScalar(e); g.add(m); this.p.set(k, g); this.vestit.add(g); return g; };
      posa('casc').add(art.peces.visor.clone()); posa('pit'); for (const c of ['L', 'R']) { posa('puny', c + 'puny'); posa(c === 'L' ? 'guant_e' : 'guant_d', c + 'guant', 1.05); posa('junta_cos', c + 'colze', 0.74); posa('junta_cos', c + 'genoll', 0.98); posa('bota', c + 'bota', 1.02); posa('canya', c + 'canya', 1.14); }
      bruna.grup.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.name.startsWith('mans')) o.visible = false; });      // (a dins dels guants)
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#d8d3c5'; g.font = '700 92px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('41', 64, 70); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.8})`; g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 6, 1 + Math.random() * 3); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const n = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, roughness: 0.8, depthWrite: false })); n.position.set(0, -0.02, -0.383); n.rotation.y = Math.PI; this.motxilla.add(n);
    }
    this.vestit.add(this.motxilla); scene.add(this.vestit);
  }
  private on(n: string): THREE.Vector3 { return this.ossos.get(n)!.getWorldPosition(V()); }
  /** Les peces del vestit, cadascuna al seu os: les dels braços i les cames, amb la x al llarg. */
  private vesteix(): void {
    const X1 = V(1, 0, 0), endavant = V(0, 0, 1).applyQuaternion(this.gir), al = (k: string, p: THREE.Vector3, dir: THREE.Vector3) => { const g = this.p.get(k)!; g.position.copy(p); g.quaternion.setFromUnitVectors(X1, dir.normalize()); };
    const dret = (k: string, p: THREE.Vector3, amunt: THREE.Vector3, davant: THREE.Vector3) => { const g = this.p.get(k)!, y = amunt.normalize(), x = V().crossVectors(y, davant).normalize(); g.position.copy(p); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); };
    const coll = this.on('Neck'), cap = this.on('Head'), pit = this.on('Spine1'), tors = coll.clone().sub(pit), T = tors.clone().normalize();
    this.motxilla.position.copy(pit).addScaledVector(T, 0.17); { const x = V().crossVectors(T, endavant).normalize(); this.motxilla.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, T, V().crossVectors(x, T))); }
    if (!this.p.size) return; dret('casc', cap.clone().addScaledVector(T, 0.02), T.clone().lerp(V(0, 1, 0).applyQuaternion(this.gir), 0.5), endavant); dret('pit', pit.clone().addScaledVector(T, 0.14), T.clone(), endavant);
    for (const c of ['L', 'R']) {
      const colze = this.on(c + 'Forearm'), ma = this.on(c + 'Hand'), dit = this.on(c + 'Finger2'), espatlla = this.on(c + 'UpperArm'), genoll = this.on(c + 'Calf'), cuixa = this.on(c + 'Thigh'), peu = this.on(c + 'Foot'), punta = this.on(c + 'Toe0');
      al(c + 'puny', ma, ma.clone().sub(colze)); { const g = this.p.get(c + 'guant')!, x = dit.clone().sub(ma).normalize(), y = this.on(c + 'Finger1').sub(this.on(c + 'Finger4')).multiplyScalar(c === 'L' ? 1 : -1); if (c === 'R' && this.bras > 0.01) { const X2 = V(Math.sin(this.t * 7) * 0.3, 1, 0.05).applyQuaternion(this.gir); x.lerp(X2, this.bras).normalize(); y.lerp(V().crossVectors(endavant, X2), this.bras); }      // (saludant: la mà oberta, el palmell endavant)
        if (this.porta > 0.01) { const X2 = V(c === 'L' ? 0.25 : -0.25, 1, 0.12).applyQuaternion(this.gir); x.lerp(X2, this.porta).normalize(); y.lerp(V().crossVectors(this.davant, X2), this.porta); }      // (amb el gel: els palmells plans contra la cara del bloc)
        const wm = this.ma[c === 'L' ? 0 : 1] * this.agafa; if (wm > 0.01) { const X2 = V(c === 'L' ? 0.15 : -0.15, 1, 0.35).applyQuaternion(this.gir); X2.addScaledVector(this.nPalma, -X2.dot(this.nPalma)); if (X2.length() < 0.2) X2.copy(this.davant).addScaledVector(this.nPalma, -this.davant.dot(this.nPalma)); X2.normalize(); x.lerp(X2, wm).normalize(); y.lerp(V().crossVectors(this.nPalma, X2), wm); }      // (agafada: el palmell pla a la paret)
        y.addScaledVector(x, -y.dot(x)).normalize(); g.position.copy(ma); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); } al(c + 'colze', colze, ma.clone().sub(colze).normalize().add(colze.clone().sub(espatlla).normalize())); al(c + 'genoll', genoll, peu.clone().sub(genoll).normalize().add(genoll.clone().sub(cuixa).normalize()));
      const d = punta.sub(peu), cama = genoll.clone().sub(peu).normalize(); al(c + 'canya', peu, cama.clone()); dret(c + 'bota', peu, cama.clone().addScaledVector(d.clone().normalize(), -cama.dot(d.clone().normalize())), d);
    }
  }

  /** Quant més endins (o enfora, negatiu) és la paret que es veu que no pas la del càlcul, a `p`. Un raig, només quan s'ha mogut, i com a molt un per fotograma (a la Cantimplora en costa 10 ms). */
  private fons(k: number, p: THREE.Vector3, n: THREE.Vector3, dt: number): number {
    const T = this.tocs[k], nou = T.de.x > 1e8; T.t -= dt;
    if (this.parets.length && !this.raigs && (nou || (T.t <= 0 && T.de.distanceToSquared(p) > 0.01))) {
      this.raigs++; T.de.copy(p); T.t = 0.12; this.raig.set(p.clone().addScaledVector(n, 0.9), n.clone().negate()); this.raig.far = 1.8; const h = this.raig.intersectObjects(this.parets, false)[0]; T.vist = h ? h.distance - 0.9 : k ? 9 : 0; if (nou) T.g = Math.min(T.vist, 1);
    }
    return T.g = damp(T.g, Math.min(T.vist, 1), 12, dt);
  }

  /** `cap`: cap on mira la càmera. */
  pas(dt: number, v: Vestit, cap: THREE.Vector3): void {
    this.t += dt; this.raigs = 0; const { t, m, bruna } = this, s = v.vel.length(), ag = v.estat === 'agafada', carrega = !!v.gel;
    this.agafa = damp(this.agafa, ag ? 1 : 0, 9, dt); this.empenta = damp(this.empenta, v.sura ? smoothstep(s, 4, 9) : 0, v.sura ? 6 : 2.5, dt); this.porta = damp(this.porta, carrega ? 1 : 0, 6, dt); this.bras = damp(this.bras, this.saluda, 5, dt);
    // agafada mirant la paret, de cara; mirant enfora, d'esquena, a punt de saltar. Volant, cap on mira; disparada, cap on va
    const surt = v.sura && s > 3 ? v.vel.clone().normalize() : v.estat === 'torna' ? v.vel.clone().normalize() : cap, pla = Math.hypot(surt.x, surt.z);
    if (pla > 0.15) this.rumb = kg(this.rumb, Math.atan2(surt.x, surt.z), carrega ? 1.6 : ag ? 7 : 4, dt);
    const endavant = v.vel.x * Math.sin(this.rumb) + v.vel.z * Math.cos(this.rumb), alc = Math.asin(clamp(surt.y, -1, 1));
    this.incl = damp(this.incl, lerp(clamp(endavant / 9, -0.6, 1) * 0.55, 1.45, this.empenta) * (1 - this.agafa), 4, dt); this.alca = damp(this.alca, lerp(alc * 0.35, alc, this.empenta) * (1 - this.agafa * 0.6), 4, dt);
    this.gir.setFromAxisAngle(Y, this.rumb).multiply(new THREE.Quaternion().setFromAxisAngle(X, this.incl - this.alca));
    this.davant.set(Math.sin(this.rumb), 0, Math.cos(this.rumb)).applyAxisAngle(V(Math.cos(this.rumb), 0, -Math.sin(this.rumb)), -clamp(alc, -0.9, 0.9) * 0.6);
    const aqui = (x: number, y: number, z: number) => V(x, y, z).applyQuaternion(this.gir).add(m.seient);
    const respira = Math.sin(t * 1.1) * 0.03; m.seient.copy(v.pos).add(V(0, -0.12 + respira * (1 - this.agafa), 0).applyQuaternion(this.gir));
    // la paret: la toca amb una mà (la del costat de la paret) o amb un peu (mirant enfora, o dreta a sobre)
    const n = v.nMa, plega = v.forca, dreta = smoothstep(n.y, 0.6, 0.9), sostre = smoothstep(-n.y, 0.3, 0.7), enfora = smoothstep(cap.dot(n), 0.15, 0.6), ambPeu = Math.max(dreta, enfora * (1 - sostre)), costat = -n.dot(V(1, 0, 0).applyQuaternion(this.gir));
    if (ag && !this.era) { this.quina = costat > 0 ? 0 : 1; for (const k of this.tocs) k.de.setScalar(1e9); } else if (Math.abs(costat) > 0.35) this.quina = costat > 0 ? 0 : 1; this.era = ag;
    for (const i of [0, 1]) { this.ma[i] = damp(this.ma[i], i === this.quina ? 1 - ambPeu : 0, 8, dt); this.peu[i] = damp(this.peu[i], i === this.quina ? ambPeu : 0, 8, dt); } this.nPalma.copy(n).negate();
    // on és de debò la paret (la que es veu), i el cos, prou lluny perquè no hi entri res
    const pla0 = v.ma.clone().addScaledVector(n, -(this.agafa > 0.02 ? this.fons(0, v.ma, n, dt) : 0)); let cal = 0; for (const [q, g] of VOLUM) cal = Math.max(cal, g - q.clone().applyQuaternion(this.gir).dot(n));
    this.lluny = damp(this.lluny, Math.max(cal + 0.05 + 0.07 * (1 - plega), lerp(0.5 - 0.06 * plega, 0.8 - 0.2 * plega, ambPeu)), 9, dt);
    if (this.agafa > 0.02) m.seient.addScaledVector(n, (this.lluny - m.seient.clone().sub(pla0).dot(n)) * this.agafa);
    const aparta = (p: THREE.Vector3, d: number) => p.addScaledVector(n, Math.max(0, d - p.clone().sub(pla0).dot(n)) * this.agafa);      // (el que va solt, sempre fora)
    // (en una cosa prima, una barra o una barana, al costat no hi ha res: es toca allà on és)
    const toca = (k: number, p: THREE.Vector3) => { const K = this.tocs[k], nou = K.de.x > 1e8; p.addScaledVector(n, -p.clone().sub(v.ma).dot(n)).addScaledVector(n, -this.fons(k, p, n, dt)); const f = Math.abs(K.vist - this.tocs[0].vist) > 0.22 ? 1 : 0; K.prim = nou ? f : damp(K.prim, f, 10, dt); return p.lerp(pla0, K.prim); };
    // el gel: a quina distància del cos té la cara, davant de cada mà (el bloc és irregular)
    if (this.gel) [1, -1].forEach((c, i) => { const de = aqui(c * PALMELL.x, PALMELL.y, 0); this.raig.set(de, this.davant); this.raig.far = 1.6; const h = this.raig.intersectObject(this.gel!, false)[0]; this.toc[i] = damp(this.toc[i], h ? h.distance : 0.62, 14, dt); });
    for (const [i, c] of [[0, 1], [1, -1]] as const) {
      const o = Math.sin(t * 1.3 + i * 2.1), lliureMa = aqui(c * (0.42 + 0.03 * o), 0.22 + 0.06 * o, 0.26), lliurePeu = aqui(c * 0.13, -0.72 - 0.03 * o, -0.22 - 0.05 * o - (i ? 0.1 : 0));
      lliureMa.lerp(aqui(c * 0.2, 1.02, 0.16), this.empenta); lliurePeu.lerp(aqui(c * 0.1, -0.84, -0.06), this.empenta); lliureMa.lerp(aqui(c * PALMELL.x, PALMELL.y, 0).addScaledVector(this.davant, this.toc[i] - PALMELL.gruix).addScaledVector(Y, -0.07), this.porta);
      if (this.agafa > 0.02) {
        aparta(lliureMa, 0.2); lliurePeu.addScaledVector(n, 0.12 * this.agafa * dreta); aparta(lliurePeu, 0.24);
        if (this.ma[i] > 0.01) { const on = toca(1, aqui(c * 0.24, 0.62, 0.2)); lliureMa.lerp(on.addScaledVector(n, 0.05).add(V(0, -0.04, 0.075).applyQuaternion(this.gir)), this.ma[i] * this.agafa); }
        if (this.peu[i] > 0.01) { const on = toca(2, aqui(c * 0.12, lerp(-0.42, -0.8, dreta), 0.05 * dreta)); lliurePeu.lerp(on.addScaledVector(n, lerp(0.09, 0.02, dreta)), this.peu[i] * this.agafa); }
      }
      m.mans[i].copy(lliureMa); if (i) m.mans[i].lerp(aqui(-0.56 + Math.sin(t * 7) * 0.07, 0.9, 0.12), this.bras); m.pedals[i].copy(lliurePeu); m.talo[i] = lerp(lerp(1.0, 0.2, this.agafa * dreta), lerp(-1.35, 0.02, dreta), this.peu[i] * this.agafa);
    }
    bruna.pos.copy(v.pos).y -= 0.95; bruna.rumb = this.rumb; bruna.animaBici(dt, m, 0.25);
    bruna.grup.updateMatrixWorld(true);
    this.vesteix();
    const b = ag ? 0 : v.brolla; for (const c of this.brolls) { c.visible = b > 0.05; c.scale.set(0.7 + b * 0.4, 0.7 + b * 0.4, b * (0.85 + Math.random() * 0.3)); }
  }
  /** Quan la càmera li cau a sobre. */
  mostra(si: boolean): void { this.bruna.grup.visible = this.vestit.visible = si; }
}
