"""
La làmina de les ombres assegudes (1840): qui escriu a les oficines de la presa, darrere de la mampara glaçada, i qui apunta els nivells a la terminal de Cabal. Una
persona de debò (la mateixa de silueta.py; Rocketbox, MIT), asseguda amb captura de moviment, i el braç que escriu, posat a mà.

    bash models/rocketbox.sh ; blender -b -P models/silueta_seu.py [-- --rapid]            public/trastos/silueta-seu.webp
    blender -b -P models/silueta_seu.py -- --home     només les quatre files de dalt (de cara a la taula, l'oficina de la presa), amb un home; les de sota, la dona dels nivells, es queden

8 columnes i 8 files de 160 × 208 px (1,28 × 1,664 m, el terra a 4 cm de la vora de baix). Les quatre de dalt, gairebé de costat, amb la taula i auriculars; les quatre de
baix, d'esquena i una mica girada, sense. A cada meitat: 0–15 escriu, 16–23 s'atura i aixeca el cap, 24–31 passa un full. El que és a prop del vidre surt més nítid.
"""
import os, sys, math
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector, Quaternion

AQUI = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(AQUI, 'cache'); FORA = os.path.join(AQUI, '..', 'public', 'trastos'); TMP = os.path.join(CACHE, 'silueta'); os.makedirs(TMP, exist_ok=True)
SEU = os.path.expanduser('~/.cache/persones/anim/f_sit_chair_idle_neutral_01.fbx'); RAPID = '--rapid' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; W, H = 160, 208


def importa(f):
    abans = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=f); S.render.fps = 30; return [o for o in bpy.data.objects if o not in abans]


HOME = '--home' in sys.argv
def persona(n, noms, de='dona'):
    nous = importa(f'{CACHE}/{de}/{n}.fbx'); a = next(o for o in nous if o.type == 'ARMATURE'); m = next(o for o in nous if o.type == 'MESH'); a.animation_data_clear()
    bpy.ops.object.select_all(action='DESELECT'); a.select_set(True); m.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ids = {i for i, x in enumerate(m.data.materials) if any(k in x.name for k in noms)}; bm = bmesh.new(); bm.from_mesh(m.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in ids], context='FACES'); bm.to_mesh(m.data); bm.free()
    return a, m


if HOME: arm, cos = persona('Male_Adult_08', ('body', 'head'), 'home'); cap = None
else:
    arm, cos = persona('Medical_Female_02', ('body',)); arm2, cap = persona('Female_Adult_09', ('head',))
    for m in cap.modifiers:
        if m.type == 'ARMATURE': m.object = arm
    cap.parent = None; bpy.data.objects.remove(arm2)
# blanc, i al canal verd, com de lluny del vidre (0, a tocar; 1, 0,9 m enrere): d'aquí surt quant es desenfoca cada punt
mat = bpy.data.materials.new('b'); mat.use_nodes = True; T = mat.node_tree; T.nodes.clear(); e = T.nodes.new('ShaderNodeEmission'); T.links.new(e.outputs[0], T.nodes.new('ShaderNodeOutputMaterial').inputs[0])
cd = T.nodes.new('ShaderNodeCameraData'); mr = T.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value, mr.inputs[2].default_value = 4.55, 5.45; T.links.new(cd.outputs['View Z Depth'], mr.inputs[0])
cc = T.nodes.new('ShaderNodeCombineColor'); cc.inputs[0].default_value = 1; T.links.new(mr.outputs[0], cc.inputs[1]); T.links.new(cc.outputs[0], e.inputs[0])


def caixa(x, y, z, w, d, h):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + h / 2)); o = bpy.context.object; o.scale = (w, d, h); o.data.materials.append(mat); return o


