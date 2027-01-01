/**
 * L'acabat de Nimbus per fora: les peces de Blender (models/nimbus.py → public/nimbus), posades on toca. Les que es repeteixen (els quarts de dipòsit,
 * les cares de les sales…) són malles instanciades. La tecla G torna a ensenyar les caixes grises de formes.ts, que són el que es toca de debò.
 */
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier3d-compat';
import { tancaImatge } from '../textures';
import { carregaGlb } from '../glb';
import { Discard, Fn, If, cameraPosition, float, max, mix, modelWorldMatrixInverse, mx_noise_float, normalLocal, normalView, normalWorld, normalize, output, positionGeometry, positionViewDirection, positionWorld, sin, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { carregaPeces } from '../peces';
import { feCantimplora, type Cantimplora } from '../cantimplora';
import { T } from '../veus';
import { LLOCS, MATES, MOLLS_BUITS, PAL, RADI, TUB, aRoda, enfora, HANGAR_G } from './formes';
import { fitxer } from '../../fitxers';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), rad = THREE.MathUtils.degToRad;
const M4 = (p: THREE.Vector3, q = new THREE.Quaternion(), s = 1) => new THREE.Matrix4().compose(p, q, V(s, s, s)), base = (x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, p: THREE.Vector3) => new THREE.Matrix4().makeBasis(x, y, z).setPosition(p);
const gir = (eix: 'x' | 'y' | 'z', a: number) => eix === 'x' ? new THREE.Matrix4().makeRotationX(a) : eix === 'y' ? new THREE.Matrix4().makeRotationY(a) : new THREE.Matrix4().makeRotationZ(a);
const mou = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z), X = (...ms: THREE.Matrix4[]) => ms.reduce((a, b) => a.clone().multiply(b));
/** Al llarg de la vora, en un tros (de 30°): la x segueix les agulles del rellotge; `u` metres enllà del mig del tros. */
const centre = (g: number) => Math.floor(g / 30) * 30 + 15, tang = (g: number) => V(Math.cos(rad(g)), 0, Math.sin(rad(g)));
const tros = (g: number) => { const t = tang(g); return base(t, Y, V().crossVectors(t, Y), aRoda(g)); };
/** Una cosa enganxada a la cara de fora (o al sostre) d'un tros de sales, amb la +z cap enfora (o la +y amunt). */
const aFora = (g: number, u: number, y: number) => { const s = centre(g), t = tang(s), n = enfora(s); return base(t.clone().negate(), Y, n, n.clone().multiplyScalar(RADI + TUB + 0.02).addScaledVector(t, u).setY(y)); };
const aDalt = (g: number, u: number, w = 0) => { const s = centre(g), t = tang(s), n = enfora(s); return base(t, Y, V().crossVectors(t, Y), n.clone().multiplyScalar(RADI + w).addScaledVector(t, u).setY(TUB)); };

const ATLES: Record<string, string[]> = {
  diposit: ['diposit'], roda: ['unio', 'brac', 'eix', 'pal', 'penell', 'cara', 'cara_b', 'tapa'],
  fora: ['porta_fora', 'llum_porta', 'finestra', 'vidre', 'clima', 'antena', 'manega', 'mirador', 'pantalla4', 'porta4', 'valvula4', 'peu_llum', 'llum_vermell', 'cable'],
  gel: ['mata0', 'mata1', 'mata2', 'mata3'],
  persona: ['motxilla', 'casc', 'visor', 'pit', 'puny', 'guant', 'junta_cos', 'bota', 'canya'], draga: ['draga'],
};

export class Acabat {
  readonly grup = new THREE.Group(); readonly peces: Record<string, THREE.Mesh> = {};
  readonly pintor = new THREE.Group(); readonly bras = new THREE.Group(); valvula!: THREE.Mesh; private canti!: Cantimplora;
  /** De nit, les finestres fan més llum. */
  readonly encesa = uniform(0.6); readonly verda = uniform(1); readonly groga = uniform(1); readonly vermelles: THREE.Mesh[] = [];
  private llums = { calida: new THREE.MeshBasicNodeMaterial(), verda: new THREE.MeshBasicNodeMaterial(), groga: new THREE.MeshBasicNodeMaterial(), vermella: new THREE.MeshBasicNodeMaterial({ color: 0xff2a18 }), pantalla: new THREE.MeshBasicNodeMaterial() };

