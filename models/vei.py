"""
El veí que es creua amb la dona dels nivells al barri de Cabal (src/gris/barri/vei.ts, tasca 1691): Gardener_Male_01, de Microsoft Rocketbox (MIT), amb la granota
tenyida de gris, les botes de goma negres i els guants de cuir. Els moviments, de captura (Rocketbox, d'home), amb el braç dret endavant, que duu el fanalet
(el de models/dona.py: el posa el joc).

    bash models/rocketbox.sh                                 baixa el model i les animacions a models/cache/
    blender -b -P models/vei.py [-- --render carpeta]        public/models/vei.glb i .json, i public/vei/*.webp
    node eines/comprimeix.mjs models/vei
"""
import json, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Quaternion, Vector

AQUI = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(AQUI, 'cache'); PUB = os.path.join(AQUI, '..', 'public'); ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.fps = 30
ANIMS = {'dreta': 'm_idle_neutral_03', 'mira': 'm_idle_look_around_01', 'camina': 'm_walk_neutral_02'}

bpy.ops.import_scene.fbx(filepath=f'{CACHE}/vei/Gardener_Male_01.fbx'); S.render.fps = 30
arm = next(o for o in S.objects if o.type == 'ARMATURE'); cos = next(o for o in S.objects if o.type == 'MESH'); arm.animation_data_clear(); [bpy.data.objects.remove(o) for o in list(S.objects) if o.type == 'EMPTY']
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); cos.select_set(True); bpy.context.view_layer.objects.active = arm; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
print('materials', [m.name for m in cos.data.materials], 'alt', max(v.co.z for v in cos.data.vertices), 'a baix', min(v.co.z for v in cos.data.vertices))


