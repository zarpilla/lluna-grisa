/**
 * Les peces de la cisterna que eren caixes (1491), fetes amb three: la bomba de la mànega, la trapa, les vàlvules dels trams, l'aigua de la purga,
 * l'armari dels vestidors i la boca de l'acoblament de Nimbus. No es cuinen a Blender (com les llançadores): són aquí i prou.
 */
import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { T } from '../veus';
import { float, mix, mx_noise_float, normalWorld, normalize, positionLocal, positionWorld, smoothstep, time, transformNormalToView, vec3 } from 'three/tsl';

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

/** La trapa de la mànega, a la paret del fons de la sala de màquines (x = 0, mira a −x): un marc gruixut i una porta estanca amb el volant. */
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

/** Una vàlvula de la mànega, a la paret del fons (z0, mira a +z): el tub que puja, el cos, la tija i el volant. Torna el volant (gira sobre z). */
export function valvulaManega(scene: THREE.Scene, p: THREE.Vector3, encallada: boolean, alt: number): THREE.Mesh {
  const tub = mat('#4e4b44', 0.6, 0.5), cos = mat('#3a3d3f', 0.5, 0.6);
  const g = new THREE.Group(); scene.add(g); scene = g as unknown as THREE.Scene;      // (1595) el que no es mou, en un grup: l'acabat el substitueix
  posa(scene, cil(0.05, alt, 'y', 12), tub, V(p.x - 0.32, alt / 2, p.z + 0.07));
  posa(scene, new THREE.BoxGeometry(0.34, 0.1, 0.1), tub, V(p.x - 0.16, p.y - 0.12, p.z + 0.07));
  posa(scene, cil(0.09, 0.2, 'y', 14), cos, V(p.x, p.y - 0.12, p.z + 0.08)); posa(scene, cil(0.035, 0.16, 'z', 8), cos, V(p.x, p.y, p.z + 0.1));
  const roda = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 24), mat(encallada ? '#6e4a33' : '#a8321f', encallada ? 0.85 : 0.5, encallada ? 0.3 : 0.35));
  roda.position.set(p.x, p.y, p.z + 0.18); roda.castShadow = true; g.parent!.add(roda); roda.userData.cos = g;
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.26, 0.018), roda.material); r.rotation.z = a; roda.add(r); }
  roda.add(new THREE.Mesh(cil(0.035, 0.04, 'z', 10), roda.material));
  return roda;
}

/** L'aigua de la purga: tèrbola, que corre (ratlles i escuma que avancen cap a +x) i amb onades a sobre. Una capsa d'alt 1 (main.ts l'escala). */
export function aiguaPurga(llarg: number, ample: number): THREE.Mesh {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.4, metalness: 0 });      // (opaca: transparent, el passi de transparents la tornava pàl·lida i s'hi veia el tram de darrere com per un vidre)
  const p = positionWorld, corre = time.mul(2.4);
  const h = mx_noise_float(vec3(p.x.mul(1.6).sub(corre), p.y.mul(2.2), p.z.mul(2.2).add(time.mul(0.7))));
  const ratlla = mx_noise_float(vec3(p.x.mul(0.8).sub(corre.mul(1.3)), p.y.mul(9), p.z.mul(9)));
  // (al front, de cara a la càmera, l'onada que avança: més escuma; a sobre, menys)
  const front = smoothstep(0.5, 0.8, normalWorld.x.abs()), escuma = smoothstep(mix(float(0.55), float(0.4), front), 0.95, h.mul(0.5).add(ratlla.mul(0.7))).mul(0.65);
  m.colorNode = mix(mix(vec3(0.004, 0.008, 0.007), vec3(0.012, 0.016, 0.012), h.mul(0.5).add(0.5).clamp()), vec3(0.07, 0.072, 0.062), escuma);      // (molt fosca: a la mànega, la Vet porta llums forts a tocar i l'aigua es tornava gris clar, de vidre glaçat)
  const e = 0.05, h1 = mx_noise_float(vec3(p.x.add(e).mul(1.6).sub(corre), p.y.mul(2.2), p.z.mul(2.2).add(time.mul(0.7)))).sub(h), h2 = mx_noise_float(vec3(p.x.mul(1.6).sub(corre), p.y.mul(2.2), p.z.add(e).mul(2.2).add(time.mul(0.7)))).sub(h);
  m.normalNode = transformNormalToView(normalize(normalWorld.add(vec3(h1.mul(-6), 0, h2.mul(-6)).mul(smoothstep(0.7, 0.9, normalWorld.y)))));      // (només a sobre: als costats, les ratlles brillants semblaven vidre)
  m.roughnessNode = mix(float(0.35), float(0.95), front);      // (el llum que va amb la càmera feia una taca clara a tot el front)
  // (1558) que no sigui una caixa: la cara de dalt fa onades que corren cap endavant, i el front s'aixeca una mica al mig
  const dalt = smoothstep(0.3, 0.5, positionLocal.y), ona = mx_noise_float(vec3(positionLocal.x.mul(llarg * 0.9).sub(corre.mul(1.2)), 0, positionLocal.z.mul(ample * 2.5))).mul(0.09);
  m.positionNode = positionLocal.add(vec3(0, dalt.mul(ona.add(0.03)), 0));
  const o = new THREE.Mesh(new THREE.BoxGeometry(llarg, 1, ample, Math.max(8, Math.round(llarg * 6)), 1, 6), m); return o;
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