  async carrega(): Promise<void> {
    const tex = async (n: string, srgb = false) => {
      const b = await fetch(fitxer(`nimbus/${n}.webp`)).then((r) => { if (!r.ok) throw new Error(`nimbus/${n}: ${r.status}`); return r.blob(); }), t = new THREE.Texture(await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
      t.flipY = false; t.anisotropy = 8; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; tancaImatge(t); return t;
    };
    const glb = await carregaGlb.loadAsync('nimbus/nimbus.glb');
    for (const [a, noms] of Object.entries(ATLES)) {      // (d'un en un: descodificats tots alhora, passen el sostre de memòria)
      const [map, normalMap, roughnessMap, aoMap] = await Promise.all([tex(a, true), tex(a + '_n'), tex(a + '_r'), tex(a + '_o')]);
      const m = new THREE.MeshStandardNodeMaterial({ map, normalMap, roughnessMap, aoMap, metalness: a === 'gel' ? 0 : 0.15 });
      if (a === 'gel') {      // el gel: la llum hi entra; la vora, més blava
        const c = texture(map, uv()).rgb, f = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2.2);
        m.roughness = 0.6; m.emissiveNode = c.mul(vec3(0.10, 0.34, 0.46)).mul(f.mul(0.5).add(0.07)); m.colorNode = c.mul(mix(vec3(0.62, 0.86, 0.96), vec3(1, 1, 1), f.oneMinus()));
      }
      for (const n of noms) { const p = glb.scene.getObjectByName(n) as THREE.Mesh; p.removeFromParent(); p.material = m; p.castShadow = p.receiveShadow = true; this.peces[n] = p; }
    }
    Object.assign(this.peces, await carregaPeces('pintor', 'pintor', ['pintor', 'pintor_brac', 'guant_e', 'guant_d']));
    Object.assign(this.peces, await carregaPeces('boca', 'boca', ['boca', 'forat', 'llum_boca']), await carregaPeces('boca', 'bloc', ['bloc'], { metall: 0 }), await carregaPeces('la4', 'la4', ['interior4']), await carregaPeces('portes', 'hangar', ['portaH']));
    this.canti = await feCantimplora();
    this.peces.forat.material = new THREE.MeshBasicNodeMaterial({ color: 0x000000, fog: false }); this.peces.forat.castShadow = false; this.vidraBloc();
    const L = this.llums, pg = positionGeometry;
    // els vidres: la llum de dins, amb una persiana mig baixada i més clara a dalt
    L.calida.colorNode = Fn(() => { const p = smoothstep(0.35, 0.65, sin(pg.y.mul(72)).mul(0.5).add(0.5)).mul(smoothstep(0.02, 0.1, pg.y)).mul(0.7), c = mix(vec3(0.55, 0.27, 0.09), vec3(1.15, 0.78, 0.42), smoothstep(-0.55, 0.5, pg.y)); return c.mul(float(1).sub(p)).mul(this.encesa as any); })();
    L.verda.colorNode = vec3(0.32, 1, 0.5).mul((this.verda as any)); L.groga.colorNode = mix(vec3(0.12, 0.08, 0.03), vec3(1.6, 1.05, 0.32), this.groga as any);
    { // la pantalla de dins de la 4: el que hi va quedar escrit (el lloc i la mida, de models/nimbus.py, pantalla4)
      const c = document.createElement('canvas'); c.width = 1024; c.height = 500; const x = c.getContext('2d')!, [titol, ...files] = T.linies['nf-4a'][1].replace(/\.$/, '').split('. '); x.fillStyle = '#07180e'; x.fillRect(0, 0, 1024, 500); x.fillStyle = '#58d884'; x.textBaseline = 'middle';
      x.font = '700 64px ui-monospace, monospace'; x.fillText(titol, 60, 92, 904); x.fillRect(60, 142, 904, 4); x.font = '500 52px ui-monospace, monospace'; files.forEach((f, k) => x.fillText(f, 60, 212 + k * 84, 904)); x.fillRect(60, 440, 26, 34);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; L.pantalla.colorNode = texture(t, vec2(pg.x.div(0.86).add(0.5), pg.y.sub(0.55).div(0.42).add(0.5))).rgb.mul(sin(pg.y.mul(900)).mul(0.12).add(1.05)); }
    const lluen: Record<string, THREE.Material> = { vidre: L.calida, llum_porta: L.verda, llum_boca: L.groga, llum_vermell: L.vermella, pantalla4: L.pantalla };
    for (const [n, m] of Object.entries(lluen)) { this.peces[n].material = m; this.peces[n].castShadow = this.peces[n].receiveShadow = false; }
    { // el visor: gairebé no es veu, tret de la vora i d'un reflex del sol
      const m = new THREE.MeshStandardNodeMaterial({ color: 0x9fc0c8, roughness: 0.06, metalness: 0, transparent: true, depthWrite: false }); m.opacityNode = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(1.6).mul(0.55).add(0.10); this.peces.visor.material = m; this.peces.visor.castShadow = false; }
  }