# ─── Les textures ────────────────────────────────────────────────────────────
def textures():
    def llegeix(n): im = bpy.data.images.load(f'{CACHE}/vei/{n}.tga'); im.colorspace_settings.name = 'Non-Color'; w, h = im.size; a = np.empty(w * h * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(h, w, 4)
    def desa(a, n, mida, q=86, mode='RGB'):
        h, w = a.shape[:2]; im = bpy.data.images.new(n, w, h, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.clip(a, 0, 1).astype('f').ravel()); im.scale(mida, mida); s = S.render.image_settings; s.file_format = 'WEBP'; s.quality = q; s.color_mode = mode; S.view_settings.view_transform = 'Raw'; os.makedirs(f'{PUB}/vei', exist_ok=True); im.save_render(f'{PUB}/vei/{n}.webp', scene=S)
    def soroll(h, w, e, s):
        r = np.random.default_rng(s); g = r.random((e + 1, e + 1)); y, x = np.linspace(0, e, h, endpoint=False), np.linspace(0, e, w, endpoint=False); i, j = y.astype(int), x.astype(int); fy, fx = (y - i)[:, None], (x - j)[None]; fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        return (g[i][:, j] * (1 - fx) + g[i][:, j + 1] * fx) * (1 - fy) + (g[i + 1][:, j] * (1 - fx) + g[i + 1][:, j + 1] * fx) * fy
    a = llegeix('body_color'); h, w = a.shape[:2]; c = a[..., :3]; l = c.mean(2, keepdims=True); y, x = np.mgrid[0:h, 0:w]; u, v = (x + .5) / w, 1 - (y + .5) / h
    n = sum(soroll(h, w, e, e) / k for e, k in ((7, 2), (19, 4), (70, 5), (240, 7)))[..., None]; n = (n - n.min()) / (n.max() - n.min())
    groc = np.clip((c[..., :1] - c[..., 2:] - .22) * 12, 0, 1); ma = ((v > .8) & ((u < .24) | (u > .76)))[..., None]; camisa = ((l > .33) & (np.abs(u - .5) < .2)[..., None]) * 1.
    taca = np.clip((n - .56) * 9, 0, 1) * .35; roba = np.array([.35, .355, .33]) * np.clip(.35 + l * 4.4, .3, 1.7) * (.74 + .46 * n); roba = roba * (1 - taca) + np.array([.14, .14, .135]) * taca
    bota = np.array([.085, .087, .09]) * np.clip(.4 + l * 1.4, .4, 1.6) * (.75 + .5 * n); guant = np.array([.25, .175, .115]) * np.clip(.3 + l * 1.3, .3, 1.5) * (.8 + .4 * n)
    a[..., :3] = np.where(ma, guant, bota * groc + (1 - groc) * (np.array([.3, .26, .22]) * l * 1.5 * camisa + roba * (1 - camisa))); desa(a, 'cos', 2048)
    a = llegeix('head_color'); a[..., :3] *= np.array([.9, .87, .85]); desa(a, 'cap', 2048, 88)
    for t, d, m in (('body_normal', 'cos_n', 1024), ('head_normal', 'cap_n', 1024)):
        q = llegeix(t); nx, ny = q[..., 0] - .5, q[..., 1] - .5; s = float((np.gradient(nx, axis=0) * np.gradient(ny, axis=1)).sum()); print(t, 'verd', 'amunt' if s > 0 else 'avall', s)
        if s < 0: q[..., 1] = 1 - q[..., 1]
        desa(q, d, m, 90)
    a = llegeix('opacity_color'); desa(a, 'cabell', 1024, 90, 'RGBA')


# ─── Els moviments (com a models/ronda.py) ───────────────────────────────────
orde = []; pend = list(arm.data.bones)
while pend:
    for b in list(pend):
        if b.parent is None or b.parent in orde: orde.append(b); pend.remove(b)
REST = {b.name: b.matrix_local.copy() for b in orde}; FILLS = {b.name: [x.name for x in b.children_recursive] for b in orde}; ARREL = 'Bip01 Pelvis'; INFO = {}; TURMELL = min(REST[f'Bip01 {c} Foot'].translation.z for c in 'LR'); print('turmell', TURMELL)


def cadena(Q, t0):
    pos = {}
    for b in orde: base = REST[b.name] if b.parent is None else pos[b.parent.name] @ REST[b.parent.name].inverted() @ REST[b.name]; pos[b.name] = Matrix.LocRotScale(t0 if b.name == ARREL else base.translation, Q[b.name], None)
    return pos


def apunta(Q, t0, os_, fill, cap_a):
    pos = cadena(Q, t0); d = pos[fill].translation - pos[os_].translation; g = d.rotation_difference(Vector(cap_a))
    for n in [os_] + FILLS[os_]: Q[n] = g @ Q[n]


def animacions():
    arm.animation_data_create(); DITS = {}
    for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
    for nom, fx in ANIMS.items():
        abans = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f'{CACHE}/anim/{fx}.fbx'); S.render.fps = 30; nous = set(bpy.data.objects) - abans; aa = next(o for o in nous if o.type == 'ARMATURE'); f0, f1 = (int(x) for x in aa.animation_data.action.frame_range)
        act = bpy.data.actions.new(nom); act.use_fake_user = True; arm.animation_data.action = act; pel = lambda: aa.matrix_world @ aa.pose.bones[ARREL].matrix.translation; S.frame_set(f0); p0 = pel(); S.frame_set(f1); via = pel() - p0; via.z = 0; ant = {}; locs = []; tur = []
        if nom != 'camina': via = Vector(); f1 = min(f1, f0 + 330)
        for fr in range(f0, f1 + 1):
            S.frame_set(fr); W = aa.matrix_world.to_quaternion(); Q = {b.name: (W @ aa.pose.bones[b.name].matrix.to_quaternion() if b.name in aa.pose.bones else None) for b in orde}
            for b in orde:
                if Q[b.name] is None: Q[b.name] = Q[b.parent.name] @ REST[b.parent.name].to_quaternion().inverted() @ REST[b.name].to_quaternion() if b.parent else REST[b.name].to_quaternion()
            d = pel() - p0 - via * ((fr - f0) / (f1 - f0)); t0 = Vector((d.x, d.y, 0)) + Vector((REST[ARREL].translation.x, REST[ARREL].translation.y, pel().z))
            bal = .06 * math.sin(math.tau * (fr - f0) / (f1 - f0)); apunta(Q, t0, 'Bip01 R UpperArm', 'Bip01 R Forearm', (-.3, -.24 + bal, -.92)); apunta(Q, t0, 'Bip01 R Forearm', 'Bip01 R Hand', (-.06, -.9, -.12 + bal * .6)); apunta(Q, t0, 'Bip01 R Hand', 'Bip01 R Finger2', (.02, -.9, -.35))
            for n in FILLS['Bip01 R Hand']: Q[n] = Q['Bip01 R Hand'] @ DITS.setdefault(n, Q['Bip01 R Hand'].inverted() @ Q[n])
            for k in range(1, 5):                                                    # el puny, al voltant de la nansa
                for s, g in (('', 55), ('1', 80), ('2', 50)): n = f'Bip01 R Finger{k}{s}'; q = Quaternion(Q[n] @ Vector((0, 0, 1)), math.radians(g)); [Q.__setitem__(m, q @ Q[m]) for m in [n] + FILLS[n]]
            pos = cadena(Q, t0); tur.append(min(pos[f'Bip01 {c} Foot'].translation.z for c in 'LR'))
            for b in orde:
                base = REST[b.name] if b.parent is None else pos[b.parent.name] @ REST[b.parent.name].inverted() @ REST[b.name]; bs = base.inverted() @ pos[b.name]; q = bs.to_quaternion(); pb = arm.pose.bones[b.name]
                if b.name in ant and q.dot(ant[b.name]) < 0: q.negate()
                ant[b.name] = q.copy(); pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=fr - f0 + 1)
                if b.name == ARREL: locs.append((pb, bs.translation.copy(), fr - f0 + 1))
        puja = REST[ARREL].to_quaternion().inverted() @ Vector((0, 0, TURMELL - min(tur))); print(nom, 'turmell', round(min(tur), 3))
        for pb, l, f in locs: pb.location = l + puja; pb.keyframe_insert('location', frame=f)
        for o in nous: bpy.data.objects.remove(o, do_unlink=True)
        INFO[nom] = {'velocitat': round(via.length / ((f1 - f0) / 30), 3), 'durada': round((f1 - f0) / 30, 3)}; tr = arm.animation_data.nla_tracks.new(); tr.name = nom; tr.strips.new(nom, 1, act); arm.animation_data.action = None
    for pb in arm.pose.bones: pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0)


