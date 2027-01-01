/**
 * Nimbus per fora, en caixes grises: només les formes (on és cada peça i de quina mida), sense res del navegador, perquè les proves
 * (proves/vestit.mjs) hi puguin volar sense pintar-les. El mapa: _esbossos/lluna-grisa/planol/exteriors.html. L'eix de la roda és a (0, 0, 0); +y amunt, la Gris a baix;
 * el nord és −z i l'est +x. Els angles, en graus de brúixola (0 nord, 90 est).
 */
import * as THREE from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';

export interface Forma { tipus: 'caixa' | 'cilindre'; p: THREE.Vector3; q: THREE.Quaternion; m: [number, number, number]; color: string; solid: boolean; grup: Grup }
export type Grup = 'roda' | 'mirador' | 'mànega' | 'cantimplora' | 'gel' | 'llum' | 'finestra' | 'groc' | 'verd';

export const RADI = 50, TUB = 4.5, PAL = 45, HANGAR_G = 345;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), rad = THREE.MathUtils.degToRad;
/** Un punt de la roda: l'angle, a quina distància de l'eix i a quina alçada. */
export const aRoda = (graus: number, r = RADI, y = 0) => V(Math.sin(rad(graus)) * r, y, -Math.cos(rad(graus)) * r);
/** Cap enfora, en aquell angle. */
export const enfora = (graus: number) => aRoda(graus, 1);
/** El gir perquè la +x d'una caixa vagi al llarg de la vora (i la +z, cap enfora o cap endins). */
const girVora = (graus: number) => new THREE.Quaternion().setFromAxisAngle(Y, -rad(graus));

export const LLOCS = {
  vestidors: { p: aRoda(288, RADI + TUB, -0.2), n: enfora(288) },
  magatzem: { p: aRoda(312, RADI + TUB, -0.2), n: enfora(312) },
  boca: { p: aRoda(353, RADI, TUB), n: V(0, 1, 0) },
  comptadors: { p: aRoda(325, RADI, TUB), n: V(0, 1, 0) },
  control: { p: aRoda(341, RADI, TUB), n: V(0, 1, 0) },
  mirador: aRoda(225, RADI + 3, -TUB - 7),
  gelera: aRoda(47, RADI + 11, 1),
  penell: V(0, 7 + PAL, 0),
  /** Les tres retirades: el centre de la base, i l'escotilla de la 4 (al costat que mira a la roda). */
  retirades: [V(-15, -29, 96), V(0, -27, 95), V(15, -30, 97)] as const, escotilla: V(-0.6, -25.55, 93.4),
  /** La Cantimplora: el mig del buc (la proa, cap al sud), i les finestres de la cabina. */
  nau: V(-121.6, 0, 5.5), cabina: V(-121, 1.2, 23),
  lletres: aRoda(125, RADI, -TUB),
};

/** (2132) On surten els dos túnels plegats: al dipòsit del costat de la mànega, com les portes de dins (cisterna/moll.ts). */
export const MOLLS_BUITS = [8.2, 3.3].map((u) => enfora(255).multiplyScalar(RADI + TUB - 0.05).add(V(Math.cos(rad(255)) * u, 0, Math.sin(rad(255)) * u)));

