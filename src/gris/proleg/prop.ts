/**
 * El que es veu de prop, al pròleg, en metres: la carlinga de la Llavor per dins (models/carlinga.py), la nau sencera per fora (models/llavor.py), les
 * gotes al vidre, els cristalls que passen i el paracaigudes. L'origen de la carlinga són els ulls. El sol és fix i la nau gira, o sigui que les ombres
 * dels ferros es passegen pel quadre.
 */
import * as THREE from 'three/webgpu';
import { cameraPosition, color, dot, exp, float, mix, normalWorld, positionWorld, smoothstep, texture, uniform, uv, vec3 } from 'three/tsl';
import { carregaPeces } from '../peces';
import { T } from '../veus';
import { SOL } from './espai';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp } = THREE.MathUtils;
/** Com a models/carlinga.py. */
const LLOCS = { palanca: V(0, -0.80, -0.40), gas: V(-0.47, -0.44, -0.42), fre: V(0.27, 0.30, -0.50), planta: V(0.405, -0.235, -0.60) };
const QUADRE = new THREE.Matrix4().makeTranslation(0, -0.455, -0.66).multiply(new THREE.Matrix4().makeRotationX(-0.42));
const RELLOTGES: [number, number, number, string][] = [[-0.315, 0, 0.043, T.models.caRumb], [-0.17, 0, 0.053, T.models.caPressio], [0, -0.004, 0.070, T.models.caAigua], [0.17, 0, 0.053, T.models.caAire], [0.315, 0, 0.043, T.models.caForca]];
export const [RUMB, PRESSIO, AIGUA, AIRE, FORCA] = [0, 1, 2, 3, 4];

/** Suma llum i prou: sense tocar l'alfa, que diu què tapa el que és lluny (main.ts); amb AdditiveBlending, les espurnes hi feien quadrets negres. */
const SUMA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;