for o in (cos, cap) if cap else (cos,): o.data.materials.clear(); o.data.materials.append(mat)
orde = [b for b in arm.data.bones if b.parent is None]
for b in orde: orde.extend(b.children)
REST = {b.name: b.matrix_local.copy() for b in orde}; ARREL = 'Bip01 Pelvis'; pare = {b.name: b.parent.name if b.parent else None for b in orde}
for pb in arm.pose.bones: pb.rotation_mode = 'QUATERNION'
S.render.engine = 'CYCLES'; S.cycles.samples = 16; S.cycles.use_denoising = False; S.render.resolution_x, S.render.resolution_y = W, H; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; c.type = 'ORTHO'; c.ortho_scale = 1.664
seu = importa(SEU); aa = next(o for o in seu if o.type == 'ARMATURE'); f0, f1 = (int(x) for x in aa.animation_data.action.frame_range)
for o in seu: o.hide_render = True
# els mobles: la taula, el paper i la cadira; i els auriculars, que segueixen el cap
TAULA = .73; mobles = [caixa(.05, -.72, TAULA - .035, 1.3, .7, .035), *(caixa(x, y, 0, .045, .045, TAULA) for x in (-.55, .65) for y in (-.42, -1.02))]
cadira = [caixa(0, .22, .5, .36, .02, .36), caixa(-.17, .22, 0, .03, .03, .6), caixa(.17, .22, 0, .03, .03, .6), caixa(0, .02, .4, .4, .4, .03), caixa(-.17, -.15, 0, .03, .03, .4), caixa(.17, -.15, 0, .03, .03, .4)]
bpy.ops.mesh.primitive_torus_add(major_radius=.108, minor_radius=.017, rotation=(math.pi / 2, 0, 0)); arc = bpy.context.object; arc.data.materials.append(mat); orella = []
for s in (-1, 1): bpy.ops.mesh.primitive_cylinder_add(radius=.056, depth=.06, rotation=(0, math.pi / 2, 0)); q = bpy.context.object; q.data.materials.append(mat); orella.append((q, s))
full_ = caixa(0, 0, 0, .21, .29, .001); bpy.context.view_layer.update(); full_.data.transform(full_.matrix_world); full_.matrix_world = Matrix()
suau = lambda t: t * t * (3 - 2 * t)


def posa(k, fase, esquena):
    """La persona, al moment `k` (0–1) d'una fase: el cos de la captura, inclinat cap a la taula, i els braços on toca."""
    S.frame_set(round(f0 + (f1 - f0) * (k * .5 + (0 if fase == 'escriu' else .5)) * .6)); W_ = aa.matrix_world.to_quaternion(); pos = {}; t = k * math.tau
    # quant s'inclina el tronc i el cap (graus, cap a la taula), i cap on mira
    amunt = suau(min(1, min(k, 1 - k) * 4)) if fase != 'escriu' else 0
    incl = {'Bip01 Spine': 9 - 3 * amunt * (fase == 'atura'), 'Bip01 Spine1': 7 - 3 * amunt * (fase == 'atura'), 'Bip01 Spine2': 5, 'Bip01 Neck': 10 - 9 * amunt * (fase == 'atura'), 'Bip01 Head': 12 - 16 * amunt * (fase == 'atura') + 1.2 * math.sin(t)}
    gira = {'Bip01 Head': (16 * amunt * (1 if fase == 'atura' else .4)) + 2 * math.sin(t + 1), 'Bip01 Spine2': 3}
    E = {None: Quaternion()}
    for b in orde:
        n = b.name; E[n] = E[pare[n]]
        if n in incl: E[n] = Quaternion((0, 0, 1), math.radians(gira.get(n, 0))) @ Quaternion((1, 0, 0), math.radians(incl[n])) @ E[n]
        base = REST[n] if b.parent is None else pos[pare[n]] @ REST[pare[n]].inverted() @ REST[n]
        q = E[n] @ (W_ @ aa.pose.bones[n].matrix.to_quaternion()) if n in aa.pose.bones else base.to_quaternion(); tr = base.translation
        if n == ARREL: tr = Vector((REST[ARREL].translation.x, REST[ARREL].translation.y, (aa.matrix_world @ aa.pose.bones[ARREL].matrix.translation).z))
        pos[n] = Matrix.LocRotScale(tr, q, None)
    # els braços: la mà que escriu corre d'esquerra a dreta i torna; l'altra aguanta el paper, o passa el full
    if fase == 'escriu': dreta = Vector((-.13 + .11 * (k * 2 % 1) + .008 * math.sin(k * 46), -.45 + .02 * (k > .5) + .008 * math.sin(k * 61), TAULA + .045 + .006 * math.sin(k * 53))); esq = Vector((.17, -.42, TAULA + .035))
    elif fase == 'atura': dreta = Vector((-.13, -.44, TAULA + .045)).lerp(Vector((-.2, -.33, TAULA + .16)), amunt); esq = Vector((.17, -.42, TAULA + .035))
    else: a = suau(min(1, max(0, k * 1.6 - .2))); dreta = Vector((-.16, -.42, TAULA + .045)); esq = Vector((.2 - .34 * a * (1 if k < .75 else max(0, 1 - (k - .75) * 4)), -.47, TAULA + .04 + .2 * math.sin(a * math.pi)))
    for lat, on in (('R', dreta), ('L', esq)):
        U, F_, M_ = (f'Bip01 {lat} {x}' for x in ('UpperArm', 'Forearm', 'Hand')); o = pos[U].translation; l1 = (pos[F_].translation - o).length; l2 = (pos[M_].translation - pos[F_].translation).length
        d = on - o; L = min(d.length, (l1 + l2) * .985); d.normalize(); ca = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); pol = Vector((-.5 if lat == 'R' else .5, .25, -1)); pol = (pol - d * pol.dot(d)).normalized()
        colze = o + d * l1 * ca + pol * l1 * math.sqrt(max(0, 1 - ca * ca)); ma = o + d * L
        mou = lambda n, de, a, centre: Matrix.Translation(centre) @ de.rotation_difference(a).to_matrix().to_4x4() @ Matrix.Translation(-centre)
        def aplica(n, X):
            pos[n] = X @ pos[n]; [aplica(b.name, X) for b in arm.data.bones[n].children]
        aplica(U, mou(U, pos[F_].translation - o, colze - o, o)); aplica(F_, mou(F_, pos[M_].translation - pos[F_].translation, ma - pos[F_].translation, pos[F_].translation.copy()))
    for b in orde:
        n = b.name; base = REST[n] if b.parent is None else pos[pare[n]] @ REST[pare[n]].inverted() @ REST[n]; bs = base.inverted() @ pos[n]; pb = arm.pose.bones[n]; pb.rotation_quaternion = bs.to_quaternion()
        pb.location = bs.translation if n == ARREL else (0, 0, 0)
    C = pos['Bip01 Head'].translation; Q = E['Bip01 Head'].to_matrix().to_4x4(); X = Matrix.Translation(C + Q.to_3x3() @ Vector((0, -.012, .085))) @ Q
    arc.matrix_world = X @ Matrix.Rotation(math.pi / 2, 4, 'X')
    for q, s in orella: q.matrix_world = X @ Matrix.Translation((s * .1, 0, -.02)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    if fase == 'full' and .12 < k < .85: full_.matrix_world = Matrix.Translation(esq + Vector((.06, 0, -.09))) @ Matrix.Rotation(-1.1 + 1.6 * k, 4, 'Y'); full_.hide_render = False
    else: full_.hide_render = True
    amb = not esquena
    for q in [arc, *(q for q, _ in orella), *mobles]: q.hide_render = not amb
    for q in cadira: q.hide_render = False


def boira(a, s):
    r = max(1, int(s * 3)); g = np.exp(-(np.arange(-r, r + 1) / s) ** 2 / 2); g /= g.sum()
    for eix in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), g, 'valid'), eix, a)
    return a


