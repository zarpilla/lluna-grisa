/**
 * Les peces de la cisterna que eren caixes (1491), fetes amb three: la bomba de la mànega, la trapa,
 * l'armari dels vestidors i la boca de l'acoblament de Nimbus. No es cuinen a Blender (com les llançadores): són aquí i prou.
 */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { T } from '../veus';
import C6 from './cabina6.json';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const mat = (color: string, roughness = 0.55, metalness = 0.5) => new THREE.MeshStandardNodeMaterial({ color, roughness, metalness });
/** Un cilindre al llarg d'un eix. */
const cil = (r: number, l: number, eix: 'x' | 'y' | 'z', seg = 20, r2 = r) => { const g = new THREE.CylinderGeometry(r, r2, l, seg); if (eix === 'x') g.rotateZ(Math.PI / 2); if (eix === 'z') g.rotateX(Math.PI / 2); return g; };
const anell = (r: number, gruix: number, eix: 'x' | 'y' | 'z') => { const g = new THREE.TorusGeometry(r, gruix, 8, 32); if (eix === 'x') g.rotateY(Math.PI / 2); if (eix === 'y') g.rotateX(Math.PI / 2); return g; };
function posa(pare: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, p: THREE.Vector3): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.copy(p); o.castShadow = o.receiveShadow = true; pare.add(o); return o;
}
/** Uns cargols en rodona (una brida), al voltant de l'eix. */
function cargols(pare: THREE.Object3D, c: THREE.Vector3, r: number, eix: 'x' | 'z', n: number, m: THREE.Material): void {
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, d = eix === 'x' ? V(0, Math.cos(a) * r, Math.sin(a) * r) : V(Math.cos(a) * r, Math.sin(a) * r, 0); posa(pare, cil(0.022, 0.05, eix, 6), m, c.clone().add(d)); }
}

/** La bomba de la mànega (la Cantimplora, sala de màquines): un motor amb aletes, l'acoblament, el cos dels dos rodets, el filtre i el tub cap a la trapa.
 *  Les peces que es toquen (vermelles, sales.ts) seuen a sobre, a y = 1,3: aquí hi ha els seients, foscos. */
export function bomba(scene: THREE.Scene): THREE.Group {
  const g = new THREE.Group(); g.name = 'bomba'; scene.add(g);
  const verd = mat('#4d5a4c', 0.6, 0.35), fosc = mat('#26292b', 0.5, 0.6), acer = mat('#7d8387', 0.35, 0.85), coure = mat('#8a5a3a', 0.4, 0.7), negre = mat('#111214', 0.8, 0.2);
  // la bancada
  posa(g, new RoundedBoxGeometry(4.4, 0.14, 1.5, 2, 0.03), fosc, V(-5.3, 0.07, 0.9));
  for (const x of [-7.3, -3.3]) for (const z of [0.25, 1.55]) posa(g, cil(0.04, 0.05, 'y', 6), acer, V(x, 0.16, z));
  // el motor: un cilindre amb aletes, i la caixa de bornes a dalt
  posa(g, cil(0.46, 1.1, 'x', 28), verd, V(-6.85, 0.7, 0.9));
  for (let x = -7.3; x <= -6.4; x += 0.09) posa(g, anell(0.47, 0.018, 'x'), verd, V(x, 0.7, 0.9));
  posa(g, cil(0.3, 0.08, 'x', 24), fosc, V(-7.44, 0.7, 0.9));
  posa(g, new RoundedBoxGeometry(0.34, 0.18, 0.3, 2, 0.03), verd, V(-6.95, 1.22, 0.9));
  posa(g, cil(0.03, 0.5, 'z', 8), negre, V(-6.95, 1.2, 1.25));
  for (const z of [0.5, 1.3]) posa(g, new THREE.BoxGeometry(1.0, 0.3, 0.1), fosc, V(-6.85, 0.3, z));
  // l'eix i el seient de l'acoblament (entre el motor i el cos): un suport en U
  posa(g, cil(0.07, 0.6, 'x', 12), acer, V(-6.1, 0.7, 0.9));
  for (const z of [0.68, 1.12]) posa(g, new THREE.BoxGeometry(0.34, 0.6, 0.06), fosc, V(-6.6, 1.0, z));
  posa(g, new THREE.BoxGeometry(0.34, 0.06, 0.5), fosc, V(-6.6, 1.27, 0.9));
  posa(g, cil(0.25, 0.03, 'y', 24), negre, V(-6.6, 1.3, 1.0));
  // el cos de la bomba: la carcassa dels rodets (dues campanes) i el filtre
  posa(g, new RoundedBoxGeometry(2.7, 0.95, 1.2, 3, 0.12), verd, V(-4.75, 0.6, 0.9));
  posa(g, new RoundedBoxGeometry(2.5, 0.12, 1.05, 2, 0.04), fosc, V(-4.75, 1.12, 0.9));
  for (const z of [1.0, 0.5]) {      // els dos rodets: el que es toca (z 1) i el que es queda (z 0,5)
    posa(g, cil(0.3, 0.16, 'y', 28), verd, V(-5.3, 1.22, z)); posa(g, cil(0.24, 0.02, 'y', 24), negre, V(-5.3, 1.305, z));
  }
  posa(g, cil(0.26, 0.16, 'y', 4), verd, V(-4.0, 1.22, 1.0)).rotation.y = Math.PI / 4; posa(g, new THREE.BoxGeometry(0.42, 0.02, 0.32), negre, V(-4.0, 1.305, 1.0));
  // la placa del fabricant, el manòmetre de la bomba (el de debò és a la paret) i les canonades de coure
  posa(g, new THREE.PlaneGeometry(0.4, 0.2), mat('#b8ad8f', 0.5, 0.6), V(-4.4, 0.65, 1.505));
  posa(g, cil(0.06, 0.9, 'y', 10), coure, V(-3.55, 0.75, 0.35)); posa(g, anell(0.07, 0.015, 'y'), coure, V(-3.55, 1.0, 0.35));
  // el tub cap a la trapa: surt del cos i entra a la paret del fons, amb brides
  posa(g, cil(0.16, 3.0, 'x', 20), mat('#5e5a50', 0.6, 0.4), V(-1.85, 0.75, 0.85));
  for (const x of [-3.3, -1.6, -0.35]) { posa(g, cil(0.22, 0.05, 'x', 24), fosc, V(x, 0.75, 0.85)); cargols(g, V(x + 0.03, 0.75, 0.85), 0.19, 'x', 8, acer); }
  for (const x of [-2.6, -1.0]) posa(g, new THREE.BoxGeometry(0.08, 0.6, 0.36), fosc, V(x, 0.3, 0.85));
  return g;
}