  /** El bloc de gel (models/boca.py): a sota de la pell hi ha un altre joc d'esquerdes, que es mouen amb la mirada; la vora, més clara; i dins del forat de la 6 es fa fosc. */
  private vidraBloc(): void {
    const m = this.peces.bloc.material as THREE.MeshStandardNodeMaterial, c = texture(m.map!, uv()).rgb, r = texture(m.roughnessMap!, uv()).g, clar = smoothstep(0.5, 0.16, r), f = float(1).sub(normalView.dot(positionViewDirection).abs());
    const ull = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz, dins = normalize(positionGeometry.sub(ull)).add(normalLocal.mul(-0.6)).normalize(), vel = (fons: number, e: number) => smoothstep(0.075, 0, mx_noise_float(positionGeometry.add(dins.mul(fons)).mul(e)).abs());
    const esquerdes = vel(0.12, 2.6).mul(0.55).add(vel(0.3, 1.9).mul(0.35)).mul(clar), b = LLOCS.boca.p, lluny = positionWorld.xz.sub(vec2(b.x, b.z)).length(), fosc = max(smoothstep(0.26, 1.2, positionWorld.y.sub(b.y)), smoothstep(1.3, 1.6, lluny));
    m.colorNode = mix(c, vec3(0.85, 0.96, 1), esquerdes.mul(0.7)); m.roughnessNode = r; m.emissiveNode = c.mul(vec3(0.08, 0.3, 0.42)).mul(f.pow(2.2).mul(0.7).add(0.1)).add(vec3(0.1, 0.22, 0.27).mul(esquerdes).mul(0.35)); m.outputNode = vec4(output.rgb.mul(fosc), output.a);
  }

  private posa(nom: string, ms: THREE.Matrix4[]): THREE.Object3D {
    const p = this.peces[nom]; let o: THREE.Mesh;
    if (ms.length === 1) { o = p.clone(); o.applyMatrix4(ms[0]); } else { const i = new THREE.InstancedMesh(p.geometry, p.material, ms.length); ms.forEach((m, k) => i.setMatrixAt(k, m)); i.instanceMatrix.needsUpdate = true; i.computeBoundingSphere(); o = i; }
    o.castShadow = p.castShadow; o.receiveShadow = p.receiveShadow; this.grup.add(o); return o;
  }

