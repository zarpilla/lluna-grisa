/**
 * La part 2, la cisterna (_esbossos/lluna-grisa/guio-cisterna.md), en caixes grises: la Cantimplora per dins, la mànega i el dipòsit Nimbus.
 * Tot és a terra (y = 0) i en fila al llarg de x; z va de la paret del fons (0) a la de la càmera (FONS). Aquí hi ha el que no canvia, i les peces que el joc mou.
 *   Cantimplora: cabina (-44..-32), passadís (-32..-26), bodega (-26..-10), màquines (-10..0)
 *   La mànega: 10..70, baixa i estreta, en cinc trams de 12 m
 *   Nimbus: acoblament (80..90), vestidors (90..102), passadís (102..112), magatzem (112..122), comptadors (122..134), hangar (134..171, més fondo i més alt)
 */
import * as THREE from 'three/webgpu';
import { Caixes, type Solta } from '../caixes';
import type { AcabatSales } from '../presa/acabat';
import { PLANTA, llancadora } from '../llancadora';
import { vesteix } from '../portes';
import { banc, cabinaVet, caixaEines, carroRecanvis, cistell, contenidors, granota, prestatge, rentadora } from './mobles';
import { aiguaPurga, armari as feArmari, bocaAcoblament, bomba, cabina6, trapa as feTrapa, valvulaManega } from './peces';
import { esferaTex } from '../terminal/sales';
import { ombra, ombraFinestra, peca, placa } from '../presa/sales';
import { tempsJoc } from '../temps';

export const FONS = 6.2, HANGAR = 18;
/** (2026-12-26) L'hangar de Nimbus: 37 × 18 m i 9 d'alt. La 1 i la 2, de biaix i encarades a la porta (a l'est, amb el carril lliure al davant); la 6, arraconada
 *  al fons. El centre, el número i el gir. models/cisterna.py té les mateixes mides. */
export const HANGAR_X = 171, HANGAR_ALT = 9;
export const NAUS: [number, number, string, number][] = [[144.5, 5.5, '1', Math.PI - 0.7], [155, 5.5, '2', Math.PI - 0.7], [165.5, 3.4, '6', 0]];
/** La mànega: d'on a on, els trams i les cambres de vàlvula (entre tram i tram). */
export const MANEGA = { x0: 10, x1: 70, tram: 12, z0: 2.2, z1: 3.8, alt: 2.05 } as const;
export const TRAMS = 5;
/** On entra la Vet a la mànega (i on torna si la purga del tram 1 l'agafa): prou endins perquè la càmera, darrere seu, en quedi a 1,5 m (1484).
 *  Una paret invisible, a x0 + 1,4, no la deixa tornar enrere fins a la trapa; l'aigua del tram 1 comença a ENTRADA + 0,5. */
