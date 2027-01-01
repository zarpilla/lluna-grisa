/**
 * (1979) El vol de Nimbus a Cabal, pilotat des de la cabina de la 6: la baixada, de molt amunt, amb tota la lluna al davant, fins a ficar-se dins dels
 * núvols, i la vall negada, on es tria volant si es baixa a buscar l'Iri. De moment, només amb ?vol. El que es veu a fora es pinta a part i es posa al
 * darrere dels vidres: primer l'Espai del pròleg (../proleg/espai.ts), i a sota dels núvols, la vall (vall6.ts).
 *
 * No és la Llavor: pesa, i no s'hi pot fallar res. El pilot automàtic té el seu camí i sempre hi torna; el que fa el jugador és apartar-l'en, i el volant
 * es mou tant pel que fa l'un com pel que fa l'altre. Si no es toca res, hi va sola i triga el mateix.
 */
import * as THREE from 'three/webgpu';
import { attribute, cameraProjectionMatrix, cameraViewMatrix, dot, exp, float, mix, mx_noise_float, positionLocal, screenUV, smoothstep, texture, time, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { Espai, RADI, SOL } from '../proleg/espai';
import { opcions } from '../opcions';
import { enPausa } from '../temps';
import { FI, IRI6, Vall6, alCami } from './vall6';
import type { Muntada } from '../../bruna';
import type { SalesCisterna } from './sales';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, damp, lerp, smoothstep: suau } = THREE.MathUtils;
const atzar = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
const soroll = (t: number, k: number) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return lerp(atzar(i, k), atzar(i + 1, k), u); };

/** El camí del pilot automàtic, segons el que falta (`d`, unitats de lluna seguint el terra): l'alçada, i quant va cap a la dreta de la vall. Passa de llarg del raig, a l'esquerra. */
const DE = 590, FINS = 58, AZ = 0.708;
const ALT = (d: number) => 30 + 520 * Math.max(0, (d - FINS) / (DE - FINS)) ** 1.35, COSTAT = (d: number) => -26 + 44 * Math.sin(clamp((d - 90) / (DE - 90), 0, 1) * Math.PI);
/** De creuer, empenyent i estirant (unitats per segon). */
const VEL = 14.5, RAPID = 20, LENT = 11.5;
/** A la vall, en metres per segon; quants segons s'ha d'aguantar el morro avall per baixar a buscar-la; i a quina alçada de l'aigua s'hi arriba. */
const VEL_V = 25, RAPID_V = 30, LENT_V = 20, AGUANTA = 2.2, ARRAN = 9.5;
/** Si hi baixa: on frena, on ja va a poc a poc per davant de l'escola (metres de camí; l'escola és cap al 842), i a quina velocitat. On l'Iri s'amaga, si la nau ha baixat i si passa per dalt. */
const FRENA = 735, POC = 790, VEL_P = 7, AMAGA = 826, AMAGA_DALT = 780;

