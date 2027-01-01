/**
 * L'escola (models/escola.py): l'aula és plena d'aigua fins a mig vidre, i la porta no s'obre mentre l'aigua l'empeny. Al costat hi ha el desguàs:
 * una roda, una pica i dues comportes, una amb una caseta pintada (el carrer) i l'altra amb una planta (els horts). La que sigui oberta diu cap on se'n va l'aigua. No es pot quedar encallat: si va al
 * carrer, es perd i els horts no beuen, però la porta s'obre igual.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { Fn, abs, attribute, cameraPosition, exp, float, length, max, min, mix, mx_noise_float, normalWorld, normalize, positionWorld, select, smoothstep, sub, time, transformNormalToView, uniform, vec2, vec3 } from 'three/tsl';
import type { Atmosfera } from '../atmosfera';
import { ones, reflex } from '../aigua';
import { cs } from '../tsl';
import { CASA } from './mides';
import { vesteix } from './portes';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
export const GIR_ESCOLA = Math.atan2(20 - 47, -40 + 52);
const ON = V(47, CASA.y, -52), Y0 = -0.1, PLE = 1.55, BUIDA = 26;                     // mides d'escola.py; BUIDA: segons que triga a buidar-se
/** D'un punt de l'escola (x al llarg de la façana, z cap a la plaça) al món. */
export const aEscola = (x: number, y: number, z: number) => V(x, y, z).applyAxisAngle(Y, GIR_ESCOLA).add(ON);
const PIVOTS = { porta: [-3.68, 0, 3.84], goma: [0, 0, 0], volant: [7.42, 0.98, 1.4], comp_carrer: [0, 0, 0], comp_horts: [0, 0, 0], barca1: [0, 0, 0], barca2: [0, 0, 0], barca3: [0, 0, 0] } as const;
/** Fins on van: la roda i la porta (rad), i les comportes (m). */
const RODA = Math.PI * 2.2, OBERTA = 1.8, PUJA = 0.3;
export type PecaEscola = keyof typeof PIVOTS;
export const PECES_ESCOLA = Object.keys(PIVOTS) as PecaEscola[];
const BARQUES = [['barca1', 2.2, 2.5, 0.4], ['barca2', -1.9, -0.6, 2], ['barca3', 4.3, 2.9, 4]] as const;
/** On es toca cada cosa. */
export const ES = { porta: aEscola(-3.08, 1.1, 3.95), volant: aEscola(7.42, 0.98, 1.4), carrer: aEscola(8.15, 0.5, 1.95), horts: aEscola(8.7, 0.5, 1.4), pissarra: aEscola(6.7, 1.7, 0), marca: aEscola(-1, 1.7, -3.72), planta: aEscola(17.4, 0.7, 3.84), centre: aEscola(0, 1.2, 4) };

export class Escola {
  readonly grup = new THREE.Group();
  private malles = {} as Record<PecaEscola, THREE.Group>; private angles = { porta: 0, volant: 0, carrer: 0.3, horts: 0 };
  /** Quanta aigua queda a l'aula (1 plena, 0 buida), i quanta n'ha anat a cada banda. */
  aigua = 1; alCarrer = 0; alsHorts = 0;
  /** La roda, les comportes (aixecades) i la porta. */
  roda = false; comporta = { carrer: true, horts: false }; oberta = false; goma = true;
  private nivell = uniform(CASA.y + PLE); private mullat = uniform(0); private sec = uniform(0); private clar = uniform(1.35);
  private frontC = uniform(0); private forcaC = uniform(0); private frontH = uniform(0); private forcaH = uniform(0); private moll = uniform(0); private toll = uniform(0);
  private sup!: THREE.Mesh; private pica!: THREE.Mesh; private raig!: THREE.Mesh; private bassa!: THREE.Mesh; private xocPorta: RAPIER.Collider; private t = 0;