/** La boca de l'acoblament a Nimbus (per on surt la Vet de la mànega): la mànega que entra per la paret (x = 80), la brida i la tapa oberta. */
export function bocaAcoblament(scene: THREE.Scene, c: THREE.Vector3): THREE.Group {
  const g = new THREE.Group(); g.name = 'boca'; g.position.copy(c); scene.add(g);
  const blanc = mat('#b9bcbe', 0.5, 0.4), fosc = mat('#2b2d30', 0.55, 0.6), acer = mat('#8a9095', 0.3, 0.85), negre = new THREE.MeshBasicNodeMaterial({ color: '#070809' }), groc = mat('#b48e2f', 0.5, 0.2);
  // el tub i la brida (l'eix al llarg de x; c, al centre de la boca, arran de la paret)
  posa(g, cil(0.62, 0.9, 'x', 32), blanc, V(0.45, 0, 0));
  posa(g, cil(0.75, 0.1, 'x', 36), fosc, V(0.92, 0, 0)); cargols(g, V(0.98, 0, 0), 0.68, 'x', 16, acer);
  const forat = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), negre); forat.rotation.y = Math.PI / 2; forat.position.set(0.975, 0, 0); g.add(forat);
  // els peus i la placa
  for (const z of [-0.45, 0.45]) posa(g, new THREE.BoxGeometry(0.16, 0.22, 0.1), fosc, V(0.45, -0.66, z));
  posa(g, new THREE.BoxGeometry(1.4, 0.01, 1.9), groc, V(1.6, -0.745, 0));
  // la tapa, oberta cap a la paret de darrere (gira sobre una frontissa a z −0,75)
  const f = new THREE.Group(); f.position.set(1.0, 0, -0.78); f.rotation.y = 1.9; g.add(f);
  posa(f, cil(0.72, 0.12, 'x', 36), blanc, V(0.06, 0, 0.75)); posa(f, cil(0.5, 0.1, 'x', 32), fosc, V(0.16, 0, 0.75));
  const vol = posa(f, anell(0.26, 0.025, 'x'), acer, V(0.24, 0, 0.75)); for (const a of [0, Math.PI / 2]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.5, 0.02), acer); r.rotation.x = a; vol.add(r); }
  posa(g, cil(0.06, 0.4, 'y', 10), acer, V(1.0, 0, -0.78));
  return g;
}

/** La cabina de la 6, per al final (1492): el parabrisa partit en tres, el tauler amb rellotges i pantalles, les dues palanques, els dos seients.
 *  La Vet seu al de l'esquerra (`seient`, `mans`, `peus`: per a Bruna.animaBici); mira a −z, cap a la finestra (z ≈ 0). */