/** La trapa del túnel, a la paret del fons de la sala de màquines (x = 0, mira a −x): un marc gruixut i una porta estanca amb el volant. */
export function trapa(scene: THREE.Scene, c: THREE.Vector3): THREE.Group {
  const g = new THREE.Group(); g.name = 'trapa'; g.position.copy(c); scene.add(g);
  const marc = mat('#3d4540', 0.5, 0.6), porta = mat('#9b3b28', 0.45, 0.45), acer = mat('#7d8387', 0.35, 0.85), groc = mat('#b48e2f', 0.5, 0.2);
  // el marc: quatre peces amb les cantonades arrodonides, i la ratlla d'avís groga a terra
  posa(g, new RoundedBoxGeometry(0.16, 0.14, 1.3, 2, 0.04), marc, V(0, 1.72, 0)); posa(g, new RoundedBoxGeometry(0.16, 0.14, 1.3, 2, 0.04), marc, V(0, 0.2, 0));
  for (const z of [-0.6, 0.6]) posa(g, new RoundedBoxGeometry(0.16, 1.66, 0.14, 2, 0.04), marc, V(0, 0.96, z));
  posa(g, new THREE.BoxGeometry(0.5, 0.01, 1.4), groc, V(-0.4, 0.005, 0));
  // la porta: arrodonida, amb els reforços, les frontisses i el volant del tancament
  posa(g, new RoundedBoxGeometry(0.1, 1.42, 1.08, 3, 0.1), porta, V(-0.06, 0.96, 0));
  for (const y of [0.55, 1.37]) posa(g, new THREE.BoxGeometry(0.04, 0.08, 0.9), porta, V(-0.12, y, 0));
  for (const y of [0.5, 1.42]) posa(g, cil(0.045, 0.2, 'y', 10), acer, V(-0.1, y, 0.58));
  for (const y of [0.45, 1.47]) for (const z of [-0.4, 0.4]) posa(g, new THREE.BoxGeometry(0.05, 0.1, 0.12), acer, V(-0.12, y, z));      // les grapes
  const volant = new THREE.Group(); volant.position.set(-0.2, 0.96, 0); g.add(volant);
  posa(volant, anell(0.2, 0.025, 'x'), acer, V(0, 0, 0)); posa(volant, cil(0.04, 0.12, 'x', 10), acer, V(0.05, 0, 0));
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) { const r = posa(volant, new THREE.BoxGeometry(0.02, 0.4, 0.03), acer, V(0, 0, 0)); r.rotation.x = a; }
  // el visor
  posa(g, cil(0.08, 0.02, 'x', 20), mat('#1b262c', 0.1, 0.6), V(-0.115, 1.42, -0.3)); posa(g, anell(0.085, 0.015, 'x'), acer, V(-0.12, 1.42, -0.3));
  return g;
}

