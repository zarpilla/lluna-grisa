/**
 * La part 2, la cisterna (_esbossos/lluna-grisa/guio-cisterna.md), en caixes grises: la Cantimplora per dins, el túnel d'acoblament i el dipòsit Nimbus.
 * Tot és a terra (y = 0) i en fila al llarg de x; z va de la paret del fons (0) a la de la càmera (FONS). Aquí hi ha el que no canvia, i les peces que el joc mou.
 *   Cantimplora: cabina (-44..-32), passadís (-32..-26), bodega (-26..-10), màquines (-10..0)
 *   El túnel d'acoblament: 40..80, rodó, amb la unió a 60 (tunel.ts)
 *   Nimbus: el moll (80..90, fins a z 16 i més alt: moll.ts), vestidors (90..102), passadís (102..112, més estret i més baix), magatzem (112..122), comptadors (122..134), hangar (134..171, més fondo i més alt)
 */
import * as THREE from 'three/webgpu';
import { Caixes, type Solta } from '../caixes';
import type { AcabatSales } from '../presa/acabat';
import { PLANTA, llancadora } from '../llancadora';
import { vesteix } from '../portes';
import { T } from '../veus';
import { banc, caixaEines, carroRecanvis, cistell, contenidors, granota, prestatge, rentadora } from './mobles';
import { armari as feArmari, bomba, cabina6, trapa as feTrapa } from './peces';
import { agullaEsfera, esferaTex } from '../terminal/sales';
import { ombra, peca, placa } from '../presa/sales';
import { pintaLluna } from '../lluna';
import { finestraGent } from '../finestra';
import { quadreTorns } from '../quadre-torns';
import { feTunel } from './tunel';
import { MOLL, PAS, feMoll } from './moll';
import { feProa } from './proa';
import { tempsJoc } from '../temps';
import { fitxer } from '../../fitxers';
import { interfon } from '../interfon';

export const FONS = 6.2, HANGAR = 18;
/** (2026-12-26) L'hangar de Nimbus: 37 × 18 m i 9 d'alt. La 1 i la 2, de biaix i encarades a la porta (a l'est, amb el carril lliure al davant); la 6, arraconada
 *  al fons. El centre, el número i el gir. models/cisterna.py té les mateixes mides. */
export const HANGAR_X = 171, HANGAR_ALT = 9;
export const NAUS: [number, number, string, number][] = [[144.5, 5.5, '1', Math.PI - 0.7], [155, 5.5, '2', Math.PI - 0.7], [165.5, 3.4, '6', 0]];
/** Les portes de fora de Nimbus, al passadís (x del centre). */
export const RESCLOSES = { vestidors: 103.25, magatzem: 110.6 };
/** On és l'interfon de la porta del passadís. */
export const INTERFON_Z = 4.68;
/** El cargol del comptador de la mànega (comptadors): on és, i on ha d'arribar la mà. */
export const CARGOL = { x: 131.5, y: 1.3, z: 0.15 };
/** El botó de l'interfon del control de l'hangar, sota la seva finestra. */
export const CONTROL = { x: 166.5, y: 1.335, z: 0.14 };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// la Cantimplora és de la Confraria: verds i fusta; Nimbus, de la Kessel: grisos freds i blanc
const VERD = '#7d8a78', VERD_T = '#5f6a5c', SOSTRE_V = '#8f9a88', FUSTA = '#9a8463', GRIS = '#a4a8ac', GRIS_T = '#7c8085', BLANC = '#c9ccce', FERRO = '#5b626a', TOCA = '#c8452e';

