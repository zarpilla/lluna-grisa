/**
 * El que surt mentre el llac baixa (acte 3, tasca 1394): les dates al costat de les marques de nivell de la paret (presa.py, nivells()), el
 * camí empedrat de la riba dreta, que baixava a la vall abans que hi hagués presa i ara s'hi talla, el rètol amb el nom esborrat, i el llum i
 * l'ombra de la finestra de la caseta (la finestra, a finestra.ts), i la pila de material per amagar-se'n. El que passa és a guio.ts; aquí només hi ha les coses.
 */
import * as THREE from 'three/webgpu';
import { PILA, PRESA } from './mides';
import { carregaPeces } from './peces';
import { GIR_PRESA, dePresa } from './vall';
import { aPresa } from './zones';
import { T } from './veus';
import { finestraGent, type Finestra } from './finestra';

/** Les marques: alçada i el que hi ha pintat al costat. Les de baix, velles; la de 12, la d'ara; les de dalt, el que volen. La de 3,3 la pinto jo (no és a presa.py). */
const MARQUES: [number, string][] = [[3.3, '2·IX·12'], [5.7, '14·III·19'], [7.9, '30·VI·24'], [9.4, '8·II·27'], [12.05, '21·X·31'], [14.1, T.retols.llac.previst], [16.9, T.retols.llac.previst]];
/** El camí, en coordenades de la presa (al llarg, cap al llac): baixa per la riba dreta i s'acaba contra la paret. */
const CAMI: [number, number][] = [[90, 40], [80, 45], [72, 50], [64, 55], [56, 52], [46, 44], [36, 36], [26, 24], [17, 12], [11, 6.2]];
const RETOL = { llarg: 66, llac: 58.5 };
/** La finestra del costat de la caseta que mira al quadre del desguàs (presa.py: caseta a -16,5, 8,5 × 5,2). */
const FINESTRA = { x: -12.18, y: 24.72, z: -0.4, w: 2.5, h: 1.42 };

/** Darrere de la pila, mirat des de la caseta: on l'Iri no es veu. */
export const DARRERE_PILA = { x: PILA.x + 2, z: PILA.z };
/** Una partida desada abans que hi hagués la pila podia tenir l'Iri o la bici allà mateix: surten al costat, al mig del pas. */
export function foraDeLaPila(p: THREE.Vector3): THREE.Vector3 {
  const { llarg, llac } = dePresa(p.x, p.z); if (p.y < 21.5 || p.y > 27 || Math.abs(llarg - PILA.x) > PILA.w / 2 + 0.5 || Math.abs(llac - PILA.z) > PILA.d / 2 + 0.5) return p;
  return aPresa(llarg, p.y, PILA.z + PILA.d / 2 + 1);
}

export class Buidatge {
  readonly grup = new THREE.Group();
  /** On és el rètol, al món (per tocar-lo i per a les pistes). */
  readonly retol: THREE.Vector3;
  /** A quina alçada de l'aigua es comença a veure el rètol, i quan surt el tros de camí del mig. */
  readonly surtRetol: number; readonly surtCami: number;
  /** Qui mira ha vist l'Iri: es queda de cara i no gira el cap. */
  fixa = false;
  private finestra: Finestra; private llumV = 0; private llumA = 0; private ombraZ = -2; private ombraFi = -2; private ombraV = 0; private parada = 0;

