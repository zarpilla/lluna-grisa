/** Cabal per fora: on és cada cosa (el mapa: _esbossos/lluna-grisa/planol/exteriors.html, 3 px per metre) i els seus cossos. x cap a llevant, z cap al
 *  sud; el terra és a y = 0. No depèn de la pàgina: també ho fa servir la prova (proves/cabal.mjs). */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export type Barri = 'aqua' | 'ferrum' | 'terra2' | 'lessa';
export interface Diposit { x: number; z: number; barri: Barri; /** ressona com una campana */ buit?: boolean }
export const R_DIP = 11, H_DIP = 9;
export const DIPOSITS: Diposit[] = ([['aqua', -76.7, [-90, -62, -34]], ['ferrum', -46.7, [-90, -62, -34]], ['terra2', 10, [46.7, 74, 101.3]], ['lessa', 40.7, [46.7, 74, 101.3]]] as [Barri, number, number[]][]).flatMap(([barri, z, xs]) => xs.map((x) => ({ x, z, barri, buit: barri === 'ferrum' && x === -34 })));
/** Els edificis: x0, x1, z0, z1, alçada. */
export const EDIFICIS = { taller: [-132, -104, 36.7, 46.7, 6.5], serveis: [-53.3, -17.3, -8, -0.7, 4], cobert: [46, 76, -43.3, -36, 4.5], hangar: [76, 140, -53.3, -34.7, 11],
  // (1691) el barri del personal, vist de fora: barracons enganxats, d'alçades diferents (per dins, barri/main.ts)
  barri1: [-78, -60, 50, 72, 5.6], barri2: [-60, -38, 50, 72, 3.6], barri3: [-38, -18, 50, 72, 5.2], barri4: [-78, -56, 72, 94, 3.6], barri5: [-56, -36, 72, 94, 5.6], barri6: [-36, -18, 72, 94, 4.2] } as const;
/** Les portes que donen a fora, i cap on miren. */
export const PORTES = { taller: { p: V(-104, 0, 41.7), n: V(1, 0, 0) }, serveisO: { p: V(-53.3, 0, -4.3), n: V(-1, 0, 0) }, serveisE: { p: V(-17.3, 0, -4.3), n: V(1, 0, 0) }, cobert: { p: V(51, 0, -36), n: V(0, 0, 1) }, barriN: { p: V(-47, 0, 50), n: V(0, 0, -1) }, barriE: { p: V(-18, 0, 60), n: V(1, 0, 0) }, caseta: { p: V(88.3, 0, 66.4), n: V(0, 0, -1) } };
/** El canal: una sèquia de formigó per sobre del terra, i els ponts. */
export const CANAL: [number, number][] = [[46.7, -40], [17.3, -33.3], [10.7, -6.7], [10.7, 82]], AMPLE = 5.6, VORA_CANAL = 1;
export type Pont = 'nord' | 'mig' | 'sud';
export const PONTS: Record<Pont, { x: number; z: number; gir: number }> = { nord: { x: 14.3, z: -21.3, gir: -0.243 }, mig: { x: 10.7, z: 10, gir: 0 }, sud: { x: 10.7, z: 50, gir: 0 } };
/** Les tres canonades que surten de l'hangar, i on s'hi pica. L'Iri només sent la de Lessa. */
export const CANONADES: { punts: [number, number][]; toc: THREE.Vector3; lessa?: boolean }[] = [
  { punts: [[50, -43], [50, -61.7], [-34, -61.7], [-62, -61.7]], toc: V(47, 1, -60.6) }, { punts: [[88, -35], [88, -6]], toc: V(89.1, 1, -22) }, { punts: [[129.3, -35], [129.3, 40.7], [112.3, 40.7]], toc: V(128.2, 1, 3), lessa: true }];