export type SalesCisterna = ReturnType<typeof feSales>;
export function feSales(scene: THREE.Scene, b: Caixes) {
  const cx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, solid = true) => { if (x1 > x0 && y1 > y0 && z1 > z0) b.posa((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, { solid }); };
  const solta = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, solid = true): Solta => b.solta((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, { solid });
  const G = 0.3;
  /** Una sala: terra, sostre i les dues parets llargues (la del fons i la de la càmera). Les dels extrems, a part, amb el pas. */
  const sala = (x0: number, x1: number, alt: number, mur: string, terra: string, sostre: string, fons = FONS) => {
    cx(x0, x1, -G, 0, 0, fons, terra); cx(x0, x1, alt, alt + G, 0, fons, sostre); cx(x0, x1, 0, alt, -G, 0, mur); cx(x0, x1, 0, alt, fons, fons + G, mur);
  };
  /** Una paret de través (a x), amb un pas de z0 a z1 i fins a h d'alt (o tancada del tot). */
  const trav = (x: number, alt: number, mur: string, pas?: [number, number, number], fons = FONS) => {
    if (!pas) return cx(x - G / 2, x + G / 2, 0, alt, 0, fons, mur);
    cx(x - G / 2, x + G / 2, 0, alt, 0, pas[0], mur); cx(x - G / 2, x + G / 2, 0, alt, pas[1], fons, mur); cx(x - G / 2, x + G / 2, pas[2], alt, pas[0], pas[1], mur);
  };
  const ALT = 3.2;

  // ================= La Cantimplora =================
  sala(-44, -32, ALT, VERD, VERD_T, SOSTRE_V); sala(-26, 0, ALT, VERD, VERD_T, SOSTRE_V);
  // el passadís: estret. El que es veu del passadís, la bodega i la sala de la bomba (les parets corbades, les costelles i els tubs) és de models/buc.py
  cx(-32, -26, -G, 0, 2, 4, VERD_T); cx(-32, -26, 2.4, 2.4 + G, 2, 4, SOSTRE_V); cx(-32, -26, 0, 2.4, 1.7, 2, VERD); cx(-32, -26, 0, 2.4, 4, 4.3, VERD);
  trav(-44, ALT, VERD); trav(0, ALT, VERD); trav(-32, ALT, VERD, [2, 4, 2.3]); trav(-26, ALT, VERD, [2, 4, 2.3]); trav(-10, ALT, VERD, [2.4, 4.6, 2.4]);
  // la cabina, a la proa: ovalada, amb la consola en ferradura (proa.ts). Aquestes caixes en són el terra, el sostre i les parets que topen
  const proa = feProa(scene, b, peca, TOCA), { filtre, agullaSoroll, llumRadio, pantalla } = proa;
  // la bodega: setze contenidors, dues fileres de vuit
  for (let i = 0; i < 8; i++) for (const z of [0.35, 1.95]) cx(-24.6 + i * 1.85, -23.1 + i * 1.85, 0, 2.1, z, z + 1.3, i % 2 ? '#7a8590' : '#86929c');
  const contenidorsGris = contenidors(scene, Array.from({ length: 8 }, (_, i) => -24.6 + i * 1.85), 1.5, 2.1, 3.25, 0.35);      // (1557) costelles, barres, cantoners i plaques
  // la sala de màquines: la bomba, el manòmetre i la trapa del túnel
  // (la bomba de debò és de Blender, models/peces_cisterna.py, 1595: la de three, peces.ts, només es veu amb les caixes grises; aquí, el cos que topa)
  const bombaGris = bomba(scene); for (const [x0, x1, z1] of [[-7.5, -6.35, 1.6], [-6.35, -5.6, 1.25], [-5.6, -3.1, 1.6]]) solta(x0, x1, 0, 1.3, 0.2, z1, FERRO).mesh.visible = false;      // (1885: entre el motor i el reductor s'hi pot acostar, per arribar a l'acoblament)
  // on són les tres peces que es treuen (el centre, com a peces_cisterna.py POS): l'acoblament entre el motor i el reductor, el rodet al rotor, el cartutx del filtre
  const PECES_BOMBA = { acoblament: V(-5.97, 0.52, 0.75), rodet: V(-4.996, 1.104, 1.15), filtre: V(-3.75, 0.845, 1.15) };
  const GEO_BOMBA = { acoblament: new THREE.CylinderGeometry(0.08, 0.08, 0.23, 16).rotateZ(Math.PI / 2), rodet: new THREE.TorusGeometry(0.07, 0.03, 8, 18), filtre: new THREE.CylinderGeometry(0.125, 0.125, 0.27, 20) };
  const peces = Object.fromEntries(Object.entries(PECES_BOMBA).map(([k, p]) => [k, peca(scene, GEO_BOMBA[k as keyof typeof GEO_BOMBA], TOCA, p.clone())])) as unknown as Record<keyof typeof PECES_BOMBA, THREE.Mesh>;
  // l'altre rodet, el que es queda (1490), del color de la bomba perquè no sembli que també es toca
  const rodet2 = peca(scene, new THREE.TorusGeometry(0.07, 0.03, 8, 18), '#7b8288', V(-5.304, 0.736, 1.15));
  cx(-2.4, -1.6, 1.4, 2.2, 0, 0.12, '#e6dfcd', false);
  const agullaBomba = peca(scene, new THREE.BoxGeometry(0.025, 0.32, 0.01), '#23211e', V(-2, 1.5, 0.16)); agullaBomba.geometry.translate(0, 0.16, 0);
  const trapa = feTrapa(scene, V(-0.15, 0, 3.2));
  // el fons és rodó (models/buc.py): als cantons, el que topa segueix la corba, sense veure's
  for (const [x, z0, z1] of [[-0.6, 0, 0.35], [-0.4, 0.35, 0.8], [-0.4, 5.4, 5.85], [-0.6, 5.85, 6.2]]) solta(x, 0, 0, 3, z0, z1, VERD).mesh.visible = false;

  // ================= El túnel d'acoblament (tunel.ts) =================
  const tunel = feTunel(scene, b, peca, TOCA);

  // ================= Nimbus =================
  sala(MOLL.x0, MOLL.x1, MOLL.h, GRIS, GRIS_T, BLANC, MOLL.z1); sala(90, 134, ALT, GRIS, GRIS_T, BLANC); sala(134, HANGAR_X, HANGAR_ALT, GRIS, GRIS_T, BLANC, HANGAR);
  feMoll(scene, b, GRIS, FERRO); trav(HANGAR_X, HANGAR_ALT, GRIS, undefined, HANGAR);
  trav(90, MOLL.h, GRIS, [2.2, 4.2, 2.4], MOLL.z1); trav(102, ALT, GRIS, [2.2, 4.2, 2.4]); trav(112, ALT, GRIS, [2.2, 4.2, 2.4]); trav(122, ALT, GRIS, [2.2, 4.2, 2.4]);
  trav(134, ALT, GRIS, [2.2, 4.2, 2.4]); cx(134 - G / 2, 134 + G / 2, 0, HANGAR_ALT, FONS, HANGAR, GRIS); cx(134 - G / 2, 134 + G / 2, ALT, HANGAR_ALT, 0, FONS, GRIS);
  // (2133) el passadís: les dues parets s'acosten i el sostre baixa
  cx(102.15, 111.85, 0, ALT, 0, PAS.z0, GRIS); cx(102.15, 111.85, 0, ALT, PAS.z1, FONS, GRIS); cx(102.15, 111.85, PAS.h, ALT, PAS.z0, PAS.z1, BLANC);
  // la porta del passadís, amb l'interfon
  const porta1 = solta(106.85, 107.15, 0, 2.4, 2.2, 4.2, FERRO); cx(106.85, 107.15, 0, ALT, 0, 2.2, GRIS); cx(106.85, 107.15, 0, ALT, 4.2, FONS, GRIS); cx(106.85, 107.15, 2.4, ALT, 2.2, 4.2, GRIS);
  interfon(scene, V(106.848, 1.36, INTERFON_Z), -Math.PI / 2, 1.2);      // (1952)
  const esfera = (x: number, y: number, z: number, r: number, nom: string, agulla = true) => {
    const e = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardNodeMaterial({ map: esferaTex(nom), roughness: 0.35 })); e.position.set(x, y, z); scene.add(e);
    const b = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.025, 8, 40), new THREE.MeshStandardNodeMaterial({ color: '#7d7466', roughness: 0.35, metalness: 0.8 })); b.position.set(x, y, z + 0.005); scene.add(b);
