/**
 * La part 4, la terminal Cabal (_esbossos/lluna-grisa/guio-terminal.md), en caixes grises. Com la cisterna: tot a terra (y = 0) i en fila al
 * llarg de x; z va de la paret del fons (0) a la de la càmera (FONS).
 *   el taller (0..24, alt i fondo) · el passadís de serveis (24..40; el lavabo, 24..28) · comptadors (40..60) · el canal (60..90) · l'hangar de les guardes (92..152)
 */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Caixes, type Solta } from '../caixes';
import { ombra, peca, placa } from '../presa/sales';

export const FONS = 6.2, TALLER = 9, HANGAR = 16;
/** Els cinc molls de l'hangar (x del centre) i les seves comportes al canal. La Iri és al 3 (índex 2). */
export const MOLLS = [98, 110, 122, 134, 146], COMPORTES = [64, 69, 74, 79, 84], SORTIDA = 88, MOLL_IRI = 2;
/** La matrícula de la guarda de cada moll (la 4, fora). La de la Guarda 3 la porta el model (models/guarda.py, MATRICULA). */
export const MATRICULES = ['G1-0388', 'G2-0402', 'G3-0417', 'G4-0433', 'G5-0451'];
/** La passera del canal: de z PASSERA a FONS; per sota, l'aigua. */
export const PASSERA = 3.9;
/** guarda.glb té l'origen al mig (y de −2,88 a 3,30; uns 6,9 × 6,2 × 4,2 m): dreta damunt del moll. */
export const GUARDA_Y = 0.15 + 2.88;
/** La passarel·la de cada moll, davant de l'escotilla de la guarda (que mira cap al moll, a 2,7 m): el pis a PIS, de z PAS0 a PAS1 i de x−1,4 a x+1,5;
 *  l'escala baixa cap a +x. Les caixes són de color PASSARELLA: models/terminal.py no les cou, i hi posa la reixa, les baranes i l'escala de ferro. */
export const PIS = 1.8, PAS0 = 9.6, PAS1 = 11.0, ESC0 = 9.95, GRAONS = 7, PETJA = 0.32, PASSARELLA = '#5c6167';
/** L'escotilla (models/guarda.py), amb la guarda girada cap al moll: el centre de la porta, i on s'hi toca des de la passarel·la. */
export const PORTA_ESC = (x: number) => V(x, 2.74, 9.36);

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// Cabal és de la Kessel com Nimbus, però més vella i humida: grisos més foscos i una mica verds
const MUR = '#9a9e9c', TERRA = '#717672', SOSTRE = '#b5b9b7', FERRO = '#5b626a', FUSTA = '#9a8463', TOCA = '#c8452e', GROC = '#d8b13a', AIGUA = '#2e4a45';

