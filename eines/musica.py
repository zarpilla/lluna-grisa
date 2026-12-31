#!/usr/bin/env python3
"""
La música de la vall, a public/so/musica/ (.ogg, estèreo). Tot sintetitzat i sempre igual: el tema d'Aigua Verne (el mateix món que
Cota 90), lent i lluny. El vent i l'aigua ja els fa el joc (src/gris/so.ts): aquí només hi ha música, i poca.

Cada ambient té dues capes que duren el mateix (16 compassos, 58 s): `<ambient>-fons`, que sona sempre molt fluix, i `<ambient>-tema`,
que el joc fa entrar de tant en tant i després deixa anar (src/gris/musica.ts). Cap ambient no explica res que encara no hagi passat.

    python3 eines/musica.py [vall poble ...]        (cal numpy i ffmpeg)
"""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

from instruments import *

OUT = Path(__file__).resolve().parent.parent / 'public' / 'so' / 'musica'
N = 16
DUR = N * COMPAS
MENOR = ACORDS[:8]
MAJOR = ACORDS_MAJOR[:8]


def capa(f, humit=0.5, cua=3.5, fosc=3200):
    rng = np.random.default_rng(sum(map(ord, f.__name__)))
    p = Pista(DURADES.get(f.__name__, DUR)); f(p, rng)
    return reverb(p.lr, cua / 3, cua, humit, rng, fosc)


def llargs(p, rng, so, vol, acords=MENOR, octava=0, pan=0.6, atac=2.2, veus=(0, 1, 2, 3)):
    for i, (_, v) in enumerate(acords):
        d = 2 * COMPAS + 3
        for j in veus:
            p.posa(so(midi(v[j] + 12 * octava), d, rng) * env(d, atac, 3.2), 2 * i * COMPAS, pan=-pan + 2 * pan * j / 3, vol=vol)


def baixos(p, vol, acords=MENOR, octava=0, cos=0.0):
    """El bordó. `cos`: els harmònics de sobre, que en un altaveu petit fan sentir la nota encara que la greu no hi surti (1913)."""
    for i, (b, _) in enumerate(acords):
        d = 2 * COMPAS + 2; f = midi(b + 12 * octava); x = osc(f, d)
        for h, v in ((3, 1), (4, 0.7), (5, 0.45), (6, 0.3)):
            x = x + cos * v * osc(f * h, d)
        p.posa(x * env(d, 1.2, 2.5), 2 * i * COMPAS, vol=vol)


def canta(p, so, vol, octava=0, pan=0.0, eco=0.35, major=False, frases=(0, 1), cada=None):
    for c, e, nota, dur in MELODIA:
        if c // 8 not in frases or (cada and c not in cada):
            continue
        nota += (A_MAJOR.get(nota % 12, 0) if major else 0) + 12 * octava
        x = so(midi(nota), dur * CORXERA + 0.9)
        p.posa(x, quan(c, e), pan=pan, vol=vol)
        for k in (1, 2):
            p.posa(x, quan(c, e) + 3 * k * CORXERA, pan=-pan if k % 2 else pan, vol=vol * eco ** k)