  constructor(private atm: Atmosfera, mon: RAPIER.World) {
    const p = aEscola(-3.08, 1.07, 3.86); this.xocPorta = mon.createCollider(RAPIER.ColliderDesc.cuboid(0.6, 1.1, 0.06).setTranslation(p.x, p.y, p.z).setRotation(new THREE.Quaternion().setFromAxisAngle(Y, GIR_ESCOLA)));
    this.grup.position.copy(ON); this.grup.rotation.y = GIR_ESCOLA;
  }

  /** Quanta aigua surt ara (0 o 1), i si la roda és oberta però no té per on anar. */
  get corre(): boolean { return this.roda && this.aigua > 0 && (this.comporta.carrer || this.comporta.horts); }
  get encallada(): boolean { return this.roda && this.aigua > 0 && !this.comporta.carrer && !this.comporta.horts; }
  dins(p: THREE.Vector3): boolean { const q = p.clone().sub(ON).applyAxisAngle(Y, -GIR_ESCOLA); return Math.abs(q.x) < 6.9 && Math.abs(q.z) < 3.9 && q.y > -0.5 && q.y < 3.7; }

  /** `fixes`: l'edifici, l'aula i l'hort; `peces`: les que es mouen. Totes venen en coordenades de la casa de la bomba. */
  munta(fixes: THREE.Mesh[], peces: Record<PecaEscola, THREE.Mesh>, vidre: THREE.Material): void {
    const inv = new THREE.Matrix4().compose(ON.clone().sub(V(CASA.x, CASA.y, CASA.z)), new THREE.Quaternion().setFromAxisAngle(Y, GIR_ESCOLA), V(1, 1, 1)).invert();
    const posa = (m: THREE.Mesh) => { m.geometry.applyMatrix4(inv); m.position.set(0, 0, 0); return m; };
    for (const m of fixes) this.grup.add(posa(m));
    for (const k of PECES_ESCOLA) { const [x, y, z] = PIVOTS[k], o = new THREE.Group(), m = posa(peces[k]); m.position.set(-x, -y, -z); o.position.set(x, y, z); o.add(m); this.grup.add(o); this.malles[k] = o; }
    for (const [x, w, y, h, z] of [[-0.2, 1.7, 0.95, 1.55, 3.9], [2.6, 1.7, 0.95, 1.55, 3.9], [5.3, 1.7, 0.95, 1.55, 3.9], [-4.5, 1.7, 2.65, 0.8, -3.9], [0, 1.7, 2.65, 0.8, -3.9], [4.5, 1.7, 2.65, 0.8, -3.9]]) {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), vidre); o.position.set(x, y + h / 2, z); o.rotation.y = z < 0 ? Math.PI : 0; o.renderOrder = 3; this.grup.add(o);
    }
    // (1816) els dibuixos que tapaven els vidres (models/dibuixos.py): van omplir l'aula d'amagat, i des de la plaça no s'havia de veure
    vesteix('dibuixos', [{ nom: 'dibuixos', pare: this.grup, grisos: [] }], 'dibuixos');
    this.feAigues(); this.actualitza(0);
  }

  private loc = (p: any): any => { const s = Math.sin(GIR_ESCOLA), c = Math.cos(GIR_ESCOLA), d = p.sub(vec3(ON.x, ON.y, ON.z)); return vec3(d.x.mul(c).sub(d.z.mul(s)), d.y, d.x.mul(s).add(d.z.mul(c))); };

  /** El que hi ha dins de l'aula es veu a través de l'aigua: com més n'hi ha pel mig, més verd i menys clar. */
  submergeix(m: THREE.MeshStandardNodeMaterial): void {
    const { atm } = this, base: any = m.colorNode, llum: any = m.emissiveNode, p: any = this.loc(positionWorld), alt: any = this.nivell.sub(ON.y);
    const mitja = vec3(6.8, alt.mul(0.5).max(0.001), 3.8), c = vec3(0, alt.mul(0.5), 0), o: any = this.loc(cameraPosition).sub(c), d: any = p.sub(c).sub(o), l: any = length(d), v: any = d.div(l.max(0.001));
    const segur = vec3(select(abs(v.x).lessThan(1e-4), float(1e-4), v.x), select(abs(v.y).lessThan(1e-4), float(1e-4), v.y), select(abs(v.z).lessThan(1e-4), float(1e-4), v.z));
    const t0: any = mitja.negate().sub(o).div(segur), t1: any = mitja.sub(o).div(segur), e: any = min(t0, t1), s: any = max(t0, t1);
    const gruix: any = max(min(min(min(s.x, s.y), s.z), l).sub(max(max(max(e.x, e.y), e.z), 0)), 0).mul(select(alt.greaterThan(0.03), float(1), float(0))).toVar();
    const passa: any = exp(vec3(0.34, 0.12, 0.16).mul(gruix).negate()), sota: any = smoothstep(0.02, -0.02, p.y.sub(alt)).mul(select(alt.greaterThan(0.03), float(1), float(0)));
    // buidada, queda mullada (1465): fosc fins on arribava l'aigua (s'asseca a poc a poc, però no del tot), la ratlla del nivell, i bassals que brillen al terra
    const avall: any = smoothstep(PLE + 0.02, PLE - 0.03, p.y.add(mx_noise_float(p.xz.mul(2.5)).mul(0.015))), moll: any = this.mullat.mul(sub(1, this.sec.mul(0.55)));
    const ratlla: any = smoothstep(0.035, 0.0, abs(p.y.sub(PLE).add(mx_noise_float(p.xz.mul(3.1)).mul(0.012)))).mul(this.mullat).mul(smoothstep(0.5, 0.1, abs(normalWorld.y)));
    const mfosc: any = mix(float(1), float(0.55), moll.mul(avall)).mul(mix(float(1), float(0.5), ratlla));
    const terra: any = smoothstep(0.5, 0.95, normalWorld.y).mul(smoothstep(0.3, 0.0, p.y)), bassal: any = this.mullat.mul(terra).mul(smoothstep(this.sec.mul(0.7).sub(0.15), this.sec.mul(0.7).add(0.2), mx_noise_float(p.xz.mul(0.9)).add(mx_noise_float(p.xz.mul(3.3)).mul(0.25))));
    m.colorNode = base.mul(mfosc).mul(mix(float(1), float(0.7), bassal)).mul(passa);
    m.roughnessNode = mix(mix(m.roughnessNode as any, float(0.35), moll.mul(terra)), float(0.05), bassal);
    // la claror que balla: a sota de l'aigua i, reflectida, a les parets i al sostre
    const q: any = p.xz.mul(1.7).add(p.y.mul(0.8)), a: any = abs(mx_noise_float(vec3(q, time.mul(0.45)))), b: any = abs(mx_noise_float(vec3(q.mul(1.9).add(5), time.mul(0.6))));
    const balla: any = smoothstep(0.16, 0.0, a.add(b.mul(0.5))), prop: any = exp(abs(p.y.sub(alt)).mul(-0.7)).mul(select(alt.greaterThan(0.03), float(1), float(0)));
    const cel: any = (atm.horitzo as any), fosc: any = cs(0.20, 0.40, 0.34).mul(cel).mul(0.36).mul(mix(float(0.45), float(1), smoothstep(-1.2, 0, p.y.sub(alt))));
    m.emissiveNode = llum.mul(this.clar).mul(mfosc).mul(passa).add((atm.horitzo as any).mul(bassal).mul(0.05)).mul(balla.mul(prop).mul(1.3).add(1)).add(base.mul(cel).mul(balla).mul(prop).mul(sota.mul(0.10).add(0.05)).mul(passa)).add(fosc.mul(sub(1, passa)));
  }
  /** El que es mou es veu a dins i a fora: un mínim de claror, perquè a dins no quedi negre. */
  aclareix(m: THREE.MeshStandardNodeMaterial): void { m.emissiveNode = (m.emissiveNode as any).add((m.colorNode as any).mul(this.atm.horitzo as any).mul(0.10)); }
  /** La terra de l'hort s'enfosqueix a mesura que hi arriba l'aigua. */
  rega(m: THREE.MeshStandardNodeMaterial): void {
    const p: any = this.loc(positionWorld), lluny: any = p.x.sub(8.7).add(abs(p.z.sub(1.4))).add(mx_noise_float(p.xz.mul(2.3)).mul(0.5)), dins: any = smoothstep(9.9, 10.3, p.x).mul(smoothstep(18.9, 18.5, p.x)).mul(smoothstep(3.6, 3.2, abs(p.z.sub(1.4))));
    const k: any = smoothstep(0.9, 0, lluny.sub(this.moll)).mul(dins).mul(smoothstep(0.24, 0.14, p.y)).mul(smoothstep(0.1, 0.5, normalWorld.y));
    m.colorNode = (m.colorNode as any).mul(mix(float(1), float(0.40), k)); m.emissiveNode = (m.emissiveNode as any).mul(mix(float(1), float(0.40), k)); m.roughnessNode = mix(m.roughnessNode as any, float(0.5), k);
  }

  private feAigues() {
    const { atm, grup } = this;
    // la superfície de l'aula: un mirall mogut
    const ms = new THREE.MeshStandardNodeMaterial({ roughness: 0.1, transparent: true, side: THREE.DoubleSide }), n = ones(positionWorld.xz.mul(1.6), 0.16, 0.7), r = reflex(atm, n); ms.depthWrite = false; ms.normalNode = transformNormalToView(n);
    ms.colorNode = cs(0.16, 0.27, 0.23); ms.emissiveNode = r.cel.mul(r.f).mul(0.30) as any; ms.opacityNode = r.f.mul(0.75).add(0.14);
    this.sup = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 7.5).rotateX(-Math.PI / 2), ms); this.sup.renderOrder = 2; grup.add(this.sup);
    // els recs: cada fil amb la distància que l'aigua ha de fer per arribar-hi
    const c = PICAZ, horts: Rec[] = [{ p: [[8.74, Y0 + 0.055, c], [18.75, Y0 + 0.045, c]], s: 0, w: 0.15 }];
    for (const s of [1, -1]) for (const x of [11.4, 14.4, 17.4]) for (const k of [-0.8, 0, 0.8]) horts.push({ p: [[x + k, Y0 + 0.05, c + s * 0.14], [x + k, Y0 + 0.056, c + s * 0.5], [x + k, Y0 + 0.056, c + s * 3.1]], s: x + k - 8.74, w: 0.15 });
    grup.add(recs(horts, atm, this.frontH, this.forcaH), recs([{ p: [[8.15, Y0 + 0.055, c + 0.62], [8.15, Y0 + 0.05, c + 4.4], [8.15, Y0 + 0.03, c + 6]], s: 0, w: 0.15 }], atm, this.frontC, this.forcaC));
    // el que se'n va al carrer i es perd
    const mb = new THREE.MeshStandardNodeMaterial({ transparent: true }), q: any = this.loc(positionWorld).xz.sub(vec2(8.15, 9.0)), vora: any = length(q.mul(vec2(1, 0.75))).add(mx_noise_float(q.mul(0.8)).mul(0.7)).add(mx_noise_float(q.mul(3)).mul(0.15)), aigua: any = smoothstep(0.0, -1.3, vora.sub(this.toll.mul(3.6))).mul(this.forcaC);
    mb.colorNode = mix(vec3(0.085, 0.072, 0.056), vec3(0.06, 0.065, 0.06), aigua); mb.roughnessNode = mix(float(0.95), float(0.12), smoothstep(0.54, 0.56, aigua));      // (2035: terra molla o aigua, i gairebé res entremig: mig mullada, el sol de cara hi feia un halo blanc)
    mb.opacityNode = smoothstep(0, -0.35, vora.sub(this.toll.mul(3.6))).mul(0.72); mb.depthWrite = false; mb.polygonOffset = true; mb.polygonOffsetFactor = -1; mb.polygonOffsetUnits = -4;
    this.bassa = new THREE.Mesh(new THREE.PlaneGeometry(11, 13).rotateX(-Math.PI / 2), mb); this.bassa.position.set(8.15, Y0 + 0.02, 9); this.bassa.receiveShadow = true; this.bassa.renderOrder = 1; grup.add(this.bassa);
    // la pica i el raig que hi cau
    const mp = new THREE.MeshStandardNodeMaterial({ roughness: 0.12, transparent: true, side: THREE.DoubleSide }), np = ones(positionWorld.xz.mul(5), 0.5, 2.2), rp = reflex(atm, np); mp.normalNode = transformNormalToView(np); mp.colorNode = cs(0.22, 0.31, 0.28); mp.emissiveNode = rp.cel.mul(rp.f) as any; mp.opacityNode = rp.f.add(0.6).min(1); mp.depthWrite = false;
    this.pica = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2), mp); this.pica.position.set(8.15, 0, c); this.pica.renderOrder = 2;
    const mr = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, transparent: true }); mr.colorNode = cs(0.72, 0.80, 0.80); mr.opacityNode = smoothstep(-0.5, 0.6, mx_noise_float(vec3(positionWorld.xz.mul(38), positionWorld.y.mul(5).add(time.mul(9))))).mul(0.5).add(0.35); mr.depthWrite = false;
    this.raig = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.34, 12, 1, true), mr); this.raig.position.set(7.89, 0.14, c); this.raig.rotation.z = 0.12; this.raig.renderOrder = 3; grup.add(this.pica, this.raig);
  }

  actualitza(dt: number): void {
    this.t += dt; const { comporta: g, malles: m, angles: a } = this, corre = this.corre, dues = g.carrer && g.horts, M = THREE.MathUtils, cap = (x: number, y: number, v: number) => x + Math.sign(y - x) * Math.min(Math.abs(y - x), v * dt);
    if (corre) { const q = Math.min(this.aigua, dt / BUIDA); this.aigua -= q; if (this.aigua < 1e-4) this.aigua = 0; if (g.carrer) this.alCarrer += dues ? q / 2 : q; if (g.horts) this.alsHorts += dues ? q / 2 : q; }
    const y = 0.015 + (PLE - 0.015) * this.aigua; this.nivell.value = this.aigua > 0 ? ON.y + y : ON.y - 0.2; this.mullat.value = cap(this.mullat.value, this.aigua > 0 ? 0 : 1, 0.5); this.sec.value = this.mullat.value >= 1 ? Math.min(1, this.sec.value + dt / 300) : 0;      // (cinc minuts per eixugar-se els bassals)
    this.sup.visible = this.aigua > 0.004; this.sup.position.y = y;
    a.volant = cap(a.volant, this.roda ? RODA : 0, 5); a.carrer = cap(a.carrer, g.carrer ? PUJA : 0, 0.6); a.horts = cap(a.horts, g.horts ? PUJA : 0, 0.6); a.porta = cap(a.porta, this.oberta ? OBERTA : 0, 1.5);
    m.porta.rotation.y = a.porta; m.volant.rotation.y = a.volant; m.comp_carrer.position.y = a.carrer; m.comp_horts.position.y = a.horts; m.goma.visible = this.goma;
    // les barques suren i, quan ja no n'hi ha, es queden tombades al terra
    BARQUES.forEach(([k, x, z, r], i) => { const o = m[k], sura = M.smoothstep(this.aigua, 0.01, 0.06), t = this.t * 0.5 + i * 2; o.position.set(x + Math.sin(t * 0.31) * 0.22 * sura, this.aigua > 0.03 ? y - 0.03 : 0.015, z + Math.cos(t * 0.23) * 0.18 * sura); o.rotation.set((1 - sura) * (i % 2 ? 0.62 : -0.62) + Math.sin(t * 1.7) * 0.05 * sura, r + Math.sin(t * 0.17) * 0.5 * sura, Math.sin(t * 1.3) * 0.04 * sura); });
    // l'aigua que corre: avança pel rec i, quan es talla, s'eixuga
    const c = corre && g.carrer, h = corre && g.horts;
    for (const [va, front, forca, v, max_] of [[c, this.frontC, this.forcaC, 2.2, 7], [h, this.frontH, this.forcaH, 2.2, 14]] as const) { if (va) front.value = Math.min(max_, front.value + dt * v); forca.value = cap(forca.value, va ? 1 : 0, va ? 3 : 0.16); if (!va && forca.value === 0) front.value = 0; }
    this.moll.value = Math.max(this.moll.value, Math.min(this.frontH.value - 0.8, this.alsHorts * 40)); this.toll.value = Math.sqrt(Math.max(0, Math.min(1, this.alCarrer) - 0.04)); this.bassa.visible = this.toll.value > 0.02;
    const ple = this.encallada ? 0.28 : corre ? 0.10 : Y0 + 0.02; this.pica.position.y = cap(this.pica.position.y, ple, 0.16); this.pica.visible = this.pica.position.y > Y0 + 0.04; this.raig.visible = this.roda && this.aigua > 0 && !(this.encallada && this.pica.position.y > 0.27);
  }
  obre(): void { this.oberta = true; this.xocPorta.setEnabled(false); }
  /** Una peça, per posar-hi les mans (guio.ts, posaMans). */
  peca(k: PecaEscola): THREE.Object3D { return this.malles[k]; }
  /** Una partida desada: tot ja al seu lloc, sense tornar a girar. */
  assenta(): void { Object.assign(this.angles, { porta: this.oberta ? OBERTA : 0, volant: this.roda ? RODA : 0, carrer: this.comporta.carrer ? PUJA : 0, horts: this.comporta.horts ? PUJA : 0 }); }
}

