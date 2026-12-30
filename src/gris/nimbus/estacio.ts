/** Nimbus per fora, dibuixada: les formes de formes.ts en caixes grises, i el que hi ha al voltant (la Gris, el raig de la Draga, les estrelles, el que pinta). */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Fn, float, length, mix, cameraPosition, mx_fractal_noise_float, mx_noise_float, normalView, normalWorld, normalize, positionGeometry, positionViewDirection, positionWorld, sin, smoothstep, time, uniform, vec3 } from 'three/tsl';
import { Caixes } from '../caixes';
import { llancadora } from '../llancadora';
import { Acabat } from './acabat';
import { T } from '../veus';
import { LLOCS, RADI, TUB, aRoda, cossos, enfora, formes, type Grup } from './formes';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const LLUEN: Grup[] = ['llum', 'finestra', 'groc', 'verd'], NOM = T.retols.nimbusNom;
const GRIS = { r: 3000, y: -3350 }, FORAT = (() => { const x = -640, z = 520; return V(x, GRIS.y + Math.sqrt(GRIS.r ** 2 - x * x - z * z), z); })();

export class Estacio {
  /** 1 de dia, 0 de nit. */
  readonly dia = uniform(1);
  private sol = new THREE.DirectionalLight(0xfff1da, 3.4); private cel = new THREE.HemisphereLight(0x8fa0b4, 0x8d8a84, 0.55);
  /** De nit, la claror de la Gris: sense ombres i fluixa, però de costat, perquè la silueta de l'estació no es perdi en el negre (1668). */
  private lluna = new THREE.DirectionalLight(0x9db4dc, 0);
  private vermells: THREE.Mesh[] = []; private pintor = new THREE.Group(); private bras = new THREE.Group(); private naus: THREE.Group[] = [];
  /** Les caixes grises (el que es toca de debò) i, a sobre, l'acabat de Blender. */
  readonly gris = new THREE.Group(); art: Acabat | null = null; saluda = 0; private draga!: THREE.Object3D;

