"""Els textos dels rètols dels models: surten de src/gris/text/<llengua>.json, a «models».

Les lletres d'aquests rètols no es queden al model: el script les fa (i es couen, per tenir-ne el color i la llum), apunta on va cadascuna a
models/retols/<script>.json, i `npm run build` (eines/retols.mjs) les treu del .glb. El joc les torna a fer en carregar-lo, en la llengua que toca
(src/gris/retols.ts). Per traduir un rètol n'hi ha prou amb el JSON: no cal Blender. El que no surt de text() (números, matrícules) es queda al model.

    blender -b -P models/sales.py -- --retols        només torna a apuntar on van els rètols, sense coure res
"""
import json, os, sys
import numpy as np

_AQUI = os.path.dirname(os.path.abspath(__file__))
MODELS = json.load(open(os.path.join(_AQUI, '..', 'src', 'gris', 'text', 'ca.json'), encoding='utf-8'))['models']
RETOLS, FETS, NODES = [], [], []      # els que s'han fet; els que ja són a una malla del model; les malles que s'han unit


class Clau(str):
    """Un text que recorda de quina clau surt (i de quina línia, si es parteix)."""
    def __new__(cls, t, clau, linia=None): s = str.__new__(cls, t); s.clau, s.linia = clau, linia; return s
    def split(self, *a): return [Clau(t, self.clau, i) for i, t in enumerate(str.split(self, *a))]


def text(clau): return Clau(MODELS[clau], clau)


def punts(bm): return np.array([v.co[:] for v in bm.verts], np.float64)


def marca(o, t, mida, espai, loc, relleu=None):
    """`o` són les lletres de `t`; loc: on era cada vèrtex abans de posar-les a lloc (x a la dreta, y amunt, z enfora).
    relleu: si van sobre una superfície corba, {x: [de, a], y: [de, a], n: [columnes, files], h: [quant surten]}."""
    if isinstance(t, Clau):
        o['retol'] = len(RETOLS); RETOLS.append(dict(t=t, mida=mida, espai=espai, mat=o.data.materials[0].name, relleu=relleu, tris=sum(len(p.vertices) - 2 for p in o.data.polygons)))
        o.data.attributes.new('retol', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', loc.astype(np.float32).ravel())      # (a la malla: sales.py en treu cares)
    return o


def recull(nom, objs):
    """(cuina.py, uneix) Abans d'ajuntar unes peces a la malla `nom`: on han quedat els rètols."""
    NODES.append(nom)
    for o in objs:
        if 'retol' not in o: continue
        r = RETOLS[o['retol']]; del o['retol']; W = o.matrix_world; b = np.array([(W @ v.co)[:] for v in o.data.vertices]); w = np.stack([b[:, 0], b[:, 2], -b[:, 1]], 1)      # de Blender al joc
        L = np.array([e.vector[:] for e in o.data.attributes['retol'].data], np.float64); o.data.attributes.remove(o.data.attributes['retol']); ple = np.ptp(L[:, 2]) > 1e-6; A = np.concatenate([L if ple else L[:, :2], np.ones((len(L), 1))], 1); X = np.linalg.lstsq(A, w, rcond=None)[0]
        if not ple: X = np.stack([X[0], X[1], np.cross(X[0], X[1]), X[2]])
        e = np.abs(np.concatenate([L, np.ones((len(L), 1))], 1) @ X - w).max(); assert e < 1e-3, (nom, r['t'], e)
        d = dict(clau=r['t'].clau, node=nom, mat=r['mat'], mida=r['mida'], m=X, caixa=[*L.min(0), *L.max(0)], tris=r['tris'])
        if r['t'].linia is not None: d['linia'] = r['t'].linia
        if r['espai'] != 1: d['espai'] = r['espai']
        if r['relleu']: d['relleu'] = r['relleu']; d['punts'] = [round(float(v), 4) for v in np.unique(np.round(L, 4), axis=0).ravel()]
        FETS.append(d)


def a_atles(atles):
    """A quina textura va cada malla, si no es diuen igual. atles: {textura: les malles unides (o les de Z.ajunta, que porten «parts», o només el nom)}"""
    de = {k: n for n, objs in atles.items() for o in objs for k in ([o] if isinstance(o, str) else o['parts'].split(',') if 'parts' in o else [o.name])}
    for d in FETS:
        if de.get(d['node'], d['node']) != d['node']: d['atles'] = de[d['node']]


def desfes(llocs):
    """(metall.py, cou_oclusio) Les peces s'han apartat per coure-les; en exportar, tornen a l'origen."""
    for d in FETS:
        if d['node'] in llocs: d['m'] = d['m'].copy(); d['m'][3] -= np.array(llocs[d['node']], float)


def desa(noms={}):
    """Escriu models/retols/<script>.json. Les malles que aquest cop no s'han fet (--peces, --atles…) es queden com eren."""
    script = next((os.path.splitext(os.path.basename(a))[0] for a in sys.argv if a.endswith('.py')), None)
    if not script or not NODES: return
    f = os.path.join(_AQUI, 'retols', script + '.json'); vells = json.load(open(f)) if os.path.exists(f) else []
    q = lambda v, n=6: [round(float(x), n) for x in v]
    nous = [{**d, 'node': noms.get(d['node'], d['node']), 'm': q(d['m'].ravel()), 'caixa': q(d['caixa'])} for d in FETS]
    tots = [v for v in vells if v['node'] not in {noms.get(n, n) for n in NODES}] + nous
    if not tots: return
    os.makedirs(os.path.dirname(f), exist_ok=True)
    with open(f, 'w', encoding='utf-8') as s: s.write('[\n' + ',\n'.join('  ' + json.dumps(d, ensure_ascii=False) for d in tots) + '\n]\n')
    print('RETOLS', script, len(nous), 'de', len(tots), flush=True)


def nomes():
    """Amb --retols, aquí s'acaba: ja se sap on van."""
    if '--retols' in sys.argv: desa(NOMS); sys.stdout.flush(); os._exit(0)


NOMS = {}      # si una malla s'exporta amb un altre nom (guarda.py)