/** L'armari dels vestidors: metàl·lic, de dues portes amb reixetes; la de l'esquerra s'obre quan la Vet s'hi amaga o en surt. */
export function armari(scene: THREE.Scene, x0: number, x1: number, z0: number, z1: number, alt: number): { grup: THREE.Group; porta: THREE.Object3D } {
  const g = new THREE.Group(); g.name = 'armari'; scene.add(g);
  const xapa = mat('#6f767c', 0.5, 0.55), fosc = mat('#1a1c1e', 0.9, 0.1), acer = mat('#a2a8ad', 0.3, 0.85);
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2;
  // la carcassa: un sòcol, el fons i els costats (el forat de dins, fosc)
  posa(g, new THREE.BoxGeometry(w, 0.1, d - 0.05), fosc, V(cx, 0.05, (z0 + z1) / 2 - 0.02));
  posa(g, new RoundedBoxGeometry(w, alt - 0.1, d - 0.04, 2, 0.02), xapa, V(cx, 0.1 + (alt - 0.1) / 2, (z0 + z1) / 2 - 0.02));
  posa(g, new THREE.BoxGeometry(w - 0.08, alt - 0.22, 0.01), fosc, V(cx, alt / 2 + 0.05, z1 - 0.055));
  // les dues portes (l'esquerra, amb la frontissa a x0)
  const porta = (xa: number, esq: boolean) => {
    const pv = new THREE.Group(); pv.position.set(esq ? xa : xa + w / 2 - 0.02, 0.12, z1 - 0.03); g.add(pv);
    const pw = w / 2 - 0.03, s = esq ? 1 : -1;
    posa(pv, new RoundedBoxGeometry(pw, alt - 0.2, 0.03, 2, 0.01), xapa, V(s * pw / 2, (alt - 0.2) / 2, 0.015));
    for (const y of [0.25, 0.4, 0.55, alt - 0.7, alt - 0.55, alt - 0.4]) posa(pv, new THREE.BoxGeometry(pw * 0.6, 0.025, 0.01), fosc, V(s * pw / 2, y, 0.033));
    posa(pv, new THREE.BoxGeometry(0.03, 0.22, 0.04), acer, V(s * (pw - 0.08), (alt - 0.2) / 2, 0.05));
    posa(pv, new THREE.PlaneGeometry(0.16, 0.07), mat('#e6dfcd', 0.8, 0), V(s * pw / 2, alt - 0.95, 0.032));      // l'etiqueta amb el número
    return pv;
  };
  const pe = porta(x0 + 0.02, true); porta(cx, false);
  return { grup: g, porta: pe };
}

/** La cabina de la 6, per al final (1492, 1967). El que es veu és de Blender (models/cabina6.py), que surt de les mides de la nau per fora i escriu a
 *  cabina6.json on van les pantalles, els llumets i la Vet. Aquí hi ha el que fa llum i, per a les caixes grises, la consola i els dos seients.
 *  La Vet seu a l'esquerra (`seient`, `mans`, `peus`: per a Bruna.animaBici) i mira a −z, cap al parabrisa. */