if (agulla) agullaEsfera(scene, V(x, y, z + 0.01), r).rotation.z = -0.4 - Math.random() * 1.5;
  };
  // l'acoblament: els comptadors (la porta, la finestreta i el comptador de visites, a tunel.ts)
  for (let i = 0; i < 6; i++) cx(83.05 + i * 1.1, 83.85 + i * 1.1, 0.9, 1.7, 0.02, 0.2, '#e6dfcd', false);
  for (let i = 0; i < 6; i++) esfera(83.45 + i * 1.1, 1.3, 0.205, 0.33, T.retols.cisterna.comptadors[i]);
  // els vestidors: les granotes penjades, la bugaderia, el cistell de les brutes, el banc amb la caixa d'eines i l'armari
  const granotes = Array.from({ length: 12 }, (_, i) => granota(scene, V(90.75 + i * 0.4, 1.78, 0.35), i % 3 ? '#8d9297' : '#9aa0a5')); granotes.forEach((g) => (g.rotation.y = 0.65));      // (1561) les granotes, de debò
  cx(90.4, 95.6, 1.8, 1.86, 0.1, 0.6, FERRO);
  cx(96.4, 97.8, 0, 1.28, 0.1, 1.3, BLANC); const rentadoraGris = rentadora(scene, 97.1, 1.3);
  const cistellGris = cistell(scene, V(98.95, 0, 0.7)); solta(98.5, 99.4, 0, 0.7, 0.3, 1.1, BLANC).mesh.visible = false;
  const bancGris = banc(scene, 92.5, 94.4, 4.7, 5.2, 0.45); solta(92.5, 94.4, 0, 0.45, 4.66, 5.24, FUSTA).mesh.visible = false; const caixa = caixaEines(scene, V(93.4, 0.6, 4.95), TOCA);
  const armari = feArmari(scene, 100.2, 101.8, 0.1, 1.15, 2.3);
  // el magatzem: prestatges, la vàlvula vella, el banc de l'adaptador
  const prestatges: THREE.Object3D[] = [];
  for (const x of [113, 116.5]) { prestatges.push(prestatge(scene, x, x + 2.6, 0.1, 0.75, 2.6)); solta(x, x + 2.6, 0, 2.6, 0.1, 0.7, FERRO).mesh.visible = false; for (const y of [0.6, 1.3, 2]) cx(x, x + 2.6, y, y + 0.05, 0.1, 0.75, '#6c7278', false); }      // (1561) oberts: s'hi veuen les existències i la vàlvula vella
  const vella = peca(scene, new THREE.CylinderGeometry(0.09, 0.09, 0.3, 12), '#b6893c', V(114.2, 1.36, 0.45)); vella.rotation.z = Math.PI / 2;
  { const v = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 18), vella.material); v.rotation.y = Math.PI / 2; v.position.x = 0.17; vella.add(v); }
  vesteix('petites', [{ nom: 'vella', pare: vella, grisos: [vella] }], 'petites');      // (models/petites.py, 1634: dreta, damunt del prestatge)
  // el que hi ha als prestatges: caixes de recanvis, bidons, rotllos de junta (1491)
  { let r = 7; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (const x0 of [113, 116.5]) for (const y of [0.05, 0.65, 1.35, 2.05]) { let x = x0 + 0.1; while (x < x0 + 2.4) {
      const k = rnd(), w = 0.25 + rnd() * 0.35; if (x0 === 113 && y === 1.35 && x > 113.9 && x < 114.6) { x += 0.15; continue; }
      if (k < 0.5) { const b = peca(scene, new THREE.BoxGeometry(Math.min(w, x0 + 2.52 - x), 0.2 + rnd() * 0.25, 0.35 + rnd() * 0.2), ['#8a7a5c', '#6f6a5e', '#9a8a68'][Math.floor(rnd() * 3)], V(x + Math.min(w, x0 + 2.52 - x) / 2, y + 0.12, 0.42)); b.position.y += 0.05; prestatges.push(b); }
      else if (k < 0.8) { const h = 0.35 + rnd() * 0.2; prestatges.push(peca(scene, new THREE.CylinderGeometry(0.14, 0.14, h, 14), ['#5e6a70', '#7a3a2a', '#4f5a4a'][Math.floor(rnd() * 3)], V(x + 0.15, y + h / 2, 0.42))); }
      else { const t = peca(scene, new THREE.TorusGeometry(0.12, 0.04, 8, 16), '#2a2a2a', V(x + 0.15, y + 0.04, 0.42)); t.rotation.x = Math.PI / 2; prestatges.push(t); }
      x += w + 0.08; } } }
  cx(119.4, 121.6, 0, 0.9, 0.2, 1.2, FUSTA);
  // (2013) les dues etiquetes: la de la 6, davant dels borns; la de la vella, al costat d'on la deixa
  placa(scene, T.retols.cisterna.etiqueta6, V(120.0, 0.965, 0.47), 0.4, 0.3, { rx: -1.2, fons: '#2a2c2e', tinta: '#e8e2c0' }); placa(scene, T.retols.cisterna.etiqueta4, V(121.16, 0.965, 0.42), 0.36, 0.27, { rx: -1.2, fons: '#8a6a1e', tinta: '#0e0d0b' });
  const cables = [120.0, 120.5, 121.0].map((x) => placa(scene, '·', V(x, 0.985, 1.09), 0.36, 0.15, { rx: -0.8, fons: '#2a2c2e', tinta: '#e8e2c0' }));      // (1757) cadascuna, al faristol del seu born (models/peces_cisterna.py, banc_adaptador)
  const llumAdaptador = peca(scene, new THREE.SphereGeometry(0.07, 12, 8), '#3a2a20', V(121.35, 0.99, 0.8)); llumAdaptador.scale.setScalar(0.65);
  // comptadors: el quadre de torns, el panell de la purga (vàlvules A i B), el comptador gran i el vidre del cap de torn
  cx(123, 126, 1.0, 2.4, 0.02, 0.12, '#e6dfcd', false); const torns = quadreTorns(['blava', 'blava', null], V(124.5, 1.7, 0.13)); scene.add(torns);
  cx(127.4, 130.6, 0.5, 2.2, 0.02, 0.3, FERRO);
  // (2026-12-24) la purga ja no s'hi desvia: perd per fora, i l'aigua de la 6 ve del gel (nimbus/main.ts)
  const agullaGran = agullaEsfera(scene, V(132, 1.6, 0.325), 0.48); { const caixa = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.17, 40).rotateX(Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#7d7466', roughness: 0.45, metalness: 0.6 })); caixa.position.set(132, 1.6, 0.22); scene.add(caixa); }      // (2152: amb la caixa més enfora, els tubs hi entren per darrere)
  cx(131.4, 132.6, 1.2, 2.2, 0.02, 0.14, '#e6dfcd', false); esfera(132, 1.6, 0.31, 0.48, '', false);      // sense nom: l'acció ja diu què és
  // (2026-12-31) el cargol que en regula la marxa: la Vet el pot afluixar perquè compti menys
  const cargol = new THREE.Group(), llauto = new THREE.MeshStandardNodeMaterial({ color: '#b08d4a', roughness: 0.35, metalness: 0.8 }); cargol.position.set(CARGOL.x, CARGOL.y, CARGOL.z); scene.add(cargol);
  { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.03, 20).rotateX(Math.PI / 2), llauto), osca = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.011, 0.004), new THREE.MeshStandardNodeMaterial({ color: '#1c1a17', roughness: 0.9 })); osca.position.z = 0.0145; cap.castShadow = true; cargol.add(cap, osca); }
  finestraGent(scene, V(133.25, 1.35, 0.02), 1.05, 1.4, { peus: -1.35, marc: 'marcCap', home: 'a', alt: 1.06, terra: 0, recorregut: 0.16 });
  // l'hangar: les dues que volen, la 6 al racó i la cabina de control (una finestra amb llum, amunt, al fons)
  // les llançadores (models/llancadora.py, amb src/gris/llancadora.ts; 1625): aquí només en queda el cos invisible que topa
  NAUS.forEach(([x, z, n, gir]) => { const l = llancadora(n); l.position.set(x, 0, z); l.rotation.y = gir; scene.add(l); b.prisma(PLANTA, x, 0, z, 3.4, gir); });
  cossosNimbus(solta, b);
  const carroGris = carroRecanvis(scene, 161.1, 162, 5.8, 6.8, 0.9); solta(160.8, 162.1, 0, 0.95, 5.8, 6.9, FERRO).mesh.visible = false;      // (1561) el cub gris era això
  const diposit6 = peca(scene, new THREE.CylinderGeometry(0.052, 0.052, 1, 20), '#3f93aa', V(168.2, 0.5, 5.2)); cx(168.1, 168.3, 0, 2.0, 5.1, 5.14, '#2a2c2e', false);
  finestraGent(scene, V(166.5, 4.6, 0.03), 3.6, 1.1, { peus: -1.15, marc: 'marcCtl', home: 'b', alt: 1.06, llum: 1.2 });
  interfon(scene, V(CONTROL.x, 1.42, 0.02), 0, 2.4);      // per trucar al control: a la paret, i el tub puja fins a la finestra
  cx(164.5, 168.5, 0, 0.9, 0.02, 0.35, FERRO);      // (1720) l'armari de les mànegues: a l'acabat, armari_manegues() de models/cisterna.py
  const portaHangar = solta(HANGAR_X - 0.3, HANGAR_X, 0.2, 7, 5.55, 17.45, '#8f9396', false);
  const vidre6 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.86, 20, 1, true), new THREE.MeshStandardNodeMaterial({ color: '#cfe2e6', transparent: true, opacity: 0.18, roughness: 0.1, depthWrite: false })); vidre6.position.set(168.2, 1.03, 5.2); scene.add(vidre6);
  vesteix('porta', [{ nom: 'porta', pare: porta1.mesh, grisos: [porta1.mesh] }, { nom: 'marc', pare: scene, pos: V(107, 1.2, 3.2), grisos: [] }]);
  vesteix('hangar', [{ nom: 'portaH', pare: portaHangar.mesh, pos: V(-0.13, -3.6, 0), escala: 1.4, grisos: [portaHangar.mesh] }, { nom: 'nivell', pare: scene, pos: V(168.2, 0, 5.2), grisos: [] }]);
  const la6 = { centre: V(165.5, 0, 3.4), valvula: V(162.3, 1.17, 3.4)      /* (1896) a la boca del morro; abans, enganxada al buc, mig metre més amunt */, diposit: V(168.1, 1.1, 5.3) };

  // les dues rescloses, a la paret del fons del passadís (2026-12-24): la dels vestidors, abans de l'interfon, i la del magatzem. Només el model: la paret ja topa
  for (const [x, t] of [[RESCLOSES.vestidors, T.retols.cisterna.resclosaV], [RESCLOSES.magatzem, T.retols.cisterna.resclosaM]] as const) {
    const g = new THREE.Group(); g.position.set(x, 1.2, PAS.z0 + 0.02); g.rotation.y = -Math.PI / 2; g.scale.z = 0.8; scene.add(g); const f = peca(g, new THREE.BoxGeometry(0.1, 2.4, 2), FERRO, V(0, 0, 0));
    vesteix('porta', [{ nom: 'porta', pare: g, grisos: [f] }, { nom: 'marc', pare: g, grisos: [] }]); placa(scene, t, V(x, 2.53, PAS.z0 + 0.14), 1.2, 0.15, { fons: '#c9a43a', tinta: '#23211e' });
  }
  // l'etiqueta del prestatge on hi havia la vàlvula
  placa(scene, T.retols.cisterna.retirada, V(114.25, 1.5, 0.77), 0.5, 0.17, { fons: '#e8c94a', tinta: '#23211e' });

  // una ombra que passa a contrallum pel fons del passadís, de tant en tant
  const passa = ombra(scene, false, false, 'b'); passa.scale.setScalar(1.06); passa.position.set(110.5, 1.06, 0.5); passa.visible = false;

  // ---- La cabina de la 6, per al final: la caixa que l'embolcalla, i davant del parabrisa i dels costats, el que es veu a fora ----
  sala(200, 204, 2.4, '#55585b', '#3e4042', '#55585b', 3); trav(200, 2.4, '#55585b', undefined, 3); trav(204, 2.4, '#55585b', undefined, 3);
  const vista6 = vistaFinal(scene), cabina = cabina6(scene);

  b.fes();
  return { proa, llumRadio, filtre, agullaSoroll, pantalla, peces, agullaBomba, trapa, tunel, porta1, caixa, armari, vella, cables, llumAdaptador,
    quadreTorns: torns, agullaGran, cargol, diposit6, portaHangar, la6, passa, vista6, cabina, PECES_BOMBA,
    /** (1595) el que l'acabat de Blender substitueix: només amb les caixes grises */
    grisos: [bombaGris, ...cabina.gris, rodet2, trapa, contenidorsGris, ...granotes, rentadoraGris, cistellGris, bancGris,
      ...armari.grup.children.filter((o) => o !== armari.porta), ...prestatges, carroGris] };
}