export function cabina6(scene: THREE.Scene, esfera: (nom: string) => THREE.Texture) {
  const g = new THREE.Group(); g.name = 'cabina6'; scene.add(g);
  const planxa = mat('#4a4d50', 0.6, 0.5), fosc = mat('#1d1f21', 0.6, 0.4), acer = mat('#80868b', 0.35, 0.85), tela = mat('#3b3530', 0.9, 0);
  // el marc del parabrisa: les vores i dos muntants
  posa(g, new THREE.BoxGeometry(3.6, 0.16, 0.12), planxa, V(202, 2.3, 0.08)); posa(g, new THREE.BoxGeometry(3.6, 0.1, 0.12), planxa, V(202, 0.52, 0.08));
  for (const x of [200.25, 201.15, 202.85, 203.75]) posa(g, new THREE.BoxGeometry(x === 200.25 || x === 203.75 ? 0.16 : 0.08, 1.8, 0.12), planxa, V(x, 1.4, 0.08));
  // el tauler: una peça inclinada sota la finestra, amb rellotges, pantalles verdes i llumets
  const tauler = new THREE.Group(); tauler.position.set(202, 0.95, 0.55); tauler.rotation.x = -0.75; g.add(tauler);
  posa(tauler, new RoundedBoxGeometry(3.5, 0.62, 0.12, 2, 0.04), planxa, V(0, 0, 0));
  posa(g, new THREE.BoxGeometry(3.5, 0.92, 0.5), fosc, V(202, 0.46, 0.35));
  const vidreVerd = new THREE.MeshStandardNodeMaterial({ color: '#0d1a14', emissive: '#4dff9a', emissiveIntensity: 0.35, roughness: 0.2 });
  const llumGroc = new THREE.MeshStandardNodeMaterial({ color: '#3a2a10', emissive: '#ffb347', emissiveIntensity: 1.2 }), llumVermell = new THREE.MeshStandardNodeMaterial({ color: '#3a1010', emissive: '#ff4a2a', emissiveIntensity: 1.2 });
  T.retols.cisterna.esferes.forEach((nom, i) => { const e = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshStandardNodeMaterial({ map: esfera(nom), roughness: 0.35 })); e.position.set(-1.25 + i * 0.26, 0.05, 0.065); tauler.add(e); posa(tauler, anell(0.105, 0.012, 'z'), acer, V(-1.25 + i * 0.26, 0.05, 0.065)); });
  const queda = new Set<THREE.Object3D>();      // el que fa llum es queda de three; la resta, amb l'acabat, és de Blender (models/peces_cisterna.py, cabina6)
  for (const x of [-0.35, 0.45]) { queda.add(posa(tauler, new THREE.PlaneGeometry(0.42, 0.26), vidreVerd, V(x, 0.04, 0.062))); posa(tauler, new THREE.BoxGeometry(0.46, 0.3, 0.01), fosc, V(x, 0.04, 0.058)); }
  for (let i = 0; i < 8; i++) queda.add(posa(tauler, new THREE.BoxGeometry(0.035, 0.025, 0.02), i % 3 ? llumGroc : llumVermell, V(0.95 + (i % 4) * 0.09, -0.12 + Math.floor(i / 4) * 0.09, 0.065)));
  for (let i = 0; i < 6; i++) { const t = posa(tauler, cil(0.012, 0.06, 'z', 6), acer, V(-1.3 + i * 0.12, -0.2, 0.08)); t.rotation.x = 0.3; }
  // les palanques (una per seient) i la consola del mig, amb el gas
  const seients = [201.25, 202.75], mans: THREE.Vector3[][] = [];
  for (const x of seients) {
    posa(g, cil(0.03, 0.45, 'y', 8), fosc, V(x, 0.62, 0.92)); posa(g, new THREE.BoxGeometry(0.42, 0.05, 0.05), fosc, V(x, 0.86, 0.92));
    for (const s of [-1, 1]) posa(g, cil(0.025, 0.13, 'y', 8), tela, V(x + s * 0.2, 0.92, 0.92));
    mans.push([V(x + 0.2, 0.93, 0.92), V(x - 0.2, 0.93, 0.92)]);
    // el seient: base, respatller i reposacaps
    posa(g, cil(0.06, 0.35, 'y', 10), acer, V(x, 0.18, 1.55));
    posa(g, new RoundedBoxGeometry(0.55, 0.12, 0.55, 2, 0.04), tela, V(x, 0.42, 1.5));
    const r = posa(g, new RoundedBoxGeometry(0.55, 0.75, 0.12, 2, 0.04), tela, V(x, 0.85, 1.83)); r.rotation.x = 0.18;
    posa(g, new RoundedBoxGeometry(0.3, 0.2, 0.1, 2, 0.03), tela, V(x, 1.34, 1.92));
    posa(g, new THREE.BoxGeometry(0.4, 0.04, 0.22), fosc, V(x, 0.12, 0.8));      // el reposapeus
  }
  posa(g, new RoundedBoxGeometry(0.4, 0.6, 0.7, 2, 0.05), planxa, V(202, 0.3, 1.25));
  const gas = posa(g, new THREE.BoxGeometry(0.04, 0.22, 0.04), fosc, V(201.95, 0.7, 1.2)); gas.rotation.x = -0.4; posa(g, new THREE.SphereGeometry(0.035, 10, 8), llumVermell, V(201.95, 0.8, 1.16));
  // el llum del parabrisa (el que es veu a fora il·lumina la cabina) i el dels llumets
  const fora = new THREE.PointLight(0xd8e0e6, 3, 5, 1.5); fora.position.set(202, 1.6, 0.4); g.add(fora);
  const verd = new THREE.PointLight(0x7dffb0, 0.6, 2, 1.6); verd.position.set(202, 1.05, 0.7); g.add(verd);
  const gris: THREE.Object3D[] = []; g.traverse((o) => { if ((o as THREE.Mesh).isMesh && !queda.has(o)) gris.push(o); });
  return { grup: g, gris, seient: V(seients[0], 0.6, 1.45), mans: mans[0] as [THREE.Vector3, THREE.Vector3], peus: [V(seients[0] + 0.1, 0.14, 0.82), V(seients[0] - 0.1, 0.14, 0.82)] as [THREE.Vector3, THREE.Vector3], fora };
}