export const ENTRADA = MANEGA.x0 + 2.0;
/** Les portes de fora de Nimbus, al passadís (x del centre). */
export const RESCLOSES = { vestidors: 103.25, magatzem: 110.6 };
/** Les vàlvules que no es mouen (la 1 i la 3): aquests trams s'han de passar entre purga i purga. */
export const ENCALLADES = [1, 3];

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// la Cantimplora és de la Confraria: verds i fusta; Nimbus, de la Kessel: grisos freds i blanc
const VERD = '#7d8a78', VERD_T = '#5f6a5c', SOSTRE_V = '#8f9a88', FUSTA = '#9a8463', GRIS = '#a4a8ac', GRIS_T = '#7c8085', BLANC = '#c9ccce', FERRO = '#5b626a', TOCA = '#c8452e', MANEGA_C = '#6e6a5e';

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
  // el passadís: estret
  cx(-32, -26, -G, 0, 2, 4, VERD_T); cx(-32, -26, 2.4, 2.4 + G, 2, 4, SOSTRE_V); cx(-32, -26, 0, 2.4, 1.7, 2, VERD); cx(-32, -26, 0, 2.4, 4, 4.3, VERD);
  trav(-44, ALT, VERD); trav(0, ALT, VERD); trav(-32, ALT, VERD, [2, 4, 2.3]); trav(-26, ALT, VERD, [2, 4, 2.3]); trav(-10, ALT, VERD, [2.4, 4.6, 2.4]);
  // la cabina: la taula de la ràdio, la consola de la ruta i la finestra
  cx(-43, -39.4, 0, 0.85, 0.15, 1.1, FUSTA); cx(-43.4, -39, 0.85, 1.9, 0.05, 0.35, FERRO);
  cx(-36.4, -34.6, 0, 1.05, 0.2, 1.0, FERRO);
  const cadira = () => cx(-43.85, -43.25, 0, 0.5, 1.5, 2.1, FUSTA); cadira();      // (1621) entre la taula i la paret: al mig (-41,6..-41) tapava la peça del mig del filtre
  const cv = cabinaVet(scene), taulaRadio = cv.getObjectByName('taulaRadio')!, llitera = cv.getObjectByName('llitera')!; solta(-43.9, -42.95, 0, 0.7, 2.55, 4.65, FUSTA).mesh.visible = false;      // (1557) els mobles de la Vet: la llitera topa
  const finestra = gris(scene, V(-37.9, 1.85, 0.02), 3.4, 1.7);
  const llumRadio = new THREE.PointLight(0x7dffb0, 0, 6, 1.6); llumRadio.position.set(-41.2, 1.4, 0.9); scene.add(llumRadio);
  // les tres peces del filtre i l'agulla del soroll
  const filtre = [-42.5, -41.7, -40.9].map((x) => { const m = peca(scene, new THREE.BoxGeometry(0.22, 0.32, 0.06), TOCA, V(x, 1.35, 0.38));
    // una pota fosca a dalt: es veu cap on mira cada peça (1493)
    const pota = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.03), new THREE.MeshStandardNodeMaterial({ color: '#2a2622', roughness: 0.7 })); pota.position.set(0, 0.19, 0.03); m.add(pota); return m; });
  // (1559) a sobre de cada peça, l'adhesiu del muntatge: cap on ha de mirar la pota (la posició bona, FILTRE a main.ts)
  ['↘', '↑', '↙'].forEach((f, i) => placa(scene, f, V(-42.5 + i * 0.8, 1.66, 0.385), 0.16, 0.13, { fons: '#e9d9a8', px: 52 }));
  const agullaSoroll = peca(scene, new THREE.BoxGeometry(0.02, 0.24, 0.01), '#f2e7c9', V(-39.9, 1.2, 0.395)); agullaSoroll.geometry.translate(0, 0.12, 0);
  cx(-40.2, -39.6, 1.08, 1.5, 0.33, 0.36, '#23211e', false);
  const pantalla = placa(scene, 'NIMBUS ·\nKESSEL S.A.', V(-35.5, 1.45, 0.7), 1.3, 0.62, { rx: -0.5, fons: '#18221c', tinta: '#7dffb0' });
  // la bodega: setze contenidors, dues fileres de vuit
  for (let i = 0; i < 8; i++) for (const z of [0.35, 1.95]) cx(-24.6 + i * 1.85, -23.1 + i * 1.85, 0, 2.1, z, z + 1.3, i % 2 ? '#7a8590' : '#86929c');
  const contenidorsGris = contenidors(scene, Array.from({ length: 8 }, (_, i) => -24.6 + i * 1.85), 1.5, 2.1, 3.25, 0.35);      // (1557) costelles, barres, cantoners i plaques
  // la sala de màquines: la bomba, la placa, el manòmetre i la trapa de la mànega
  // (la bomba de debò és de Blender, models/peces_cisterna.py, 1595: la de three, peces.ts, només es veu amb les caixes grises; aquí, el cos que topa)
  const bombaGris = bomba(scene); solta(-7.5, -3.1, 0, 1.3, 0.2, 1.6, FERRO).mesh.visible = false;
  // on són les tres peces que es treuen (el centre, com a peces_cisterna.py POS): l'acoblament entre el motor i el reductor, el rodet al rotor, el cartutx del filtre
  const PECES_BOMBA = { acoblament: V(-5.97, 0.52, 0.75), rodet: V(-4.996, 1.104, 1.15), filtre: V(-3.75, 0.845, 1.15) };
  const GEO_BOMBA = { acoblament: new THREE.CylinderGeometry(0.08, 0.08, 0.23, 16).rotateZ(Math.PI / 2), rodet: new THREE.TorusGeometry(0.07, 0.03, 8, 18), filtre: new THREE.CylinderGeometry(0.125, 0.125, 0.27, 20) };
  const peces = Object.fromEntries(Object.entries(PECES_BOMBA).map(([k, p]) => [k, peca(scene, GEO_BOMBA[k as keyof typeof GEO_BOMBA], TOCA, p.clone())])) as unknown as Record<keyof typeof PECES_BOMBA, THREE.Mesh>;
  // l'altre rodet, el que es queda (la placa en diu dos: 1490), del color de la bomba perquè no sembli que també es toca
  const rodet2 = peca(scene, new THREE.TorusGeometry(0.07, 0.03, 8, 18), '#7b8288', V(-5.304, 0.736, 1.15));
  placa(scene, 'BOMBA DE MÀNEGA\nDOS RODETS: CADA UN, MITJA FORÇA\nUN SOL ACOBLAMENT: SENSE, RES', V(-8.4, 1.75, 0.03), 1.6, 0.6);
  cx(-2.4, -1.6, 1.4, 2.2, 0, 0.12, '#e6dfcd', false);
  const agullaBomba = peca(scene, new THREE.BoxGeometry(0.025, 0.32, 0.01), '#23211e', V(-2, 1.5, 0.16)); agullaBomba.geometry.translate(0, 0.16, 0);
  const trapa = feTrapa(scene, V(-0.15, 0, 3.2));

  // ================= La mànega =================
  const M = MANEGA;
  cx(M.x0, M.x1, -G, 0, M.z0, M.z1, MANEGA_C); cx(M.x0, M.x1, M.alt, M.alt + G, M.z0 - 0.6, M.z1 + 0.6, MANEGA_C);
  cx(M.x0, M.x1, 0, M.alt, M.z0 - G, M.z0, '#5e5a50'); cx(M.x0, M.x1 - 2.6, 0, M.alt, M.z1, M.z1 + G, '#5e5a50'); cx(M.x1 - 0.2, M.x1, 0, M.alt, M.z1, M.z1 + G, '#5e5a50'); cx(M.x1 - 2.6, M.x1 - 0.2, 0, 0.3, M.z1, M.z1 + G, '#5e5a50'); cx(M.x1 - 2.6, M.x1 - 0.2, 1.9, M.alt, M.z1, M.z1 + G, '#5e5a50');      // (amb el forat del vidre)
  trav(M.x0, M.alt, MANEGA_C, undefined); trav(M.x1, M.alt, MANEGA_C, undefined);
  solta(M.x0 + 1.35, M.x0 + 1.45, 0, M.alt, M.z0, M.z1, MANEGA_C).mesh.visible = false;      // (la paret invisible de l'entrada: ENTRADA)
  // les costelles i les cambres de vàlvula (entre tram i tram, més amples: s'hi està a resguard)
  for (let x = M.x0 + 1.5; x < M.x1; x += 1.5) cx(x, x + 0.12, 1.85, M.alt, M.z0, M.z1, '#8d8673', false);
  const trams = Array.from({ length: TRAMS }, (_, i) => {
    const x0 = M.x0 + i * M.tram, x1 = x0 + M.tram;
    const llum = new THREE.Mesh(new THREE.BoxGeometry(M.tram - 2.2, 0.05, 0.12),      // (1621) comença 1,6 m endins: a l'entrada, a tocar de la càmera, feia una biga rosa
      new THREE.MeshStandardNodeMaterial({ color: 0x331a14, emissive: 0xff3320, emissiveIntensity: 0 })); llum.position.set((x0 + x1) / 2 + 0.5, M.alt - 0.04, M.z1 - 0.1); scene.add(llum);
    const aigua = aiguaPurga(M.tram - 1, M.z1 - M.z0 - 0.02); aigua.position.set((x0 + x1) / 2, 0, (M.z0 + M.z1) / 2); aigua.visible = false; scene.add(aigua);
    const valvula = valvulaManega(scene, V(x0 + 1.1, 1.05, M.z0), ENCALLADES.includes(i), M.alt);
    return { x0, x1, llum, aigua, valvula };
  });
  const ventall = placa(scene, 'MÀNEGA · TRAM 1', V(M.x0 + 2.4, 1.6, M.z0 + 0.02), 0.9, 0.3);      // (1621) passada la vàlvula: a x0 + 0,5 la càmera de l'entrada el tenia a tocar (un pla blanc)
  // a l'altre extrem: el vidre glaçat de la sala d'acoblament, i l'ombra de darrere
  const ombraVidre = ombra(scene, false); ombraVidre.position.set(M.x1 - 1.4, 1.0, M.z1 + 0.75);
  const vidreMg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshStandardNodeMaterial({ color: 0xdfe6e2, emissive: 0xffe2b0, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  vidreMg.position.set(M.x1 - 1.4, 1.1, M.z1 + 0.32); vidreMg.renderOrder = 2; scene.add(vidreMg);
  cx(M.x1 - 2.6, M.x1 - 0.2, -G, 0, M.z1 + 0.3, M.z1 + 1.4, BLANC); cx(M.x1 - 2.6, M.x1 - 0.2, 0, M.alt, M.z1 + 1.4, M.z1 + 1.7, BLANC);

  // ================= Nimbus =================
  sala(80, 134, ALT, GRIS, GRIS_T, BLANC); sala(134, HANGAR_X, HANGAR_ALT, GRIS, GRIS_T, BLANC, HANGAR);
  trav(80, ALT, GRIS); trav(HANGAR_X, HANGAR_ALT, GRIS, undefined, HANGAR);
  trav(90, ALT, GRIS, [2.2, 4.2, 2.4]); trav(102, ALT, GRIS, [2.2, 4.2, 2.4]); trav(112, ALT, GRIS, [2.2, 4.2, 2.4]); trav(122, ALT, GRIS, [2.2, 4.2, 2.4]);
  trav(134, ALT, GRIS, [2.2, 4.2, 2.4]); cx(134 - G / 2, 134 + G / 2, 0, HANGAR_ALT, FONS, HANGAR, GRIS); cx(134 - G / 2, 134 + G / 2, ALT, HANGAR_ALT, 0, FONS, GRIS);
  // la porta del passadís, amb l'interfon
  const porta1 = solta(106.85, 107.15, 0, 2.4, 2.2, 4.2, FERRO); cx(106.85, 107.15, 0, ALT, 0, 2.2, GRIS); cx(106.85, 107.15, 0, ALT, 4.2, FONS, GRIS); cx(106.85, 107.15, 2.4, ALT, 2.2, 4.2, GRIS);
  cx(106.4, 106.8, 1.2, 1.5, 4.25, 4.35, '#3a3c3f', false);
  const esfera = (x: number, y: number, z: number, r: number, nom: string, agulla = true) => {
    const e = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshStandardNodeMaterial({ map: esferaTex(nom), roughness: 0.35 })); e.position.set(x, y, z); scene.add(e);
    const b = new THREE.Mesh(new THREE.TorusGeometry(r + 0.02, 0.025, 8, 40), new THREE.MeshStandardNodeMaterial({ color: '#7d7466', roughness: 0.35, metalness: 0.8 })); b.position.set(x, y, z + 0.005); scene.add(b);
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.02, r * 0.8, 0.01), new THREE.MeshStandardNodeMaterial({ color: '#23211e' })); a.geometry.translate(0, r * 0.4, 0); a.position.set(x, y, z + 0.01); a.rotation.z = -0.4 - Math.random() * 1.5; if (agulla) scene.add(a);
  };
  // l'acoblament: la trapa per on surt, els comptadors i el vidre glaçat
  const bocaGris = bocaAcoblament(scene, V(80, 0.75, 3.1));
  for (let i = 0; i < 6; i++) cx(82.5 + i * 1.1, 83.3 + i * 1.1, 0.9, 1.7, 0.02, 0.2, '#e6dfcd', false);
  for (let i = 0; i < 6; i++) esfera(82.9 + i * 1.1, 1.3, 0.205, 0.33, ['AQUA', 'FERRUM', 'TERRA-2', 'LESSA', 'CABAL', 'NIMBUS'][i]);
  // els vestidors: les granotes penjades, la bugaderia, el cistell de les brutes, el banc amb la caixa d'eines i l'armari
  const granotes = Array.from({ length: 12 }, (_, i) => granota(scene, V(90.75 + i * 0.4, 1.78, 0.35), i % 3 ? '#8d9297' : '#9aa0a5')); granotes.forEach((g) => (g.rotation.y = 0.65));      // (1561) les granotes, de debò
  cx(90.4, 95.6, 1.8, 1.86, 0.1, 0.6, FERRO);
  cx(96.2, 98, 0, 1.6, 0.1, 1.3, BLANC); const rentadoraGris = rentadora(scene, 97.1, 1.3); const comptadorBug = placa(scene, 'PENJADES 12 · ENTREN 0 · SURTEN 0', V(97.1, 1.35, 1.31), 1.4, 0.22, { fons: '#1d2124', tinta: '#e8e2c0' });
  const cistellGris = cistell(scene, V(98.95, 0, 0.7)); solta(98.5, 99.4, 0, 0.7, 0.3, 1.1, BLANC).mesh.visible = false;
  const bancGris = banc(scene, 92, 95, 4.6, 5.3, 0.45); solta(92, 95, 0, 0.45, 4.6, 5.3, FUSTA).mesh.visible = false; const caixa = caixaEines(scene, V(93.4, 0.6, 4.95), TOCA);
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
      if (k < 0.5) { const b = peca(scene, new THREE.BoxGeometry(w, 0.2 + rnd() * 0.25, 0.35 + rnd() * 0.2), ['#8a7a5c', '#6f6a5e', '#9a8a68'][Math.floor(rnd() * 3)], V(x + w / 2, y + 0.12, 0.42)); b.position.y += 0.05; prestatges.push(b); }
      else if (k < 0.8) { const h = 0.35 + rnd() * 0.2; prestatges.push(peca(scene, new THREE.CylinderGeometry(0.14, 0.14, h, 14), ['#5e6a70', '#7a3a2a', '#4f5a4a'][Math.floor(rnd() * 3)], V(x + 0.15, y + h / 2, 0.42))); }
      else { const t = peca(scene, new THREE.TorusGeometry(0.12, 0.04, 8, 16), '#2a2a2a', V(x + 0.15, y + 0.04, 0.42)); t.rotation.x = Math.PI / 2; prestatges.push(t); }
      x += w + 0.08; } } }
  cx(119.4, 121.6, 0, 0.9, 0.2, 1.2, FUSTA);
  const cables = [120.0, 120.5, 121.0].map((x) => placa(scene, '·', V(x, 1.1, 1.21), 0.42, 0.18, { fons: '#2a2c2e', tinta: '#e8e2c0' }));
  const llumAdaptador = peca(scene, new THREE.SphereGeometry(0.07, 12, 8), '#3a2a20', V(121.35, 1.0, 0.8));
  // comptadors: el quadre de torns, el panell de la purga (vàlvules A i B), el comptador gran i el vidre del cap de torn
  cx(123, 126, 1.0, 2.4, 0.02, 0.12, '#e6dfcd', false); const quadreTorns = placa(scene, 'QUADRE DE TORNS\n1 · RUTA  2 · RUTA  6 · —', V(124.5, 1.7, 0.13), 2.8, 1.2);
  cx(127.4, 130.6, 0.5, 2.2, 0.02, 0.3, FERRO);
  // (2026-12-24) la purga ja no s'hi desvia: perd per fora, i l'aigua de la 6 ve del gel (nimbus/main.ts)
  placa(scene, 'PURGA: PERD PER FORA.\nCOM QUE ÉS A FORA,\nNO ES COMPTA.', V(129, 1.5, 0.32), 1.3, 0.62, { fons: '#e8e4da', tinta: '#2a2c2e' });
  const agullaGran = peca(scene, new THREE.BoxGeometry(0.03, 0.4, 0.01), '#23211e', V(132, 1.6, 0.16)); agullaGran.geometry.translate(0, 0.2, 0); cx(131.4, 132.6, 1.2, 2.2, 0.02, 0.14, '#e6dfcd', false); esfera(132, 1.6, 0.145, 0.48, 'NIMBUS', false);
  const capTorn = ombraFinestra(scene); capTorn.position.set(133.25, 1.35, 0.02);
  const vidreCap = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.4), vidreMg.material); vidreCap.position.set(133.25, 1.35, 0.07); vidreCap.renderOrder = 2; scene.add(vidreCap);
  // l'hangar: les dues que volen, la 6 al racó i la cabina de control (una finestra amb llum, amunt, al fons)
  // les llançadores (models/llancadora.py, amb src/gris/llancadora.ts; 1625): aquí només en queda el cos invisible que topa
  NAUS.forEach(([x, z, n, gir]) => { const l = llancadora(n); l.position.set(x, 0, z); l.rotation.y = gir; scene.add(l); b.prisma(PLANTA, x, 0, z, 3.4, gir); });
  cossosNimbus(solta, b);
  const carroGris = carroRecanvis(scene, 161.1, 162, 5.8, 6.8, 0.9); solta(160.8, 162.1, 0, 0.95, 5.8, 6.9, FERRO).mesh.visible = false;      // (1561) el cub gris era això
  placa(scene, 'FORA DE SERVEI.\nNO HI HA FORA DE SERVEI.', V(165.5, 1.9, 5.12), 1.9, 0.55, { fons: '#e8c94a' });
  const diposit6 = peca(scene, new THREE.CylinderGeometry(0.052, 0.052, 1, 20), '#3f93aa', V(168.2, 0.5, 5.2)); cx(168.1, 168.3, 0, 2.0, 5.1, 5.14, '#2a2c2e', false);
  const finestraCtl = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.1), new THREE.MeshStandardNodeMaterial({ color: 0xdfe6e2, emissive: 0xffe2b0, emissiveIntensity: 0.6, transparent: true, opacity: 0.7, depthWrite: false })); finestraCtl.position.set(166.5, 4.6, 0.07); finestraCtl.renderOrder = 2; scene.add(finestraCtl);
  const ombraCtl = ombra(scene, true); ombraCtl.position.set(166.9, 4.3, 0.02);
  cx(164.5, 168.5, 0, 0.9, 0.02, 0.35, FERRO);
  const portaHangar = solta(HANGAR_X - 0.3, HANGAR_X, 0.2, 7, 5.55, 17.45, '#8f9396', false);
  const vidre6 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.86, 20, 1, true), new THREE.MeshStandardNodeMaterial({ color: '#cfe2e6', transparent: true, opacity: 0.18, roughness: 0.1, depthWrite: false })); vidre6.position.set(168.2, 1.03, 5.2); scene.add(vidre6);
  vesteix('porta', [{ nom: 'porta', pare: porta1.mesh, grisos: [porta1.mesh] }, { nom: 'marc', pare: scene, pos: V(107, 1.2, 3.2), grisos: [] }]);
  vesteix('hangar', [{ nom: 'portaH', pare: portaHangar.mesh, pos: V(-0.13, -3.6, 0), escala: 1.4, grisos: [portaHangar.mesh] }, { nom: 'nivell', pare: scene, pos: V(168.2, 0, 5.2), grisos: [] }]);
  const la6 = { centre: V(165.5, 0, 3.4), valvula: V(163, 1.3, 3.4), diposit: V(168.1, 1.1, 5.3) };

  // les dues rescloses, a la paret del fons del passadís (2026-12-24): la dels vestidors, abans de l'interfon, i la del magatzem. Només el model: la paret ja topa
  for (const [x, t] of [[RESCLOSES.vestidors, 'RESCLOSA · VESTIDORS'], [RESCLOSES.magatzem, 'RESCLOSA · MAGATZEM']] as const) {
    const g = new THREE.Group(); g.position.set(x, 1.2, 0.02); g.rotation.y = -Math.PI / 2; g.scale.z = 0.8; scene.add(g); const f = peca(g, new THREE.BoxGeometry(0.1, 2.4, 2), FERRO, V(0, 0, 0));
    vesteix('porta', [{ nom: 'porta', pare: g, grisos: [f] }, { nom: 'marc', pare: g, grisos: [] }]); placa(scene, t, V(x, 2.53, 0.14), 1.2, 0.15, { fons: '#c9a43a', tinta: '#23211e' });
  }
  // l'etiqueta del prestatge on hi havia la vàlvula
  placa(scene, 'VÀLVULA D\'ENCEBAR, MODEL 4.\nRETIRADA. A FORA.', V(114.25, 1.5, 0.77), 0.5, 0.17, { fons: '#e8c94a', tinta: '#23211e' });

  // ---- Els rètols de les parets (el paper de la Kessel s'aprèn llegint-los) ----
  const R = (t: string, p: THREE.Vector3, w = 1.8, h = 0.5) => placa(scene, t, p, w, h, { fons: '#e8e4da', tinta: '#2a2c2e' });
  const RETOLS = {
    aigua: V(87.5, 2.2, 0.03), salut: V(98.6, 2.25, 0.03), pregunta: V(105.2, 2.2, 0.03), explica: V(108.3, 2.2, 0.03), gracies: V(124.8, 2.8, 0.03), aigua2: V(136.5, 3, 0.03),
  };
  R('AQUÍ NO HI HA AIGUA.\nHI HA EXISTÈNCIES.', RETOLS.aigua); R('EL PERSONAL NO SALUDA.', RETOLS.salut, 1.8, 0.3);
  R('EL PERSONAL NO PREGUNTA.\nEL PERSONAL DIU EL SEU NÚMERO.', RETOLS.pregunta, 2, 0.5); R('EL PERSONAL NO EXPLICA.\nDIU EL NÚMERO, LA SECCIÓ\nI EL QUE TOCA.', RETOLS.explica, 2, 0.7);
  R('GRÀCIES PER LA COL·LABORACIÓ.', RETOLS.gracies, 2, 0.3); R('AQUÍ NO HI HA AIGUA.\nHI HA EXISTÈNCIES.', RETOLS.aigua2);
  // una ombra que passa a contrallum pel fons del passadís, de tant en tant
  const passa = ombra(scene, false); passa.position.set(110.5, 1.0, 0.5); passa.visible = false;

  // ---- La cabina de la 6, per al final: una finestra on es pinta el que es veu ----
  sala(200, 204, 2.4, '#55585b', '#3e4042', '#55585b', 3); trav(200, 2.4, '#55585b', undefined, 3); trav(204, 2.4, '#55585b', undefined, 3);
  const vista6 = vistaFinal(scene, V(202, 1.4, 0.03)), cabina = cabina6(scene, esferaTex);

  b.fes();
  return { finestra, llumRadio, filtre, agullaSoroll, pantalla, peces, agullaBomba, trapa, trams, ventall, ombraVidre, porta1, comptadorBug, caixa, armari, vella, cables, llumAdaptador,
    quadreTorns, agullaGran, capTorn, diposit6, ombraCtl, finestraCtl, portaHangar, la6, RETOLS, passa, vista6, cabina, PECES_BOMBA,
    /** (1595) el que l'acabat de Blender substitueix: només amb les caixes grises */
    grisos: [bombaGris, ...cabina.gris, rodet2, taulaRadio, llitera, trapa, contenidorsGris, ...trams.map((t) => t.valvula.userData.cos as THREE.Object3D), bocaGris, ...granotes, rentadoraGris, cistellGris, bancGris,
      ...armari.grup.children.filter((o) => o !== armari.porta), ...prestatges, carroGris] };
}