  /** `naus`: les tres retirades (3, 4 i 5), que ja són a l'escena; la 4 rep l'escotilla oberta i els seients de dins. */
  munta(naus: THREE.Group[]): void {
    const quarts = (m: THREE.Matrix4) => [0, 1, 2, 3].map((k) => X(m, gir('x', k * Math.PI / 2))), D: THREE.Matrix4[] = [], U: THREE.Matrix4[] = [], C: THREE.Matrix4[] = [], B: THREE.Matrix4[] = [], TP: THREE.Matrix4[] = [];
    for (let i = 0; i < 12; i++) {
      const g = 15 + i * 30, m = tros(g); const j = i * 30 + 30, w = tros(j);
      U.push(...quarts(X(mou(0, 0, 0), base(tang(j), Y, V().crossVectors(tang(j), Y), enfora(j).multiplyScalar(51.2))))); void w;
      if (g < 270) { D.push(...quarts(X(m, i % 2 ? gir('y', Math.PI) : new THREE.Matrix4(), gir('x', i * 2.1)))); continue; }
      [-8.7, -2.9, 2.9, 8.7].forEach((u, k) => [0, 1, 2, 3].forEach((c) => ((k + c + i) % 3 === 1 ? B : C).push(X(m, mou(u, 0, 0), gir('x', c * Math.PI / 2)))));
      TP.push(...quarts(X(m, mou(11.6, 0, 0))), ...quarts(X(m, mou(-11.6, 0, 0), gir('y', Math.PI))));
    }
    { const n = enfora(HANGAR_G), t = tang(HANGAR_G), dins = X(mou(n.x * -TUB * 2, 0, n.z * -TUB * 2), tros(HANGAR_G)), c = n.clone().multiplyScalar(RADI - TUB * 2);      // l'hangar (formes.ts)
      [-8.7, -2.9, 2.9, 8.7].forEach((u, k) => [0, 1, 2, 3].forEach((q) => ((k + q) % 3 === 1 ? B : C).push(X(dins, mou(u, 0, 0), gir('x', q * Math.PI / 2)))));
      TP.push(...quarts(X(dins, mou(11.6, 0, 0))), ...quarts(X(dins, mou(-11.6, 0, 0), gir('y', Math.PI))));
      this.posa('portaH', [1, -1].map((s) => { const x = t.clone().multiplyScalar(-s); return X(base(x, Y, V().crossVectors(x, Y), c.clone().addScaledVector(t, s * 11.95).setY(-3.62)), new THREE.Matrix4().makeScale(1, 1.45, 0.93)); })); }
    this.posa('diposit', D); this.posa('unio', U); this.posa('cara', C); this.posa('cara_b', B); this.posa('tapa', TP);
    this.posa('brac', [60, 150, 240].flatMap((g) => Array.from({ length: 6 }, (_, k) => { const n = enfora(g); return quarts(base(n, Y, V().crossVectors(n, Y), n.clone().multiplyScalar(7.2 + k * 6.5))); }).flat()));
    this.posa('eix', quarts(X(gir('y', rad(-15)), gir('z', Math.PI / 2)))); this.posa('pal', Array.from({ length: 10 }, (_, k) => mou(0, 7.1 + k * 4.5, 0))); this.posa('penell', [X(mou(0, 7 + PAL, 0), gir('y', 0.6))]);
    // les portes, les finestres i el que hi ha als terrats
    const portes = [aFora(288, 2.86, -0.2), aFora(312, -2.86, -0.2)]; this.posa('porta_fora', portes); this.posa('llum_porta', portes);
    const alCel = gir('x', -Math.PI / 2), fin = [aFora(285, -8.7, 0.02), aFora(285, 8.7, 0.02), aFora(315, 2.9, 0.02), aFora(315, 8.7, 0.02), aFora(345, -8.7, 0.02), aFora(345, -2.9, 0.02), aFora(345, 2.9, 0.02), X(aDalt(325, 8.7), alCel), X(aDalt(325, 2.9), alCel), X(aDalt(341, -2.9), alCel), X(aDalt(341, -8.7), alCel)];
    this.posa('finestra', fin); this.posa('vidre', fin);
    this.posa('boca', [aDalt(353, RADI * Math.tan(rad(8)))]); this.posa('forat', [aDalt(353, RADI * Math.tan(rad(8)))]); this.posa('llum_boca', [aDalt(353, RADI * Math.tan(rad(8)))]); this.posa('clima', [aDalt(285, -5.5, -1.6), aDalt(315, -5, -1.6)]); this.posa('antena', [aDalt(285, 4.5, -2), X(aDalt(345, -6, -2.8), gir('y', 2))]);
    // la mànega, la Cantimplora i el mirador
    // (2132) i els dos túnels que ningú no fa servir, plegats com un acordió, amb la tapa posada
    const nM = enfora(255), plegat = (m: THREE.Vector3, k: number) => X(base(nM, Y, V().crossVectors(nM, Y), m), new THREE.Matrix4().makeScale(0.42, 1, 1), gir('x', k * 2.1));
    this.posa('manega', [...Array.from({ length: 12 }, (_, k) => X(mou(-RADI - TUB - 60 + 5 * k, 0, 0), gir('x', (k % 2) * Math.PI))), ...MOLLS_BUITS.map(plegat)]);
    { const tapa = new THREE.MeshStandardNodeMaterial({ color: 0x6a7076, roughness: 0.6, metalness: 0.3 }); for (const m of MOLLS_BUITS) for (const [r, l, d] of [[1.86, 0.2, 2.12], [1.5, 0.1, 2.26], [0.35, 0.12, 2.36]]) {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 48), tapa); o.quaternion.setFromUnitVectors(Y, nM); o.position.copy(m).addScaledVector(nM, d); o.castShadow = o.receiveShadow = true; this.grup.add(o); } } { const { grup } = this.canti; grup.position.copy(LLOCS.nau); grup.rotation.y = Math.PI; this.grup.add(grup); }
    const mi = LLOCS.mirador, n = enfora(225), t = tang(225); this.posa('mirador', [base(t.clone().negate(), Y, n, mi)]);
    const cables: [THREE.Vector3, THREE.Vector3][] = [-1.9, 1.9].flatMap((s) => [[-1.4, 1.2, -4.25], [1.35, 2.2, -3.8]].map(([w, r, y]) => [mi.clone().addScaledVector(t, s).addScaledVector(n, w), aRoda(225, RADI + r, y).addScaledVector(t, s)] as [THREE.Vector3, THREE.Vector3]));
    LLOCS.retirades.forEach((p, i) => { for (const x of [-0.6, 1.6]) cables.push([p.clone().add(V(i === 1 ? -x : x, 3.6, 0)), aRoda(188 - i * 8, RADI + 1.5, -4.4)]); });
    this.posa('cable', cables.map(([a, b]) => { const d = b.clone().sub(a), l = d.length(); return new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.divideScalar(l)), V(l, 0.55, 0.55)); }));
    // el gel
    const per = [0, 1, 2, 3].map((k) => MATES.filter((m) => m.quina === k).map((m) => M4(m.p, m.q, m.s))); per.forEach((ms, k) => { if (ms.length) this.posa('mata' + k, ms); });
    // la 4: el forat a la porta (el material no pinta aquell tros), els seients, la porta oberta i la vàlvula
    { const nau = naus[1], dins = new THREE.Group(); dins.position.set(0.6, 1.45, 1.56); nau.add(dins); const f = (s: string) => { const o = this.peces[s].clone(); dins.add(o); return o; };
      f('interior4'); f('pantalla4'); const porta = f('porta4'); porta.position.set(-0.5, 0, 0.06); porta.rotation.y = -2.1; this.valvula = f('valvula4'); this.valvula.position.set(0.36, -0.42, -0.22); this.valvula.scale.setScalar(1.25);
      const forada = () => { const nm = nau.children.find((o) => (o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.attributes.position.count > 2000) as THREE.Mesh | undefined; if (!nm) { setTimeout(forada, 200); return; }
        const m = (nm.material as THREE.MeshStandardNodeMaterial).clone(), pg = positionGeometry, c = texture(m.map!, uv()); m.colorNode = Fn(() => { If(pg.x.sub(0.6).abs().lessThan(0.5).and(pg.y.sub(1.45).abs().lessThan(0.75)).and(pg.z.greaterThan(1.2)), () => { Discard(); }); return c; })(); nm.material = m; }; forada(); }
    naus.forEach((nau) => { const p = this.peces.peu_llum.clone(), l = this.peces.llum_vermell.clone(); p.position.set(0.55, 3.32, -0.35); l.position.copy(p.position); nau.add(p, l); this.vermelles.push(l); });
    // el que pinta
    { this.pintor.add(this.peces.pintor.clone(), this.bras); this.bras.position.set(0.2, 0.12, 0); this.bras.add(this.peces.pintor_brac.clone()); this.grup.add(this.pintor); }
  }

  /** El gel, de debò: els cossos de les mates, en lloc dels cilindres de les caixes. */
  cosGel(mon: RAPIER.World): void {
    for (const m of MATES) {
      const g = this.peces['mata' + m.quina].geometry, a = g.attributes.position, v = new Float32Array(a.count * 3), p = V(), M = M4(m.p, m.q, m.s); for (let i = 0; i < a.count; i++) p.fromBufferAttribute(a, i).applyMatrix4(M).toArray(v, i * 3);
      mon.createCollider(RAPIER.ColliderDesc.trimesh(v, g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: a.count }, (_, i) => i)));
    }
  }
}
void cameraPosition; void normalWorld; void normalize; void positionWorld;
