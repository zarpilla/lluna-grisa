/**
 * L'herba (prova 4 del pla): un milió de brins al voltant de la càmera, sense cap dada per bri a la CPU. Cada instància
 * sap on és per la seva posició a la graella (enganxada al món, perquè no rellisqui en caminar), es col·loca damunt la
 * textura d'alçades del voltant i es vincla amb el mateix vent que l'atmosfera: quan l'aire marxa, el vent afluixa i
 * l'herba s'asseca i s'encongeix.
 *
 * La graella va per rajoles (16 per costat, enganxades al món): cada fotograma només es dibuixen les que toca el que veu
 * la càmera i són a menys de mig costat, i les instàncies es reparteixen entre aquestes (una sola crida).
 */
import * as THREE from 'three/webgpu';
import { Fn, uniform, uniformArray, vec2, vec3, float, int, ivec2, mix, sin, max, min, clamp, smoothstep, instanceIndex, positionGeometry, time, dot, floor, mx_cell_noise_float, mx_noise_float, cos, length, cameraPosition, textureLoad, sub, transformNormalToView, select, varying } from 'three/tsl';
import type { Atmosfera } from './atmosfera';
import type { Terreny } from './terreny';
import { cs, baixa, prat, contacte } from './tsl';
import { detall } from './detall';

export class Herba {
  readonly mesh: THREE.Mesh;
  /** Costat de la graella (N×N brins) i distància entre brins. */
  readonly N: number;
  readonly pas: number;
  /** Brins per costat de rajola, i quantes rajoles caben com a molt (17 × 17: el cercle en pot tocar una més per costat). */
  private readonly B: number;
  private readonly maxim: number;
  private readonly rajoles: THREE.Vector4[];
  private readonly llista: ReturnType<typeof uniformArray>;
  private readonly ter: Terreny;
  private readonly geo: THREE.InstancedBufferGeometry;
  /** Brins per costat de rajola que es dibuixen ara, cada quantes cel·les i com són d'amples (detall.ts). */
  private readonly costat = uniform(1, 'uint'); private readonly salt = uniform(1); private readonly gruix = uniform(1);
  private readonly frustum = new THREE.Frustum();
  private readonly m4 = new THREE.Matrix4();
  private readonly capsa = new THREE.Box3();
  /** Quantes rajoles s'han dibuixat l'últim fotograma (per a les mesures). */
  visibles = 0;

