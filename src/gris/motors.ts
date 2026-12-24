/**
 * Els quatre motors de la guarda (guarda.glb, les «flama…»): en lloc del con pla del model, una tovera amb àleps que va del roig al blanc segons quant
 * empeny, un doll que s'allarga, un halo i, volant, l'aire calent, que fa tremolar el que es veu al darrere.
 */
import * as THREE from 'three/webgpu';
import { abs, atan, cos, dot, length, mix, mx_noise_float, normalView, positionLocal, positionViewDirection, screenUV, smoothstep, sub, time, uniform, uv, vec2, vec3, viewportSharedTexture } from 'three/tsl';

/** La tovera: el radi, i on és la boca (z, al model de la guarda: el morro mira a -z). */
const R = 0.215, BOCA = 1.24;
/** On és l'aire calent darrere de cada boca (m), i quina mida té. */
const CALOR: [z: number, mida: number][] = [[1.0, 1.3], [2.5, 2.0]];

export class Motors {
  /** Quant empenyen ara (0–1). */
  private k = uniform(0); private dolls: THREE.Mesh[] = []; private halos: THREE.Sprite[] = []; private calor: THREE.Sprite[] = []; private toveres: THREE.Mesh[] = [];

  /** `calor`: amb l'aire calent (llegeix el que ja s'ha pintat; al gravat, no es pot). */
  constructor(model: THREE.Object3D, calor: boolean) {
    const k: any = this.k, llocs: THREE.Vector3[] = [];
    model.traverse((o) => { if (o instanceof THREE.Mesh && o.name.includes('flama')) { o.visible = false; o.geometry.computeBoundingBox(); const c = o.geometry.boundingBox!.getCenter(new THREE.Vector3()); llocs.push(c.setZ(BOCA)); } });
    // la tovera: el centre, més calent; els àleps, a contrallum
    const mt = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), p: any = uv().sub(0.5).mul(2), r: any = length(p), alep: any = smoothstep(-0.35, 0.5, cos(atan(p.y, p.x).mul(11).add(r.mul(2.2)))).mul(smoothstep(0.3, 0.45, r)), calent: any = k.mul(1.15).sub(r.mul(0.75)).add(0.12).clamp(0, 1);
    const roig = mix(vec3(0.05, 0.012, 0.006), vec3(0.85, 0.17, 0.025), smoothstep(0, 0.45, calent)); mt.colorNode = mix(roig, vec3(1.5, 0.95, 0.5), smoothstep(0.4, 1, calent)).mul(sub(1, alep.mul(0.72))).mul(sub(1, smoothstep(0.86, 1, r).mul(0.7)));
    // el doll: blau pàl·lid a la boca i taronja a la punta, més viu al mig que a les vores
    const md = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), l: any = positionLocal.z, cara: any = abs(dot(normalView, positionViewDirection));
    const tremola: any = mx_noise_float(vec3(positionLocal.xy.mul(9), l.mul(3).sub(time.mul(14)))).mul(0.35).add(0.85);
    md.colorNode = mix(vec3(0.75, 0.62, 0.62), vec3(1.0, 0.3, 0.06), smoothstep(0.05, 0.6, l)); md.opacityNode = sub(1, l).pow(1.7).mul(smoothstep(0.05, 0.75, cara)).mul(tremola).mul(k.mul(0.5).add(0.04));
    // l'halo
    const mh = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), rh: any = length(uv().sub(0.5)).mul(2); mh.colorNode = vec3(1, 0.42, 0.13); mh.opacityNode = sub(1, rh).clamp(0, 1).pow(2.6).mul(k.mul(k).mul(0.5).add(0.03));
    // l'aire calent: el fons, mogut per un soroll que corre enrere
    const mc = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), q: any = uv().mul(5), n = (d: number): any => mx_noise_float(vec3(q.add(d), time.mul(5))).add(mx_noise_float(vec3(q.mul(2.3).add(d) as any, time.mul(8))).mul(0.5)), tou: any = smoothstep(0.15, 1, rh).oneMinus();
    if (calor) { mc.colorNode = (viewportSharedTexture(screenUV.add(vec2(n(0), n(17)).mul(0.0065).mul(tou).mul(k))) as any).rgb; mc.opacityNode = tou.mul(smoothstep(0.1, 0.5, k)); mc.fog = false; }

    const gt = new THREE.CircleGeometry(R, 36), gd = new THREE.CylinderGeometry(0.05, R * 0.86, 1, 24, 8, true); gd.translate(0, 0.5, 0); gd.rotateX(Math.PI / 2);
    for (const c of llocs) {
      const t = new THREE.Mesh(gt, mt); t.position.copy(c).z += 0.02; const d = new THREE.Mesh(gd, md); d.position.copy(c); d.renderOrder = 6;
      const h = new THREE.Sprite(mh); h.position.copy(c).z += 0.25; h.renderOrder = 7; this.toveres.push(t); this.dolls.push(d); this.halos.push(h); model.add(t, d, h);
      if (calor) for (const [z, mida] of CALOR) { const s = new THREE.Sprite(mc); s.position.copy(c).z += z; s.scale.setScalar(mida); s.renderOrder = 5; this.calor.push(s); model.add(s); }
    }
  }

  /** Cada fotograma: `k`, quant empenyen (0, aturats). Hi va a poc a poc: el metall triga a encendre's, i més a refredar-se. */
  pas(dt: number, k: number): void {
    const a = this.k.value as number, v = a + (k - a) * (1 - Math.exp(-dt * (k > a ? 5 : 2.2))); this.k.value = v; const viu = v > 0.03;
    for (const d of this.dolls) { d.visible = viu; d.scale.set(1, 1, 0.25 + v * 1.5); }
    for (const h of this.halos) { h.visible = viu; h.scale.setScalar(0.8 + v * 0.9); }
    for (const c of this.calor) c.visible = v > 0.1;
  }
}