export class Vol6 {
  /** Es vola: el que hi ha als vidres és l'espai, i no la imatge. */ viu = false;
  /** La boira que hi ha d'haver davant dels vidres (0–1): la segueix a poc a poc. */ boira = 0;
  /** El que fa el jugador (−1 a 1): dreta, i estirar. */ readonly palanca = { x: 0, y: 0 };
  onSotrac: (k: number) => void = () => {};
  /** Sobre la vall: `fet`, els metres de camí. */ aVall = false; fet = 0;
  /** La tria (1620), que es fa volant: mentre és `oberta`, aguantar el morro avall omple `k`; plena, és `feta`, i la nau baixa fins a frec de les teulades. `armada`: ha
   *  deixat anar el volant un cop des que s'ha obert, que qui venia empenyent no triï sense voler. */
  readonly tria = { oberta: false, armada: false, k: 0, feta: false, baixa: false };
  d = DE; gas = 0.3; tremolor = 0;
  private c = 0; private h = 0; private terra = RADI; private rumb = 0; private vR = 0; private tomb = 0; private puja = 0; private vel = VEL; private volant = 0; private t = 0; private seguent = 3; private cop = V(); private vCop = V(); private pintat = 0;
  private rt = new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); private espai = new Espai(); private vall = new Vall6(); private guany = uniform(1); private alt = 0; private pes = uniform(0); private kBoira = uniform(0); private dreta = uniform(V()); private amunt = uniform(V()); private endavant = uniform(V()); private pressa = uniform(0);
  private nas = new THREE.Quaternion(); private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private E = new THREE.Euler(0, 0, 0, 'YXZ'); private volants: { g: THREE.Group; x: number }[] = []; private mans0: THREE.Vector3[];

  constructor(private renderer: THREE.WebGPURenderer, private s: SalesCisterna, private muntada: Muntada, private tecles: Set<string>) {
    this.mans0 = muntada.mans.map((m) => m.clone());
    window.addEventListener('mousemove', (v) => { if (!this.viu || enPausa()) return; const k = 0.0026 * opcions.ratoli, p = this.palanca; p.x = clamp(p.x + v.movementX * k, -1, 1); p.y = clamp(p.y - v.movementY * k, -1, 1); });
    renderer.domElement.addEventListener('mousedown', () => { if (this.viu && !enPausa() && !document.pointerLockElement) void renderer.domElement.requestPointerLock()?.catch?.(() => {}); });
  }

  async carrega(cabina: THREE.Object3D | undefined): Promise<void> {
    await Promise.all([this.espai.carrega(), this.vall.carrega(this.renderer)]); this.espai.scene.add(this.nuvols()); this.vidres(); if (cabina instanceof THREE.Mesh) this.separa(cabina); 
  }

  /** Els vidres: la imatge de sempre o l'espai, i la boira a sobre. */
  private vidres(): void {
    const mapa = (this.s.vista6.m.material as THREE.MeshBasicNodeMaterial).map!, m = new THREE.MeshBasicNodeMaterial(), x = screenUV.x.sub(0.5).mul(2), y = screenUV.y.sub(0.5).mul(-2);
    const cap = this.endavant.add(this.dreta.mul(x)).add(this.amunt.mul(y)).normalize();
    // els flocs passen de cara: el dibuix s'obre des d'on va la nau
    const corre = cap.mul(2.4).add(this.nasV.mul(this.pressa)), n = mx_noise_float(corre).mul(0.55).add(mx_noise_float(corre.mul(2.7)).mul(0.3)).add(0.5).clamp(0, 1);
    const cel = mix(vec3(0.24, 0.285, 0.33), vec3(0.60, 0.65, 0.70), smoothstep(-0.7, 0.5, cap.y)).mul(n.mul(0.34).add(0.84)).add(vec3(1, 0.66, 0.42).mul(dot(cap, uniform(SOL)).max(0).pow(5)).mul(0.5));
    m.colorNode = vec4(mix(mix(texture(mapa, uv()).rgb, (texture(this.rt.texture, screenUV) as any).rgb.mul(this.guany).min(vec3(6)), this.pes), cel, smoothstep(0, 1, this.kBoira.mul(2).sub(n))).mul(mix(0.72, 1, smoothstep(0, 0.3, uv().y))), 1);
    this.s.vista6.m.material = m;
  }
  private nasV = uniform(V());

  /** Els núvols de sobre la vall: flocs tous que sempre miren la càmera, i uns quants més al camí, que li passen pel costat. Un sol dibuix. */
  private nuvols(): THREE.Mesh {
    const N = 200, cen = new Float32Array(N * 12), dada = new Float32Array(N * 16), idx: number[] = [], p = V(); let s = 1979; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
      const cami = i >= 140, d = cami ? 62 + r() * 95 : 0; let a = 0, q = 0, alt: number, mida: number;
      // (a clapes i amb forats, que des de dalt no sembli un coixí)
      do { a = r() * 6.283; q = Math.sqrt(r()) * 135; } while (q > 30 && Math.sin(a * 3 + q * 0.05) + Math.sin(a * 5 - q * 0.09 + 2) * 0.8 < (q - 60) / 55);
      if (cami) { this.lloc(d, COSTAT(d) + (r() < 0.5 ? -1 : 1) * (5 + r() * 26), p); alt = ALT(d) + (r() - 0.62) * 22; mida = 9 + r() * 13; }
      else { p.set(Math.sin(q / RADI) * Math.cos(a), Math.cos(q / RADI), Math.sin(q / RADI) * Math.sin(a)); alt = 10 + r() * 15 * (1 - q / 150); mida = 12 + r() * 20 * (1 - q / 200); }
      p.multiplyScalar(Math.max(this.espai.terra(p), this.espai.vall.y) + alt);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => { cen.set([p.x, p.y, p.z], (i * 4 + k) * 3); dada.set([x, y, mida, i * 3.71], (i * 4 + k) * 4); }); idx.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(cen, 3)); g.setAttribute('dada', new THREE.BufferAttribute(dada, 4)); g.setIndex(idx);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), D = attribute('dada', 'vec4'), cv = cameraViewMatrix.mul(vec4(positionLocal, 1)).xyz;
    m.vertexNode = cameraProjectionMatrix.mul(vec4(cv.add(vec3(D.xy.mul(D.z).mul(vec2(1.25, 0.8)), 0)), 1));
    const q: any = varying(D.xy), llavor: any = varying(D.w), lluny: any = varying(cv.z.negate()), centre: any = varying(positionLocal), l = q.length();
    const n = mx_noise_float(vec3(q.mul(1.5), llavor.add(time.mul(0.06)))).mul(0.6).add(mx_noise_float(vec3(q.mul(4.1), llavor.mul(1.7).add(time.mul(0.1)))).mul(0.32)).add(0.42);
    // clars per dalt i cap al sol, i el raig els pinta per dins; de molt a prop es fonen, que no es vegi que són plans
    const vist = cameraViewMatrix.mul(vec4(uniform(SOL), 0)).xyz, clar = q.y.mul(0.32).add(dot(q, vist.xy).mul(0.38)).add(n.mul(0.3)).add(0.4).clamp(0, 1), peu = uniform(this.espai.vall), raig = exp(centre.sub(peu).length().div(-20)).mul(this.espai.forca);
    m.colorNode = mix(vec3(0.20, 0.215, 0.25), vec3(1.05, 0.93, 0.82), clar).add(vec3(0.91, 0.36, 0.26).mul(raig).mul(1.7));
    m.opacityNode = smoothstep(1, 0.25, l).mul(smoothstep(0.05, 0.75, n)).mul(0.72).mul(smoothstep(1.5, 13, lluny)).mul(float(1).sub(smoothstep(420, 900, lluny).mul(0.35))).clamp(0, 1);
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; return o;
  }

  /** Els dos volants, trets de la peça cuita (que és d'un sol tros) perquè girin. Si la prova tira endavant, que surtin a part de models/cabina6.py. */
  private separa(m: THREE.Mesh): void {
    m.updateWorldMatrix(true, false); const g = m.geometry, P = g.getAttribute('position'), I = g.index!, n = P.count, pare = new Int32Array(n), vist = new Map<string, number>(), v = V(), w = new Float32Array(n * 3);
    const arrel = (i: number): number => { while (pare[i] !== i) i = pare[i] = pare[pare[i]]; return i; }, uneix = (a: number, b: number) => { pare[arrel(a)] = arrel(b); };
    for (let i = 0; i < n; i++) { pare[i] = i; v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).toArray(w, i * 3); const k = `${Math.round(v.x * 5000)},${Math.round(v.y * 5000)},${Math.round(v.z * 5000)}`, j = vist.get(k); if (j === undefined) vist.set(k, i); else uneix(i, j); }
    for (let i = 0; i < I.count; i += 3) { uneix(I.getX(i), I.getX(i + 1)); uneix(I.getX(i), I.getX(i + 2)); }
    const caps = new Map<number, THREE.Box3>(); for (let i = 0; i < n; i++) { const a = arrel(i); (caps.get(a) ?? caps.set(a, new THREE.Box3()).get(a)!).expandByPoint(v.fromArray(w, i * 3)); }
    const zones = [201.5, 202.5].map((x) => ({ x, b: new THREE.Box3(V(x - 0.21, 0.6, 1.57), V(x + 0.21, 0.87, 1.73)) })), llistes: number[][] = [[], [], []];
    for (let i = 0; i < I.count; i += 3) { const c = caps.get(arrel(I.getX(i)))!, k = zones.findIndex((z) => z.b.containsBox(c)); llistes[k < 0 ? 2 : k].push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); }
    g.setIndex(llistes[2]);
    zones.forEach(({ x }, k) => { const gx = g.clone(); gx.setIndex(llistes[k]); const o = new THREE.Mesh(gx, m.material), eix = new THREE.Group(); eix.position.set(x, 0.705, 1.62); eix.updateMatrixWorld(); o.applyMatrix4(eix.matrixWorld.clone().invert().multiply(m.matrixWorld)); eix.add(o); this.s.cabina.grup.add(eix); this.volants.push({ g: eix, x }); });
  }

  /** On és, seguint el terra: `d` fins a la vall i `c` cap a la dreta del camí (direcció, de llargada 1). */
  private lloc(d: number, c: number, o: THREE.Vector3): THREE.Vector3 { const a = d / RADI, b = c / RADI, k = Math.cos(b), q = Math.sin(b); return o.set(Math.sin(a) * Math.sin(AZ) * k + Math.cos(AZ) * q, Math.cos(a) * k, Math.sin(a) * Math.cos(AZ) * k - Math.sin(AZ) * q); }
  comenca(): void { this.aVall = false; this.guany.value = 1; this.d = DE; this.c = COSTAT(DE); this.h = ALT(DE); this.terra = this.espai.vall.y; this.rumb = this.vR = this.tomb = this.puja = 0; this.vel = VEL; this.palanca.x = this.palanca.y = 0; this.viu = true; this.boira = 0; }
  /** De dins del blanc, a sobre de la vall. */
  entraVall(): void { this.vall.reinicia(); this.cara = 0; this.aVall = this.viu = true; this.fet = 0; this.c = this.alt = this.rumb = this.vR = this.puja = 0; this.vel = VEL_V; this.guany.value = 1.43; this.boira = 0; Object.assign(this.tria, { oberta: false, armada: false, k: 0, feta: false, baixa: false }); }      // (1,43: l'exposició de la vall, main.ts)
  /** Ja és dins del blanc. */
  get dins(): boolean { return this.d <= FINS; }
  sotrac(k: number): void { const r = () => Math.random() * 2 - 1; this.vCop.add(V(r() * 0.5, (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.4), r() * 0.8).multiplyScalar(k)); this.vR += r() * 0.05 * k; this.onSotrac(k); }

  /** Cada fotograma, amb la càmera del joc ja posada: vola, mou la cabina i pinta el que hi ha a fora. */
  pas(dt: number, camera: THREE.PerspectiveCamera): void {
    this.t += dt; const p = this.palanca, T = this.tecles, te = (...c: string[]) => (c.some((x) => T.has(x)) ? 1 : 0), lat = te('KeyD', 'ArrowRight') - te('KeyA', 'ArrowLeft'), cap = te('KeyS', 'ArrowDown') - te('KeyW', 'ArrowUp');
    p.x = damp(p.x, lat, lat ? 2.6 : 1.1, dt); p.y = damp(p.y, cap, cap ? 2.6 : this.tria.oberta ? 0.35 : 1.0, dt);      // (amb el ratolí, a la tria, el volant es queda més estona on és)
    // el pilot automàtic: cap on hauria d'anar, i com ho corregeix
    const vol = this.aVall ? clamp(-this.c / 90, -0.34, 0.34) : clamp((COSTAT(this.d - 45) - this.c) / 85, -0.34, 0.34), auto = clamp((vol - this.rumb) * 1.9, -0.6, 0.6), mana = clamp(p.x + auto * (1 - 0.72 * Math.abs(p.x)), -1, 1);
    if (this.viu && this.aVall) this.volaVall(dt, mana);
    else if (this.viu) {
      this.vR = damp(this.vR, mana * 0.34 - clamp(this.rumb, -1, 1) * 0.5 * suau(Math.abs(this.rumb), 0.4, 0.75), 1.5, dt); this.rumb = clamp(this.rumb + this.vR * dt, -0.8, 0.8);
      this.vel = damp(this.vel, p.y < 0 ? lerp(VEL, RAPID, -p.y) : lerp(VEL, LENT, p.y), 0.7, dt); this.gas = damp(this.gas, 0.42 - p.y * 0.35, 2, dt);
      this.d = Math.max(FINS - 25, this.d - this.vel * Math.cos(this.rumb) * dt); this.c += this.vel * Math.sin(this.rumb) * dt; const u = this.lloc(this.d, this.c, V());
      const abans = this.h; this.h = damp(this.h, ALT(this.d) + p.y * (7 + ALT(this.d) * 0.16), 0.8, dt); this.terra = damp(this.terra, this.espai.terra(u), 0.9, dt); this.puja = damp(this.puja, clamp((this.h - abans) / Math.max(dt, 1e-3) * 0.004, -0.12, 0.12) + p.y * 0.13, 1.8, dt);
      const aire = 1 - suau(this.d, FINS + 10, 175); this.tremolor = damp(this.tremolor, 0.14 + 0.16 * this.gas + 0.62 * aire, 2, dt); this.seguent -= dt * (0.16 + 1.7 * aire); if (this.seguent < 0) { this.seguent = 0.5 + Math.random(); this.sotrac((0.16 + 0.62 * aire) * (0.5 + Math.random() * 0.7)); }
      // cada cop més blanc, amb clarianes
      this.boira = this.dins ? 1 : clamp((1 - suau(this.d, FINS + 4, 150)) * 0.72 + soroll(this.t * 1.3, 7) * 0.2 * aire, 0, 0.8);
      const e = this.espai; e.camera.position.copy(u).multiplyScalar(Math.max(this.terra + this.h, e.terra(u) + 9));
      const f = V(-Math.cos(this.d / RADI) * Math.sin(AZ), Math.sin(this.d / RADI), -Math.cos(this.d / RADI) * Math.cos(AZ)).applyAxisAngle(u, -this.rumb), x = f.clone().cross(u).normalize(), r = e.camera.position.length(), baixa = Math.acos(clamp(RADI / Math.max(RADI, r), -1, 1));
      this.nas.setFromRotationMatrix(this.M.makeBasis(x, u, f.negate())).multiply(this.Q.setFromEuler(this.E.set(this.puja - baixa * 0.97 - 0.03, 0, this.tomb)));
    } else { this.tremolor = damp(this.tremolor, 0.12 + 0.4 * this.boira, 1.5, dt); this.vR = damp(this.vR, soroll(this.t * 0.35, 3) * 0.05, 1, dt); }
    this.tomb = damp(this.tomb, -this.vR * 1.35 + soroll(this.t * 0.4, 11) * 0.012, 1.7, dt); this.kBoira.value = damp(this.kBoira.value, this.boira, this.boira > this.kBoira.value ? 2.2 : 0.9, dt); this.pes.value = this.viu ? 1 : 0;

    // ---- la cabina: els volants, les mans, el cap de la Vet i l'horitzó de la pantalla ----
    this.volant = damp(this.volant, this.viu ? mana : this.vR * 3, 4, dt); const gir = -this.volant * 0.42 + this.vibra(1) * 0.012 + this.lluita * soroll(this.t * 13, 32) * 0.05, z = p.y * 0.026 + this.lluita * soroll(this.t * 17, 31) * 0.006;
    for (const o of this.volants) { o.g.rotation.z = gir; o.g.position.z = 1.62 + z; }
    this.muntada.mans.forEach((m, i) => { const o = this.mans0[i], X = o.x - 201.5, Y = o.y - 0.705; m.set(201.5 + X * Math.cos(gir) - Y * Math.sin(gir), 0.705 + X * Math.sin(gir) + Y * Math.cos(gir), o.z + z); });
    this.muntada.volta = -gir; this.muntada.cap = [clamp(-this.volant * 0.3 - this.vR * 0.35, -0.45, 0.45) + soroll(this.t * 0.22, 21) * 0.10, 0.04 - this.puja * 0.8 + soroll(this.t * 0.3, 22) * 0.03];
    if ((this.pintat -= dt) < 0) { this.pintat = 1 / 15; this.s.cabina.horitzo(this.tomb * 1.4 - 0.004, this.puja * 260); }

    // ---- la càmera del joc tremola una mica diferent que la nau, i s'inclina una mica amb ella ----
    const H = Math.min(dt, 0.03); this.vCop.addScaledVector(this.cop, -150 * H).multiplyScalar(Math.exp(-9 * H)); this.cop.addScaledVector(this.vCop, H).clampLength(0, 0.06);
    const mira = camera.quaternion.clone(); camera.position.add(V(this.cop.x + this.vibra(2) * 0.0022, this.cop.y + this.vibra(3) * 0.0030, -this.gas * 0.03)); camera.quaternion.multiply(this.Q.setFromEuler(this.E.set(this.vibra(4) * 0.0016, 0, this.tomb * 0.16 + this.cop.z * 0.25))); camera.updateMatrixWorld();
    if (!this.viu && this.kBoira.value < 0.004) return;
    const C = this.aVall ? this.vall.camera : this.espai.camera; C.quaternion.copy(this.nas).multiply(mira).multiply(this.Q.setFromEuler(this.E.set(this.vibra(5) * 0.003, 0, this.vibra(6) * 0.003 + this.tomb * 0.16))); if (C.fov !== camera.fov || C.aspect !== camera.aspect) { C.fov = camera.fov; C.aspect = camera.aspect; C.updateProjectionMatrix(); } C.updateMatrixWorld();
    const m = C.matrixWorld.elements, k = Math.tan(C.fov * Math.PI / 360); this.dreta.value.set(m[0], m[1], m[2]).multiplyScalar(k * C.aspect); this.amunt.value.set(m[4], m[5], m[6]).multiplyScalar(k); this.endavant.value.set(-m[8], -m[9], -m[10]); this.nasV.value.set(0, 0, -1).applyQuaternion(this.nas); this.pressa.value += dt * 1.5;
    this.espai.net.value = clamp(1 - this.kBoira.value * 1.8, 0, 1); this.espai.forca.value = 0.62 + 0.1 * Math.sin(this.t * 0.6); if (this.viu) this.pinta();
  }
  /** Quant estira el pilot automàtic contra qui empeny (0–1). */
  private lluita = 0;
  /** Quant mira cap a l'Iri el morro de la nau (0–1), quan hi baixa. */ private cara = 0;
  /** L'Iri ja s'ha amagat. */ get amagada(): boolean { return this.vall.amagada; }
  /** La vall: el camí és una corba (vall6.ts), i el jugador se n'aparta uns metres. En el tros de la tria, empènyer baixa de debò. */
  private volaVall(dt: number, mana: number): void {
    const p = this.palanca, T = this.tria, on = V(), f = V(), f2 = V(), empeny = p.y < -0.4;
    if (T.oberta && !T.feta) { if (p.y > -0.15) T.armada = true; T.k = clamp(T.k + (T.armada && empeny ? dt / AGUANTA : -dt / 1.4), 0, 1); if (T.k >= 1) { T.feta = T.baixa = true; T.oberta = false; } } else if (!T.feta) T.k = 0;
    this.lluita = damp(this.lluita, T.k > 0.05 && !T.baixa ? 0.4 + 0.6 * T.k : 0, 5, dt);
    this.vR = damp(this.vR, mana * 0.30 - this.rumb * 0.5 * suau(Math.abs(this.rumb), 0.35, 0.6), 1.5, dt); this.rumb = clamp(this.rumb + this.vR * dt, -0.6, 0.6);
    this.vel = damp(this.vel, T.baixa ? lerp(VEL_V, VEL_P, suau(this.fet, FRENA, POC)) : T.oberta && empeny ? VEL_V : p.y < 0 ? lerp(VEL_V, RAPID_V, -p.y) : lerp(VEL_V, LENT_V, p.y), 0.7, dt); this.gas = damp(this.gas, 0.42 - p.y * 0.35, 2, dt);
    this.fet += this.vel * Math.cos(this.rumb) * dt; this.c = clamp(this.c + this.vel * Math.sin(this.rumb) * dt, -75, 75); if (T.baixa) this.c = damp(this.c, 4, 0.7, dt);
    if (this.fet > (T.baixa ? AMAGA : AMAGA_DALT)) this.vall.amagada = true; this.vall.pasIri(dt);
    alCami(this.fet, on, f); alCami(this.fet + 25, V(), f2); f2.setY(0).normalize(); const x = V(-f2.z, 0, f2.x); on.addScaledVector(x, this.c);
    // quant se n'aparta en alçada: poc, si no és que tria; triada, fins a frec de l'aigua, i quan el pilot s'hi torna a posar, amunt
    if (this.fet > 885) T.baixa = false;      // (la presa: amunt, digui el que digui)
    const sota = this.vall.terra(on.x + f2.x * 20, on.z + f2.z * 20), vol = T.baixa ? sota + ARRAN + Math.max(0, FRENA - this.fet) * 0.3 - on.y : p.y * (T.oberta && T.armada && empeny ? 26 : 13), abans = this.alt; this.alt = damp(this.alt, vol, T.baixa ? 0.75 : 0.6, dt);
    const vy = (this.alt - abans) / Math.max(dt, 1e-3) + f.y * this.vel; const marge = T.baixa ? 8.5 : 11; on.y = Math.max(on.y + this.alt, sota + marge, this.vall.terra(on.x, on.z) + marge); this.puja = damp(this.puja, clamp(vy / this.vel * 0.55, -0.3, 0.16) + p.y * 0.05, 1.6, dt);
    this.tremolor = damp(this.tremolor, 0.20 + 0.16 * this.gas + 0.5 * this.lluita + 0.35 * this.kBoira.value, 2, dt); this.seguent -= dt * (0.3 + this.lluita); if (this.seguent < 0) { this.seguent = 0.6 + Math.random(); this.sotrac(0.2 + 0.3 * this.lluita); }
    // (fins al poble, el morro més avall: és el que s'ha de veure)
    // (1979) i si hi baixa, el morro es gira cap a la teulada on hi ha l'Iri, que se la vegi pel vidre tota l'estona que hi passa per davant
    const cap = IRI6.clone().sub(on), lluny = Math.hypot(cap.x, cap.z); this.cara = damp(this.cara, T.baixa && !(this.vall.amagada && this.fet > AMAGA + 24) ? suau(-lluny, -230, -90) : 0, 1.3, dt);
    const inclina = Math.max(-0.25, this.puja - lerp(0.17, 0.04, Math.max(suau(this.fet, 640, 900), T.baixa ? 0.5 : 0)));
    this.nas.setFromRotationMatrix(this.M.makeBasis(x, V(0, 1, 0), f2.clone().negate())).multiply(this.Q.setFromEuler(this.E.set(lerp(inclina, clamp(Math.atan2(cap.y, lluny) - 0.05, -0.46, 0), this.cara), lerp(-this.rumb, -clamp(Math.atan2(cap.dot(x), cap.dot(f2)), -1.4, 1.4), this.cara), this.tomb))); this.vall.camera.position.copy(on);
  }
  /** Ja és al congost. */
  get alCongost(): boolean { return this.fet > FI; }
  private vibra(k: number): number { return (soroll(this.t * 21, k) * 0.65 + soroll(this.t * 10, k + 9) * 0.5) * this.tremolor; }

  private mida = new THREE.Vector2();
  /** Un cop cada escena, darrere la portada: que no faci cap estrebada quan surti. */
  escalfa(camera: THREE.PerspectiveCamera): void { this.entraVall(); for (const s of [0, 800]) { this.fet = s; this.pas(1 / 60, camera.clone()); }      // (al 800, amb l'Iri)
    this.comenca(); this.pas(1 / 60, camera.clone()); this.viu = false; }
  pinta(): void {
    this.renderer.getDrawingBufferSize(this.mida); if (this.rt.width !== this.mida.x || this.rt.height !== this.mida.y) this.rt.setSize(this.mida.x, this.mida.y);
    const on = this.aVall ? this.vall : this.espai; on.pas(); const abans = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(this.rt); this.renderer.render(on.scene, on.camera); this.renderer.setRenderTarget(abans);
  }
}