export const LLOCS = { mascareta: V(-103.4, 1.4, 44.2), compta: V(-70, 0, 20), sirenes: V(-16.9, 1.4, -6.6), comporta: V(48.2, 1.1, -35.2), pila: V(31, 0, -15), pilaToc: V(26.4, 0.5, -10.4), guix: V(90.1, 1.5, 40.7), caseta: V(88.3, 0, 70), galleda: V(90, 0.5, 71), guarda4: V(37, 0, -83), torre: V(-110, 0, 76.7) };
/** Els molls de l'hangar: d'on surt cada sirena. L'Iri és al 3. OIDA_Y: s'escolta per sobre de canonades i ponts; només tapen els dipòsits. */
export const SIRENES = [82.3, 94.7, 107, 119.3, 131.7].map((x) => V(x, 12, -36)), OIDA_Y = 5.5, TONS = [330, 410, 470, 610, 700], MOLL_IRI = 2;
/** La reixa que tanca el pas entre l'hangar i la vora de llevant. */
export const REIXA = { x0: 140, x1: 144, z: -36.5 };
export const LIMIT = { x: 144, z0: -100, z1: 97.3 };
/** Els pals dels tres llums, un a cada edifici; i els trastos arrambats a les parets (bidons o caixes). */
export const PALS: [number, number, number][] = [[-101.5, 47.4, 0.9], [-55, -9.4, -1], [-15.6, 0.4, 1.2], [44.4, -33.4, -0.4], [74.6, -33.6, 0.2]];
export const TRASTOS: { x: number; z: number; gir: number; bidons?: boolean }[] = [{ x: -102.6, z: 37.2, gir: 1.5, bidons: true }, { x: -44, z: 0.5, gir: 0 }, { x: -26, z: 0.5, gir: 0.1, bidons: true }, { x: 66, z: -34.8, gir: 0 }, { x: 113.2, z: -33.4, gir: 0.1, bidons: true }, { x: 138, z: -33.4, gir: 0 }, { x: 93, z: 73.6, gir: 1.6, bidons: true }];
/** Les baranes, pel costat dels camins: totes van a una porta. A trossos, amb passos. */
export const BARANES: [number, number][][] = [[[-101, 39.5], [-76, 24.6], [-55.5, -1.6]], [[-14.5, -6.2], [5, 7.6]], [[16.4, 7.6], [28, 0]], [[29, -25.6], [48.6, -33.2]], [[60.4, -30], [60.4, 23.6]], [[53.4, -30], [53.4, -4]], [[62, 23.6], [117, 23.6]], [[125.6, -28], [125.6, 23.6]], [[117, 27.4], [117, 52], [92.5, 63.5]], [[84, 63.5], [16.4, 52.4]], [[5, 47.6], [-15.2, -1]]];
/** Les dues rondes. */
export const RONDES: [number, number][][] = [[[-80, 32], [-45, 12], [-8, 14], [2, -14], [-40, -26], [-76, -14]], [[59.1, -20], [59.1, 25.4], [118, 25.4], [122, -14], [100, -2], [84, -2]]];

/** Trossos d'una línia, per posar-hi peces: el mig, la llargada i el gir. */
export const trams = (ps: readonly (readonly [number, number])[]) => ps.slice(1).map((b, i) => { const a = ps[i], dx = b[0] - a[0], dz = b[1] - a[1]; return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, l: Math.hypot(dx, dz), gir: Math.atan2(-dz, dx), a, b }; });
/** On és la peça de picar d'una canonada (l'eix, al tram més proper de `toc`) i cap on mira. */
export const pecaToc = (q: (typeof CANONADES)[number]): { x: number; z: number; gir: number } => { const t = trams(q.punts).map((k) => { const dx = q.toc.x - k.x, dz = q.toc.z - k.z, u = THREE.MathUtils.clamp(dx * Math.cos(k.gir) - dz * Math.sin(k.gir), -k.l / 2, k.l / 2), x = k.x + Math.cos(k.gir) * u, z = k.z - Math.sin(k.gir) * u; return { x, z, d: Math.hypot(x - q.toc.x, z - q.toc.z) }; }).sort((x, y) => x.d - y.d)[0]; return { x: t.x, z: t.z, gir: Math.atan2(q.toc.x - t.x, q.toc.z - t.z) }; };
/** (1883) On va la mà: 9 cm davant de la peça (que surt 0,61 de l'eix), del quadre de les sirenes i de la llanta de la comporta. */
export const MANS = { sirenes: V(-16.93, 1.32, -6.6), comporta: V(48.2, 1.2, -35.24), canonades: CANONADES.map((q) => { const t = pecaToc(q); return V(t.x + Math.sin(t.gir) * 0.7, 1.1, t.z + Math.cos(t.gir) * 0.7); }) };
/** De p a la línia més propera d'una ronda (m). */
const aRonda = (x: number, z: number) => Math.min(...RONDES.flatMap((r) => r.map((a, i) => { const b = r[(i + 1) % r.length], dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u); })));
/** Els trams de barana; on passa la ronda, n'hi falta un. */
export const mursBarana = () => BARANES.flatMap((b) => trams(b).flatMap((t) => { const n = Math.max(1, Math.round(t.l / 5.6)), p = t.l / n; return Array.from({ length: n }, (_, k) => { const u = (k + 0.5) * p - t.l / 2; return { x: t.x + Math.cos(t.gir) * u, z: t.z - Math.sin(t.gir) * u, l: p - 1.5, gir: t.gir }; }); })).filter((b) => ![-0.5, -0.25, 0, 0.25, 0.5].some((u) => aRonda(b.x + Math.cos(b.gir) * b.l * u, b.z - Math.sin(b.gir) * b.l * u) < 0.75));