const PICAZ = 1.4;
interface Rec { p: number[][]; s: number; w: number }
/** Uns quants fils d'aigua en una sola malla. `front`: fins on ha arribat l'aigua (m); `forca`: quanta en baixa. */
function recs(fils: Rec[], atm: Atmosfera, front: any, forca: any): THREE.Mesh {
  const pos: number[] = [], cor: number[] = [], idx: number[] = [];
  for (const f of fils) {
    let s = f.s; const q: number[][] = []; f.p.forEach((a, i) => { const b = f.p[i + 1]; if (!b) { q.push(a); return; } const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.5)); for (let k = 0; k < n; k++) q.push(a.map((x, j) => x + (b[j] - x) * k / n)); });
    q.forEach((p, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]), nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(p[0] - q[i - 1][0], p[2] - q[i - 1][2]); for (const k of [-1, 1]) { pos.push(p[0] + nx * f.w * k, p[1], p[2] + nz * f.w * k); cor.push(k, s); } if (i) { const j = pos.length / 3 - 4; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('corrent', new THREE.Float32BufferAttribute(cor, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, transparent: true, side: THREE.DoubleSide }); m.depthWrite = false;
  const c: any = attribute('corrent', 'vec2'), y: any = c.y.sub(time.mul(1.1)), n = ones(vec2(c.x.mul(0.8), y.mul(2.4)), 0.4, 1.4), r = reflex(atm, n), esc: any = smoothstep(0.45, 0.8, mx_noise_float(vec2(c.x.mul(1.6), y.mul(3))).add(mx_noise_float(vec2(c.x.mul(4), y.mul(8))).mul(0.6)));
  m.normalNode = transformNormalToView(n); m.colorNode = mix(cs(0.17, 0.22, 0.20), cs(0.78, 0.82, 0.82), max(esc.mul(0.5), smoothstep(0.5, 0.0, front.sub(c.y)).mul(0.5))).mul(sub(1, r.f)); m.emissiveNode = r.cel.mul(r.f).mul(0.8) as any;
  m.opacityNode = max(float(0.62), r.f).mul(sub(1, smoothstep(0.6, 1, abs(c.x)))).mul(smoothstep(0, 0.25, front.sub(c.y))).mul(forca);
  const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 2; o.frustumCulled = false; o.onBeforeRender = () => {}; return o;
}