  constructor(fora: THREE.Object3D, alcada: (x: number, z: number) => number) {
    fora.add(this.grup);
    const presa = new THREE.Group(); presa.position.set(PRESA.x, 0, PRESA.z); presa.rotation.y = GIR_PRESA; this.grup.add(presa);
    // les dates, pintades amb calç al costat de l'escala de nivell, i la ratlla de la més baixa
    for (const [y, t] of MARQUES) { const o = pintat(t, 2.65, 0.684, t === T.retols.llac.previst ? '#3a1712' : '#211e1a');      // (2094) fosques: amb calç, contra la paret clara no es llegien
      o.position.set(-1.8, y + 0.36, 4.035);      // (2143: passat el regle, que les tapava)
      presa.add(o); }
    { const o = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 0.1), new THREE.MeshStandardNodeMaterial({ color: '#cfcabb', roughness: 0.95 })); o.position.set(-5.5, 3.3, 4.03); presa.add(o); }
    void carregaPeces('material', 'material', ['pila']).then(({ pila }) => { pila.position.set(PILA.x, 23.2, PILA.z); presa.add(pila); });
    // el camí: llambordes, les de baix més colgades de fang (en falten més)
    const pts = CAMI.map(([x, z]) => aPresa(x, 0, z)), rnd = aleatori(7), q: THREE.Matrix4[] = [], col: THREE.Color[] = [];
    const amunt = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), pla = new THREE.Quaternion();
    const llamborda = new THREE.Color("#66625b"), fang = new THREE.Color('#5a5045');
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], l = a.distanceTo(b), dir = b.clone().sub(a).normalize(), costat = new THREE.Vector3(-dir.z, 0, dir.x), gir = Math.atan2(dir.x, dir.z);
      for (let s = 0; s < l; s += 0.46) for (let k = -2.5; k <= 2.5; k++) {
        const p = a.clone().addScaledVector(dir, s + (k % 2 ? 0.23 : 0)).addScaledVector(costat, k * 0.44 + (rnd() - 0.5) * 0.06), y = alcada(p.x, p.z), baix = THREE.MathUtils.smoothstep(y, 4, 1.9);
        if (rnd() < 0.12 + baix * 0.5 || (Math.abs(k) > 2 && rnd() < 0.4)) continue;
        // (1762) ajagudes al pendent: la mitja volta que va de la vertical a la normal del terreny (si no, feien esglaons)
        pla.setFromUnitVectors(amunt, n.set(alcada(p.x - 0.4, p.z) - alcada(p.x + 0.4, p.z), 0.8, alcada(p.x, p.z - 0.4) - alcada(p.x, p.z + 0.4)).normalize());
        q.push(new THREE.Matrix4().compose(p.setY(y + 0.03 - baix * 0.05), pla.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.12, gir + (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.12))), new THREE.Vector3(0.8 + rnd() * 0.3, 0.7 + rnd() * 0.6, 0.85 + rnd() * 0.3)));
        col.push(llamborda.clone().lerp(fang, Math.min(1, baix * 0.7 + rnd() * 0.35)).multiplyScalar(0.85 + rnd() * 0.3));
      }
    }
    const geo = new THREE.BoxGeometry(0.4, 0.1, 0.3); geo.translate(0, 0.02, 0);
    const cami = new THREE.InstancedMesh(geo, new THREE.MeshStandardNodeMaterial({ roughness: 0.9 }), q.length); q.forEach((m, i) => { cami.setMatrixAt(i, m); cami.setColorAt(i, col[i]); }); cami.receiveShadow = cami.castShadow = true; this.grup.add(cami);
    const mig = pts[2]; this.surtCami = alcada(mig.x, mig.z) + 1.2;
    // el rètol: un pal tort i una fusta, el nom ratllat i els quilòmetres, que encara es llegeixen
    const r = aPresa(RETOL.llarg, 0, RETOL.llac), ry = alcada(r.x, r.z); this.retol = r.clone().setY(ry + 1.5); this.surtRetol = ry + 2.1;
    const ret = new THREE.Group(); ret.position.set(r.x, ry, r.z); ret.rotation.set(0.06, GIR_PRESA + 2.3, -0.1); this.grup.add(ret);
    const fusta = new THREE.MeshStandardNodeMaterial({ color: '#4a3e33', roughness: 0.95 });
    const pal = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.1, 8), fusta); pal.position.y = 0.95; pal.castShadow = true; ret.add(pal);
    const fu = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.4, 0.05), fusta); fu.position.set(0.3, 1.62, 0.06); fu.rotation.z = -0.05; fu.castShadow = true; ret.add(fu);
    const cara = pintat('', 1.3, 0.36, '#e4dfd0', true); cara.position.set(0.3, 1.62, 0.09); cara.rotation.z = -0.05; ret.add(cara);
    // la finestra de la caseta: el llum de dins i l'ombra de qui hi mira
    // (la persona de debò de les altres finestres, finestra.ts; el terra de dins és més alt que la coronació: l'ampit li arriba a la cintura)
    const f = FINESTRA; this.finestra = finestraGent(presa, new THREE.Vector3(f.x - 0.035, f.y + f.h / 2, f.z), f.w, f.h, { gir: Math.PI / 2, peus: -1.5, fora: true, home: 'mira', alt: 1.08, llum: 0.8 });
    this.finestra.viva = false; this.finestra.grup.visible = false;
  }

  /** El llum de la caseta, encès o apagat. */
  get encesa(): boolean { return this.llumA > 0; }
  encen(si: boolean): void { this.llumA = si ? 1 : 0; }
  /** On és l'ombra a la finestra (-1 i 1, les vores; fora d'aquí, no hi és). */
  ombraA(z: number): void { this.ombraFi = z; }
  get ombraArribada(): boolean { return Math.abs(this.ombraZ - this.ombraFi) < 0.05; }
  /** Si des de la finestra es veu l'Iri: dalt de la coronació, i a l'est de la paret de la caseta (al costat, o a sota de la presa, no), i sense la pila al mig. */
  veu(p: THREE.Vector3): boolean { const { llarg, llac } = dePresa(p.x, p.z); return p.y > 21.5 && Math.abs(llac) < 6 && llarg > FINESTRA.x - 0.1 && llarg < 60 && !this.tapa(llarg, llac); }
  /** Si la pila talla la línia que va del mig de la finestra a l'Iri. */
  private tapa(x: number, z: number): boolean {
    let a = 0, b = 1; const ox = FINESTRA.x, oz = FINESTRA.z;
    for (const [o, d, c, m] of [[ox, x - ox, PILA.x, PILA.w / 2], [oz, z - oz, PILA.z, PILA.d / 2]]) {
      if (Math.abs(d) < 1e-6) { if (Math.abs(o - c) > m) return false; continue; }
      const t0 = (c - m - o) / d, t1 = (c + m - o) / d; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1));
    }
    return a < b;
  }

  actualitza(dt: number): void {
    this.llumV += THREE.MathUtils.clamp(this.llumA - this.llumV, -dt * 2, dt * 3);
    // camina fins on va, frenant en arribar; a cada lloc es queda de cara, gira el cap i torna
    const falta = this.ombraFi - this.ombraZ; this.ombraV += (THREE.MathUtils.clamp(falta * 3, -0.7, 0.7) - this.ombraV) * (1 - Math.exp(-dt * 7)); this.ombraZ += this.ombraV * dt;
    this.parada = Math.abs(falta) < 0.08 ? this.parada + dt : 0;
    const F = this.finestra, g = !this.fixa && this.parada > 0.35 && this.parada < 1.15 ? 1 : 0;
    F.figura.gir += (g - F.figura.gir) * (1 - Math.exp(-dt * 6)); F.figura.x = -this.ombraZ * FINESTRA.w / 2; F.figura.opacitat = 1 - THREE.MathUtils.smoothstep(Math.abs(this.ombraZ), 1.7, 1.95);
    F.encesa = this.llumV; F.grup.visible = this.llumV > 0.01;
  }
}

