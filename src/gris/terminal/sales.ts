/**
 * La part 4, la terminal Cabal (_esbossos/lluna-grisa/guio-terminal.md), en caixes grises. Com la cisterna: tot a terra (y = 0) i en fila al
 * llarg de x; z va de la paret del fons (0) a la de la càmera (FONS).
 *   el taller (0..24, alt i fondo) · el passadís de serveis (24..40; el lavabo, 24..28) · comptadors (40..60) · el canal (60..90) · l'hangar de les guardes (92..152)
 */
import * as THREE from 'three/webgpu';
import { interfon } from '../interfon';
import { carregaGlb } from '../glb';
import { mix, mx_noise_float, positionWorld, reflector, uniform, vec3 } from 'three/tsl';
import RAPIER from '@dimforge/rapier3d-compat';
import { Caixes, type Solta } from '../caixes';
import { aiguaDins } from '../aigua-dins';
import { ombra, peca, placa } from '../presa/sales';
import { PLANTA, llancadora } from '../llancadora';
import { placaSortida } from '../sortida';
import { feLector, fePinca } from '../eines-ma';
import { vesteix, type Vestit } from '../portes';
import { finestraGent } from '../finestra';
import { quadreTorns } from '../quadre-torns';
import { T } from '../veus';

export const FONS = 6.2, TALLER = 9, HANGAR = 16;
/** Els cinc molls de l'hangar (x del centre) i les seves comportes al canal. La Iri és al 3 (índex 2). */
export const MOLLS = [98, 110, 122, 134, 146], COMPORTES = [64, 69, 74, 79, 84], SORTIDA = 88, MOLL_IRI = 2;
/** (1783) El número pintat de cada moll: del 2 al 6 (l'1 no hi ha estat mai). La Guarda 3 és al 4, i el número s'ha de deduir. També a models/terminal.py. */
export const numMoll = (i: number): string => String(i + 2);
/** La matrícula de la guarda de cada moll (la 4, fora). La de la Guarda 3 la porta el model (models/guarda.py, MATRICULA). */
export const MATRICULES = ['G1-0388', 'G2-0402', 'G3-0417', 'G4-0433', 'G5-0451'];
/** La passera del canal: de z PASSERA a FONS; per sota, l'aigua. */
export const PASSERA = 3.9;
/** guarda.glb té l'origen al mig (y de −2,88 a 3,30; uns 6,9 × 6,2 × 4,2 m): dreta damunt del moll. */
export const GUARDA_Y = 0.15 + 2.88;
/** La passarel·la de cada moll, davant de l'escotilla de la guarda (que mira cap al moll, a 2,7 m): el pis a PIS, de z PAS0 a PAS1 i de x−1,4 a x+1,5;
 *  l'escala baixa cap a +x. Les caixes són de color PASSARELLA: models/terminal.py no les cou, i hi posa la reixa, les baranes i l'escala de ferro. */
export const PIS = 1.8, PAS0 = 9.6, PAS1 = 11.0, ESC0 = 9.95, GRAONS = 7, PETJA = 0.32, PASSARELLA = '#5c6167';
/** (1607, 1618) Sota la Guarda 3 no s'hi pot ficar (la Vet hi quedava tapada), però sense parets a l'aire: el que topa segueix el que es veu de
 *  la guarda fins a 1,6 m (guarda.glb, girada al moll): els dos motors de baix, el dipòsit del mig i la panxa, que passa per sobre del cap. */