/** (1696) El que es veu i no tenia cos: el taulell de la finestreta, les granotes, la rentadora, l'armari, la purga, els muntants de
 *  l'hangar i les puntes de la bomba. */
function cossosNimbus(solta: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => Solta, b: Caixes): void {
  for (const [x0, x1, h, z0, z1] of [[90.4, 95.7, 1.9, 0, 0.6], [96.1, 98.1, 1.6, 0, 1.4], [100, 101.95, 2.3, 0, 1.2], [127.2, 130.8, 2.2, 0, 0.6],
    [131.85, 132.15, 1.1, 0, 0.3], [131.85, 132.15, 0.45, 0, 0.75], [126.1, 129.7, 0.85, 4.1, 5], [122.15, 133.85, 0.9, 5.65, 6.2],      // (2134: les canonades)
    [-3.2, -0.1, 1.2, 0.1, 1.02], [-3.7, -3, 0.6, 0.3, 1.5],
    [139.35, 139.9, 3, 0, 0.5], [144.45, 145.05, 3, 0, 0.5], [149.65, 150.15, 3, 0, 0.5], [155, 155.5, 3, 0, 0.5], [160, 160.55, 3, 0, 0.5]]) solta(x0, x1, 0, h, z0, z1, FERRO).mesh.visible = false;
  solta(80.6, 82.3, 0, 1, 0, 0.42, FERRO).mesh.visible = false;      // (el taulell de la finestreta)
}