textures(); animacions(); print(INFO); S.frame_set(1)
# una malla per material: el joc les vesteix pel nom
OBJ = []
for nom, clau in (('cos', 'body'), ('cap', 'head'), ('cabell', 'opac')):
    ids = {i for i, m in enumerate(cos.data.materials) if clau in m.name.lower()}
    if not ids: continue
    o = cos.copy(); o.data = cos.data.copy(); S.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in ids], context='FACES'); bm.to_mesh(o.data); bm.free(); o.name = o.data.name = nom
    m = bpy.data.materials.new('m_' + nom); m.use_nodes = True; o.data.materials.clear(); o.data.materials.append(m); o.parent = arm; o.modifiers.clear(); o.modifiers.new('a', 'ARMATURE').object = arm
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False); OBJ.append(o); print(nom, len(o.data.polygons))
bpy.data.objects.remove(cos); arm.name = 'vei'
if '--render' in ARGS:
    D = ARGS[ARGS.index('--render') + 1]; os.makedirs(D, exist_ok=True)
    for o in OBJ:
        t = o.data.materials[0].node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .85; x = t.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(os.path.abspath(f'{PUB}/vei/{o.name}.webp')); t.links.new(x.outputs[0], b.inputs[0]); o.name == 'cabell' and t.links.new(x.outputs[1], b.inputs['Alpha'])
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .5, .52, 1); L = bpy.data.lights.new('s', 'SUN'); L.energy = 3; lo = bpy.data.objects.new('s', L); lo.rotation_euler = (.9, .2, -.6); S.collection.objects.link(lo)
    c = bpy.data.cameras.new('c'); c.lens = 62; co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; S.render.engine = 'BLENDER_EEVEE'; S.view_settings.view_transform = 'Standard'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'; S.render.resolution_x, S.render.resolution_y = 360, 560
    for f, anim, fr, p in (('v1', 'dreta', 10, (-1., -3.8, 1.2)), ('v2', 'camina', 10, (-2.7, 2.6, 1.3)), ('v3', 'camina', 24, (2.9, -2.4, 1.2))):
        for t in arm.animation_data.nla_tracks: t.mute = t.name != anim
        S.frame_set(fr); co.location = p; co.rotation_euler = (Vector((0, 0, .9)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = os.path.join(D, f + '.png'); bpy.ops.render.render(write_still=True)
    for t in arm.animation_data.nla_tracks: t.mute = False
    bpy.data.objects.remove(lo); bpy.data.objects.remove(co); S.frame_set(1)
json.dump(INFO, open(f'{PUB}/models/vei.json', 'w'), indent=1); bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=f'{PUB}/models/vei.glb', export_format='GLB', export_animation_mode='NLA_TRACKS', export_skins=True, export_yup=True, export_def_bones=False, export_optimize_animation_size=True, export_materials='PLACEHOLDER', export_apply=False); print('mida', os.path.getsize(f'{PUB}/models/vei.glb') // 1024, 'KB')
