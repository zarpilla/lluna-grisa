/**
 * Les vistes de fora que es veuen des de dins de la presa: la del llac per la porta de la resclosa (presa/sales.ts) i la de la coronació per la porta i la
 * finestra de la caseta (presa/claror.ts). Es fan amb la vall oberta (?inici=acte4 per a la caseta, ?inici=porta per al llac): s'enganxa això a la consola,
 * es crida `vista('caseta')` o `vista('llac')`, i torna el retall a fer de la captura de la finestra, en tant per u [x, y, ample, alt].
 *
 * A la caseta, el ràfec surt per davant: es fa amb `near` a 6,6, i la tira de terra que hi falta a baix, d'una segona captura amb `vista('caseta', 5.3)`.
 */
window.vista = (quina, near) => {
  const G = window.__gris, V = G.camera.position.constructor, L = -0.561, P = [268, -242];      // (GIR_PRESA i el mig de la presa: mides.ts)
  const a = (x, y, z) => window.__aPresa ? window.__aPresa(x, y, z) : new V(P[0] + x * Math.cos(L) + z * Math.sin(L), y, P[1] - x * Math.sin(L) + z * Math.cos(L));
  // la càmera de dins, la distància fins al pla on es posa la imatge, i el tros de pla: esquerra, dreta, baix i dalt respecte de l'eix
  const q = { caseta: { pos: a(-15.15, 25.8, 4.1), a: a(-25, 25.8, 4.1), d: 7.75, r: [-1.1, 6, -3.7, 0], near: 6.6 }, llac: { pos: a(8, 10.4, -3.15), a: a(8, 10.4, 20), d: 19.65, r: [-4, 15, -6.9, 2.1], near: 11.3 } }[quina];
  const mh = Math.max(-q.r[2], q.r[3]), mw = Math.max(-q.r[0], q.r[1]), aspecte = innerWidth / innerHeight, h = Math.max(mh, mw / aspecte), w = h * aspecte;
  G.guio.vista = { pos: q.pos, a: q.a, fov: 2 * Math.atan(h / q.d) * 180 / Math.PI }; Object.defineProperty(G.camera, 'near', { configurable: true, get: () => near ?? q.near, set() {} }); G.camera.updateProjectionMatrix();      // (el joc el torna a posar a cada fotograma)
  // la càmera és a dins de la presa (o de la caseta): el mur, les portes i les baranes d'allà mateix s'amaguen, que si no la tapen; per tornar-los a veure, es recarrega
  const amaga = (o) => o.layers.set(5);
  G.scene.updateMatrixWorld(true); G.scene.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; if (o.name === 'mur' && quina === 'llac') return amaga(o);
    o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 40) return; o.geometry.computeBoundingBox(); const m = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).getCenter(new V()), dx = m.x - P[0], dz = m.z - P[1], x = dx * Math.cos(L) - dz * Math.sin(L), z = dx * Math.sin(L) + dz * Math.cos(L);
    if (quina === 'llac' ? x > -8 && x < 24 && z > -8 && z < 11 && m.y > 0 && m.y < 22 : x > -22.6 && x < -11 && Math.abs(z) < 5 && m.y > 23.8 && m.y < 28) amaga(o); });
  return [(q.r[0] + w) / (2 * w), (h - q.r[3]) / (2 * h), (q.r[1] - q.r[0]) / (2 * w), (q.r[3] - q.r[2]) / (2 * h)];
};