/** (1696) El que es veu i no tenia cos: la boca d'acoblament i la seva comporta oberta, les granotes, la rentadora, l'armari, la purga, els muntants de
 *  l'hangar i les puntes de la bomba. */
function cossosNimbus(solta: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => Solta, b: Caixes): void {
  for (const [x0, x1, h, z0, z1] of [[80, 81.05, 1.4, 2.35, 3.85], [90.4, 95.7, 1.9, 0, 0.6], [96.1, 98.1, 1.6, 0, 1.4], [100, 101.95, 2.3, 0, 1.2], [127.2, 130.8, 2.2, 0, 0.6], [-3.2, -0.1, 1.2, 0.1, 1.02], [-3.7, -3, 0.6, 0.3, 1.5],
    [139.35, 139.9, 3, 0, 0.5], [144.45, 145.05, 3, 0, 0.5], [149.65, 150.15, 3, 0, 0.5], [155, 155.5, 3, 0, 0.5], [160, 160.55, 3, 0, 0.5]]) solta(x0, x1, 0, h, z0, z1, FERRO).mesh.visible = false;
  b.solta(81.75, 0, 2.02, 1.7, 1.5, 0.35, FERRO, { gir: 0.38 }).mesh.visible = false;
}

/** La Gris per la finestra de la cabina: una lluna grisa i el raig de la Draga, que hi baixa. */
function gris(scene: THREE.Scene, p: THREE.Vector3, w: number, h: number): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = '#05070b'; g.fillRect(0, 0, 1024, 512); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.7})`; g.fillRect(Math.random() * 1024, Math.random() * 512, 1.5, 1.5); }
  const r = g.createRadialGradient(560, 700, 80, 560, 700, 560); r.addColorStop(0, '#9a9a96'); r.addColorStop(1, '#55575a'); g.fillStyle = r; g.beginPath(); g.arc(560, 760, 520, 0, 7); g.fill();
  const l = g.createLinearGradient(0, 0, 0, 300); l.addColorStop(0, 'rgba(210,235,255,0.9)'); l.addColorStop(1, 'rgba(210,235,255,0.15)'); g.fillStyle = l; g.fillRect(612, 0, 10, 300);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ map: t })); m.position.copy(p); scene.add(m); return m;
}

/** Què es veu des de la cabina de la 6 al final: l'hangar, el raig, la vall negada de la part 1 i la vall que queda enrere, camí de Cabal.
 *  Són captures del joc mateix (1492: public/cisterna/vista-*.webp; les de fora, de la vall negada des de dalt), i s'hi apropen a poc a poc, com qui vola. */
export type Pla = 'hangar' | 'raig' | 'vall' | 'cabal';
function vistaFinal(scene: THREE.Scene, p: THREE.Vector3) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d')!, t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicNodeMaterial({ map: t })); m.position.copy(p); scene.add(m);
  const imatges = Object.fromEntries((['hangar', 'raig', 'vall', 'cabal'] as Pla[]).map((k) => { const i = new Image(); i.src = `cisterna/vista-${k}.webp`; return [k, i]; })) as Record<Pla, HTMLImageElement>;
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

/** (1595) L'acabat de les peces de la Cantimplora (models/peces_cisterna.py): la bomba, la taula de la ràdio i la caixa, fixes; i les que es mouen,
 *  penjades de la seva peça de three. Després d'`art.inicia`. */
export async function acabatPeces(art: AcabatSales, s: SalesCisterna): Promise<void> {
  await art.pecesCuites('peces', { acoblament: s.peces.acoblament, rodet: s.peces.rodet, filtre: s.peces.filtre, filtre0: s.filtre[0], filtre1: s.filtre[1], filtre2: s.filtre[2], agulla: s.agullaSoroll, agullaBomba: s.agullaBomba,
    ...Object.fromEntries(s.trams.map((t, i) => ['valvula' + i, t.valvula])), armariPorta: s.armari.porta, caixaEines: s.caixa });
  art.nomesGris(...s.grisos);
}