export function cosGuarda3(mon: RAPIER.World): void { cosGuarda(mon, MOLL_IRI); }
/** (1692) El mateix cos, per a la guarda de qualsevol moll: amb la càmera lliure es veia que les altres es podien travessar. */
export function cosGuarda(mon: RAPIER.World, i: number): RAPIER.Collider[] {
  const x = MOLLS[i];
  return [[-1.35, 0.15, 4.0, 5.1], [-1.35, 0.15, 9.9, 11.0], [-1.7, 1.75, 6.4, 8.6], [-1.0, 1.5, 4.0, 11.0]].map(([x0, x1, z0, z1]) =>
    mon.createCollider(RAPIER.ColliderDesc.cuboid((x1 - x0) / 2, 0.8, (z1 - z0) / 2).setTranslation(x + (x0 + x1) / 2, 0.8, (z0 + z1) / 2).setFriction(0)));
}
/** (1692) La plataforma dels molls (0,15 m) no té cos: quant s'ha d'alçar el model de qui hi camina perquè les botes no s'hi enfonsin. */
export function alcaMoll(p: THREE.Vector3): number {
  const x = Math.min(...MOLLS.map((m) => Math.abs(p.x - m))), d = Math.min(4.5 - x, p.z - 3, 12.8 - p.z); return Math.max(0, 0.15 - Math.max(0, p.y)) * THREE.MathUtils.smoothstep(d, -0.12, 0.12);
}
/** Si una partida desada d'abans la deixa dins del cos d'una guarda, surt al davant. */
export const foraGuarda = (p: THREE.Vector3): THREE.Vector3 => { if (p.y < 1.5 && p.z > 3.6 && p.z < 11.4 && MOLLS.some((x, i) => i !== 3 && Math.abs(p.x - x) < 2.1)) p.z = 12.2; return p; };
/** L'escotilla (models/guarda.py), amb la guarda girada cap al moll: el centre de la porta, i on s'hi toca des de la passarel·la. */
export const PORTA_ESC = (x: number) => V(x, 2.74, 9.36);

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
// Cabal és de la Kessel com Nimbus, però més vella i humida: grisos més foscos i una mica verds
const MUR = '#9a9e9c', TERRA = '#717672', SOSTRE = '#b5b9b7', FERRO = '#5b626a', FUSTA = '#9a8463', TOCA = '#c8452e', GROC = '#d8b13a', AIGUA = '#2e4a45', BANC = '#9a8465';