export type SalesTerminal = ReturnType<typeof feSales>;
export function feSales(scene: THREE.Scene, b: Caixes) {
  const cx = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, solid = true) => { if (x1 > x0 && y1 > y0 && z1 > z0) b.posa((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, { solid }); };
  const solta = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, solid = true): Solta => b.solta((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, c, { solid });
  const G = 0.3;
  const sala = (x0: number, x1: number, alt: number, fons = FONS, mur = MUR, terra = TERRA, sostre = SOSTRE) => {
    cx(x0, x1, -G, 0, 0, fons, terra); cx(x0, x1, alt, alt + G, 0, fons, sostre); cx(x0, x1, 0, alt, -G, 0, mur); cx(x0, x1, 0, alt, fons, fons + G, mur);
  };
  /** Una paret de través amb un pas (z0, z1, alt del pas), o tancada. `fons`: fins on arriba (la sala més fonda dels dos costats). */
  const trav = (x: number, alt: number, pas?: [number, number, number], fons = FONS) => {
    if (!pas) return cx(x - G / 2, x + G / 2, 0, alt, 0, fons, MUR);
    cx(x - G / 2, x + G / 2, 0, alt, 0, pas[0], MUR); cx(x - G / 2, x + G / 2, 0, alt, pas[1], fons, MUR); cx(x - G / 2, x + G / 2, pas[2], alt, pas[0], pas[1], MUR);
  };
  const R = (t: string, p: THREE.Vector3, w = 1.9, h = 0.5) => placa(scene, t, p, w, h, { fons: '#e8e4da', tinta: '#2a2c2e' });

  // ================= El taller =================
  sala(0, 24, 6, TALLER); trav(0, 6, undefined, TALLER); trav(24, 6, [2.2, 4.2, 2.4], TALLER); const portaT = solta(23.85, 24.15, 0, 2.4, 2.2, 4.2, FERRO);
  // la 6, al mig: la mateixa llançadora de Nimbus (en caixes), que la grua s'endú al fons
  const la6 = new THREE.Group(); scene.add(la6);
  const peca6 = (w: number, h: number, d: number, c: string, p: THREE.Vector3) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(c), roughness: 0.6 })); m.position.copy(p); m.castShadow = m.receiveShadow = true; la6.add(m); };
  peca6(5, 2.4, 3.4, '#9c9a92', V(0, 1.6, 0)); peca6(3, 0.6, 1.8, '#8e8c85', V(0, 3.1, 0)); peca6(0.8, 0.6, 1, '#8f9396', V(-2.9, 1.5, 0)); for (const dx of [-1.9, 1.9]) peca6(0.3, 0.4, 2.6, FERRO, V(dx, 0.2, 0));
  la6.position.set(8, 0, 4.8);
  const cos6 = b.solta(8, 0, 4.8, 5.2, 2.8, 3.4, '#9c9a92', { solid: true }); cos6.mesh.visible = false;
  // la grua: la biga al sostre i el carro
  cx(1, 23, 5.4, 5.7, 4.6, 5.0, FERRO, false); const carro = peca(scene, new THREE.BoxGeometry(1, 0.5, 1), GROC, V(8, 5.1, 4.8));
  // els bancs i el banc de la targeta, la roda groga i el rètol
  cx(13, 17, 0, 0.9, 0.2, 1.1, FUSTA); cx(13, 17, 0.9, 2.4, 0.02, 0.2, FERRO);
  const targeta = peca(scene, new THREE.BoxGeometry(0.4, 0.12, 0.28), TOCA, V(49.9, 0.86, 0.75)); targeta.visible = false;
  const roda = peca(scene, new THREE.TorusGeometry(1.4, 0.16, 10, 36), GROC, V(20.5, 1.75, 1.0)); cx(19, 22, 0, 0.3, 0.3, 1.7, FERRO); cx(19.1, 19.3, 0.3, 3.4, 0.9, 1.1, FERRO, false); cx(21.7, 21.9, 0.3, 3.4, 0.9, 1.1, FERRO, false);
  for (const a of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) { const r = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 0.12), roda.material); r.rotation.z = a; roda.add(r); }
  const RODA = V(20.5, 1.2, 2.2); R('VÀLVULA DE DIPÒSIT · DRAGA · RECANVI', V(20.5, 3.8, 0.03), 2.6, 0.4);
  // l'interfon del taller, i una finestra al fons amb el raig
  cx(12.2, 12.6, 1.2, 1.55, 0.02, 0.12, '#3a3c3f', false); const INTERFON_T = V(12.4, 1.2, 0.6);
  const finestra = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.2), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#8b939a') })); finestra.position.set(4, 3.4, 0.02); scene.add(finestra);
  const raig = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 2.2), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#d2ebff') })); raig.position.set(4.6, 3.4, 0.03); scene.add(raig);

  // ================= El passadís de serveis (i el lavabo) =================
  sala(24, 40, 3.2); trav(40, 3.2, [2.2, 4.2, 2.4]);
  cx(28 - G / 2, 28 + G / 2, 0, 3.2, 0, 3.4, MUR);                                                         // el lavabo: un envà fins a mig passadís
  cx(24.4, 25.6, 0, 0.85, 0.1, 0.7, '#c9ccce'); cx(26.4, 27.6, 0, 0.85, 0.1, 0.7, '#c9ccce'); cx(24.4, 27.6, 1.4, 2.2, 0.02, 0.06, '#b9bdc0', false);
  // el quadre de sirenes: sis botons, el del taller i els dels cinc molls
  cx(32.4, 36.6, 0.9, 2.2, 0.02, 0.18, FERRO, false); R('SIRENES · PROVA', V(34.5, 2.42, 0.03), 1.6, 0.3);
  const SIRENES = [-1, 0, 1, 2, 3, 4].map((k, i) => V(32.9 + i * 0.75, 1.45, 0.25));
  const botons = SIRENES.map((p, i) => { const m = peca(scene, new THREE.CylinderGeometry(0.09, 0.09, 0.08, 14), i ? TOCA : '#7c8085', p); m.rotation.x = Math.PI / 2; return m; });
  SIRENES.forEach((p, i) => placa(scene, i ? 'MOLL ' + i : 'TALLER', p.clone().add(V(0, -0.24, -0.06)), 0.5, 0.14, { fons: '#e8e4da', tinta: '#2a2c2e' }));
  const RETOLS = { salut: V(12.15, 2.05, 0.03), revisa: V(38, 2.2, 0.03), precinte: V(46, 3.22, 0.03), aigua: V(66, 2.1, 0.03), corre: V(62.6, 2.1, 0.03) };
  R('EL PERSONAL NO SALUDA.\nDIU EL SEU NÚMERO, LA SEVA SECCIÓ\nI EL QUE TOCA.', RETOLS.salut, 1.5, 0.5); R('EL PERSONAL NO REVISA\nEL QUE NO LI TOCA.', RETOLS.revisa, 1.9, 0.5);
  const passa = ombra(scene, false); passa.position.set(34, 1.0, 0.5); passa.visible = false;

  // ================= Comptadors =================
  sala(40, 60, 3.6); trav(60, 3.6, [3.9, FONS, 2.4]);
  R('EL QUE ESTÀ PRECINTAT,\nHO REVISA MANTENIMENT.', RETOLS.precinte, 2.2, 0.5);
  // els rellotges: Aqua, Ferrum, Terra-2 i Lessa
  const RELLOTGES = ['AQUA', 'FERRUM', 'TERRA-2', 'LESSA'];
  const agulles = RELLOTGES.map((t, i) => {
    const x = 41.8 + i * 2.1; cx(x - 0.7, x + 0.7, 1.1, 2.5, 0.02, 0.14, '#e6dfcd', false); placa(scene, t, V(x, 2.65, 0.03), 1.2, 0.22);
    const a = peca(scene, new THREE.BoxGeometry(0.03, 0.55, 0.01), '#23211e', V(x, 1.8, 0.16)); a.geometry.translate(0, 0.27, 0); return a;
  });
  // la taula de Manteniment, amb el registre de precintes
  cx(49.6, 52, 0, 0.8, 0.3, 1.2, FUSTA); placa(scene, 'MANTENIMENT', V(50.8, 0.6, 1.21), 1.1, 0.2); const registre = peca(scene, new THREE.BoxGeometry(0.5, 0.04, 0.35), '#e6dfcd', V(50.8, 0.82, 0.75));
  const REGISTRE = V(50.8, 1, 1.6);
  // el quadre de torns, i el vidre del cap de torn
  cx(53, 56, 1.0, 2.4, 0.02, 0.12, '#e6dfcd', false); const quadre = placa(scene, 'QUADRE DE TORNS · CABAL\nREVISIONS: —', V(54.5, 1.7, 0.13), 2.8, 1.2);
  const capTorn = ombra(scene, true); capTorn.position.set(58.2, 1.1, 0.02);
  const vidreCap = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshStandardNodeMaterial({ color: 0xdfe6e2, emissive: 0xffe2b0, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.35, depthWrite: false, side: THREE.DoubleSide }));
  vidreCap.position.set(58.2, 1.35, 0.07); vidreCap.renderOrder = 2; scene.add(vidreCap);
  // l'ombra dels nivells: asseguda d'esquena, a la taula del costat de la paret de la càmera
  cx(43, 45.4, 0, 0.8, 4.6, 5.6, FUSTA); const nivells = ombra(scene, true); nivells.position.set(44.2, 0.95, 4.45); nivells.rotation.y = Math.PI;
  const paper = peca(scene, new THREE.BoxGeometry(0.4, 0.02, 0.3), '#e6dfcd', V(44.2, 0.82, 5.0)); const NIVELLS = V(44.2, 1, 4.0);
  // altres ombres que apunten, al fons (a contrallum)
  for (const x of [47.5, 56.6]) { const o = ombra(scene, true); o.position.set(x, 1.05, 0.25); }

  // ================= El canal =================
  sala(60, 90, 2.8); trav(90, 2.8, [3.9, FONS, 2.4]);
  // l'aigua (a sota, de 0 a PASSERA) i la barana de la passera
  const aigua = new THREE.Mesh(new THREE.BoxGeometry(29.6, 0.05, PASSERA - 0.1), new THREE.MeshStandardNodeMaterial({ color: new THREE.Color(AIGUA), roughness: 0.15, metalness: 0.1 })); aigua.position.set(75, 0.02, (PASSERA - 0.1) / 2); scene.add(aigua);
  cx(60, 90, 0, 1.05, PASSERA - 0.18, PASSERA - 0.12, FERRO);
  R('AQUÍ NO HI HA AIGUA.\nHI HA EXISTÈNCIES.', RETOLS.aigua, 1.9, 0.5); R('EL PERSONAL\nNO CORRE.', RETOLS.corre, 1.4, 0.5);
  /** Una comporta: la roda a la barana i, a l'aigua, la reixa que puja i baixa; la de la sortida, igual. */
  const comporta = (x: number, nom: string) => {
    const r = peca(scene, new THREE.TorusGeometry(0.22, 0.035, 8, 20), x === SORTIDA ? GROC : TOCA, V(x, 1.15, PASSERA - 0.05));
    const p = peca(scene, new THREE.BoxGeometry(0.15, 1.2, PASSERA - 0.3), FERRO, V(x, 0.1, (PASSERA - 0.1) / 2));
    placa(scene, nom, V(x, 1.55, PASSERA - 0.12), 0.8, 0.18, { fons: '#e8e4da', tinta: '#2a2c2e' }); return { roda: r, porta: p };
  };
  const comportes = COMPORTES.map((x, i) => comporta(x, 'MOLL ' + (i + 1)));
  const sortida = comporta(SORTIDA, 'SORTIDA · COMPTADOR');
  const corrent = aigua.material as THREE.MeshStandardNodeMaterial;

  // ================= L'hangar de les guardes =================
  sala(92, 152, 12, HANGAR); trav(152, 12, undefined, HANGAR);
  cx(90, 92, -G, 0, 3.9, FONS, TERRA); cx(90, 92, 2.8, 3.1, 3.9, FONS, SOSTRE); cx(90, 92, 0, 2.8, 3.6, 3.9, MUR); cx(90, 92, 0, 2.8, FONS, FONS + G, MUR);      // el pas entre el canal i l'hangar
  cx(92 - G / 2, 92 + G / 2, 0, 12, 0, 3.9, MUR); cx(92 - G / 2, 92 + G / 2, 0, 12, FONS, HANGAR, MUR); cx(92 - G / 2, 92 + G / 2, 2.8, 12, 3.9, FONS, MUR);
  const porta = solta(91.85, 92.15, 0, 2.8, 3.9, FONS, FERRO); cx(90.8, 91.2, 1.2, 1.55, 3.7, 3.85, '#3a3c3f', false); const LECTOR = V(91, 1.2, 4.6);
  // els molls: una plataforma i el número a terra; les guardes (models/guarda.glb), dretes, i el 4 buit
  const guardes: (THREE.Object3D | null)[] = MOLLS.map(() => null);
  MOLLS.forEach((x, i) => { cx(x - 4.5, x + 4.5, 0, 0.15, 3, 12.5, '#61666a', false); placa(scene, String(i + 1), V(x, 0.16, 13.2), 1.2, 1.2, { rx: -Math.PI / 2, fons: '#c9a43a', tinta: '#23211e' }); });
  void new GLTFLoader().loadAsync('models/guarda.glb').then((gl) => {
    MOLLS.forEach((x, i) => {
      if (i === 3) return; const g = gl.scene.clone(); g.position.set(x, GUARDA_Y, 7.5); g.rotation.y = -Math.PI / 2;        // l'escotilla, cap al moll
      g.traverse((o) => { if (o.name.includes('flama') || (i !== MOLL_IRI && o.name === 'numero')) o.visible = false; if (o instanceof THREE.Mesh) o.castShadow = true; }); scene.add(g); guardes[i] = g;
      // la matrícula: el model porta la de la Guarda 3 (node «numero»); les altres, la seva, a la placa de cada costat del dipòsit
      if (i !== MOLL_IRI) for (const s of [-1, 1]) placa(g, MATRICULES[i], V(s * 0.575, -2.27, 0.2), 0.9, 0.17, { ry: s * Math.PI / 2, fons: '#4a1c17', tinta: '#d8d3c6' });
    });
  });
  // les passarel·les: el pis (i els peus), les baranes i l'escala; a cada moll amb guarda. A peu d'escala, el pal del quadre del moll.
  MOLLS.forEach((x, i) => {
    if (i === 3) return; const P = PASSARELLA, x0 = x - 1.4, x1 = x + 1.5;
    cx(x0, x1, PIS - 0.06, PIS, PAS0, PAS1, P);
    for (const [px, pz] of [[x0 + 0.06, PAS1 - 0.06], [x1 - 0.06, PAS1 - 0.06], [x0 + 0.06, PAS0 + 0.06], [x1 - 0.06, PAS0 + 0.06]]) cx(px - 0.05, px + 0.05, 0.15, PIS - 0.06, pz - 0.05, pz + 0.05, P);
    cx(x0, x1, PIS, PIS + 1.0, PAS1 - 0.04, PAS1, P); cx(x0, x0 + 0.04, PIS, PIS + 1.0, PAS0, PAS1, P);                                     // la barana del davant i la del costat
    cx(x1, x1 + 0.04, PIS, PIS + 1.0, PAS0, ESC0, P);                                                                                       // la del costat de l'escala, fins on comença
    for (let k = 0; k < GRAONS; k++) cx(x1 + k * PETJA, x1 + (k + 1) * PETJA, 0.15, PIS - (k + 1) * (PIS - 0.15) / (GRAONS + 1), ESC0, PAS1, P);   // els graons, de dalt a baix
    { const llarg = (GRAONS + 1) * PETJA * PIS / (PIS - 0.15); b.rampa(V(x1, PIS, (ESC0 + PAS1) / 2), V(x1 + llarg, 0, (ESC0 + PAS1) / 2), PAS1 - ESC0 - 0.1); }      // (els graons, massa drets per al controlador: 1508)
    cx(x1, x1 + GRAONS * PETJA, PIS, PIS + 0.04, PAS1 - 0.04, PAS1, P, false);                                                            // (el passamà, de cara)
    cx(x + 4.35, x + 4.5, 0.15, 1.95, 11.35, 11.5, FERRO);                                                                               // el pal del quadre
  });
  // la Guarda 3: el precinte vermell, a la porta de l'escotilla; el rètol, a la barana. La porta (el node «escotilla» del model) s'obre amb obreEscotilla.
  const xi = MOLLS[MOLL_IRI], PE = PORTA_ESC(xi);
  cx(xi + 5.5, xi + 5.62, 0.15, 1.95, 11.35, 11.47, FERRO); placa(scene, 'GUARDA REVISADA,\nGUARDA PROVADA.', V(xi + 5.56, 1.55, 11.5), 1.1, 0.46, { fons: '#e8e4da', tinta: '#2a2c2e' });     // el rètol del moll 3 (la part 5 en treu la resposta)
  const precinte = peca(scene, new THREE.BoxGeometry(0.62, 0.16, 0.05), TOCA, PE.clone().add(V(0, -0.12, 0.09))); precinte.rotation.x = -0.16;
  const retolPrecinte = placa(scene, 'PRECINTAT FINS A REVISIÓ', V(xi, PIS + 0.78, PAS1 + 0.03), 1.6, 0.26, { fons: TOCA, tinta: '#f2efe4' }); const ESCOTILLA = V(xi, 2.85, 10.0);
  /** Obre (1) o tanca (0) la porta de l'escotilla de la Guarda 3: gira a la frontissa, cap enfora. */
  const EIX = V(0.158, 0.987, 0).normalize();
  const obreEscotilla = (k: number) => { const p = guardes[MOLL_IRI]?.getObjectByName('escotilla'); p?.quaternion.setFromAxisAngle(EIX, k * 1.75); };
  R('GUARDES · RECOLLIDA', V(122, 4.9, 0.08), 3, 0.6);

  b.fes();
  return { retolPrecinte, portaT, la6, cos6, carro, targeta, roda, RODA, INTERFON_T, raig, SIRENES, botons, RETOLS, passa, agulles, registre, REGISTRE, quadre, capTorn, nivells, paper, NIVELLS,
    comportes, sortida, corrent, porta, LECTOR, guardes, obreEscotilla, precinte, ESCOTILLA };
}