  constructor(atm: Atmosfera, ter: Terreny, N = 1024, pas = 0.1) {
    this.N = N; this.pas = pas; this.ter = ter;
    this.B = Math.max(1, Math.round(N / 16));
    const costat = Math.ceil(N / this.B) + 1;
    this.maxim = costat * costat;
    this.rajoles = Array.from({ length: this.maxim }, () => new THREE.Vector4());
    this.llista = uniformArray(this.rajoles, 'vec4');
    const B = this.B, llista = this.llista;
    // un bri: tres trams que s'aprimen fins a la punta (7 vèrtexs, 5 triangles)
    const g = new THREE.InstancedBufferGeometry();
    const y = [0, 0.35, 0.68, 1], w = [1, 0.8, 0.5, 0];
    const pos: number[] = [];
    for (let k = 0; k < 3; k++) pos.push(-0.5 * w[k], y[k], 0, 0.5 * w[k], y[k], 0);
    pos.push(0, 1, 0);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
    g.instanceCount = 0; this.geo = g;

    const tex = ter.prop.tex!, origen = ter.prop.origen, llesta = ter.prop.llesta, M = ter.prop.mida;
    const alc = (x: any, z: any) => {
      // bilineal a mà (les textures de float no sempre es poden filtrar)
      const u = x.sub(origen.x), v = z.sub(origen.y);
      const u0 = clamp(floor(u), 0, M - 2), v0 = clamp(floor(v), 0, M - 2), fu = u.sub(u0), fv = v.sub(v0);
      const iu = int(u0), iv = int(v0);
      const a = textureLoad(tex, ivec2(iu, iv)).r, b = textureLoad(tex, ivec2(iu.add(1), iv)).r;
      const c = textureLoad(tex, ivec2(iu, iv.add(1))).r, d = textureLoad(tex, ivec2(iu.add(1), iv.add(1))).r;
      return mix(mix(a, b, fu), mix(c, d, fu), fv);
    };

    const dades = Fn(() => {
      const b = this.costat, raj = llista.element(instanceIndex.div(b.mul(b))) as any, l = instanceIndex.mod(b.mul(b));
      const cel = vec2(raj.x.add(floor(l.mod(b).toFloat().mul(this.salt))), raj.y.add(floor(l.div(b).toFloat().mul(this.salt))));
      const r = mx_cell_noise_float(cel), r2 = mx_cell_noise_float(cel.add(71.3)), r3 = mx_cell_noise_float(cel.add(-19.7));
      const x = cel.x.add(r).mul(pas), z = cel.y.add(r2).mul(pas);
      return vec3(x, z, r3);
    });

    const m = new THREE.MeshLambertNodeMaterial({ side: THREE.DoubleSide });
    const info = dades();
    const bx = info.x, bz = info.y, rnd = info.z;
    const terra = alc(bx, bz);
    const dist = length(vec2(bx, bz).sub(cameraPosition.xz));
    // on n'hi ha: no a la roca (pendent), ni a la salina, ni sota l'aigua (a la Gris, tampoc sota el nivell d'ara del llac: travessaven la superfície, 1591); i per clapes
    const pend = length(vec2(alc(bx.add(1), bz).sub(alc(bx.sub(1), bz)), alc(bx, bz.add(1)).sub(alc(bx, bz.sub(1))))).mul(0.5);
    const S = atm.paleta.senseHerba;   // un cercle sense herba (el poble): x, z, radi de dins i de fora
    const K = atm.paleta.solc;         // i una franja: el solc de la nau
    const franja = (() => {
      if (!K) return float(1);
      const qx = bx.sub(K.x), qz = bz.sub(K.z), s = Math.sin(K.gir), c = Math.cos(K.gir), ll = qx.mul(s).add(qz.mul(c));
      return smoothstep(K.ample[0], K.ample[1], length(vec2(qx.mul(c).sub(qz.mul(s)), ll.sub(clamp(ll, K.de, K.a)))));
    })();
    const clapa = S ? prat(vec2(bx, bz)).mul(smoothstep(S[2], S[3], length(vec2(bx, bz).sub(vec2(S[0], S[1]))))) : prat(vec2(bx, bz));
    const cami = ter.cami ? mix(float(1), float(0.34), ter.cami.baixa(vec2(bx, bz))).mul(sub(1, smoothstep(0.25, 0.7, ter.cami.trepitjat(vec2(bx, bz))))) : float(1);      // curta al voltant del camí, i gens a les roderes
    const lloc = baixa(0.45, 0.75, pend).mul(sub(1, ter.llac(vec2(bx, bz), 0.85, 1.15).mul(ter.info.aigua ? baixa(11.5, 13, terra) : float(1)))).mul(ter.info.aigua ? baixa(0.35, 0.75, ter.riu(vec2(bx, bz))).mul(smoothstep(atm.aigua, atm.aigua.add(0.35), terra)) : smoothstep(atm.aigua.add(0.2), atm.aigua.add(0.8), terra)).mul(clapa).mul(franja).mul(cami).mul(llesta).mul(select(terra.greaterThan(-500), float(1), float(0)));
    // de lluny, menys brins però més amples (el total de verd es manté)
    const lluny = baixa(18, 48, dist);
    const queda = rnd.lessThan(max(lluny, 0.12)).toFloat().mul(baixa(44, 51, dist));
    // (1528) a tocar de la càmera, els brins s'arronsen: si no, un sol bri omplia mitja pantalla
    const aprop = smoothstep(0.7, 2.0, length(vec3(bx, terra, bz).sub(cameraPosition)));
    const viu = mix(float(0.55), float(1), atm.d), viuF = smoothstep(0.3, 0.8, atm.d);      // (sense aire, les flors es panseixen)
    // més varietat (1371): mates més altes, clapes seques i més baixes, i alguna flor
    const mata = smoothstep(0.64, 0.82, mx_noise_float(vec2(bx, bz).mul(0.9)).mul(0.5).add(0.5));
    const seca = smoothstep(0.56, 0.74, mx_noise_float(vec2(bx, bz).mul(0.045).add(31.7)).mul(0.5).add(0.5));
    const alt = mix(float(0.28), float(0.7), mx_cell_noise_float(vec2(bx, bz).mul(3.1))).mul(viu).mul(lloc).mul(queda).mul(mix(float(0.75), float(1.15), clapa)).mul(mix(float(1), float(1.5), mata)).mul(mix(float(1), float(0.72), seca)).mul(aprop);
    const ample = this.gruix.mul(0.045).mul(mix(float(0.4), float(1), smoothstep(0.3, 0.9, cami))).mul(mix(float(2.2), float(1), lluny));

    m.positionNode = Fn(() => {
      const p = positionGeometry, t = p.y;
      const gir = rnd.mul(6.283);
      const lx = p.x.mul(ample);
      // el vent: ratxes que passen per damunt del camp, més un tremolor
      const ona = sin(time.mul(1.9).add(dot(vec2(bx, bz), atm.ventDir).mul(0.22)).add(rnd.mul(2)));
      const ratxa = mx_noise_float(vec2(bx, bz).mul(0.05).sub(atm.ventDir.mul(time.mul(2.5)))).mul(0.5).add(0.5);
      const forca = atm.vent.mul(ratxa.mul(0.8).add(0.25)).mul(ona.mul(0.25).add(0.75));
      const tremol = sin(time.mul(7).add(rnd.mul(40))).mul(0.04).mul(atm.vent);
      const caient = rnd.sub(0.5).mul(0.35);                 // cada bri ja fa una mica de panxa
      const doblec = t.mul(t).mul(forca.mul(0.75).add(tremol));
      const ox = cos(gir).mul(lx).add(atm.ventDir.x.mul(doblec).mul(alt)).add(caient.mul(t).mul(alt));
      const oz = sin(gir).mul(lx).add(atm.ventDir.y.mul(doblec).mul(alt));
      const oy = t.mul(alt).mul(sub(1, doblec.mul(doblec).mul(0.3)));
      return vec3(bx.add(ox), terra.add(oy).sub(0.03), bz.add(oz));
    })();
    // la llum: com si el bri mirés amunt (així no es fa fosc de costat)
    m.normalNode = transformNormalToView(vec3(0, 1, 0));
    const rndF = varying(rnd), secaF = varying(seca), florF = varying(rnd.mul(113.7).fract().greaterThan(0.994).toFloat().mul(baixa(14, 22, dist)).mul(smoothstep(0.85, 1, cami)));      // (a l'herba curta de la vora del camí, cap: semblaven punxes blanques, 1621)
    m.colorNode = Fn(() => {
      const t = positionGeometry.y, rnd = rndF;
      const sec = mix(cs(0.55, 0.45, 0.24), cs(0.72, 0.62, 0.36), rnd);
      const verd = mix(cs(0.20, 0.27, 0.08), cs(0.42, 0.47, 0.16), rnd);
      const punta = mix(sec, verd, smoothstep(0.1, 0.9, atm.d.add(rnd.mul(0.25).sub(0.1))));
      const tija = mix(punta, sec.mul(1.06), secaF.mul(0.8));
      const flor = mix(cs(0.74, 0.66, 0.40), cs(0.58, 0.49, 0.66), rnd.mul(37.1).fract().greaterThan(0.55).toFloat()); const florV = mix(sec, flor, viuF);
      const cap = mix(tija, florV, florF.mul(smoothstep(0.84, 0.9, t)));
      return atm.tenyeix(mix(tija.mul(0.35), cap, min(t.mul(1.4), 1)).mul(sub(1, contacte(atm.peus).mul(0.55))));
    })();
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false; this.mesh.receiveShadow = true;
  }