/** L'esfera d'un comptador que suma (per això l'agulla no para, i no hi ha cap tros vermell: 1937): graus de 0 a 100, el nom i «m³ × 1000». */
/** (2084) El full de la dona de Lessa: on és l'aigua, escrit un cop i un altre, amb guix i llapis; el darrer, a mig fer. */
function fullNivells(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const g = c.getContext('2d')!; g.fillStyle = '#d9d1bd'; g.fillRect(0, 0, 512, 384);
  g.strokeStyle = 'rgba(90,110,130,.28)'; g.lineWidth = 1.5; for (let y = 46; y < 384; y += 38) { g.beginPath(); g.moveTo(18, y); g.lineTo(494, y); g.stroke(); }
  const [a, b, k] = T.retols.terminal.full; g.fillStyle = '#2f3138'; for (let i = 0; i < 8; i++) { g.save(); g.translate(30 + (i * 37) % 11, 40 + i * 38); g.rotate(-0.012 + (i * 53 % 7) * 0.004); g.globalAlpha = 0.62 + (i * 31 % 5) * 0.08; g.font = `italic ${25 + i % 3}px "Segoe Script", "Comic Neue", "URW Chancery L", cursive`; g.fillText(i < 7 ? `${a}   ${b}   ${k}` : a, 0, 0); if (i % 3 === 1) { g.strokeStyle = '#2f3138'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-4, -8); g.lineTo(380, -11); g.stroke(); } g.restore(); }
  g.globalAlpha = 0.5; g.fillStyle = '#f5f1e6'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse((i * 197) % 512, (i * 131) % 384, 9 + i % 13, 4 + i % 6, i, 0, 7); g.globalAlpha = 0.12 + (i % 4) * 0.05; g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function esferaTex(nom: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.fillStyle = '#ebe4d2'; g.fillRect(0, 0, 512, 512);
  const gr = g.createRadialGradient(256, 256, 120, 256, 256, 280); gr.addColorStop(0, 'rgba(90,70,40,0)'); gr.addColorStop(1, 'rgba(90,70,40,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  g.translate(256, 256); g.strokeStyle = '#23211e'; g.fillStyle = '#23211e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i <= 50; i++) { const a = -Math.PI * 0.75 + i / 50 * Math.PI * 1.5, r0 = i % 5 ? 205 : 185; g.lineWidth = i % 5 ? 2 : 5; g.beginPath(); g.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); g.lineTo(Math.sin(a) * 225, -Math.cos(a) * 225); g.stroke();
    if (!(i % 10)) { g.font = '600 34px system-ui, sans-serif'; g.fillText(String(i * 2), Math.sin(a) * 150, -Math.cos(a) * 150); } }
  g.fillStyle = '#23211e'; g.font = '700 38px system-ui, sans-serif'; const cap = (t: string, px: number, pes: number, y: number, ample: number) => { g.font = `${pes} ${px}px system-ui, sans-serif`; const w = g.measureText(t).width; if (w > ample) g.font = `${pes} ${px * ample / w}px system-ui, sans-serif`; g.fillText(t, 0, y); };      // (1754) sense trepitjar el 0 ni el 100
  cap(nom, 38, 700, 74, 220); const [u, casa] = T.retols.terminal.unitats.split(' · '); cap(u, 22, 500, 110, 130); if (casa) cap(casa, 20, 600, 138, 150);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** (1754) L'agulla d'una esfera de radi `r`: punxeguda, amb el contrapès i el botó del mig. Gira en z i, en repòs, mira amunt. */
export function agullaEsfera(scene: THREE.Object3D, p: THREE.Vector3, r: number): THREE.Mesh {
  const s = new THREE.Shape(), w = r * 0.032; s.moveTo(0, r * 0.84); s.lineTo(w, r * 0.08); s.lineTo(w * 0.8, -r * 0.12); s.absarc(0, -r * 0.2, w * 2, Math.PI * 0.35, Math.PI * 0.65, true); s.lineTo(-w * 0.8, -r * 0.12); s.lineTo(-w, r * 0.08); s.closePath();
  const a = peca(scene, new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false }), '#23211e', p);
  const b = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.026], [r * 0.03, 0.025], [r * 0.055, 0.018], [r * 0.06, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 24).rotateX(Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#8f7a4a', roughness: 0.35, metalness: 0.7, side: THREE.DoubleSide })); a.add(b); return a;
}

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
  // (1692) els pilars de les dues parets i els armaris del sud (models/terminal.py, taller_sud): el model és cuit, aquí només hi ha el que topa
  for (const [xs, z0, z1] of [[[0.3, 7.4, 11.4, 18.4, 23.7], 0, 0.28], [[0.3, 12.4, 18.4, 23.7], TALLER - 0.28, TALLER]] as const) for (const x of xs) solta(x - 0.15, x + 0.15, 0, 5.4, z0, z1, FERRO).mesh.visible = false;
  solta(13.6, 17.2, 0, 1.95, TALLER - 0.51, TALLER, FERRO).mesh.visible = false;
  // la 6, al mig: la mateixa llançadora de Nimbus (en caixes), que la grua s'endú al fons
  const la6 = llancadora('6'); scene.add(la6);
  la6.position.set(8, 0, 4.8);
  const cos6 = b.prisma(PLANTA, 8, 0, 4.8, 3);
  const cos6b = b.prisma(PLANTA, 3, 0, 4.8, 3); cos6b.solida(false);     // on la deixa la grua
  // la grua: la biga al sostre i el carro
  cx(1, 23, 5.4, 5.7, 4.6, 5.0, FERRO, false); const carro = peca(scene, new THREE.BoxGeometry(1, 0.5, 1), GROC, V(8, 5.1, 4.8));
  const cables = [-0.6, 1.6].map((dx) => { const c = peca(scene, new THREE.CylinderGeometry(0.025, 0.025, 1, 6), '#2a2b2d', V(8 + dx, 4.4, 4.8)); c.geometry.translate(0, -0.5, 0); c.userData.dx = dx; c.visible = false; return c; });
  vesteix('grua', [{ nom: 'carro', pare: carro, grisos: [carro] }], 'grua');      // (1630)
  // els bancs i el banc de la pinça, la roda groga i el rètol
  cx(13, 17, 0, 0.9, 0.2, 1.1, BANC); cx(13, 17, 0.9, 2.4, 0.02, 0.2, FERRO);      // (1596) el banc, a l'acabat, és de debò (models/terminal.py, banc)
  const pinca = fePinca(); pinca.position.set(49.9, 0.81, 0.75); scene.add(pinca); pinca.visible = false;
  const roda = peca(scene, new THREE.TorusGeometry(1.4, 0.16, 10, 36), GROC, V(20.5, 1.75, 1.0)); cx(19, 22, 0, 0.3, 0.3, 1.7, FERRO); cx(19.1, 19.3, 0.3, 3.4, 0.9, 1.1, FERRO, false); cx(21.7, 21.9, 0.3, 3.4, 0.9, 1.1, FERRO, false);
  for (const a of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) { const r = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 0.12), roda.material); r.rotation.z = a; roda.add(r); }
  solta(19, 22.1, 0, 3.4, 0.55, 1.3, FERRO).mesh.visible = false;      // (1696) la roda, que es travessava
  const RODA = V(20.5, 1.2, 2.2);
  // l'interfon del taller, i una finestra al fons amb el raig
  interfon(scene, V(12.4, 1.37, 0.02), 0, 2.2); const INTERFON_T = V(12.4, 1.2, 0.6);
  const finestra = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.2), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#8b939a') })); finestra.position.set(4, 3.4, 0.02); scene.add(finestra);
  const raig = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 2.2), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color('#d2ebff') })); raig.position.set(4.6, 3.4, 0.03); scene.add(raig);

  // ================= El passadís de serveis (i el lavabo) =================
  sala(24, 40, 3.2); trav(40, 3.6, [2.2, 4.2, 2.4]);      // (1973: fins al sostre dels comptadors, que és més alt; a sobre de l'obertura s'hi veia la vora del del passadís)
  cx(28 - G / 2, 28 + G / 2, 0, 3.2, 0, 3.4, MUR);                                                         // el lavabo: un envà fins a mig passadís
  cx(24.4, 25.6, 0, 0.85, 0.1, 0.7, '#c9ccce'); cx(26.4, 27.6, 0, 0.85, 0.1, 0.7, '#c9ccce'); cx(24.4, 27.6, 1.4, 2.2, 0.02, 0.06, '#b9bdc0', false);
  // les piques i les aixetes (només amb les caixes grises: a l'acabat són de models/terminal.py, piques(), 1630) i el mirall (1512)
  const piques = new THREE.Group(); scene.add(piques);
  { const esmalt = new THREE.MeshStandardNodeMaterial({ color: '#dfe2e0', roughness: 0.18, metalness: 0.05, side: THREE.DoubleSide }), crom = new THREE.MeshStandardNodeMaterial({ color: '#c9cdd0', roughness: 0.15, metalness: 1 });
    const bol = new THREE.LatheGeometry([0, 0.05, 0.12, 0.2, 0.25, 0.27, 0.28].map((r, i) => new THREE.Vector2(r, -0.12 + i * 0.022)), 24);
    for (const x of [25, 27]) {
      const m = new THREE.Mesh(bol, esmalt); m.scale.set(1, 1, 0.8); m.position.set(x, 0.86, 0.42); m.receiveShadow = true; piques.add(m);
      const fons = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshStandardNodeMaterial({ color: '#3a3836', roughness: 0.4 })); fons.rotation.x = -Math.PI / 2; fons.position.set(x, 0.745, 0.42); piques.add(fons);
      const peu = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 10), crom); peu.position.set(x, 0.94, 0.14); piques.add(peu);
      const broc = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 8), crom); broc.rotation.x = Math.PI / 2; broc.position.set(x, 1.02, 0.21); piques.add(broc);
      for (const d of [-0.09, 0.09]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8), crom); c.position.set(x + d, 0.88, 0.13); piques.add(c); }
    }
    const marc = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.9, 0.04), new THREE.MeshStandardNodeMaterial({ color: '#4f5456', roughness: 0.5, metalness: 0.6 })); marc.position.set(26, 1.8, 0.07); scene.add(marc);
    const mirall = new THREE.Mesh(new THREE.PlaneGeometry(3.14, 0.74), new THREE.MeshBasicNodeMaterial());
    mirall.position.set(26, 1.8, 0.095); scene.add(mirall);
    // (2115) un mirall de debò, vell i entelat; només es pinta quan es veu
    const reflex = reflector({ resolutionScale: 0.4 }); reflex.target.position.copy(mirall.position); scene.add(reflex.target); (mirall.material as THREE.MeshBasicNodeMaterial).colorNode = mix(reflex.rgb.mul(vec3(0.4, 0.48, 0.5)), vec3(0.11, 0.12, 0.115), mx_noise_float(positionWorld.mul(vec3(2.2, 5, 1))).mul(0.16).add(0.2).clamp(0.06, 0.4));
    // la taca de l'humitat a les vores del mirall
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d')!; const gr = g.createRadialGradient(128, 32, 20, 128, 32, 140); gr.addColorStop(0, 'rgba(40,40,30,0)'); gr.addColorStop(1, 'rgba(40,40,30,0.75)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    const taca = new THREE.Mesh(new THREE.PlaneGeometry(3.14, 0.74), new THREE.MeshBasicNodeMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); taca.position.set(26, 1.8, 0.098); scene.add(taca); }
  // el quadre de sirenes: sis botons, el del taller i els dels cinc molls
  cx(32.4, 36.6, 0.9, 2.2, 0.02, 0.18, FERRO, false);
  const SIRENES = [-1, 0, 1, 2, 3, 4].map((k, i) => V(32.8 + i * 0.68, 1.45, 0.25));
  const botons = SIRENES.map((p, i) => { const m = peca(scene, new THREE.CylinderGeometry(0.09, 0.09, 0.08, 14), i ? TOCA : '#7c8085', p); m.rotation.x = Math.PI / 2; return m; });
  SIRENES.forEach((p, i) => i && placa(scene, T.retols.terminal.moll.replace('{n}', numMoll(i - 1)), p.clone().add(V(0, -0.33, -0.045)), 0.5, 0.14, { fons: '#e8e4da', tinta: '#2a2c2e' }));
  vesteix('sirenes', [{ nom: 'sirenes', pare: scene, pos: V(34.5, 1.55, 0.18), grisos: [] }, ...botons.map((m, i) => ({ nom: i ? 'polsadorV' : 'polsadorG', pare: scene, pos: V(SIRENES[i].x, 1.45, 0.25), grisos: [m] }))], 'quadres');      // (1753, models/trastos.py)
  const passa = ombra(scene, false, false, 'a'); passa.scale.setScalar(1.06); passa.position.set(34, 1.06, 0.5); passa.visible = false;

  // ================= Comptadors =================
  sala(40, 60, 3.6); trav(60, 3.6, [3.9, FONS, 2.4]); const portaF = solta(59.85, 60.15, 0, 2.4, 4.05, 6.05, FERRO), marcF = new THREE.Group(); portaF.mesh.scale.z = marcF.scale.z = 1.15; marcF.position.set(60, 1.2, 5.05); scene.add(marcF);      // la porta de fora: al canal ja no s'hi passa per dins
  // els rellotges: Aqua, Ferrum, Terra-2 i Lessa
  const RELLOTGES = T.retols.terminal.rellotges;
  const agulles = RELLOTGES.map((t, i) => {
    const x = 41.8 + i * 2.1; cx(x - 0.7, x + 0.7, 1.1, 2.5, 0.02, 0.14, '#e6dfcd', false); placa(scene, t, V(x, 2.65, 0.03), 1.2, 0.22);
    const esfera = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), new THREE.MeshStandardNodeMaterial({ map: esferaTex(t), roughness: 0.35 })); esfera.position.set(x, 1.8, 0.145); scene.add(esfera);
    const bisell = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 48), new THREE.MeshStandardNodeMaterial({ color: '#7d7466', roughness: 0.35, metalness: 0.8 })); bisell.position.set(x, 1.8, 0.15); scene.add(bisell);
    return agullaEsfera(scene, V(x, 1.8, 0.16), 0.6);
  });
  // la taula de Manteniment, amb el registre de precintes
  cx(49.6, 52, 0, 0.8, 0.3, 1.2, FUSTA); const registre = peca(scene, new THREE.BoxGeometry(0.5, 0.04, 0.35), '#e6dfcd', V(50.8, 0.82, 0.75));
  const REGISTRE = V(50.8, 1, 1.6);
  // el quadre de torns, i el vidre del cap de torn
  cx(53, 56, 1.0, 2.4, 0.02, 0.12, '#e6dfcd', false); const quadre = quadreTorns([null, null, null], V(54.5, 1.7, 0.13)); scene.add(quadre);
  finestraGent(scene, V(58.2, 1.35, 0.02), 1.8, 1.4, { peus: -1.35, marc: 'marcTorn', home: 'b', alt: 1.06, terra: 0, recorregut: 0.4 });
  // la taula de la d'existències, a tocar de la paret de la càmera (1972: ella és de debò, a terminal/main.ts, dreta i de cara: l'ombra plana, des de dalt, semblava una taca)
  cx(43, 45.4, 0, 0.8, 4.6, 5.6, FUSTA);
  const paper = peca(scene, new THREE.BoxGeometry(0.4, 0.012, 0.3), '#cfc8b6', V(44.14, 0.81, 4.84)); const NIVELLS = V(44.2, 1, 4.7);
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.29).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardNodeMaterial({ map: fullNivells(), roughness: 0.9 })); m.position.y = 0.007; m.receiveShadow = true; paper.add(m); }      // (2084) cap a ella

  // ================= El canal =================
  sala(60, 90, 2.8); trav(90, 2.8, [3.9, FONS, 2.4]);
  // l'aigua (a sota, de 0 a PASSERA) i la barana de la passera
  const toAigua = uniform(new THREE.Color(AIGUA));
  const aigua = new THREE.Mesh(new THREE.PlaneGeometry(29.6, PASSERA - 0.18).rotateX(-Math.PI / 2), aiguaDins({ x0: 60.15, x1: 89.85, z0: 0, z1: PASSERA - 0.18, fons: -0.75, sostre: 2.8, llums: [64, 70, 76, 82, 88].map((x) => [x, 5, 0.7, 0.16]), claror: 0.62, corre: 0.35, to: toAigua.mul(0.75) as any })); aigua.position.set(75, 0.045, (PASSERA - 0.18) / 2); scene.add(aigua);
  cx(60, 90, 0, 1.05, PASSERA - 0.18, PASSERA - 0.12, FERRO);
  /** Una comporta: la roda a la barana i, a l'aigua, la fulla que puja i baixa; la de la sortida, igual. (El model, a portes.ts.) */
  const vestits: Vestit[] = [];
  const comporta = (x: number, nom?: string) => {
    const r = peca(scene, new THREE.TorusGeometry(0.24, 0.03, 8, 28), x === SORTIDA ? GROC : TOCA, V(x, 1.12, PASSERA + 0.12));
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) { const radi = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.03), r.material); radi.rotation.z = a; r.add(radi); }
    const boto = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), r.material); boto.rotation.x = Math.PI / 2; r.add(boto);
    const fixes = [peca(scene, new THREE.CylinderGeometry(0.06, 0.08, 1.0, 10), FERRO, V(x, 0.5, PASSERA + 0.05)), peca(scene, new THREE.BoxGeometry(0.2, 0.2, 0.16), FERRO, V(x, 1.05, PASSERA + 0.05))];
    const p = new THREE.Group(); p.position.set(x, 0.1, (PASSERA - 0.1) / 2); scene.add(p); const fe = new THREE.MeshStandardNodeMaterial({ color: new THREE.Color('#3f4549'), roughness: 0.5, metalness: 0.6 });
    const pp = (w: number, h: number, d: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fe); o.position.set(0, y, z); o.castShadow = o.receiveShadow = true; p.add(o); };
    pp(0.16, 0.12, PASSERA - 0.3, 0.55, 0); pp(0.16, 0.12, PASSERA - 0.3, -0.55, 0); pp(0.16, 0.12, PASSERA - 0.3, 0, 0);
    for (let k = 0; k <= 8; k++) pp(0.06, 1.2, 0.05, 0, -(PASSERA - 0.4) / 2 + k * (PASSERA - 0.4) / 8);
    // les guies a banda i banda, fins dalt
    for (const dx of [-0.14, 0.14]) fixes.push(peca(scene, new THREE.BoxGeometry(0.06, 2.0, 0.1), FERRO, V(x + dx, 0.9, 0.08)));
    vestits.push({ nom: x === SORTIDA ? 'rodaS' : 'roda', pare: r, grisos: [r] }, { nom: 'fulla', pare: p, grisos: [...p.children] }, { nom: 'peu', pare: scene, pos: V(x, 0, 0), grisos: fixes });
    // (1978) oberta o tancada, d'un cop d'ull: el llum del costat del rètol, verd quan la fulla és a dalt
    { peca(scene, new THREE.BoxGeometry(0.15, 0.2, 0.05), '#23282b', V(x + 0.52, 1.55, PASSERA - 0.14)); const m = new THREE.MeshBasicNodeMaterial(), l = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 18).rotateX(Math.PI / 2), m); l.position.set(x + 0.52, 1.55, PASSERA - 0.105); l.onBeforeRender = () => { if (p.position.y > 0.25)      /* (2046: vermell, quan és tancada del tot) */ m.color.setRGB(0.25, 2.2, 0.7); else m.color.setRGB(2.4, 0.22, 0.12); }; scene.add(l); }
    if (nom) placa(scene, nom, V(x, 1.55, PASSERA - 0.122), 0.8, 0.2, { fons: '#e8e4da', tinta: '#2a2c2e' }); else placaSortida(scene, V(x, 1.55, PASSERA - 0.122), 0.44, 0.22); return { roda: r, porta: p };
  };
  const comportes = COMPORTES.map((x, i) => comporta(x, T.retols.terminal.moll.replace('{n}', numMoll(i))));
  const sortida = comporta(SORTIDA);
  // (1696) les rodes surten de la barana: un cos amb els costats en rampa, perquè corrent a tocar de la barana hi llisqui i no s'hi aturi
  for (const x of [...COMPORTES, SORTIDA]) b.prisma([[-0.7, 0], [-0.25, 0.42], [0.25, 0.42], [0.7, 0]], x, 0, PASSERA - 0.12, 1.4);
  const corrent = { color: toAigua.value as THREE.Color };

  // ================= L'hangar de les guardes =================
  sala(92, 152, 12, HANGAR); trav(152, 12, undefined, HANGAR);
  cx(90, 92, -G, 0, 3.9, FONS, TERRA); cx(90, 92, 2.8, 3.1, 3.9, FONS, SOSTRE); cx(90, 92, 0, 2.8, 3.6, 3.9, MUR); cx(90, 92, 0, 2.8, FONS, FONS + G, MUR);      // el pas entre el canal i l'hangar
  cx(92 - G / 2, 92 + G / 2, 0, 12, 0, 3.9, MUR); cx(92 - G / 2, 92 + G / 2, 0, 12, FONS, HANGAR, MUR); cx(92 - G / 2, 92 + G / 2, 2.8, 12, 3.9, FONS, MUR);
  const porta = solta(91.85, 92.15, 0, 2.8, 3.9, FONS, FERRO); cx(90.8, 91.2, 1.2, 1.55, 3.7, 3.85, '#3a3c3f', false); const LECTOR = V(91, 1.2, 4.6), lector = feLector(); lector.g.position.set(91, 1.37, 3.9); scene.add(lector.g);
  vesteix('canal', [...vestits, { nom: 'portaC', pare: porta.mesh, grisos: [porta.mesh] }, { nom: 'marcC', pare: scene, pos: V(92, 1.4, (3.9 + FONS) / 2), grisos: [] }]);
  vesteix('porta', [{ nom: 'porta', pare: portaT.mesh, grisos: [portaT.mesh] }, { nom: 'marc', pare: scene, pos: V(24, 1.2, 3.2), grisos: [] },
    { nom: 'porta', pare: portaF.mesh, grisos: [portaF.mesh] }, { nom: 'marc', pare: marcF, grisos: [] }]);
  // (1976) el sòcol de la paret del fons surt un pam i no topava: s'hi ficava la Vet, i la càmera el veia per dins
  solta(92.15, 151.85, 0, 12, 0, 0.24, FERRO).mesh.visible = false;
  // (1696) els muntants de la paret del fons
  for (const x of MOLLS) { solta(x + 2.95, x + 3.65, 0, 4, 0, 0.7, FERRO).mesh.visible = false; solta(x + 5.65, x + 6.35, 0, 4, 0, 0.5, FERRO).mesh.visible = false; }
  // els molls: una plataforma i el número a terra; les guardes (models/guarda.glb), dretes, i el 4 buit
  const guardes: (THREE.Object3D | null)[] = MOLLS.map(() => null);
  MOLLS.forEach((x, i) => { cx(x - 4.5, x + 4.5, 0, 0.15, 3, 12.5, '#61666a');      /* (s'hi puja: si no, la Vet hi caminava amb les botes enfonsades) */ solta(x - 4.5, x + 4.5, 0, 0.15, 12.5, 12.8, FERRO).mesh.visible = false;      /* (la vora de fora, que surt 0,3) */ placa(scene, numMoll(i), V(x, 0.012, 13.5), 1.2, 1.2, { px: 420, rx: -Math.PI / 2, fons: '#c9a43a', tinta: '#23211e' }); });
  // (1692) la vora de les plataformes: a l'acabat és negra (la càmera d'abans no la veia)
  { const v: { nom: string; pare: THREE.Object3D; grisos: [] }[] = [], vora = (nom: string, x: number, z: number, gir: number) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = gir; scene.add(g); v.push({ nom, pare: g, grisos: [] }); };
    for (const x of MOLLS) { vora('voraF', x, 3, Math.PI); vora('voraF', x, 12.8, 0);      /* (amb la franja de perill, que surt 0,3 enfora) */ for (const s of [-1, 1]) vora('voraL', x + s * 4.5, 7.75, s * Math.PI / 2); }
    vesteix('metall', v, 'trastos'); }
  void carregaGlb.loadAsync('models/guarda.glb').then((gl) => {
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
    cx(x + 4.4, x + 4.45, 0.15, 1.9, 11.42, 11.47, FERRO);                                                                               // el pal del quadre
  });
  // la Guarda 3: el precinte vermell, a la porta de l'escotilla. La porta (el node «escotilla» del model) s'obre amb obreEscotilla.
  const xi = MOLLS[MOLL_IRI], PE = PORTA_ESC(xi);
  solta(xi + 3.8, xi + 5.05, 0, 1.9, 11.32, 11.55, FERRO).mesh.visible = false;      // (1696) el quadre, amb el seu pal
  // (1977, 2022) la capsa del rètol, a les dues parts: el text el pinta cadascuna
  { const o = peca(scene, new THREE.BoxGeometry(1.16, 0.78, 0.05), '#4b5257', V(xi + 4.42, 1.5, 11.5)); o.castShadow = true; for (const y of [-0.2, 0.2]) peca(scene, new THREE.BoxGeometry(0.9, 0.05, 0.03), '#32383c', V(xi + 4.42, 1.5 + y, 11.465)); }
  // (2022) per sota de la passarel·la no s'hi passa dreta: el cap en travessava el pis
  MOLLS.forEach((x, i) => { if (i !== 3) solta(x - 1.3, x + 1.5, 1.25, PIS - 0.08, PAS0 + 0.05, PAS1 - 0.1, FERRO).mesh.visible = false; });
  // (2025) la passera de dalt: una escala de mà al costat de la porta d'emergència, i el replà que passa per sobre fins a una porta petita
  { const Y = 3.3, x = 92.13, zE = 2.55, A = 1.15, G_ = '#5c6167', C_ = '#c9a43a', c = (w: number, h: number, d: number, px: number, py: number, pz: number, col: string) => peca(scene, new THREE.BoxGeometry(w, h, d), col, V(px, py, pz)), tub = (l: number, p: THREE.Vector3, eix: 'x' | 'y' | 'z', r = 0.022, col = C_) => peca(scene, new THREE.CylinderGeometry(r, r, l, 10).rotateZ(eix === 'x' ? Math.PI / 2 : 0).rotateX(eix === 'z' ? Math.PI / 2 : 0), col, p);
    for (const s_ of [-1, 1]) { tub(Y + 1.0, V(x + 0.2, (Y + 1.0) / 2, zE + s_ * 0.24), 'y'); for (const y of [0.5, 2.6]) tub(0.2, V(x + 0.1, y, zE + s_ * 0.24), 'x', 0.016); }
    for (let y = 0.3; y < Y + 0.02; y += 0.3) tub(0.48, V(x + 0.2, y, zE), 'z', 0.016);
    for (let z = zE + 0.38; z < 6.0; z += 0.12) c(A, 0.035, 0.05, x + A / 2, Y, z, G_);      // (el pis, de travessers: s'hi veu a través)
    for (const px of [x + 0.03, x + A - 0.03]) c(0.06, 0.12, 6.0 - zE - 0.3, px, Y - 0.03, (zE + 0.3 + 6.0) / 2, G_);
    for (const z of [zE + 0.4, 4.4, 5.95]) { c(A, 0.07, 0.07, x + A / 2, Y - 0.12, z, G_); const t = tub(1.35, V(x + A * 0.42, Y - 0.52, z), 'y', 0.025, G_); t.rotation.z = -0.86; tub(1.0, V(x + A - 0.04, Y + 0.5, z), 'y'); }
    for (const h of [0.5, 1.0]) { tub(6.0 - zE - 0.4, V(x + A - 0.04, Y + h, (zE + 0.4 + 5.95) / 2), 'z'); tub(A - 0.06, V(x + A / 2, Y + h, 5.95), 'x'); }
    c(0.06, 1.95, 0.95, x + 0.03, Y + 1.0, 4.9, '#3b4044'); c(0.05, 1.8, 0.8, x + 0.06, Y + 0.95, 4.9, '#5f7d8c'); tub(0.16, V(x + 0.12, Y + 0.95, 5.2), 'y', 0.014, '#c9ccc8'); solta(x, x + 0.3, 0, 2, zE - 0.3, zE + 0.3, FERRO).mesh.visible = false; }
  const precinte = peca(scene, new THREE.BoxGeometry(0.62, 0.16, 0.05), TOCA, PE.clone().add(V(0, -0.12, 0.09))); precinte.rotation.x = -0.16;
  const retolPrecinte = placa(scene, T.retols.terminal.precintat, V(xi, PIS + 0.78, PAS1 + 0.03), 1.6, 0.26, { fons: TOCA, tinta: '#f2efe4' }); const ESCOTILLA = V(xi, 2.85, 10.0);
  /** Obre (1) o tanca (0) la porta de l'escotilla de la Guarda 3: gira a la frontissa, cap enfora. */
  const EIX = V(0.158, 0.987, 0).normalize();
  let fulla: THREE.Object3D | undefined;      // (guardada: a l'escena de la trobada la porta surt sola, sense la guarda)
  const obreEscotilla = (k: number) => { const p = fulla ??= guardes[MOLL_IRI]?.getObjectByName('escotilla'); p?.quaternion.setFromAxisAngle(EIX, k * 1.75); };

  b.fes();
  return { retolPrecinte, portaT, la6, cos6, cos6b, carro, cables, piques, pinca, roda, RODA, INTERFON_T, raig, SIRENES, botons, passa, agulles, registre, REGISTRE, quadre, paper, NIVELLS,
    comportes, sortida, corrent, porta, LECTOR, lector, guardes, obreEscotilla, precinte, ESCOTILLA };
}