/** Nombres sempre iguals (la gelera no canvia d'una partida a l'altra). */
function atzar(llavor: number): () => number { let a = llavor; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Les mates de la gelera: quina de les quatre, on neix, cap on creix i com és de gran. */
export const MATES = (() => {
  const r = atzar(41), l: { quina: number; p: THREE.Vector3; q: THREE.Quaternion; s: number }[] = [];
  for (let i = 0; i < 17; i++) {
    const g = 33 + (i / 16) * 27 + (r() - 0.5) * 1.5, alt = [-0.55, 0.5, 0.05, 1.05, -0.95][i % 5] + (r() - 0.5) * 0.25, s = Math.floor(g / 30) * 30 + 15, u = Math.tan(rad(g - s)) * RADI, t = V(Math.cos(rad(s)), 0, Math.sin(rad(s)));
    const n = enfora(s).multiplyScalar(Math.cos(alt)).setY(Math.sin(alt)), p = enfora(s).multiplyScalar(RADI).addScaledVector(t, u).addScaledVector(n, TUB - 0.1), d = n.clone().add(V((r() - 0.5) * 0.5, (r() - 0.5) * 0.4, (r() - 0.5) * 0.5)).normalize();
    l.push({ quina: i % 4, p, q: new THREE.Quaternion().setFromUnitVectors(Y, d).multiply(new THREE.Quaternion().setFromAxisAngle(Y, r() * 6.28)), s: 0.75 + r() * 0.5 });
  } return l;
})();

export function formes(): Forma[] {
  const f: Forma[] = [];
  const caixa = (grup: Grup, p: THREE.Vector3, q: THREE.Quaternion, w: number, h: number, d: number, color: string, solid = true) => f.push({ tipus: 'caixa', p, q, m: [w, h, d], color, solid, grup });
  /** De `a` a `b`, de radi `r`. */
  const cilindre = (grup: Grup, a: THREE.Vector3, b: THREE.Vector3, r: number, color: string, solid = true) => {
    const d = b.clone().sub(a), l = d.length(); f.push({ tipus: 'cilindre', p: a.clone().lerp(b, 0.5), q: new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), m: [r, l, r], color, solid, grup });
  };

  // ---- La roda: nou dipòsits i, de 270° a 360°, les tres peces on hi ha les sales ----
  for (let i = 0; i < 12; i++) {
    const g = 15 + i * 30, c = aRoda(g), t = V(Math.cos(rad(g)), 0, Math.sin(rad(g))), mig = 11.6;
    if (g > 270) {
      caixa('roda', c, girVora(g), mig * 2, TUB * 2, TUB * 2, '#8b9198');
    } else {
      cilindre('roda', c.clone().addScaledVector(t, -mig), c.clone().addScaledVector(t, mig), TUB, i % 2 ? '#7f868d' : '#8a9097');
      for (const k of [-0.62, 0, 0.62]) cilindre('roda', c.clone().addScaledVector(t, mig * k - 0.3), c.clone().addScaledVector(t, mig * k + 0.3), TUB + 0.25, '#666c73');
    }
    const j = aRoda(g + 15); cilindre('roda', j.clone().addScaledVector(V(Math.cos(rad(g + 15)), 0, Math.sin(rad(g + 15))), -2.6), j.clone().addScaledVector(V(Math.cos(rad(g + 15)), 0, Math.sin(rad(g + 15))), 2.6), 3.1, '#5c6168');
  }
  // (2026-12-26) l'hangar, que per dins fa 18 m de fons: un cos més, enganxat a l'últim tros per la banda de l'eix, amb les portes grans als caps
  caixa('roda', aRoda(HANGAR_G, RADI - TUB * 2), girVora(HANGAR_G), 23.2, TUB * 2, TUB * 2, '#8b9198');
  for (const g of [60, 150, 240]) cilindre('roda', aRoda(g, 7), aRoda(g, RADI - TUB + 0.6), 2.4, '#767c83');
  cilindre('roda', V(0, -8, 0), V(0, 7, 0), 8, '#7b8188'); cilindre('roda', V(0, -10, 0), V(0, -8, 0), 5, '#666c73');
  // el pal i el penell (soldats: no giren)
  cilindre('roda', V(0, 7, 0), V(0, 7 + PAL, 0), 0.5, '#9aa0a6');
  caixa('roda', V(0, 7 + PAL, 0), new THREE.Quaternion(), 5, 0.25, 0.25, '#c9a24a'); caixa('roda', V(2.3, 7 + PAL, 0), new THREE.Quaternion(), 1.4, 1.5, 0.12, '#c9a24a'); caixa('roda', V(-2.6, 7 + PAL, 0), new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 4), 0.9, 0.9, 0.12, '#c9a24a');
  for (const a of [0, 120, 240]) caixa('roda', V(0, 4 + PAL, 0).add(aRoda(a, 1.1)), girVora(a), 0.5, 0.5, 0.5, '#aeb4ba');

  // ---- Les portes de fora, les finestres i la boca de la 6 ----
  for (const [l, g] of [[LLOCS.vestidors, 288], [LLOCS.magatzem, 312]] as const) {
    // (la vora de debò és plana per trams: la porta surt una mica perquè no quedi enfonsada)
    const n = l.n; caixa('roda', l.p.clone().addScaledVector(n, -0.2), girVora(g), 3.4, 3.8, 1.4, '#5f656c'); caixa('verd', l.p.clone().addScaledVector(n, 0.55).setY(2.05), girVora(g), 1.2, 0.18, 0.18, '#7ef0a0', false);
  }
  for (const [g, r] of [[320, 1.6], [325, 1.6], [330, 1.6], [337, 1.6], [341, 1.6]] as const) caixa('finestra', aRoda(g, RADI - 2.6, TUB + 0.08), girVora(g), 2.4, 0.16, r, '#ffd48a', false);
  for (const g of [276, 284, 299, 303, 316, 322, 328, 346, 356]) caixa('finestra', aRoda(g, (RADI + TUB * 0.985) / Math.cos(rad(((g % 30) + 30) % 30 - 15)) - 0.06, 1), girVora(Math.floor(g / 30) * 30 + 15), 1.8, 1.1, 0.3, '#ffd48a', false);
  { const p = LLOCS.boca.p; for (const [x, z, w, d] of [[0, 1.9, 4.4, 0.6], [0, -1.9, 4.4, 0.6], [1.9, 0, 0.6, 3.2], [-1.9, 0, 0.6, 3.2]] as const) caixa('roda', p.clone().add(V(x, 0.45, z).applyQuaternion(girVora(353))), girVora(353), w, 0.9, d, '#a08a3c');
    caixa('groc', p.clone().add(V(0, 0.55, 0)), girVora(353), 3, 0.1, 3, '#ffc24a', false); caixa('groc', p.clone().add(V(2.5, 1.5, 0)), girVora(353), 0.35, 0.6, 0.35, '#ffc24a', false); }

  for (const [g, u] of [[285, -5.5], [315, -5]] as const) { const t = V(Math.cos(rad(g)), 0, Math.sin(rad(g))); caixa('roda', aRoda(g, RADI - 1.6, TUB + 0.85).addScaledVector(t, u), girVora(g), 5.6, 1.7, 2.9, '#6f757c'); }

  // ---- El mirador: una plataforma penjada a sota, amb una cadira que mira a la Gris ----
  { const m = LLOCS.mirador, q = girVora(225), ex = V(1, 0, 0).applyQuaternion(q), n = enfora(225);
    caixa('mirador', m, q, 4, 0.25, 3, '#7d6a55'); for (const s of [-1.7, 1.7]) cilindre('mirador', m.clone().addScaledVector(ex, s).addScaledVector(n, -1.3), aRoda(225, RADI + 1.2, -3.6).addScaledVector(ex, s), 0.14, '#6b7178');
    const c = m.clone().addScaledVector(n, 0.2); caixa('mirador', c.clone().add(V(0, 0.55, 0)), q, 0.55, 0.12, 0.55, '#b0763f'); caixa('mirador', c.clone().addScaledVector(n, -0.26).add(V(0, 0.95, 0)), q, 0.55, 0.75, 0.1, '#b0763f'); }

  // ---- La mànega i la Cantimplora ----
  cilindre('mànega', V(-RADI - TUB + 1.2, 0, 0), V(-RADI - TUB - 60, 0, 0), 1.7, '#b9a27a');
  for (let i = 1; i < 12; i++) cilindre('mànega', V(-RADI - TUB - i * 5 - 0.25, 0, 0), V(-RADI - TUB - i * 5 + 0.25, 0, 0), 1.95, '#94805d');
  // (2132) els dos molls que ningú no fa servir, al costat del nostre: els túnels, plegats
  for (const m of MOLLS_BUITS) cilindre('mànega', m.clone().addScaledVector(enfora(255), -0.6), m.clone().addScaledVector(enfora(255), 2.3), 1.8, '#a8926a');
  { // (les mides, de models/cantimplora.py, que té la popa cap a +z: aquí va girada, amb la proa al sud)
    const P = (x: number, y: number, z: number) => LLOCS.nau.clone().add(V(-x, y, -z)), c = (z0: number, z1: number, r: number, x = 0, y = 0) => cilindre('cantimplora', P(x, y, z0), P(x, y, z1), r, '#47592f'), b = (x: number, y: number, z: number, w: number, h: number, d: number, col = '#47592f') => caixa('cantimplora', P(x, y, z), new THREE.Quaternion(), w, h, d, col);
    c(-12.7, -8.5, 5.6); c(-8.5, -4, 6.8); c(-4, 11.5, 7.2); c(11.5, 15.8, 6.4); c(15.8, 18, 4.6); for (const s of [-1, 1]) { c(17.6, 22, 1.65, s * 2.45, -0.45); b(s * 7.5, 0.5, 15, 4.3, 0.6, 4); }
    b(0, 0.55, -13.6, 6.7, 4.3, 3.8); b(0, 0.55, -16.4, 4.8, 3.9, 2.4); c(-16.8, -13, 0.95, 0, -1.5); b(0, 8.2, 15.6, 0.5, 4.6, 4.4);
    for (const z of [-6.4, 1, 8.4]) for (const a of [-0.7, 0, 0.7]) cilindre('cantimplora', P(Math.sin(a) * 6.8, Math.cos(a) * 6.8, z), P(Math.sin(a) * 9.9, Math.cos(a) * 9.9, z), 2.15, '#cbbf9f'); }

  // ---- Les retirades: els cossos (les naus són el model de debò) i els cables que les lliguen a la roda ----
  LLOCS.retirades.forEach((p, i) => { cilindre('roda', aRoda(188 - i * 8, RADI + 2, -3.8), p.clone().add(V(0, 3.3, 0)), 0.09, '#4d5258', false); });

  // ---- La gelera: les mates de gel (les mides, de models/nimbus.py) ----
  for (const { quina, p, q, s: e } of MATES) { const l = [12, 9, 14, 7][quina] * e, d = V(0, 1, 0).applyQuaternion(q); cilindre('gel', p, p.clone().addScaledVector(d, l), 0.6 * e, '#a9cfdc'); cilindre('gel', p, p.clone().addScaledVector(d, 0.5 * e), 2.2 * e, '#cfe6ee'); }
  return f;
}

/** Els cossos de Rapier de tot el que és sòlid (i de les tres retirades). */
/** `gel`: si és fals, les mates no hi són (l'acabat hi posa la forma de debò). */
export function cossos(R: typeof RAPIER, mon: RAPIER.World, fs: Forma[], gel = true): void {
  for (const { tipus, p, q, m, solid, grup } of fs) if (solid && (gel || grup !== 'gel')) mon.createCollider((tipus === 'caixa' ? R.ColliderDesc.cuboid(m[0] / 2, m[1] / 2, m[2] / 2) : R.ColliderDesc.cylinder(m[1] / 2, m[0])).setTranslation(p.x, p.y, p.z).setRotation(q));
  for (const p of LLOCS.retirades) mon.createCollider(R.ColliderDesc.cuboid(2.7, 1.65, 1.6).setTranslation(p.x, p.y + 1.65, p.z));
}