  constructor(private scene: THREE.Scene, private mon: RAPIER.World, art: Acabat | null) {
    this.art = art; scene.add(this.gris); const fs = formes(); cossos(RAPIER, mon, fs, !art); art?.cosGel(mon); const mat = new Caixes(scene, mon).material, geos = new Map<string, THREE.BufferGeometry[]>();
    for (const f of fs) {
      const g: THREE.BufferGeometry = f.tipus === 'caixa' ? new THREE.BoxGeometry(...f.m) : new THREE.CylinderGeometry(f.m[0], f.m[0], f.m[1], f.m[0] > 2 ? 32 : 10); g.deleteAttribute('uv');
      const c = new THREE.Color(f.color), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      g.applyMatrix4(new THREE.Matrix4().compose(f.p, f.q, V(1, 1, 1))); (geos.get(f.grup) ?? geos.set(f.grup, []).get(f.grup)!).push(g);
    }
    for (const [n, gs] of geos) {
      const llu = LLUEN.includes(n as Grup), m = new THREE.Mesh(mergeGeometries(gs), llu ? new THREE.MeshBasicNodeMaterial({ vertexColors: true }) : n === 'gel' ? new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.25, emissive: 0x16323f, emissiveIntensity: 0.6 }) : mat);
      m.castShadow = m.receiveShadow = !llu; this.gris.add(m);
    }

    // ---- La llum ----
    this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048);
    this.solDeProp(null); this.lluna.position.set(-60, 70, 45); scene.add(this.sol, this.sol.target, this.cel, this.lluna);

    // ---- La Gris, a sota, amb el forat als núvols i una cosa que hi brilla; el raig i la Draga ----
    const mg = new THREE.MeshBasicNodeMaterial(); mg.colorNode = Fn(() => {
      const p = positionWorld, w = vec3(mx_noise_float(p.mul(0.0011)), mx_noise_float(p.mul(0.0011).add(17)), mx_noise_float(p.mul(0.0011).add(41))).mul(420), q = p.add(w).mul(vec3(0.0016, 0.0016, 0.0042));
      // la pols: bandes llargues, enrotllades pel vent, i a sobre, vels més fins
      const b1 = mx_fractal_noise_float(q, 5, 2.1, 0.55).mul(0.5).add(0.5), b2 = mx_fractal_noise_float(q.mul(3.7).add(9), 4, 2.2, 0.55).mul(0.5).add(0.5), n = smoothstep(0.22, 0.8, b1.mul(0.72).add(b2.mul(0.28)));
      const llum = smoothstep(-0.25, 1.0, normalWorld.dot(vec3(-0.6, 0.47, 0.64))), vora0 = float(1).sub(normalWorld.dot(normalize(cameraPosition.sub(p)))).pow(3);
      const d = length(p.sub(vec3(FORAT.x, FORAT.y, FORAT.z))).add(mx_noise_float(p.mul(0.03)).mul(22)), dins = smoothstep(55, 95, d).oneMinus(), vora = smoothstep(90, 170, d).oneMinus().sub(dins).max(0);
      const nuvols = mix(vec3(0.075, 0.07, 0.066), vec3(0.36, 0.335, 0.30), n).add(vec3(0.16, 0.17, 0.19).mul(vora0)).mul(llum).mul(mix(float(0.035), float(1), this.dia as any)).add(vora.mul(vec3(0.10, 0.22, 0.25)));
      const brilla = smoothstep(0, 13, length(p.sub(vec3(FORAT.x + 14, FORAT.y, FORAT.z - 10)))).oneMinus().mul(sin(time.mul(0.9)).mul(0.5).add(0.5).pow(6));
      return mix(nuvols, vec3(0.03, 0.05, 0.06), dins).add(vec3(0.7, 0.95, 1).mul(brilla).mul(3)); })();
    const gris = new THREE.Mesh(new THREE.SphereGeometry(GRIS.r, 160, 120), mg); gris.position.y = GRIS.y; scene.add(gris);
    // (el raig: el cor clar, la vora esfumada i grumolls d'aigua que pugen)
    const mr = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), cor = normalView.dot(positionViewDirection).abs(), puja = mx_noise_float(vec3(positionGeometry.x.mul(0.12), positionGeometry.y.mul(0.02).sub(time.mul(0.55)), positionGeometry.z.mul(0.12))).mul(0.5).add(0.5);
    mr.colorNode = mix(vec3(0.25, 0.62, 0.72), vec3(0.85, 1, 1), cor.pow(3)); mr.opacityNode = cor.pow(1.8).mul(puja.mul(0.6).add(0.3)).mul(mix(float(0.75), float(0.5), this.dia as any));
    const alt = 900, raig = new THREE.Mesh(new THREE.CylinderGeometry(7, 15, alt, 40, 1, true), mr); raig.position.copy(FORAT).setY(FORAT.y + alt / 2); scene.add(raig);
    const draga = new THREE.Mesh(new THREE.BoxGeometry(150, 34, 60), new THREE.MeshStandardNodeMaterial({ color: 0x4a4f55, roughness: 1 })); draga.position.copy(raig.position).setY(FORAT.y + alt + 15); this.gris.add(draga);
    if (art) { const d = art.peces.draga.clone(); d.position.copy(raig.position).setY(FORAT.y + alt + 120); d.scale.setScalar(5); d.rotation.set(-Math.PI / 2, 0, 0.7); d.castShadow = d.receiveShadow = false; art.grup.add(d); this.draga = d; }
    // les estrelles
    { const p: number[] = []; for (let i = 0; i < 1800; i++) { const v = V(Math.random() * 2 - 1, Math.random() * 1.3 - 0.3, Math.random() * 2 - 1).normalize().multiplyScalar(4500); p.push(v.x, v.y, v.z); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsNodeMaterial({ color: 0xcfd8e4, fog: false })); m.frustumCulled = false; scene.add(m); }

    // ---- Les retirades, amb una llumeta vermella cadascuna ----
    LLOCS.retirades.forEach((p, i) => {
      const n = llancadora(String(3 + i), true); n.position.copy(p); if (i === 1) n.rotation.y = Math.PI; scene.add(n); this.naus.push(n);
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), new THREE.MeshBasicNodeMaterial({ color: 0xff2a1a })); l.position.copy(p).add(V(0, 3.7, 0)); this.gris.add(l); this.vermells.push(l);
    });
    { const e = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 0.12), new THREE.MeshBasicNodeMaterial({ color: 0x120e0a })); e.position.copy(LLOCS.escotilla).add(V(0, 0, 0.12)); const v = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.2), new THREE.MeshBasicNodeMaterial({ color: 0xffb35c })); v.position.copy(e.position).add(V(0, 0.95, -0.05)); this.gris.add(e, v); }

    // ---- El nom d'abans, a la panxa: una lletra a cada placa, amb la part de dalt cap a l'eix (es llegeix de sota, i de lluny) ----
    const N = NOM.length, de = 57, fins = 193;
    for (let i = 0; i < N; i++) {
      if (NOM[i] === ' ') continue; const g = de + (fins - de) * (i / (N - 1)), c = document.createElement('canvas'); c.width = 128; c.height = 224; const x = c.getContext('2d')!;
      x.fillStyle = '#e9dcc0'; x.font = '700 190px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(64, 118); x.scale(Math.min(1, 116 / x.measureText(NOM[i]).width), 1); x.fillText(NOM[i], 0, 0); x.restore();
      if (i < N - 2) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(140,146,153,.55)'; x.fillRect(0, 0, 128, 224); }      // (ja pintades de gris, però encara es noten; les dues últimes, no)
      // la pintura, pelada
      x.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 150; k++) { x.fillStyle = `rgba(0,0,0,${0.3 + Math.random() * 0.7})`; const q = Math.random() ** 3 * 9 + 1; x.beginPath(); x.ellipse(Math.random() * 128, Math.random() * 224, q, q * (0.4 + Math.random()), Math.random() * 3, 0, 7); x.fill(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      // enganxada al dipòsit: el pla es corba com el tub, i segueix el tros (que és recte)
      const G = new THREE.PlaneGeometry(4.3, 7.6, 1, 16), at = G.attributes.position, R = TUB + 0.05; for (let k = 0; k < at.count; k++) { const a = at.getY(k) / R; at.setY(k, Math.sin(a) * R); at.setZ(k, Math.cos(a) * R); } G.computeVertexNormals();
      const m = new THREE.Mesh(G, new THREE.MeshStandardNodeMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.16 }));
      const c0 = Math.floor(g / 30) * 30 + 15, n = enfora(c0), dreta = V(Math.cos(THREE.MathUtils.degToRad(c0)), 0, Math.sin(THREE.MathUtils.degToRad(c0)));
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dreta, n.clone().negate(), V(0, -1, 0))); m.position.copy(n).multiplyScalar(RADI).addScaledVector(dreta, RADI * Math.tan(THREE.MathUtils.degToRad(g - c0))); m.receiveShadow = true; scene.add(m); this.lletres.push(m);
    }
    // el que pinta, penjat a tocar de les últimes
    { const m = new THREE.MeshStandardNodeMaterial({ color: 0x9aa0a6, roughness: 1 }), b = (g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, c = m) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c); k.position.set(x, y, z); k.castShadow = true; g.add(k); };
      b(this.pintor, 0.5, 0.75, 0.3, 0, 0, 0); b(this.pintor, 0.34, 0.34, 0.34, 0, 0.6, 0); b(this.pintor, 0.18, 0.8, 0.2, -0.14, -0.75, 0); b(this.pintor, 0.18, 0.8, 0.2, 0.14, -0.75, 0); b(this.pintor, 0.15, 0.7, 0.15, -0.36, 0.45, 0);
      this.bras.position.set(0.36, 0.3, 0); b(this.bras, 0.15, 0.7, 0.15, 0, -0.32, 0); this.pintor.add(this.bras); this.pintor.position.copy(aRoda(196, RADI - 0.5, -TUB - 1.9)); this.gris.add(this.pintor); }
    if (art) { art.munta(this.naus); art.pintor.position.copy(this.pintor.position); scene.add(art.grup); }
    this.ensenya(!!art);
    this.pas(0, V(0, 0, 0));
  }
  /** L'acabat o les caixes (la tecla G). */
  ensenya(art: boolean): void { this.gris.visible = !art; if (this.art) this.art.grup.visible = art; }
  private lletres: THREE.Mesh[] = [];
  get pintorPos(): THREE.Vector3 { return this.pintor.position; }

  /** L'ombra del sol, només al voltant d'un punt (`null`: tota l'estació). Amb tota la roda, cada texel fa 11 cm i, a dins de la 4, les parets primes feien ratlles. `apagat`: on no n'hi toca (pel buc s'hi escolava una mica). */
  solDeProp(p: THREE.Vector3 | null, apagat = false): void {
    const { sol } = this, s = sol.shadow, c = s.camera, m = p ? 7 : 110; sol.target.position.copy(p ?? V(0, 0, 0)); sol.target.updateMatrixWorld(); sol.position.set(-90, 70, 95).add(sol.target.position);
    c.left = c.bottom = -m; c.right = c.top = m; c.near = 1; c.far = 330; c.updateProjectionMatrix(); s.bias = p ? -0.0002 : -0.0008; s.normalBias = p ? 0.012 : 0.12; sol.intensity = apagat ? 0 : 4.6 * this.dia.value;
  }

  /** De dia o de nit, de cop (amb la pantalla negra). */
  posaDia(si: boolean): void {
    this.dia.value = si ? 1 : 0; this.sol.intensity = si ? 4.6 : 0; this.cel.intensity = si ? 1.7 : 0.4; this.lluna.intensity = si ? 0 : 0.75; this.scene.background = new THREE.Color(si ? '#07090d' : '#030407');
    for (const l of this.lletres) (l.material as THREE.MeshStandardNodeMaterial).emissiveIntensity = si ? 0.16 : 0.012; if (this.art) this.art.encesa.value = si ? 0.75 : 1.7;
  }
  pas(t: number, vet: THREE.Vector3, dt = 1 / 60): void {
    const encesa = (i: number) => (t * 0.7 + i * 0.13) % 1 < 0.35;
    this.vermells.forEach((l, i) => { l.visible = encesa(i); l.scale.setScalar(Math.max(1, l.position.distanceTo(vet) * 0.045)); });
    this.art?.vermelles.forEach((l, i) => { l.visible = encesa(i); l.scale.setScalar(Math.max(1, LLOCS.retirades[i].distanceTo(vet) * 0.04)); });
    if (this.art) this.art.groga.value = this.dia.value < 0.5 ? 1 : t % 1.6 < 1.1 ? 1 : 0;
    this.saluda = Math.max(0, this.saluda - dt); const z = this.saluda > 0 ? 2.5 + Math.sin(t * 9) * 0.35 : 0.2 + Math.sin(t * 1.4) * 0.12, y = this.saluda > 0 ? Math.atan2(vet.x - this.pintor.position.x, vet.z - this.pintor.position.z) : 0.4 + Math.sin(t * 0.3) * 0.15;
    for (const [b, p] of [[this.bras, this.pintor], ...(this.art ? [[this.art.bras, this.art.pintor]] : [])]) { b.rotation.z += (z - b.rotation.z) * (1 - Math.exp(-dt * 7.7)); p.rotation.y += (y - p.rotation.y) * (1 - Math.exp(-dt * 3.7)); }
  }
}
