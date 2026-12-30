/**
 * L'aire de la Tèbia: un sol número, la densitat (1 = com ara, 0 = la Draga se l'ha endut tot), que mou tota la resta.
 * El cel, la boira, el sol, la llum de l'ombra, el vent, els núvols i el nivell del llac en surten. És el rellotge
 * de la història (prova 3 del pla).
 *
 * Els colors humit i sec són els de la superfície de la Tèbia a Vesper (vesper/game/surfaces/tebia.json), ajustats a peu de terra.
 */
import * as THREE from 'three/webgpu';
import { fog, rangeFogFactor, uniform, Fn, vec3, float, mix, pow, max, dot, normalize, smoothstep, positionWorld, cameraPosition, clamp, mx_cell_noise_float, time, exp, length, sqrt, sub } from 'three/tsl';
import { fractal as mx_fractal_noise_float } from './soroll-pantalla';
import { detall } from './detall';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { cs, baixa } from './tsl';

const C = (s: string) => new THREE.Color(s);
interface Extrem { zenit: THREE.Color; horitzo: THREE.Color; sol: number; cel: number; boira: [number, number]; vent: number; nuvols: number; aigua: number; solColor: THREE.Color }
/** Els dos extrems (humit i sec), interpolats a l'espai lineal, i el que canvia d'una lluna a l'altra. */
export interface Paleta {
  humit: Extrem; sec: Extrem;
  ferrum: boolean;                                        // si Ferrum es veu al cel
  tint?: { gris: number; color: [number, number, number] };   // quant s'apaguen els colors del terreny, i cap a quin to
  senseHerba?: [x: number, z: number, dins: number, fora: number];
  /** Una franja sense herba: des de (x, z), cap a (sin gir, cos gir), entre `de` i `a` metres. */
  solc?: { x: number; z: number; gir: number; de: number; a: number; ample: [dins: number, fora: number] };
}
export const TEBIA: Paleta = {
  humit: { zenit: C('#5d63a8'), horitzo: C('#d2c6de'), sol: 3.2, cel: 1.25, boira: [120, 3200], vent: 1, nuvols: 0.62, aigua: 6.5, solColor: C('#fff1dc') },
  sec: { zenit: C('#07060f'), horitzo: C('#a88e95'), sol: 4.4, cel: 0.18, boira: [700, 7000], vent: 0.06, nuvols: 0, aigua: 1.2, solColor: C('#ffffff') },
  ferrum: true,
};

/** Cada quants fotogrames es refà cada cascada d'ombres (la de prop, la del mig i la de lluny), segons el detall. (1867) La de prop, sempre:
 *  un de cada dos, qui corre ja s'havia mogut de l'ombra d'abans i se la feia a sobre, i la roba i el cabell feien pampallugues. */
const CADA = [[1, 2, 4], [1, 3, 8], [1, 5, 14]];

export class Atmosfera {
  densitat = 1;
  /** El nivell de l'aigua (m), si el mana la història i no l'aire. */
  nivell: number | null = null;
  readonly zenit = uniform(new THREE.Color());
  readonly horitzo = uniform(new THREE.Color());
  readonly solDir = uniform(new THREE.Vector3(0.5, 0.42, -0.6).normalize());
  readonly solColor = uniform(new THREE.Color());
  readonly d = uniform(1);
  readonly vent = uniform(1);                         // força del vent, 0–1
  readonly ventDir = uniform(new THREE.Vector2(0.8, 0.6).normalize());
  readonly nuvols = uniform(0.6);
  readonly boiraNear = uniform(100);
  readonly boiraFar = uniform(1600);
  readonly aigua = uniform(6);                        // nivell del llac (m)
  readonly sol: THREE.DirectionalLight;
  readonly peus = uniform(new THREE.Vector3(0, -1e4, 0));   // on trepitja la Bruna (l'ombra de contacte, tsl.contacte)
  private csm: CSMShadowNode;
  /** Multiplica el biaix de les ombres: amb la llum de dos tons, el sol rasant hi faria ratlles. */
  biaix = 1;
  celMat!: THREE.MeshBasicNodeMaterial;
  readonly cel: THREE.HemisphereLight;
  readonly ferrumDir = new THREE.Vector3(0.95, 0.62, 0.05).normalize();

  constructor(private scene: THREE.Scene, readonly paleta: Paleta = TEBIA) {
    this.sol = new THREE.DirectionalLight(0xffffff, 3);
    this.sol.castShadow = true;
    // Ombres en cascades: fins a 10 m (la Bruna i el que té a tocar, a ~1 cm per texel), fins a 45 m i fins a 220 m.
    // El biaix va per cascada i proporcional al texel (segueix()): amb un de sol, prou gran per al terreny llunyà,
    // l'ombra de la Bruna se separava dels peus i semblava que surés.
    const s = this.sol.shadow; s.mapSize.set(2048, 2048); s.bias = -0.00003; s.normalBias = 0.05;
    const c = s.camera as THREE.OrthographicCamera; c.near = 1; c.far = 800;
    this.csm = new CSMShadowNode(this.sol, { cascades: 3, maxFar: 220, mode: 'custom', lightMargin: 250,
      customSplitsCallback: (_n: number, _near: number, far: number, t: number[]) => { t.push(10 / far, 45 / far, 1); } });
    this.csm.fade = true;
    s.shadowNode = this.csm;
    scene.add(this.sol, this.sol.target);
    this.cel = new THREE.HemisphereLight(0xffffff, 0x554433, 1);
    scene.add(this.cel);
    scene.add(this.celMesh());
    scene.fogNode = this.boira();
    this.posa(1);
  }