/** Què es veu des de la cabina de la 6 al final: l'hangar, el raig, la vall negada de la part 1 i la vall que queda enrere, camí de Cabal.
 *  Són captures del joc mateix (1492: public/cisterna/vista-*.webp; les de fora, de la vall negada des de dalt), i s'hi apropen a poc a poc, com qui vola. */
export type Pla = 'hangar' | 'raig' | 'vall' | 'cabal';
function vistaFinal(scene: THREE.Scene) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  // una tira corbada davant del parabrisa (1967), i a cada finestra del costat, un tros de la punta esquerra de la imatge: no hi ha cap número ni cap nau que s'hi repeteixi
  const cami: [number, number][] = [[-1.7, 0.9], [-1.7, 0.45], [-1.62, 0.2], [-1.4, 0.05], [1.4, 0.05], [1.62, 0.2], [1.7, 0.45], [1.7, 0.9]], pos: number[] = [], uvs: number[] = [], cares: number[] = [];
  const tira = (punts: [number, number, number][]) => punts.forEach(([x, z, u], i) => {
    const k = pos.length / 3; for (const y of [0, 1]) { pos.push(202 + x, 0.43 + 1.95 * y, z); uvs.push(u, 0.82 * y); } if (i) cares.push(k - 2, k, k - 1, k, k + 1, k - 1);
  });
  const llargs = cami.map((_, i) => cami.slice(1, i + 1).reduce((q, c, n) => q + Math.hypot(c[0] - cami[n][0], c[1] - cami[n][1]), 0));
  tira(cami.map(([x, z], i) => [x, z, llargs[i] / llargs[llargs.length - 1]])); tira([[-1.7, 3, 0], [-1.7, 1.2, 0.3]]); tira([[1.7, 1.2, 0], [1.7, 3, 0.3]]);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(cares); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicNodeMaterial({ map: t })); scene.add(m);
  const imatges = Object.fromEntries((['hangar', 'raig', 'vall', 'cabal'] as Pla[]).map((k) => { const i = new Image(); i.src = fitxer(`cisterna/vista-${k}.webp`); return [k, i]; })) as Record<Pla, HTMLImageElement>;
  // cap on es mou cada pla (de quin zoom a quin, i cap on llisca): l'hangar, quiet; el raig s'apropa; la vall passa per sota; Cabal s'allunya
  const MOU: Record<Pla, [number, number, number, number]> = { hangar: [1.02, 1.05, 0, 0], raig: [1.0, 1.12, 0.05, 0], vall: [1.06, 1.16, -0.08, 0.06], cabal: [1.12, 1.0, 0, -0.04] };
  let ara: Pla = 'hangar', t0 = 0;
  const dibuixa = (k: number) => {
    const im = imatges[ara]; if (!im.complete || !im.naturalWidth) return;
    const [z0, z1, dx, dy] = MOU[ara], z = z0 + (z1 - z0) * k, w = 1024 * z, h = 512 * z;
    g.filter = 'contrast(1.18) saturate(1.1)'; g.drawImage(im, (1024 - w) / 2 + dx * 1024 * k, (512 - h) / 2 + dy * 512 * k, w, h); g.filter = 'none';
    // el vidre: una mica de reflex de la cabina, fosc a baix
    const r = g.createLinearGradient(0, 0, 0, 512); r.addColorStop(0, 'rgba(255,255,255,0.05)'); r.addColorStop(0.6, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(10,12,14,0.35)'); g.fillStyle = r; g.fillRect(0, 0, 1024, 512);
    t.needsUpdate = true;
  };
  /** Canvia de pla (comença quiet). */
  const pinta = (pla: Pla) => { ara = pla; t0 = tempsJoc(); dibuixa(0); };
  /** Cada fotograma: el pla avança (en 14 s fa tot el recorregut). */
  const pas = () => dibuixa(Math.min(1, (tempsJoc() - t0) / 14000));
  pinta('hangar'); return { m, pinta, pas };
}

/** (1595) L'acabat de les peces de la Cantimplora (models/peces_cisterna.py): la bomba, la ràdio i les butaques, fixes; i les que es mouen,
 *  penjades de la seva peça de three. Després d'`art.inicia`. */
export async function acabatPeces(art: AcabatSales, s: SalesCisterna): Promise<void> {
  await s.proa.carrega();
  s.tunel.repos();
  await art.pecesCuites('peces', { ...s.tunel.peces, acoblament: s.peces.acoblament, rodet: s.peces.rodet, filtre: s.peces.filtre, filtre0: s.filtre[0], filtre1: s.filtre[1], filtre2: s.filtre[2], agulla: s.agullaSoroll, agullaBomba: s.agullaBomba,
    armariPorta: s.armari.porta, caixaEines: s.caixa });
  await art.pecesCuites('cabina6', {});      // la cabina de la 6 (models/cabina6.py)
  art.nomesGris(...s.grisos);
}