export class Prop {
  readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.04, 400);
  readonly carlinga = new THREE.Group(); readonly nau = new THREE.Group(); readonly para = new THREE.Group();
  /** On és cada agulla, de 0 a 1. */
  readonly rellotges = [0.5, 0.62, 0.71, 0.83, 0.3];
  /** Si hi ha corrent: els llums del quadre. */
  corrent = 1; alarma = 0; /** El llum d'alarma, a mà (0–1), quan ja no fa pampallugues sol: −1, com sempre. */ batec = -1; /** Els dos pilots d'alarma, esquerre i dret, a les fosques (0–1). */ readonly pilots = [0, 0]; /** La planta, de dreta (0) a tombada (1). */ tomba = 0; fre = 0; gas = 0; freCrida = 0; motor = 1; plou = 0;
  /** Al gravat, què es veu vermell (0–1): el fre i l'agulla de l'aigua. */
  roig(quin: 0 | 1, k: number): void { for (const o of quin ? this.agulles[AIGUA].children : [this.p.fre]) o.userData.roig = k; }
  private agulles: THREE.Object3D[] = []; private llums: THREE.Mesh[] = []; private p!: Record<string, THREE.Mesh>;
  private sol = new THREE.DirectionalLight(0xffdcb0, 4.6); private cel = new THREE.HemisphereLight(0x9fb0c8, 0x6a5a52, 0.32); private quadre = new THREE.PointLight(0xffb060, 0.10, 1.1, 1.6); private vermell = new THREE.PointLight(0xff3a20, 0, 2.2, 1.4); private llumFre = new THREE.PointLight(0xff6a40, 0, 0.8, 1.5);
  private gotes!: THREE.InstancedMesh; private gotaT: number[] = []; private gotaOn: THREE.Vector3[] = []; private quantes = 0;
  private cristalls!: THREE.InstancedMesh; private grans: THREE.Vector3[] = []; private toveres = uniform(1);
  /** El cable del fre, que surt de la caixa quan s'estira. */
  private cable = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 8).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ color: 0xaeb2b4, roughness: 0.4, metalness: 0.5 }));
  private seda!: THREE.Mesh; private cordes!: THREE.LineSegments;

  async carrega(): Promise<void> {
    const { scene } = this; scene.add(this.sol, this.sol.target, this.cel, this.carlinga, this.nau);
    this.sol.position.copy(SOL).multiplyScalar(12); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -0.0004; this.sol.shadow.normalBias = 0.004; this.sol.shadow.camera.near = 1; this.sol.shadow.camera.far = 30;
    const [p, n] = await Promise.all([carregaPeces('carlinga', 'carlinga', ['carlinga', 'palanca', 'gas', 'fre', 'planta', 'agulla'], { metall: 0.2 }), carregaPeces('llavor', 'llavor', ['llavor', 'vidre'])]);
    this.p = p; this.carlinga.add(p.carlinga); for (const k of ['palanca', 'gas', 'fre', 'planta'] as const) { p[k].position.copy(LLOCS[k]); this.carlinga.add(p[k]); }
    const q = new THREE.Group(); q.matrixAutoUpdate = false; q.matrix.copy(QUADRE); this.carlinga.add(q);
    for (const [x, y, r, nom] of RELLOTGES) { const eix = new THREE.Group(); eix.position.set(x, y, 0.0075); const f = new THREE.Mesh(new THREE.CircleGeometry(r * 0.965, 48), this.esfera(nom, nom === T.models.caAigua)); f.position.set(x, y, 0.0050); f.receiveShadow = true; q.add(f); const a = p.agulla.clone(); a.castShadow = false; a.scale.set(r / 0.05, r / 0.05, 1); eix.add(a); q.add(eix); this.agulles.push(eix); }
    // els sis llums: verds, i l'últim de cada banda, ambre
    for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.0092, 20), new THREE.MeshBasicMaterial({ color: k === 0 || k === 5 ? 0xffa030 : 0x54e08a })); m.position.set(-0.255 + 0.102 * k, 0.094, 0.0052); m.userData.c = (m.material as THREE.MeshBasicMaterial).color.clone(); q.add(m); this.llums.push(m); }
    // l'halo dels dos pilots d'alarma, per quan ja és tot fosc
    for (const k of [0, 1]) { const m = new THREE.MeshBasicNodeMaterial({ ...SUMA }), r = uv().sub(0.5).mul(2).length(); m.colorNode = vec3(1, 0.05, 0.025).mul(exp(r.mul(-7.5)).mul(0.75).add(exp(r.mul(-3.2)).mul(0.07))).mul(smoothstep(1, 0.5, r)).mul(this.halos[k]); const h = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), m); h.position.set(k ? 0.255 : -0.255, 0.094, 0.012); h.userData.senseLinia = true; q.add(h); }
    this.quadre.position.set(0, -0.31, -0.50); this.vermell.position.set(0, -0.20, -0.30); this.llumFre.position.copy(LLOCS.fre).add(V(-0.03, -0.09, 0.14)); this.carlinga.add(this.quadre, this.vermell, this.llumFre);
    this.cable.position.copy(LLOCS.fre); this.carlinga.add(this.cable); this.feGotes(); this.feCristalls(); this.feEsquerdes();

    this.nau.add(n.llavor, n.vidre); n.vidre.castShadow = false;
    const vid = new THREE.MeshStandardNodeMaterial({ transparent: true, roughness: 0.08, metalness: 0, depthWrite: false }), cara = dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs(); vid.colorNode = color('#20343a'); vid.opacityNode = float(1).sub(cara).pow(2).mul(0.6).add(0.28); n.vidre.material = vid;
    // la flama de cada tovera
    for (const s of [-1, 1]) {
      const m = new THREE.MeshBasicNodeMaterial({ ...SUMA, side: THREE.DoubleSide }), v = uv().y.oneMinus();      // (1 a la tovera, 0 a la punta)
      m.colorNode = vec3(0.30, 0.62, 1).mul(exp(v.oneMinus().mul(-5)).mul(0.42)).add(vec3(1, 0.85, 0.65).mul(exp(v.oneMinus().mul(-15)).mul(0.7))).mul(smoothstep(0, 0.5, v)).mul(dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs().pow(1.4)).mul(this.toveres); const g = new THREE.CylinderGeometry(0.06, 0.40, 3.2, 28, 8, true); g.rotateX(Math.PI / 2); const f = new THREE.Mesh(g, m);
      f.position.set(s * 2.03, 0.07, 3.55); f.userData.senseLinia = true; this.nau.add(f); const d = new THREE.Mesh(new THREE.CircleGeometry(0.40, 28), new THREE.MeshBasicNodeMaterial()); (d.material as THREE.MeshBasicNodeMaterial).colorNode = mix(vec3(1.5, 1.35, 1.15), vec3(0.14, 0.34, 0.75), smoothstep(0.1, 1, uv().sub(0.5).mul(2).length())).mul(this.toveres).add(vec3(0.006)); d.position.set(s * 2.03, 0.07, 1.88); this.nau.add(d);
    }
    this.fePara(); this.nau.visible = false;
  }

  private esferes = uniform(1);
  /** La cara d'un rellotge, il·luminada per darrere: les marques de 225° a −45°, com a models/carlinga.py (que a la textura cuita es queden petites). */
  private esfera(nom: string, aigua: boolean): THREE.Material {
    const c = document.createElement('canvas'), N = 512; c.width = c.height = N; const g = c.getContext('2d')!; g.fillStyle = '#0b0c0c'; g.fillRect(0, 0, N, N); g.translate(N / 2, N / 2);
    for (let k = 0; k <= 20; k++) { const a = -(225 - k * 13.5) * Math.PI / 180, gran = k % 5 === 0; g.save(); g.rotate(a); g.fillStyle = aigua && k <= 3 ? '#e0523a' : '#f0e2c2'; g.fillRect(gran ? 172 : 194, gran ? -5 : -2.5, gran ? 58 : 36, gran ? 10 : 5); g.restore(); }
    g.fillStyle = '#f0e2c2'; g.font = `500 ${aigua ? 50 : 46}px "IBM Plex Sans", system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(nom, 0, 142);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardNodeMaterial({ map: t, roughness: 0.4, metalness: 0 }); m.emissiveNode = texture(t).rgb.mul(vec3(1, 0.72, 0.42)).mul(this.esferes.mul(0.62)); return m;
  }
  /** On és el vidre: `s` de banda a banda (−1 a 1), `t` de baix a dalt (0 a 1). */
  private vidre(s: number, t: number): THREE.Vector3 {
    const a = V(0.44 * s, -0.235, -1.12 + 0.25 * s * s), m = V(0.50 * s, 0.24, -0.98 + 0.16 * s * s), b = V(0.335 * s, 0.455 - 0.06 * s * s, -0.275), u = 1 - t;
    return a.multiplyScalar(u * u).addScaledVector(m, 2 * u * t).addScaledVector(b, t * t);
  }
  private feGotes(): void {
    const N = 420, m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.05, metalness: 0 }), cara = dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs(), vora = float(1).sub(cara);
    m.colorNode = color('#b9d4e0'); m.emissiveNode = vec3(0.62, 0.80, 0.92).mul(vora.pow(1.8).mul(0.75)).add(vec3(1, 0.62, 0.5).mul(normalWorld.y.mul(-1).max(0).pow(3).mul(0.5))).mul(this.clar); m.opacityNode = vora.pow(1.3).mul(0.8).add(0.16);
    this.gotes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), m, N); this.gotes.frustumCulled = false; this.gotes.count = 0; this.carlinga.add(this.gotes);
    for (let i = 0; i < N; i++) { this.gotaOn.push(V(Math.random() * 1.9 - 0.95, 0.10 + 0.86 * Math.random() ** 0.8, 0.0024 + 0.0085 * Math.random() ** 2.6)); this.gotaT.push(0); }
  }
  /** Una gota més (o un cristall que es fon) al vidre. Fals si ja no n'hi caben. */
  gota(): boolean { if (this.quantes >= this.gotaOn.length) return false; this.gotaT[this.quantes++] = 0; this.gotes.count = this.quantes; return true; }
  treuGotes(): void { this.quantes = this.gotes.count = 0; }
  private feCristalls(): void {
    const N = 340, m = new THREE.MeshBasicNodeMaterial({ ...SUMA, side: THREE.DoubleSide }), q = uv().sub(0.5).mul(2); m.colorNode = vec3(0.9, 0.95, 1).mul(exp(dot(q, q).mul(-5))).mul(1.1);
    this.cristalls = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, N); this.cristalls.userData.senseLinia = true; this.cristalls.frustumCulled = false; this.cristalls.visible = false; this.scene.add(this.cristalls);
    for (let i = 0; i < N; i++) this.grans.push(V(Math.random() * 26 - 13, Math.random() * 18 - 9, -Math.random() * 44));
  }
  private fePara(): void {
    const n = 14, m = 12, R = 3.1, pos: number[] = [], col: number[] = [], C = [new THREE.Color('#d8704e'), new THREE.Color('#e9e0cc')], punt = (i: number, j: number) => {
      const a = (i / 4 / n) * Math.PI * 2, t = j / m, f = Math.abs(Math.sin((i / 4) * Math.PI)), r = R * Math.sin(t * 1.52) * (1 + 0.07 * f * t); return V(Math.cos(a) * r, R * 0.86 * Math.cos(t * 1.52) + 0.16 * f * t * t, Math.sin(a) * r);
    };
    for (let i = 0; i < n * 4; i++) for (let j = 0; j < m; j++) { const c = C[Math.floor(i / 4) % 2]; for (const [u, v] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { const p = punt(i + u, j + v); pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const seda = new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }); seda.emissiveNode = color('#5a3a30').mul(0.35); this.seda = new THREE.Mesh(g, seda); this.seda.castShadow = true; this.seda.userData.roig = 0.85; this.para.add(this.seda);
    const l: number[] = []; for (let i = 0; i < n; i++) { const p = punt(i * 4, m); l.push(p.x, p.y, p.z, 0, -8.2, 0); } const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); this.cordes = new THREE.LineSegments(gl, new THREE.LineBasicMaterial({ color: 0xd9cfb8 })); this.para.add(this.cordes);
    this.para.visible = false; this.nau.add(this.para);
  }
  /** Fins on s'ha obert el paracaigudes (0 plegat, 1 obert; una mica més, l'estrebada). Surt de popa i tiba cap enrere. */
  obrePara(k: number): void { this.para.visible = k > 0.01; const r = Math.max(0.05, k); this.para.position.set(-0.02, 0.42, 2.0 + 8.2 * Math.min(1, 0.55 + k * 0.45)); this.para.rotation.set(Math.PI / 2, 0, 0); this.para.scale.set(r, Math.min(1, 0.55 + k * 0.45), r); }

  /** Per fora (la nau) o per dins (la carlinga). */
  mostra(que: 'dins' | 'fora' | 'res'): void {
    this.carlinga.visible = que === 'dins'; this.nau.visible = que === 'fora'; const s = que === 'fora' ? 12 : 1.5, c = this.sol.shadow.camera; Object.assign(c, { left: -s, right: s, top: s, bottom: -s }); c.updateProjectionMatrix(); this.sol.intensity = que === 'fora' ? 3.6 : 4.6; if (que === 'res') this.cristalls.visible = false;
  }
  /** La llum de fora quan ja són dins la boira: menys sol i més claror de pertot. */
  boira(k: number, fosc = 0): void { this.sol.intensity = lerp(4.6, 1.1, k) * (1 - fosc); this.cel.intensity = lerp(this.nau.visible ? 0.75 : 0.60, 2.1, k) * (1 - fosc); this.clar.value = 1 - fosc; this.vermellor.value = Math.max(0, this.batec); }

  private vidreTrencat!: THREE.Mesh; private clar = uniform(1); private vermellor = uniform(0); private halos = [uniform(0), uniform(0)]; private trossos = 0;
  /** Les esquerdes del vidre: surten d'on ha rebut el cop i es ramifiquen. Cada una és una cinta molt prima enganxada al vidre. */
  private feEsquerdes(): void {
    let l = 1809; const r = () => ((l = (l * 16807) % 2147483647) / 2147483647), pos: number[] = [], ull = V(0, 0.02, 0.02);
    const cinta = (a: [number, number], b: [number, number], g0: number, g1: number) => { const A = this.vidre(...a), B = this.vidre(...b), n = V().subVectors(ull, A).normalize(); A.addScaledVector(n, 0.004); B.addScaledVector(n, 0.004); const c = V().subVectors(B, A).cross(n).normalize(), p = [A.clone().addScaledVector(c, g0), A.clone().addScaledVector(c, -g0), B.clone().addScaledVector(c, g1), B.clone().addScaledVector(c, -g1)]; for (const i of [0, 1, 2, 2, 1, 3]) pos.push(p[i].x, p[i].y, p[i].z); };
    const estrella = (s0: number, t0: number, n: number, llarg: number) => {
      const puntes: [number, number][][] = [];
      for (let i = 0; i < n; i++) {
        let a = (i + r() * 0.85) / n * Math.PI * 2, p: [number, number] = [s0, t0]; const cami = [p], passos = 3 + Math.floor(r() * 4), L = llarg * (0.45 + r() * 0.9);
        for (let k = 0; k < passos; k++) { a += (r() - 0.5) * 0.34; const q: [number, number] = [clamp(p[0] + Math.cos(a) * L / passos, -0.98, 0.98), clamp(p[1] + Math.sin(a) * L / passos * 1.1, 0.02, 0.97)], g = 0.0011 * (1 - k / passos) + 0.00025; cinta(p, q, g, g * 0.8); if (r() < 0.3) { const b = a + (r() < 0.5 ? 0.8 : -0.8), z = L / passos * (0.6 + r()); cinta(q, [clamp(q[0] + Math.cos(b) * z, -0.98, 0.98), clamp(q[1] + Math.sin(b) * z, 0.02, 0.97)], g * 0.6, 0.0002); } p = q; cami.push(p); }
        puntes.push(cami);
      }
      for (const k of [1, 2]) for (let i = 0; i < n; i++) if (r() < 0.75) cinta(puntes[i][k], puntes[(i + 1) % n][k], 0.0005, 0.0004);      // (els anells del voltant)
    };
    estrella(-0.42, 0.40, 11, 0.62); this.trossos = pos.length / 3; estrella(0.30, 0.62, 13, 0.85); estrella(-0.75, 0.75, 7, 0.4);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.colorNode = vec3(0.80, 0.86, 0.90).mul(this.clar).add(vec3(0.75, 0.07, 0.04).mul(this.vermellor)); m.opacityNode = float(0.75);
    this.vidreTrencat = new THREE.Mesh(g, m); this.vidreTrencat.frustumCulled = false; this.vidreTrencat.renderOrder = 4; this.vidreTrencat.visible = false; this.carlinga.add(this.vidreTrencat);
  }
  /** 0, sencer; 1, el primer cop; 2, el segon. */
  esquerda(n: 0 | 1 | 2): void { this.vidreTrencat.visible = n > 0; this.vidreTrencat.geometry.setDrawRange(0, n === 1 ? this.trossos : Infinity); }

  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private S = V(); private P = V();
  pas(dt: number, t: number, o: { nas: THREE.Quaternion; velocitat: number; guinyada: number; capcineig: number; /** Quant vibra tot (0–1). */ tremolor: number }): void {
    const { p } = this;
    this.sol.target.position.copy(this.nau.visible ? this.nau.position : this.carlinga.position); this.sol.position.copy(SOL).multiplyScalar(14).add(this.sol.target.position);
    this.agulles.forEach((a, i) => { const v = this.rellotges[i] + Math.sin(t * (3 + i * 1.7)) * 0.004 + (Math.random() - 0.5) * 0.05 * o.tremolor; a.rotation.z += (THREE.MathUtils.degToRad(135 - 270 * v) - a.rotation.z) * (1 - Math.exp(-dt * 9)); });
    p.palanca.rotation.set(-o.capcineig * 0.35, 0, -o.guinyada * 0.5); p.gas.position.z = LLOCS.gas.z - this.gas * 0.12; p.fre.position.y = LLOCS.fre.y - this.fre * 0.11; this.cable.scale.y = Math.max(0.001, this.fre * 0.11 + 0.01);
    const T = Math.sin(t * 1.3) * 0.012 + (Math.sin(t * 61) + Math.sin(t * 83)) * 0.022 * o.tremolor; p.planta.rotation.set(T - this.tomba * 0.35, 0, T * 0.8 + o.guinyada * 0.12 + this.tomba * 1.25);
    this.llums.forEach((m, i) => { const viu = this.corrent > 0.5 ? 1 : i === 0 || i === 5 ? (this.batec >= 0 ? Math.max(this.batec, this.pilots[i ? 1 : 0]) : Math.sin(t * 9) > 0 ? this.alarma : 0) : 0; (m.material as THREE.MeshBasicMaterial).color.copy(m.userData.c).multiplyScalar(this.batec >= 0 ? viu * 0.8 : 0.05 + viu * 0.8); if (this.alarma && (i === 0 || i === 5)) (m.material as THREE.MeshBasicMaterial).color.setRGB((this.batec >= 0 ? 0 : 0.05) + (this.pilots[i ? 1 : 0] ? 1.5 : 2.4) * viu, 0.03 * viu, 0.02 * viu); }); this.halos.forEach((h, k) => { h.value = this.pilots[k]; });
    this.quadre.intensity = 0.17 * this.corrent; this.esferes.value += ((this.corrent > 0.5 ? 1 : this.batec >= 0 ? 0 : 0.12) - this.esferes.value) * Math.min(1, dt * 8); this.vermell.intensity = this.batec >= 0 ? this.batec * 0.6 + (this.pilots[0] + this.pilots[1]) * 0.02 : this.alarma * (Math.sin(t * 9) > 0 ? 0.55 : 0.06); this.llumFre.intensity = this.freCrida * (0.10 + 0.09 * Math.sin(t * 5)); this.toveres.value = this.motor * (0.9 + Math.random() * 0.2);
    // les gotes: s'aixafen contra el vidre i, amb l'aire, llisquen cap amunt i enrere
    if (this.quantes) {
      for (let i = 0; i < this.quantes; i++) {
        this.gotaT[i] += dt; const g = this.gotaOn[i]; if (g.z > 0.0045 || this.plou > 1) g.y += dt * (0.012 + g.z * 4) * this.plou; if (g.y > 0.98) { g.y = 0.10; g.x = Math.random() * 1.9 - 0.95; this.gotaT[i] = 0; }
        this.P.copy(this.vidre(g.x, g.y)); const n = this.S.subVectors(this.P, V(0, 0.02, -0.25)).normalize(), k = clamp(this.gotaT[i] * 12, 0, 1), r = g.z * k; this.Q.setFromUnitVectors(V(0, 0, 1), n); this.M.compose(this.P, this.Q, V(r, r * (1 + 0.5 * Math.min(2, this.plou - 0.4 > 0 ? this.plou : 0)), r * 0.42)); this.gotes.setMatrixAt(i, this.M);
      }
      this.gotes.instanceMatrix.needsUpdate = true;
    }
    if (this.cristalls.visible) {
      const ex = V(), ey = V(), ez = V();
      this.grans.forEach((g, i) => { g.z += dt * o.velocitat * 26; if (g.z > 1) { g.set(Math.random() * 26 - 13, Math.random() * 18 - 9, -44); if (Math.hypot(g.x, g.y) < 1.6) g.x += 3; } this.P.copy(g).applyQuaternion(o.nas).add(this.camera.position); const lluny = clamp((g.z + 44) / 12, 0, 1), r = (0.018 + (i % 7) * 0.005) * lluny; // (de pressa, són ratlles: cada gra s'estira cap a on corre, de cara a l'ull)
        const ll = Math.max(r, o.velocitat * 0.30 * lluny); ex.set(0, 0, -1).applyQuaternion(o.nas); ey.copy(this.P).sub(this.camera.position).cross(ex).normalize(); ez.crossVectors(ex, ey); this.M.makeBasis(ex.multiplyScalar(ll), ey.multiplyScalar(r), ez); this.M.setPosition(this.P); this.cristalls.setMatrixAt(i, this.M); });
      this.cristalls.instanceMatrix.needsUpdate = true;
    }
  }
  set neva(si: boolean) { this.cristalls.visible = si; }
}
