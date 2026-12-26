#!/usr/bin/env python3
"""
Aprima les textures cuites de public/ allà mateix, només on no es nota (1675). Es compara cada trosset de 64 px amb l'original, i no la mitjana de la
imatge, que els forats de l'atles l'enganyen:
  a la meitat de mida   si no hi havia detall per perdre-hi (també estalvia tres quartes parts de la memòria de la gràfica)
  a qualitat 85         si s'estalvia prou i l'error queda per sota del que es veu
Les que tenen alfa i les que ja s'han mirat (webp petits) no es toquen. Passar-lo dos cops torna a perdre una mica: una sola vegada, després de coure.

    python3 eines/aprima-textures.py [--fes] [carpetes...]      sense --fes, només diu què faria
"""
import glob, io, os, sys
import numpy as np
from PIL import Image

ARREL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public'); FES = '--fes' in sys.argv; L = [a for a in sys.argv[1:] if a != '--fes'] or ['**']


def pitjor(a, b):
    """El PSNR del trosset de 64 px que queda pitjor (descomptant-ne l'1 %)."""
    d = ((a.astype(np.float32) - b) ** 2).mean(-1); h, w = (d.shape[0] // 64 * 64, d.shape[1] // 64 * 64); t = d[:h, :w].reshape(h // 64, 64, w // 64, 64).mean((1, 3)); return 10 * np.log10(65025 / max(float(np.percentile(t, 99)), 1e-6))


tot = [0, 0]
for f in sorted({q for c in L for q in glob.glob(os.path.join(ARREL, c, '*.webp'), recursive=True)}):
    s = os.path.getsize(f); im = Image.open(f); tot[0] += s; tot[1] += s
    if im.mode != 'RGB' or s < 120_000 or min(im.size) < 512 or os.sep + 'mon' in f or os.path.dirname(os.path.relpath(f, ARREL)) == '': continue
    a = np.asarray(im); dades = f[:-5].endswith(('_n', '_l', '_o', '_r', '_nrm')) or 'llum' in os.path.basename(f); que = None; petita = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    if (m := pitjor(a, np.asarray(petita.resize(im.size, Image.BICUBIC)).astype(np.float32))) >= 41: que, x, q = f'meitat ({m:.0f} dB)', petita, 92
    else:
        b = io.BytesIO(); im.save(b, 'webp', quality=85, method=6); m = pitjor(a, np.asarray(Image.open(b).convert('RGB')).astype(np.float32))
        if b.tell() < s * .85 and m >= (41 if dades else 38): que, x, q = f'q85 ({m:.0f} dB)', im, 85
    if not que: continue
    b = io.BytesIO(); x.save(b, 'webp', quality=q, method=6)
    if b.tell() > s * .9 and q == 85: continue
    tot[1] += b.tell() - s; print(f'{os.path.relpath(f, ARREL)}: {im.width} {s / 1e6:.2f} → {b.tell() / 1e6:.2f} MB, {que}', flush=True)
    if FES: open(f, 'wb').write(b.getvalue())
print(f'textures: {tot[0] / 1e6:.1f} → {tot[1] / 1e6:.1f} MB' + ('' if FES else ' (sense --fes no s\'ha tocat res)'))