export function cabina6(scene: THREE.Scene) {
  const g = new THREE.Group(); g.name = 'cabina6'; scene.add(g);
  const planxa = mat('#4a4d50', 0.6, 0.5), tela = mat('#3b3530', 0.9, 0), v = (p: number[]) => V(p[0], p[1], p[2]);
  // (Blender escriu les matrius per columnes, com three)
  const a = (o: THREE.Mesh, m: number[]) => { o.applyMatrix4(new THREE.Matrix4().fromArray(m)); g.add(o); return o; };
  const pantalles = [pantalla6(0), pantalla6(1)]; C6.pantalles.forEach((p, i) => a(new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicNodeMaterial({ map: pantalles[i].t })), p.m));
  const groc = new THREE.MeshBasicNodeMaterial({ color: '#ffb347' }), vermell = new THREE.MeshBasicNodeMaterial({ color: '#d8402a' }), apagat = new THREE.MeshBasicNodeMaterial({ color: '#2a1c10' });
  C6.llumets.forEach((m, i) => a(new THREE.Mesh(new THREE.CircleGeometry(0.0125, 14).translate(0, 0, 0.004), i === 5 ? vermell : i % 3 === 1 ? groc : apagat), m));
  const [x, y, z, w, d] = C6.llum, llum = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(1, 0.95, 0.86).multiplyScalar(2) })); llum.position.set(x, y, z); g.add(llum);
  const seient = v(C6.seient), gris: THREE.Object3D[] = [posa(g, new RoundedBoxGeometry(2.6, 0.8, 0.5, 2, 0.05), planxa, V(202, 0.45, seient.z - 1.05))];
  for (const s of [seient.x, 404 - seient.x]) gris.push(posa(g, new RoundedBoxGeometry(0.5, 0.3, 0.5, 2, 0.05), tela, V(s, 0.2, seient.z)), posa(g, new RoundedBoxGeometry(0.5, 0.8, 0.1, 2, 0.04), tela, V(s, 0.75, seient.z + 0.3)));
  return { grup: g, gris, /** l'horitzó de la pantalla: quant s'inclina i quant puja (1979) */ horitzo: pantalles[0].pinta, /** el relleu de davant (1979) */ relleu: pantalles[1].pintaRelleu, seient, mans: C6.mans.map(v) as [THREE.Vector3, THREE.Vector3], peus: C6.peus.map(v) as [THREE.Vector3, THREE.Vector3] };
}
/** Les dues pantalles de la 6, verdes i sense lletres: l'horitzó amb l'escala d'inclinació (0) i el relleu que té a sota (1). */
function pantalla6(quina: number) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 256; const g = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  // el relleu: una fila per línia, de la més llunyana a la més propera, cada una tapant el que té al darrere. `h`, d'esquerra a dreta (1, una muntanya de les altes); `lluny`, 0 als peus de la nau i 1 al fons
  const pintaRelleu = (files: { lluny: number; h: ArrayLike<number> }[]) => {
    g.globalAlpha = 1; g.fillStyle = '#07150f'; g.fillRect(0, 0, 384, 256); g.strokeStyle = '#58d694'; g.lineWidth = 2.5;
    for (const { lluny, h } of files) {
      const mig = 184 - 48 * lluny, y = 234 - 140 * lluny, n = h.length - 1; g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(192 + (i / n * 2 - 1) * mig, y - 92 * (1 - 0.35 * lluny) * h[i]);
      g.globalAlpha = 1; g.save(); g.lineTo(192 + mig, 256); g.lineTo(192 - mig, 256); g.fill(); g.restore();
      g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(192 + (i / n * 2 - 1) * mig, y - 92 * (1 - 0.35 * lluny) * h[i]); g.globalAlpha = Math.max(0, Math.min(1, lluny * 8, (1 - lluny) * 5)) * (1 - 0.55 * lluny); g.stroke();
    }
    g.globalAlpha = 1; g.lineWidth = 3; g.beginPath(); g.moveTo(192, 244); g.lineTo(192, 204); g.moveTo(182, 216); g.lineTo(192, 204); g.lineTo(202, 216); g.stroke(); t.needsUpdate = true;
  };
  const pinta = (tomb = -0.07, puja = 0) => {
  g.fillStyle = '#07150f'; g.fillRect(0, 0, 384, 256); g.strokeStyle = g.fillStyle = '#58d694'; g.lineWidth = 3;
  const linia = (...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  g.save(); g.translate(192, 136); g.rotate(tomb); g.translate(0, puja); g.globalAlpha = 0.2; g.fillRect(-300, 0, 600, 300); g.globalAlpha = 1; linia(-300, 0, 300, 0);
  for (const k of [-2, -1, 1, 2]) linia(-26 - (k % 2 ? 0 : 18), k * 36, 26 + (k % 2 ? 0 : 18), k * 36); g.restore();
  g.lineWidth = 5; linia(120, 136, 164, 136, 176, 148); linia(264, 136, 220, 136, 208, 148); g.fillRect(189, 133, 6, 6);
  g.lineWidth = 2; for (const x of [24, 360]) { linia(x, 30, x, 236); for (let k = 0; k <= 10; k++) linia(x, 30 + k * 20.6, x + (x < 100 ? 1 : -1) * (k % 5 ? 8 : 16), 30 + k * 20.6); }
  t.needsUpdate = true; };
  if (quina) pintaRelleu(Array.from({ length: 14 }, (_, f) => ({ lluny: 1 - (f + 0.5) / 14, h: [0, 0] }))); else pinta();
  return { t, pinta, pintaRelleu };
}