full = np.zeros((8 * H, 8 * W))
for meitat, (az, esquena) in enumerate(((62, False), (180 - 24, True))[:1 if HOME else 2]):      # l'angle de la càmera, des de davant (62: gairebé de costat, amb la taula a la dreta)
    a = math.radians(az); dir_ = Vector((-math.sin(a), -math.cos(a), 0)); mig = Vector((0, -.34 if not esquena else -.02, .792)); co.location = mig + dir_ * 5; co.rotation_euler = (-dir_).to_track_quat('-Z', 'Y').to_euler()
    for i in range(32):
        if RAPID and i not in (0, 5, 10, 19, 21, 25, 27, 29): continue
        fase, k = ('escriu', i / 16) if i < 16 else ('atura', (i - 16) / 8) if i < 24 else ('full', (i - 24) / 8); posa(k, fase, esquena); f = f'{TMP}/s.png'; S.render.filepath = f; bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(f, check_existing=False); im.colorspace_settings.name = 'Non-Color'; p = np.array(im.pixels[:]).reshape(H, W, -1)[::-1]; bpy.data.images.remove(im); A, D = p[..., 0], p[..., 1]
        # desenfocat segons la distància al vidre: entre 1 cm i 5 cm
        d = boira(D, 5) / np.maximum(boira(A, 5), 1e-3); fi, gros = boira(A, 1.6), boira(A, 6.0); t = np.clip(d, 0, 1); full[(meitat * 4 + i // 8) * H:(meitat * 4 + i // 8 + 1) * H, i % 8 * W:(i % 8 + 1) * W] = fi * (1 - t) + gros * t
if HOME: v = bpy.data.images.load(os.path.join(FORA, 'silueta-seu.webp')); v.colorspace_settings.name = 'Non-Color'; full[4 * H:] = np.array(v.pixels[:]).reshape(8 * H, 8 * W, -1)[::-1][4 * H:, :, 0]
im = bpy.data.images.new('s', 8 * W, 8 * H); im.colorspace_settings.name = 'Non-Color'; px = np.ones((8 * H, 8 * W, 4)); px[..., :3] = full[::-1, :, None]; im.pixels.foreach_set(px.astype(np.float32).ravel()); S.render.image_settings.file_format = 'WEBP'; S.render.image_settings.quality = 82
im.filepath_raw = os.path.join(TMP if RAPID else FORA, 'silueta-seu.webp'); im.file_format = 'WEBP'; im.save(quality=82); print('FET', im.filepath_raw)