  /** Apaga un color del terreny cap al to de la lluna (a la Tèbia, el deixa com és). */
  tenyeix(c: any): any {
    const t = this.paleta.tint; if (!t) return c;
    return mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))).mul(vec3(...t.color)), t.gris);
  }

  /** La llum del cel a les ombres, segons la densitat (també per tornar-la a lloc si un interior l'ha canviada). */
  posaCel(): void { this.cel.intensity = THREE.MathUtils.lerp(this.paleta.humit.cel, this.paleta.sec.cel, 1 - Math.pow(this.densitat, 0.8)); }

  /** Canvia la densitat (0–1) i tot el que en depèn. */
  posa(d: number): void {
    const HUMIT = this.paleta.humit, SEC = this.paleta.sec;
    this.densitat = d = THREE.MathUtils.clamp(d, 0, 1);
    // la corba: la gent nota poc la primera meitat i molt el final
    const k = 1 - Math.pow(d, 0.8);
    const lerpC = (a: THREE.Color, b: THREE.Color, out: THREE.Color) => out.copy(a).lerp(b, k);
    lerpC(HUMIT.zenit, SEC.zenit, this.zenit.value as THREE.Color);
    lerpC(HUMIT.horitzo, SEC.horitzo, this.horitzo.value as THREE.Color);
    lerpC(HUMIT.solColor, SEC.solColor, this.solColor.value as THREE.Color);
    this.d.value = d;
    this.vent.value = THREE.MathUtils.lerp(HUMIT.vent, SEC.vent, k);
    this.nuvols.value = THREE.MathUtils.lerp(HUMIT.nuvols, SEC.nuvols, Math.min(1, k * 1.4));
    this.boiraNear.value = THREE.MathUtils.lerp(HUMIT.boira[0], SEC.boira[0], k);
    this.boiraFar.value = THREE.MathUtils.lerp(HUMIT.boira[1], SEC.boira[1], k);
    this.aigua.value = this.nivell ?? THREE.MathUtils.lerp(HUMIT.aigua, SEC.aigua, k);
    this.sol.intensity = THREE.MathUtils.lerp(HUMIT.sol, SEC.sol, k);
    this.sol.color.copy(this.solColor.value as THREE.Color);
    // sense aire, l'ombra no rep llum del cel: les ombres es tornen negres
    this.posaCel();
    this.cel.color.copy(HUMIT.horitzo).lerp(new THREE.Color('#9a90c0'), 0.4).lerp(SEC.zenit, k * 0.7);
    this.cel.groundColor.set('#6b5a48').lerp(new THREE.Color('#1a1512'), k);
  }

  private torn = 0; private vistes: { pos: THREE.Vector3; gir: THREE.Quaternion }[] = [];
  /** (1724) Si la gràfica no arriba, més de tant en tant (detall.ts).
   * Redibuixar les tres cascades cada cop era gairebé la meitat del fotograma. La de prop, on hi ha la gent, es fa sempre; la del mig, un de cada dos
   * fotogrames, i la de lluny, un de cada quatre, i mai totes tres alhora. Si la càmera fa un salt, es refan. */
  private tornsOmbra(camera: THREE.Camera): void {
    this.torn++;
    this.csm.lights.forEach(({ shadow: s }, i) => {
      if (!s) return; const cada = CADA[detall.ombres][i]; s.autoUpdate = cada === 1; if (cada === 1) return;
      const v = (this.vistes[i] ??= { pos: new THREE.Vector3(1e9), gir: new THREE.Quaternion() }), salt = v.pos.distanceToSquared(camera.position) > (i < 2 ? 1 : 16) || v.gir.angleTo(camera.quaternion) > 0.12;
      if (!salt && this.torn % cada !== (i === 1 ? 0 : 1)) return;
      s.needsUpdate = true; v.pos.copy(camera.position); v.gir.copy(camera.quaternion);
    });
  }

  /** El sol segueix qui juga (les cascades les col·loca el CSM); `p` són els peus de la Bruna (l'ombra de contacte). */
  segueix(p: THREE.Vector3, camera?: THREE.Camera): void {
    if (camera) this.tornsOmbra(camera);
    const d = this.solDir.value as THREE.Vector3;
    // (enganxat a la graella de texels, perquè les ombres no tremolin en caminar)
    const pas = 140 / 2048, x = Math.round(p.x / pas) * pas, z = Math.round(p.z / pas) * pas;
    this.sol.target.position.set(x, p.y, z);
    this.sol.position.set(x + d.x * 300, p.y + d.y * 300, z + d.z * 300);
    this.peus.value.copy(p);
    for (const { shadow: s } of this.csm.lights) {
      if (!s) continue;
      // (mig texel de profunditat i un de normal: a la cascada de prop, menys d'un centímetre cada un; amb el sol baix,
      // cada centímetre de biaix separa l'ombra uns dos centímetres dels peus)
      const c = s.camera as THREE.OrthographicCamera, texel = (c.right - c.left) / s.mapSize.x;
      s.normalBias = texel * this.biaix;
      s.bias = -(texel * 0.5) / (c.far - c.near);
    }
  }

  private boira() {
    return Fn(() => {
      const f = rangeFogFactor(this.boiraNear, this.boiraFar);
      // la boira és una mica més clara cap al sol
      const dir = normalize(positionWorld.sub(cameraPosition));
      const capSol = pow(max(dot(dir, this.solDir), 0), 6).mul(this.d).mul(0.35);
      const col = mix(this.horitzo, this.solColor, capSol);
      return fog(col, f);
    })();
  }

  /** La cúpula del cel: gradient, sol, estrelles, núvols i Ferrum. */
  private celMesh(): THREE.Mesh {
    const m = this.celMat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    const ferrum = uniform(this.ferrumDir);
    m.colorNode = Fn(() => {
      const dir = normalize(positionWorld.sub(cameraPosition));
      const y = dir.y;
      const alt = pow(clamp(y, 0, 1), mix(float(0.75), float(0.32), this.d));
      let col = mix(this.horitzo, this.zenit, alt);
      // per sota de l'horitzó, el color del terra llunyà
      col = mix(col, this.horitzo.mul(0.82), baixa(-0.08, 0.0, y));
      // el sol: amb aire, una aura gran; sense, un disc petit i dur
      const cosSol = max(dot(dir, this.solDir), 0);
      const aura = pow(cosSol, mix(float(220), float(9), this.d)).mul(mix(float(0.25), float(0.85), this.d));
      const disc = smoothstep(0.99955, 0.99975, cosSol).mul(6);
      col = col.add(this.solColor.mul(aura.add(disc)));
      // Ferrum, el planeta, gran i rovellat; amb aire queda rentat pel cel
      const cf = dot(dir, ferrum);
      const radi = float(0.9903);                                  // ~8°
      const dins = smoothstep(radi, radi.add(0.0004), cf).mul(this.paleta.ferrum ? 1 : 0);
      const r = sqrt(max(sub(1, cf.mul(cf)), 0)).div(sqrt(sub(1, radi.mul(radi))));   // 0 al centre, 1 a la vora
      // la normal de l'esfera: cap a la vora al voltant, cap a nosaltres al mig
      const n = normalize(dir.sub(ferrum.mul(cf))).mul(r).sub(ferrum.mul(sqrt(max(sub(1, r.mul(r)), 0))));
      const llum = clamp(dot(n, this.solDir).mul(0.9).add(0.12), 0, 1);
      const bandes = mx_fractal_noise_float(vec3(cf.mul(400), dir.y.mul(30), 0), 3).mul(0.15).add(0.85);
      const planeta = cs(0.62, 0.27, 0.16).mul(llum).mul(bandes).mul(1.4);
      col = mix(col, mix(planeta, col, this.d.mul(0.55)), dins);
      // les estrelles, quan l'aire s'aprima
      const cel = mx_cell_noise_float(dir.mul(360));
      const estrella = smoothstep(0.985, 1.0, cel).mul(max(sub(0.8, this.d), 0).mul(1.25).pow(1.5)).mul(smoothstep(0.0, 0.15, y)).mul(sub(1, dins)).mul(2.5);
      col = col.add(vec3(estrella));
      // núvols: una capa plana alta, que es mou amb el vent
      const pla = dir.xz.div(max(y, 0.04)).mul(0.9);
      const nu = mx_fractal_noise_float(vec3(pla.add(this.ventDir.mul(time.mul(this.vent).mul(0.012))), time.mul(0.004)), 4).mul(0.5).add(0.5);
      const cob = smoothstep(sub(1, this.nuvols), sub(1.25, this.nuvols), nu).mul(smoothstep(0.0, 0.12, y)).mul(exp(y.mul(-1.2)));
      const colNu = mix(this.horitzo.mul(1.08), this.solColor, pow(cosSol, 4).mul(0.5)).mul(mix(float(0.85), float(1.0), nu));
      col = mix(col, colNu, cob.mul(0.9));
      return col;
    })();
    const g = new THREE.SphereGeometry(4000, 48, 24);
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.renderOrder = 5;              // l'últim dels opacs: només es pinta on no hi ha res davant
    mesh.onBeforeRender = (_r, _s, cam) => { mesh.position.copy(cam.position); };
    return mesh;
  }
}