def arpegi(p, so, vol, acords=MENOR, dibuix=(0, 2, 1, 3, 2, 1), octava=0, d=1.6, pan=0.4, cada=1, rng=None, falta=0.0):
    for c in range(N):
        _, v = acords[c // 2]
        for k in range(0, 8, cada):
            if rng is not None and rng.uniform() < falta:
                continue
            n = v[dibuix[(k // cada + c) % len(dibuix)]] + 12 * octava
            p.posa(so(midi(n), d), quan(c, k), pan=pan * np.sin(c * 2 + k), vol=vol * (1 if k % 4 == 0 else 0.7))


def gotes(p, rng, prob, vol):
    for c in range(N):
        if rng.uniform() < prob:
            x = np.arange(int(SR * 0.09)) / SR
            p.posa(osc(np.linspace(1600, 850, len(x)), 0.09) * env(0.09, 0.001, 0.02, 0.025), quan(c, rng.integers(0, 8)), pan=rng.uniform(-0.8, 0.8), vol=vol)


# ─── La vall: fora, de dia ───────────────────────────────────────────────────

def vall_fons(p, rng):
    """Fora: cordes molt llargues en major, gairebé un acord sol, i un bordó."""
    baixos(p, 0.07, MAJOR, octava=-1); llargs(p, rng, cordes, 0.020, MAJOR, atac=4)


def vall_tema(p, rng):
    """La guitarra que punteja a poc a poc i el tema al xiulet, lluny."""
    arpegi(p, lambda f, d: guitarra(f, d, 0.45), 0.085, MAJOR, cada=2, octava=-1, d=2.4, rng=rng, falta=0.2); canta(p, xiulet, 0.032, pan=0.25, major=True, eco=0.4)


# ─── El poble: carrers buits ─────────────────────────────────────────────────

def poble_fons(p, rng):
    """Les campanes del poble, que ningú no toca: cordes fosques i alguna gota."""
    baixos(p, 0.045, cos=0.10); llargs(p, rng, cordes, 0.019, atac=3)
    for c, n in ((0, 52), (6, 55), (12, 47)):
        p.posa(band(campana(midi(n + 12), 6), 160, 3600), quan(c, 0), pan=0.5, vol=0.035)
    gotes(p, rng, 0.3, 0.025)


def poble_tema(p, rng):
    """Un piano sol, en una casa buida."""
    canta(p, piano, 0.09, pan=-0.15, eco=0.25)
    for c in range(N):
        _, v = MENOR[c // 2]
        p.posa(piano(midi(v[c % 4] - 12), 3), quan(c, 0), pan=0.2, vol=0.055)


# ─── Dins de les cases ───────────────────────────────────────────────────────

def dins_fons(p, rng):
    """A dins: un pad que gairebé no se sent i la gota d'una aixeta."""
    llargs(p, rng, pad, 0.008, octava=-1); llargs(p, rng, pad, 0.013, atac=3); baixos(p, 0.016, cos=0.12); gotes(p, rng, 0.5, 0.02)


def dins_tema(p, rng):
    """El piano elèctric, a trossos, com si fos d'una altra casa."""
    arpegi(p, rhodes, 0.03, cada=2, d=1.6, rng=rng, falta=0.4); canta(p, vibrafon, 0.035, pan=0.3, frases=(0,))


# ─── La presa i el camí de dalt ──────────────────────────────────────────────

def presa_fons(p, rng):
    """Formigó i altura: un contrabaix lent i un pad fosc."""
    llargs(p, rng, pad, 0.014)
    for c in range(0, N, 2):
        b = MENOR[c // 2][0]
        p.posa(contrabaix(midi(b - (12 if b > 40 else 0)), 1.6), quan(c, 0), vol=0.11)


def presa_tema(p, rng):
    """El vibràfon amb el tema, i el contrabaix que camina."""
    for c in range(N):
        b = MENOR[c // 2][0]
        for e, n in ((0, 0), (3, 7), (6, 12)):
            p.posa(contrabaix(midi(b + n - (12 if b > 40 else 0)), 0.9), quan(c, e), vol=0.10)
    canta(p, vibrafon, 0.05, pan=-0.3)


# ─── La Kessel: el raig, i quan ella hi toca ─────────────────────────────────

def kessel_fons(p, rng):
    """Fred: un pols molt greu i puntets de màquina, lluny."""
    llargs(p, rng, sinte, 0.022); baixos(p, 0.026, cos=0.14)
    for c in range(N):
        for k in (0, 4):
            p.posa(osc(46, 0.3) * env(0.3, 0.01, 0.1, 0.08) + 0.25 * band(osc(184, 0.3, 'saw'), 180, 700) * env(0.3, 0.01, 0.1, 0.06), quan(c, k), vol=0.05 if k == 0 else 0.025)
        for _ in range(2):
            p.posa(bip(midi(rng.choice([83, 86, 88, 91])), 0.12), quan(c, rng.integers(0, 16) / 2), pan=rng.uniform(-0.9, 0.9), vol=0.006)


def kessel_tema(p, rng):
    """El tema amb un theremin: hi ha alguna cosa que mira."""
    arpegi(p, lambda f, d: band(osc(f, d, 'saw'), 100, 1400) * env(d, 0.004, 0.1, 0.2), 0.02, cada=1, d=0.6, dibuix=(0, 2, 3, 1, 2, 0, 3, 2)); canta(p, theremin, 0.032, octava=-1, pan=-0.2)


# ─── La tensió dels comptadors de la presa (1837): damunt de la Kessel, amb el mateix bucle ───

def tensio_nota(p, rng):
    """Una nota greu que no se'n va, amb una altra gairebé igual que hi batega, i de tant en tant un frec agut, molt lluny."""
    d = DUR + 4
    for f, pan, v in ((midi(28), 0, 0.09), (midi(28) * 1.012, -0.4, 0.05), (midi(40) * 0.995, 0.4, 0.03), (midi(41), 0.2, 0.012)):
        x = osc(f, d, 'saw'); p.posa((band(x, 30, 260) + 0.8 * band(x, 240, 620)) * env(d, 0.05, 0.05), -2, pan=pan, vol=v)      # (el de dalt, per als altaveus petits: 1913)
    for c, n, pan in ((1, 77, -0.7), (5, 76, 0.6), (9, 77, 0.3), (13, 71, -0.5)):
        x = cordes(midi(n), 2.2 * COMPAS, rng); p.posa(x * env(len(x) / SR, 3.5, 2.5), quan(c, 0), pan=pan, vol=0.010)


def tensio_pols(p, rng):
    """Un pols lent de dos cops, com un cor, i un tic de màquina que no hi cau mai igual."""
    for c in range(N):
        for k, v in ((0, 1), (0.75, 0.6), (4, 0.85), (4.75, 0.5)):
            p.posa(osc(np.linspace(62, 41, int(SR * 0.32)), 0.32) * env(0.32, 0.006, 0.12, 0.1), quan(c, k), vol=0.17 * v)
            p.posa(fusta(262, 0.2) + band(osc(np.linspace(330, 205, int(SR * 0.2)), 0.2, 'saw'), 200, 900) * env(0.2, 0.004, 0.08, 0.05), quan(c, k), vol=0.080 * v)      # (el cop, que també arribi als altaveus petits: 1913)
        for k in ((2, 6), (2, 6.5), (3, 6), (2, 7))[c % 4]:
            p.posa(band(rng.normal(0, 1, int(SR * 0.05)), 1800, 5200) * env(0.05, 0.001, 0.02, 0.012), quan(c, k), pan=0.5 if c % 2 else -0.4, vol=0.016)


# ─── El barri de Cabal: seguir-la sense que et vegi (1914) ───

def seguir_fons(p, rng):
    """Un contrabaix que camina a passes curtes i s'atura a escoltar, i una escombreta que gairebé no hi és."""
    llargs(p, rng, pad, 0.004)
    for c in range(N):
        b = MENOR[c // 2][0]; b += 12 if b < 40 else 0
        for e, n, v in (((0, 0, 1), (1.5, 0, 0.6), (3, 7, 0.8), (4, 6, 0.55)), ((0, 0, 0.9), (3, 3, 0.7)), ((0, 0, 1), (1.5, 0, 0.6), (3, 7, 0.8), (6, 10, 0.6)), ((2, 5, 0.6), (3, 3, 0.7)))[c % 4]:
            p.posa(contrabaix(midi(b + n), 0.7), quan(c, e), vol=0.13 * v); p.posa(guitarra(midi(b + n), 0.5, 0.25), quan(c, e), pan=0.1, vol=0.05 * v)
        for e in ((2, 6), (6,), (2, 5, 6), ())[c % 4]:
            p.posa(escombreta(rng, 0.2), quan(c, e), pan=-0.4, vol=0.014)


def seguir_tema(p, rng):
    """Trossos del tema al vibràfon, molt avall: qui va al davant no s'ha de girar."""
    canta(p, vibrafon, 0.05, octava=-1, pan=0.35, eco=0.3, cada=(0, 1, 4, 5, 8, 9, 12, 13))
    for c in (3, 7, 11, 15):
        _, v = MENOR[c // 2]; p.posa(vibrafon(midi(v[3]), 2.5), quan(c, 2), pan=-0.4, vol=0.03); p.posa(vibrafon(midi(v[2]), 2.5), quan(c, 3), pan=-0.4, vol=0.022)


# ─── Per fora de Nimbus, amb el vestit (1914): cap paret, i tot arriba apagat ───

def fora_fons(p, rng):
    """Quintes obertes molt llargues, que pugen i se'n van; no diuen si és major o menor."""
    for i, (b, _) in enumerate(MAJOR):
        b += 12 if b < 38 else 0; d = 2 * COMPAS + 5
        for n, v, pan, atac in ((b, 0.030, 0, 3), (b + 12, 0.030, -0.5, 4), (b + 19, 0.026, 0.5, 5), (b + 24, 0.016, -0.7, 6), (b + 31, 0.009, 0.7, 6)):
            p.posa(cordes(midi(n), d, rng) * env(d, atac, 5), 2 * i * COMPAS, pan=pan, vol=v)


def fora_tema(p, rng):
    """La frase que se'n va amunt, a mig fer i molt lluny, com per dins del casc."""
    canta(p, lambda f, d: cordes(f, d + 1.2, rng) * env(d + 1.2, 0.35, 1.4), 0.05, pan=-0.3, major=True, frases=(1,), eco=0.45)
    for c, n in ((1, 76), (3, 83), (5, 79), (7, 74)):
        p.posa(rhodes(midi(n), 3.5), quan(c, 0), pan=0.5, vol=0.022); p.posa(rhodes(midi(n), 3.5), quan(c, 3), pan=-0.5, vol=0.011)


# ─── El pròleg: el vol fins a la vall (src/gris/proleg/musica-vol.ts) ────────
# Un bucle de 8 compassos amb la segona frase del tema, la que se'n va amunt, en major: tres capes que creixen amb el que passa. I, a part, el piano del
# paracaigudes, que sona un sol cop. Les dues primeres no diuen si és major o menor: això ho fa el tema, quan es veu la vall.

VOL = ACORDS_MAJOR[4:8]; NV = 8


def vol_fons(p, rng):
    """La nota greu i cordes obertes, sense terceres."""
    for i, (b, _) in enumerate(VOL):
        d = 2 * COMPAS + 2.5
        for n, v, pan in ((b - 12, 0.10, 0), (b, 0.07, -0.2), (b + 7, 0.030, 0.5), (b + 12, 0.022, -0.5), (b + 19, 0.012, 0.3)):
            p.posa(cordes(midi(n), d, rng) * env(d, 1.6, 2.4), 2 * i * COMPAS, pan=pan, vol=v)


def vol_pols(p, rng):
    """El que empeny: semicorxeres curtes i fosques, agrupades 3-3-3-3-4, i un cor de bombo a sota."""
    for c in range(NV):
        b = VOL[c // 2][0]; b += 12 if b < 38 else 0
        for k in range(16):
            fort = k in (0, 3, 6, 9, 12); n = b + (0, 12, 7)[k % 3] if fort else b
            p.posa(band(guitarra(midi(n), 0.34, 0.35), 50, 1500) * env(0.34, 0.002, 0.08, 0.11), quan(c, k / 2), pan=0.35 * (-1 if k % 2 else 1), vol=0.16 if fort else 0.075)
        for k, v in ((0, 1), (3, 0.55), (4, 0.8)):
            p.posa(bombo(rng, k == 0), quan(c, k), vol=0.15 * v)


def vol_tema(p, rng):
    """La vall, de cop: la frase a les cordes i al xiulet, i l'acord sencer a sota."""
    for i, (_, v) in enumerate(VOL):
        d = 2 * COMPAS + 1.5
        for j in range(4):
            p.posa(cordes(midi(v[j]), d, rng) * env(d, 0.8, 1.5), 2 * i * COMPAS, pan=-0.6 + 0.4 * j, vol=0.020)
    canta(p, lambda f, d: cordes(f, d, rng) * env(d, 0.09, 0.4), 0.075, pan=-0.2, major=True, frases=(1,), eco=0.2)
    canta(p, xiulet, 0.030, pan=0.3, major=True, frases=(1,), eco=0.35)


def vol_cau(p, rng):
    """El paracaigudes: el començament del tema, en menor i sol. S'atura en una nota que no acaba: el cop ja l'acabarà."""
    for c, e, n, v in ((0, 0, 64, 0.8), (0, 1, 71, 0.9), (0, 2, 76, 1), (0, 6, 74, 0.7), (0, 7, 71, 0.7), (1, 0, 72, 0.9), (1, 2, 71, 0.7), (1, 4, 67, 0.8), (2, 0, 66, 0.8), (2, 3, 71, 0.6)):
        p.posa(piano(midi(n), 3.2), quan(c, e), pan=0.15, vol=0.11 * v)
    for c, ns in ((0, (40, 52, 59)), (1, (36, 48, 55)), (2, (35, 47, 54))):
        for n in ns:
            p.posa(piano(midi(n), 4), quan(c, 0), pan=-0.25, vol=0.06); p.posa(cordes(midi(n + 12), COMPAS + 1.5, rng) * env(COMPAS + 1.5, 1.0, 1.4), quan(c, 0), pan=0.4, vol=0.010)


DURADES = {'vol_fons': NV * COMPAS, 'vol_pols': NV * COMPAS, 'vol_tema': NV * COMPAS, 'vol_cau': 5 * COMPAS}
CAPES = {'-'.join(f.__name__.rsplit('_', 1)): f for f in (vall_fons, vall_tema, poble_fons, poble_tema, dins_fons, dins_tema, presa_fons, presa_tema, kessel_fons, kessel_tema, seguir_fons, seguir_tema, fora_fons, fora_tema, tensio_nota, tensio_pols, vol_fons, vol_pols, vol_tema, vol_cau)}
SALA = {'vall': (0.6, 5, 3600), 'poble': (0.8, 5, 2400), 'dins': (0.5, 2.5, 3000), 'presa': (0.7, 5, 3000), 'kessel': (0.7, 5, 3200), 'tensio': (0.5, 3.5, 2600), 'seguir': (0.35, 1.8, 2800), 'fora': (0.85, 7, 1700), 'vol': (0.45, 3.5, 3600)}


def escriu(nom, lr):
    lr = lr - lr.mean(axis=1, keepdims=True); so = lambda x: np.sqrt(np.mean(x ** 2))
    # els fons, tots igual de forts en el que sent un altaveu petit (de 200 Hz amunt: 1913); el del pròleg, com estava
    lr = lr * 0.050 / so(np.stack([band(x, 200) for x in lr])) if nom.endswith('fons') and not nom.startswith('vol') else lr * (0.075 if nom.endswith('fons') else 0.07) / so(lr); lr = np.tanh(lr / 0.9) * 0.9
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        with wave.open(tmp.name, 'wb') as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(lr.T, -1, 1) * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp.name, '-c:a', 'libopus', '-b:a', '64k', str(OUT / f'{nom}.ogg')], check=True)
    print(f'  {nom}: {lr.shape[1] / SR:.1f} s, pic {np.max(np.abs(lr)):.2f}')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True); tria = set(sys.argv[1:])
    for nom, f in CAPES.items():
        a = nom.split('-')[0]
        if not tria or a in tria or nom in tria:
            escriu(nom, capa(f, *SALA[a]))
