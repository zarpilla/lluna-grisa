"""
(2097) Les juntes de les sales, netes: el bisell de 4 mm de cada peça té una illa pròpia d'un o dos píxels a l'atles, i entre dues peces de la mateixa paret es veia
com una línia negra a ratlletes. Aquí cada bisell llarg agafa el color i la llum de la cara gran del costat (la més clara de les dues). Només canvia els UV: no cal
tornar a coure res. Després de tornar a coure les sales, s'ha de tornar a passar.
    node eines/comprimeix.mjs --desfes sales/sales; python3 models/juntes.py sales/sales; node eines/comprimeix.mjs sales/sales
"""
import json
import os
import struct
import sys

import numpy as np
from PIL import Image

PUBLIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public'); PRIM, LLARG = .009, .12
T = {5126: np.float32, 5123: np.uint16, 5125: np.uint32}


def neteja(P, N, UV, I, llum):
    t = I.reshape(-1, 3); a = P[t]; e = np.linalg.norm(a[:, [1, 2, 0]] - a, axis=2)      # e[k]: del vèrtex k al k+1
    ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1); mx = e.max(1); prim = (ar / np.maximum(mx, 1e-9) < PRIM) & (mx > LLARG)
    clau = np.round(P * 2500).astype(np.int64); _, k = np.unique(clau, axis=0, return_inverse=True); k = k.ravel()
    h, w = llum.shape
    def to(u): x = np.clip(u, 0, .99999); return float(llum[int(x[1] * h), int(x[0] * w)])
    grans = {}                                                                                 # cada aresta de les cares grans: d'on ve i quina llum hi ha a dins
    for i in np.nonzero(~prim & (mx > LLARG))[0]:
        for j in range(3):
            if e[i, j] < LLARG: continue
            p, q, r = t[i, j], t[i, (j + 1) % 3], t[i, (j + 2) % 3]; c = (UV[p] + UV[q]) / 2; d = UV[r] - c; L = np.linalg.norm(d)
            dins = d * min(.15, 1.6 / w / max(L, 1e-9)); grans[(k[p], k[q])] = grans[(k[q], k[p])] = ({k[p]: UV[p] + dins, k[q]: UV[q] + dins}, to(c + dins * 3))
    veins = {}
    for i in np.nonzero(prim)[0]:
        for x in set(t[i]): veins.setdefault(x, []).append(i)
    vist, novaP, novaN, novaU, t2, fets = set(), [], [], [], t.copy(), 0; n0 = len(P)
    def llarga(i): return int(e[i].argmax())
    for i in np.nonzero(prim)[0]:
        if i in vist: continue
        j = llarga(i); par = [i]                                                                # el quadrat: els dos triangles que comparteixen la diagonal
        for y in set(veins[t[i, 0]] + veins[t[i, 1]] + veins[t[i, 2]]) - {i}:
            if y not in vist and len(set(t[i]) & set(t[y])) == 2: par.append(y); break
        vist.update(par); V = sorted(set(t[par].ravel())); best = None
        for x in par:
            for m in range(3):
                g = grans.get((k[t[x, m]], k[t[x, (m + 1) % 3]])) if e[x, m] > LLARG else None
                if g and (best is None or g[1] > best[1]): best = (g[0], g[1], t[x, m], t[x, (m + 1) % 3])
        if not best: continue
        fets += 1; A, B = best[2], best[3]; on = {}
        for v in V:
            prop = A if np.linalg.norm(P[v] - P[A]) < np.linalg.norm(P[v] - P[B]) else B
            on[v] = n0 + len(novaP); novaP.append(P[v]); novaN.append(N[v]); novaU.append(best[0][k[prop]])
        for x in par: t2[x] = [on[v] for v in t[x]]
    print(len(t), 'triangles,', int(prim.sum()), 'de bisell llarg,', fets, 'juntes netes', flush=True)
    if not fets: return P, N, UV, I
    return np.vstack([P, novaP]), np.vstack([N, novaN]), np.vstack([UV, novaU]), t2.ravel()


def main(nom):
    f = os.path.join(PUBLIC, nom + '.glb'); d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j, b = json.loads(d[20:20 + n]), d[28 + n:]
    assert 'EXT_meshopt_compression' not in j.get('extensionsUsed', []), 'primer, comprimeix.mjs --desfes'
    def llegeix(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; ty = T[a['componentType']]
        assert v.get('byteStride', c * ty().itemsize) == c * ty().itemsize; return np.frombuffer(b, ty, a['count'] * c, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, c)
    out = bytearray(); acc, bv = [], []
    def escriu(x, tipus, objectiu, lim=False):
        x = np.ascontiguousarray(x); out.extend(b'\0' * (-len(out) % 4)); bv.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': x.nbytes, 'target': objectiu}); out.extend(x.tobytes())
        acc.append({'bufferView': len(bv) - 1, 'componentType': {'f': 5126, 'u': 5125}[x.dtype.kind], 'count': len(x), 'type': tipus, **({'min': x.min(0).tolist(), 'max': x.max(0).tolist()} if lim else {})}); return len(acc) - 1
    for m in j['meshes']:
        for p in m['primitives']:
            at = p['attributes']; P, N, I = llegeix(at['POSITION']), llegeix(at['NORMAL']), llegeix(p['indices']).ravel().astype(np.int64); UV = llegeix(at['TEXCOORD_0']) if 'TEXCOORD_0' in at else None
            l = os.path.join(os.path.dirname(f), m['name'] + '_l.webp')
            if UV is not None and os.path.exists(l): print(m['name'], end=': '); P, N, UV, I = neteja(P, N, UV, I, np.asarray(Image.open(l).convert('L')))
            p['attributes'] = {'POSITION': escriu(P.astype(np.float32), 'VEC3', 34962, True), 'NORMAL': escriu(N.astype(np.float32), 'VEC3', 34962), **({'TEXCOORD_0': escriu(UV.astype(np.float32), 'VEC2', 34962)} if UV is not None else {})}
            p['indices'] = escriu(I.astype(np.uint32), 'SCALAR', 34963)
    out.extend(b'\0' * (-len(out) % 4)); j['accessors'], j['bufferViews'], j['buffers'] = acc, bv, [{'byteLength': len(out)}]
    s = json.dumps(j, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    with open(f, 'wb') as h: h.write(struct.pack('<4sII', b'glTF', 2, 28 + len(s) + len(out)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))


if __name__ == '__main__':
    for n in sys.argv[1:]: main(n)