/** Lletres pintades amb calç (o, al rètol, un nom ratllat i els quilòmetres), sobre fons transparent. */
function pintat(t: string, w: number, h: number, color: string, retol = false): THREE.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d')!, rnd = aleatori(t.length + 3);
  g.fillStyle = color; g.textBaseline = 'middle';
  if (retol) {
    g.fillStyle = '#d4ccb6'; g.fillRect(6, 6, c.width - 12, c.height - 12); g.fillStyle = '#2d2924'; g.font = `700 ${c.height * 0.46}px Georgia, serif`; g.textAlign = 'left';
    g.globalAlpha = 0.5; g.fillText(T.retols.llac.retolVell, 26, c.height * 0.5); g.globalAlpha = 1;
    g.strokeStyle = '#3a3128'; g.lineWidth = 9; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(16 + k * 11, c.height * (0.2 + rnd() * 0.15)); g.lineTo(38 + k * 11, c.height * (0.7 + rnd() * 0.15)); g.stroke(); }      // (ratllada la primera lletra: s'hi llegeix «…ESSA», 1824)
    g.font = `700 ${c.height * 0.36}px Georgia, serif`; g.textAlign = 'right'; g.fillText(T.retols.llac.distancia, c.width - 22, c.height * 0.5);
  } else {
    g.font = `italic 700 ${c.height * 0.8}px Georgia, serif`; const m = g.measureText(t).width; if (m > c.width - 16) g.font = `italic 700 ${c.height * 0.8 * (c.width - 16) / m}px Georgia, serif`; g.textAlign = 'left'; g.fillText(t, 8, c.height * 0.55);
    g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 160; k++) { g.globalAlpha = rnd() * 0.5; g.fillRect(rnd() * c.width, rnd() * c.height, 2 + rnd() * 6, 2 + rnd() * 4); }
  }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardNodeMaterial({ map: tx, transparent: !retol, roughness: 0.95, depthWrite: retol })); o.receiveShadow = true; return o;
}
function aleatori(s: number): () => number { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