  /** Tria les rajoles que es veuen des de la càmera (que ja ha de ser al seu lloc d'aquest fotograma). */
  actualitza(camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const cam = camera.position, B = this.B, pas = this.pas, T = B * pas, R = this.N * pas / 2;
    const i0 = Math.floor((cam.x - R) / T), i1 = Math.floor((cam.x + R) / T), j0 = Math.floor((cam.z - R) / T), j1 = Math.floor((cam.z + R) / T);
    // (1724) amb menys detall, menys brins per rajola i una mica més amples: el camp és igual de verd
    const q = Math.max(1, Math.round(B * [1, 0.8, 0.6][detall.herba])); this.costat.value = q; this.salt.value = B / q; this.gruix.value = [1, 1.15, 1.4][detall.herba];
    let n = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x0 = i * T, z0 = j * T;
      // el punt de la rajola més a prop de la càmera, dins del cercle
      const dx = Math.max(x0 - cam.x, 0, cam.x - x0 - T), dz = Math.max(z0 - cam.z, 0, cam.z - z0 - T);
      if (dx * dx + dz * dz > R * R) continue;
      const h = this.ter.alcada(x0 + T / 2, z0 + T / 2);
      const [y0, y1] = Number.isNaN(h) ? [cam.y - 500, cam.y + 500] : [h - 6, h + 6];          // (pendents: la rajola fa 6,4 m)
      this.capsa.min.set(x0, y0, z0); this.capsa.max.set(x0 + T, y1, z0 + T);
      if (!this.frustum.intersectsBox(this.capsa) || n >= this.maxim) continue;
      this.rajoles[n++].set(i * B, j * B, 0, 0);
    }
    this.visibles = n;
    this.geo.instanceCount = n * q * q;
  }
}