/** Tot el que topa. Els ponts tancats, a part (torna com tancar-los i obrir-los). */
export function cossos(mon: RAPIER.World): Record<Pont, (tancat: boolean) => void> {
  const Y = V(0, 1, 0), caixa = (x: number, y: number, z: number, w: number, h: number, d: number, gir = 0) => mon.createCollider(RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setTranslation(x, y, z).setRotation(new THREE.Quaternion().setFromAxisAngle(Y, gir)).setFriction(0.8));
  caixa(0, -0.5, 0, 340, 1, 260); for (const s of [-1, 1]) caixa(s * (LIMIT.x + 0.5), 3, 0, 1, 6, 220); caixa(0, 3, LIMIT.z0 - 0.5, 300, 6, 1); caixa(0, 3, LIMIT.z1 + 0.5, 300, 6, 1);
  for (const d of DIPOSITS) mon.createCollider(RAPIER.ColliderDesc.cylinder(H_DIP / 2, R_DIP).setTranslation(d.x, H_DIP / 2, d.z)); mon.createCollider(RAPIER.ColliderDesc.cylinder(8, 6).setTranslation(LLOCS.torre.x, 8, LLOCS.torre.z));
  for (const [x0, x1, z0, z1, h] of Object.values(EDIFICIS)) caixa((x0 + x1) / 2, h / 2, (z0 + z1) / 2, x1 - x0, h, z1 - z0);
  caixa(LLOCS.comporta.x, 0.75, LLOCS.comporta.z - 0.42, 0.6, 1.5, 0.6); caixa(-17.12, 1.45, LLOCS.sirenes.z, 0.2, 0.9, 1.1);      // (1883) la comporta i el quadre de les sirenes, que es travessaven
  for (const s of [-1, 1]) caixa(-17.1, 1.5, PORTES.serveisE.p.z + s * 1.2, 0.5, 3, 0.35);      // (2019) els muntants de la porta de comptadors: la càmera s'hi ficava a dins
  for (const s of [-1, 1]) caixa(-53.5, 1.5, PORTES.serveisO.p.z + s * 1.2, 0.5, 3, 0.35);      // (2067) i els de la porta dels serveis
  // (1714) la porta del taller i els vestits penjats: la Vet s'hi ficava a dins, i la càmera, d'esquena a la paret, es quedava darrere del marc. Són baixos
  // perquè el raig de la càmera hi passi per sobre
  caixa(-103.55, 0.45, 43, 1, 0.9, 5.4);
  // el canal: tancat a banda i banda (no s'hi pot caure), tret dels ponts
  const ps = Object.values(PONTS);
  for (const t of trams(CANAL)) {
    const talls = ps.map((p) => ({ u: (p.x - t.x) * Math.cos(t.gir) - (p.z - t.z) * Math.sin(t.gir), v: (p.x - t.x) * Math.sin(t.gir) + (p.z - t.z) * Math.cos(t.gir) })).filter((q) => Math.abs(q.v) < 3 && Math.abs(q.u) < t.l / 2).map((q) => q.u).sort((a, b) => a - b);
    let de = -t.l / 2 - 1; for (const u of [...talls, null]) { const fins = u === null ? t.l / 2 + 1 : u - 1.7; if (fins > de) { const c = (de + fins) / 2; caixa(t.x + Math.cos(t.gir) * c, 1.5, t.z - Math.sin(t.gir) * c, fins - de, 3, AMPLE + 0.7, t.gir); } if (u !== null) de = u + 1.7; }
  }
  caixa(10.7, 1.5, 90, 26, 3, 16); caixa((REIXA.x0 + REIXA.x1) / 2, 1.5, REIXA.z, REIXA.x1 - REIXA.x0, 3, 0.2);
  const portes = {} as Record<Pont, (t: boolean) => void>;
  for (const [n, p] of Object.entries(PONTS) as [Pont, (typeof PONTS)[Pont]][]) {      // el tauler, les rampes, les baranes i la tanca
    const m = new THREE.Matrix4().makeRotationY(p.gir).setPosition(p.x, 0, p.z), a = (x: number, y: number, z: number) => V(x, y, z).applyMatrix4(m), q = new THREE.Quaternion().setFromAxisAngle(Y, p.gir);
    const c = a(0, 1.05, 0); caixa(c.x, c.y, c.z, AMPLE + 1.4, 0.2, 3.4, p.gir); for (const s of [-1, 1]) { const b = a(0, 1.9, s * 1.7); caixa(b.x, b.y, b.z, AMPLE + 1.4, 1.6, 0.12, p.gir); }
    for (const s of [-1, 1]) { const o = a(s * (AMPLE / 2 + 0.7 + 1.5), 0.525, 0), l = Math.hypot(3, 1.15), r = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -s * Math.atan2(1.15, 3)); mon.createCollider(RAPIER.ColliderDesc.cuboid(l / 2, 0.06, 1.7).setTranslation(o.x, o.y, o.z).setRotation(q.clone().multiply(r)).setFriction(0.8)); }
    const t = [-1, 1].map((s) => { const o = a(s * (AMPLE / 2 + 0.4), 2.2, 0); return caixa(o.x, o.y, o.z, 0.2, 2.2, 3.4, p.gir); }); portes[n] = (tancat) => t.forEach((k) => k.setEnabled(tancat)); portes[n](false);
  }
  for (const t of TRASTOS) caixa(t.x, 0.6, t.z, 2.2, 1.2, 1, t.gir); for (const [x, z] of PALS) caixa(x, 2, z, 0.25, 4, 0.25);
  for (const b of mursBarana()) caixa(b.x, 0.55, b.z, b.l, 1.1, 0.1, b.gir);
  { const c = LLOCS.caseta, w = 7, d = 6.4; caixa(c.x, 1.5, c.z + d / 2, w, 3, 0.25); for (const s of [-1, 1]) { caixa(c.x + s * w / 2, 1.5, c.z, 0.25, 3, d); caixa(c.x + s * (w / 4 + 0.45), 1.5, c.z - d / 2, w / 2 - 0.9, 3, 0.25); }
    caixa(c.x + 1.7, 0.55, c.z + 1.6, 0.56, 1.1, 0.5); caixa(c.x + 1.7, 0.2, c.z + 1, 0.32, 0.4, 0.32); caixa(c.x - 2.2, 0.25, c.z + 1.8, 2.2, 0.5, 0.5); }      // (la cadira, la galleda i el banc: models/cabal.py, caseta)
  mon.createCollider(RAPIER.ColliderDesc.cylinder(2.6, 6.95).setTranslation(LLOCS.pila.x, 2.6, LLOCS.pila.z)); mon.createCollider(RAPIER.ColliderDesc.ball(3.4).setTranslation(LLOCS.guarda4.x, 0.6, LLOCS.guarda4.z));
  for (const c of CANONADES) for (const t of trams(c.punts)) caixa(t.x, 1.1, t.z, t.l, 2.2, 1.1, t.gir);
  return portes;
}
