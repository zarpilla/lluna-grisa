"""
Les ulleres de la Vet, baixades: on va cada vèrtex de la tira, les copes i els vidres quan se les posa als ulls (Cabal, per la pols).

    python3 models/vet/ulleres.py            public/models/vet.glb → public/vet/ulleres.json

Es torna a passar si es refà vet.glb. El joc (src/gris/ulleres.ts) mou els vèrtexs d'un lloc a l'altre; el model no canvia.
Si vet.glb ja està comprimit, primer: node eines/comprimeix.mjs --desfes models/vet
"""
import json, math, os, struct
import numpy as np

ARREL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public')
f = open(os.path.join(ARREL, 'models', 'vet.glb'), 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + n]); b = f[28 + n:]
CT = {5126: '<f4', 5123: '<u2', 5121: 'u1', 5125: '<u4', 5122: '<i2', 5120: 'i1'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def acc(i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride', t.itemsize * c)
    r = np.stack([np.frombuffer(b, t, c, o + k * s) for k in range(a['count'])]).astype(float); return r / {5123: 65535, 5121: 255}.get(a['componentType'], 1) if a.get('normalized') else r


NOD = {x['name']: x for x in j['nodes'] if 'mesh' in x}; OS = [j['nodes'][k]['name'] for k in j['skins'][0]['joints']]; CAP = [i for i, k in enumerate(OS) if 'Head' in k]
def malla(k): p = j['meshes'][NOD[k]['mesh']]['primitives'][0]; a = p['attributes']; return acc(a['POSITION']), acc(a['NORMAL']), acc(p['indices']).astype(int).reshape(-1, 3), a
nor = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

P, N, I, at = malla('roba'); al_cap = (acc(at['WEIGHTS_0']) * np.isin(acc(at['JOINTS_0']), CAP)).sum(1) > .9
# les illes: les dues copes (les que només són al davant) i la tira
clau = {}; ids = np.array([clau.setdefault(tuple(p.round(5)), len(clau)) for p in P]); par = list(range(len(clau)))
def fi(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for t in ids[I]: r = fi(t[0]); par[fi(t[1])] = r; par[fi(t[2])] = r
illes = {}
for i in np.where(al_cap)[0]: illes.setdefault(fi(ids[i]), []).append(i)
illes = sorted((np.array(l) for l in illes.values()), key=len); copes, tira = illes[:-1], illes[-1]; assert len(copes) == 2, [len(l) for l in illes]
VP, VN, _, _ = malla('vidres'); U = malla('ulls')[0]; MIG = (U[:, 0].min() + U[:, 0].max()) / 2; YU = (U[:, 1].min() + U[:, 1].max()) / 2; ZU = U[:, 2].max()
TR = np.concatenate([malla(k)[0][malla(k)[2]] for k in ('cap', 'cabell')])


def pell(o, d):
    """On surt un raig de dins del cap cap enfora (l'últim punt que toca)."""
    a, e1, e2 = TR[:, 0], TR[:, 1] - TR[:, 0], TR[:, 2] - TR[:, 0]; h = np.cross(d, e2); q = (e1 * h).sum(1); ok = np.abs(q) > 1e-12; q = np.where(ok, q, 1); s = o - a; u = (s * h).sum(1) / q; k = np.cross(s, e1); v = (k @ d) / q; t = (e2 * k).sum(1) / q
    t = t[ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 0) & (t < .15)]; return t.max() if len(t) else .09


rx = lambda a: np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]]); ry = lambda a: np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
nP, nN, nVP, nVN = P.copy(), N.copy(), VP.copy(), VN.copy(); ESC, SEP = 1.16, .0305
for l in copes:
    s = 1 if P[l][:, 0].mean() > MIG else -1; vi = (VP[:, 0] - MIG) * s > 0; c = P[l].mean(0); nv = nor(VN[vi].mean(0)); desti = np.array([MIG + s * SEP, YU + .001, ZU + .0085]); vol = nor(np.array([s * .16, -.05, 1.]))
    a = math.atan2(nv[1], nv[2]); M = rx(a); w = M @ nv; M = ry(math.atan2(vol[0], vol[2]) - math.atan2(w[0], w[2])) @ M; M = rx(-math.asin(vol[1])) @ M
    nP[l] = (P[l] - c) @ M.T * ESC + desti; nN[l] = N[l] @ M.T; nVP[vi] = (VP[vi] - c) @ M.T * ESC + desti; nVN[vi] = VN[vi] @ M.T
# la tira: a l'alçada dels ulls al davant, per sobre de les orelles i cap amunt al clatell
T = P[tira]; C = np.array([MIG, 0, (T[:, 2].min() + T[:, 2].max()) / 2]); az = np.arctan2(T[:, 0] - C[0], T[:, 2] - C[2]); K = 96; G = np.linspace(-math.pi, math.pi, K, endpoint=False)
dif = lambda a, q: np.abs((a - q + math.pi) % math.tau - math.pi)
cv = np.array([T[dif(az, g) < .06].mean(0) for g in G]); y1 = np.interp(np.abs(G), [0, .7, 1.45, 2.2, math.pi], [YU + .001, YU + .003, YU + .024, YU + .04, YU + .05])
D = np.stack([np.sin(G), 0 * G, np.cos(G)], 1); r = np.array([pell(np.array([C[0], y, C[2]]), d) for y, d in zip(y1, D)])
print('r', (r * 1000).round().astype(int).tolist()); r = np.median([np.roll(r, k) for k in range(-6, 7)], 0)      # (un floc que surt no hi ha de fer punxa)
for _ in range(5): r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2) * .5 + (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 8
c1 = np.stack([C[0] + D[:, 0] * (r + .0035), y1, C[2] + D[:, 2] * (r + .0035)], 1)
def marc(c): t = nor(np.roll(c, -1, 0) - np.roll(c, 1, 0)); e = c - np.array([C[0], c[:, 1].mean() - .03, C[2]]); e = nor(e - t * (e * t).sum(1, keepdims=True)); return t, e, np.cross(t, e)
F0, F1 = marc(cv), marc(c1)
for i, a in zip(tira, az):
    k = int(np.argmin(dif(G, a))); d = P[i] - cv[k]; nP[i] = c1[k] + sum(F1[q][k] * (d @ F0[q][k]) * (1, 1, .8)[q] for q in range(3)); nN[i] = sum(F1[q][k] * (N[i] @ F0[q][k]) for q in range(3))
vist = np.concatenate([*copes, tira]); surt = {'roba': {'i': vist.tolist(), 'p': nP[vist].round(5).ravel().tolist(), 'n': nor(nN[vist]).round(3).ravel().tolist()}, 'vidres': {'i': list(range(len(VP))), 'p': nVP.round(5).ravel().tolist(), 'n': nor(nVN).round(3).ravel().tolist()}, 'total': len(P)}
json.dump(surt, open(os.path.join(ARREL, 'vet', 'ulleres.json'), 'w'), separators=(',', ':')); print(len(vist), 'vèrtexs', nP[vist].min(0).round(3), nP[vist].max(0).round(3), 'r', r.min().round(3), r.max().round(3))
