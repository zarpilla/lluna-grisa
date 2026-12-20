"""Els instruments i el tema d'Aigua Verne (el mateix món), copiats de resclosa/eines/instruments.py (Cota 90). Cal numpy."""
import functools

import numpy as np

SR = 44100


def midi(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def t(d):
    return np.arange(int(SR * d)) / SR


def env(d, attack, release, decay=None):
    """Atac i alliberament lineals; `decay` (s) afegeix una caiguda exponencial."""
    x = t(d)
    e = np.minimum(1, x / max(attack, 1e-4))
    if decay:
        e = e * np.exp(-x / decay)
    n = min(int(SR * release), len(e))
    if n:
        e[-n:] *= np.linspace(1, 0, n)
    return e


def osc(freq, d, shape='sine', phase=0.0):
    f = np.broadcast_to(np.asarray(freq, dtype=float), (int(SR * d),))
    ph = 2 * np.pi * np.cumsum(f) / SR + phase
    if shape == 'sine':
        return np.sin(ph)
    if shape == 'saw':
        # Serra suavitzada: els harmònics aguts, sense aliàsing.
        return sum(np.sin(k * ph) / k for k in range(1, 12)) * (2 / np.pi)
    if shape == 'square':
        return sum(np.sin(k * ph) / k for k in range(1, 12, 2)) * (4 / np.pi)
    raise ValueError(shape)


def band(x, lo=None, hi=None):
    """Filtre amb la FFT (circular: el que surt pel final entra pel principi)."""
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    mask = np.ones_like(f)
    if lo:
        mask *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    if hi:
        mask *= 1 / (1 + (f / hi) ** 4)
    return np.fft.irfft(spec * mask, len(x))


def ressonancia(x, centre, amplada):
    """Banda estreta al voltant de `centre` (Hz): el xiulet del vent."""
    spec = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(spec * np.exp(-((f - centre) / amplada) ** 2), len(x))


class Pista:
    """Un bucle estèreo de `durada` segons. Tot el que s'hi posa dona la volta pel final."""

    def __init__(self, durada):
        self.n = int(round(SR * durada))
        self.durada = self.n / SR
        self.lr = np.zeros((2, self.n))

    def posa(self, x, inici, pan=0.0, vol=1.0):
        """`pan` de -1 (esquerra) a 1 (dreta)."""
        a = (pan + 1) * np.pi / 4
        x = x[: self.n] * vol
        i = int(round(SR * inici)) % self.n
        for ch, g in enumerate((np.cos(a), np.sin(a))):
            primer = min(len(x), self.n - i)
            self.lr[ch, i:i + primer] += g * x[:primer]
            if primer < len(x):
                self.lr[ch, : len(x) - primer] += g * x[primer:]

    def continu(self, x, pan=0.0, vol=1.0):
        """Un so que dura tot el bucle (ha de tancar bé: voltes senceres o filtrat amb la FFT)."""
        self.posa(x, 0, pan=pan, vol=vol)

    def lfo(self, voltes, fase=0.0):
        """Oscil·lació de 0 a 1 que fa exactament `voltes` voltes en tot el bucle."""
        return 0.5 + 0.5 * np.sin(2 * np.pi * voltes * np.arange(self.n) / self.n + fase)

    def sinus(self, freq, fase=0.0):
        """Sinusoide contínua, amb la freqüència arrodonida perquè faci voltes senceres."""
        voltes = max(1, round(freq * self.durada))
        return np.sin(2 * np.pi * voltes * np.arange(self.n) / self.n + fase)

    def soroll(self, rng):
        return rng.uniform(-1, 1, self.n)


def reverb(lr, durada, cua, humit, rng, fosc=4000):
    """Reverberació circular (convolució amb la FFT): la cua del final cau al principi del bucle."""
    n = lr.shape[1]
    out = np.empty_like(lr)
    for ch in range(2):
        m = int(SR * cua)
        ir = rng.uniform(-1, 1, m) * np.exp(-np.arange(m) / (SR * durada))
        ir[: int(SR * 0.02)] = 0  # predelay
        ir = band(ir, 120, fosc)
        ir /= np.sqrt(np.sum(ir ** 2))
        k = np.zeros(n)
        k[:m] = ir
        mullat = np.fft.irfft(np.fft.rfft(lr[ch]) * np.fft.rfft(k), n)
        out[ch] = lr[ch] + humit * mullat
    return out


def molla(lr, temps, cops, caiguda):
    """Eco de molla de guitarra de western: el so repetit cada `temps` segons, cada cop més fluix i fosc
    (circular, com la reverberació)."""
    n = lr.shape[1]
    k = np.zeros(n)
    for i in range(1, cops + 1):
        k[int(SR * temps * i) % n] += caiguda ** i
    out = np.empty_like(lr)
    for ch in range(2):
        eco = np.fft.irfft(np.fft.rfft(lr[ch]) * np.fft.rfft(k), n)
        out[ch] = lr[ch] + band(eco, 200, 3000)
    return out


# ─── El tema d'Aigua Verne ───────────────────────────────────────────────────
#
# 4/4, 66 negres per minut (a l'original, 100): aquí sona a poc a poc, perquè s'ha de poder pensar. Un acord cada dos compassos; les posicions van en corxeres (0-7).

PPM = 66
TEMPS = 60 / PPM          # una negra
CORXERA = TEMPS / 2
COMPAS = 4 * TEMPS

# Mi menor: baix + veus (notes MIDI). 16 acords, 32 compassos, 76,8 s.
ACORDS = [
    (40, [55, 59, 64, 67]),  # Mi m
    (36, [55, 60, 64, 67]),  # Do
    (38, [54, 57, 62, 66]),  # Re
    (35, [54, 59, 63, 69]),  # Si 7
    (40, [55, 59, 64, 67]),  # Mi m
    (43, [55, 59, 62, 67]),  # Sol
    (45, [57, 60, 64, 69]),  # La m
    (35, [54, 59, 63, 69]),  # Si 7
    (36, [55, 60, 64, 67]),  # Do
    (43, [55, 59, 62, 67]),  # Sol
    (38, [54, 57, 62, 66]),  # Re
    (40, [55, 59, 64, 67]),  # Mi m
    (45, [57, 60, 64, 69]),  # La m
    (40, [55, 59, 64, 67]),  # Mi m
    (36, [55, 59, 64, 67]),  # Do maj7 (la musiqueta del Magnat, al tema)
    (35, [54, 57, 63, 66]),  # Si 7: torna a començar
]

# El mateix, en Mi major (Verdant, que fa veure que tot va bé, i el final, quan plou de debò).
ACORDS_MAJOR = [
    (40, [56, 59, 64, 68]),  # Mi
    (37, [56, 61, 64, 68]),  # Do♯ m
    (35, [54, 57, 61, 66]),  # Si 9 sus
    (35, [54, 59, 63, 69]),  # Si 7
    (40, [56, 59, 64, 68]),  # Mi
    (44, [56, 59, 63, 68]),  # Sol♯ m
    (45, [57, 61, 64, 69]),  # La
    (35, [54, 59, 63, 69]),  # Si 7
    (33, [56, 61, 64, 69]),  # La maj7
    (44, [56, 59, 64, 68]),  # Mi/Sol♯
    (35, [54, 57, 63, 66]),  # Si 7
    (40, [56, 59, 64, 68]),  # Mi
    (45, [57, 61, 64, 69]),  # La
    (40, [56, 59, 64, 68]),  # Mi
    (37, [56, 59, 64, 68]),  # Do♯ m7
    (35, [54, 57, 63, 66]),  # Si 7
]
COMPASSOS = 2 * len(ACORDS)
DURADA = COMPASSOS * COMPAS

# (compàs, corxera, nota, durada en corxeres). Tres frases; els darrers 8 compassos, sense melodia.
MELODIA = [
    # Primera: el salt de western (Mi, Si, Mi amunt) i la resposta que cau.
    (0, 0, 64, 1), (0, 1, 71, 1), (0, 2, 76, 4), (0, 6, 74, 1), (0, 7, 71, 1), (1, 0, 76, 6),
    (2, 0, 72, 1), (2, 1, 71, 1), (2, 2, 67, 4), (2, 6, 72, 1), (2, 7, 71, 1), (3, 0, 67, 2), (3, 2, 64, 5),
    (4, 0, 66, 1), (4, 1, 69, 1), (4, 2, 74, 4), (4, 6, 72, 1), (4, 7, 71, 1), (5, 0, 69, 6),
    (6, 0, 71, 2), (6, 2, 75, 2), (6, 4, 78, 4), (7, 0, 75, 2), (7, 2, 71, 5),
    # Segona: el mateix salt, i se'n va amunt.
    (8, 0, 64, 1), (8, 1, 71, 1), (8, 2, 76, 4), (8, 6, 74, 1), (8, 7, 71, 1), (9, 0, 76, 6),
    (10, 0, 74, 1), (10, 1, 76, 1), (10, 2, 79, 4), (10, 6, 78, 1), (10, 7, 74, 1), (11, 0, 71, 6),
    (12, 0, 72, 2), (12, 2, 76, 2), (12, 4, 81, 4), (13, 0, 79, 2), (13, 2, 76, 5),
    (14, 0, 78, 2), (14, 2, 75, 2), (14, 4, 71, 4), (15, 0, 69, 2), (15, 2, 71, 5),
    # Tercera: llarga, amb set, i torna a casa.
    (16, 0, 79, 4), (16, 4, 76, 2), (16, 6, 72, 2), (17, 0, 76, 7),
    (18, 0, 74, 4), (18, 4, 71, 2), (18, 6, 67, 2), (19, 0, 71, 7),
    (20, 0, 69, 2), (20, 2, 74, 2), (20, 4, 78, 2), (20, 6, 81, 2), (21, 0, 78, 4), (21, 4, 74, 3),
    (22, 0, 76, 6), (22, 6, 71, 1), (22, 7, 74, 1), (23, 0, 76, 7),
]

# En major: Sol → Sol♯, Do → Do♯, Re → Re♯.
A_MAJOR = {7: 1, 0: 1, 2: 1}


def acord(c, major=False):
    """L'acord que sona al compàs `c`."""
    acords = ACORDS_MAJOR if major else ACORDS
    return acords[(c // 2) % len(acords)]


def quan(c, e, swing=False):
    """Segons del compàs `c`, corxera `e`. Amb `swing`, les corxeres del darrere arriben tard."""
    if swing and int(e) % 2 == 1:
        e = e + 0.33
    return (c * 8 + e) * CORXERA


def notes(major=False, frases=(0, 1, 2)):
    """La melodia, en major si cal, només de les frases que es demanen."""
    for c, e, nota, dur in MELODIA:
        if c // 8 in frases:
            if major:
                nota += A_MAJOR.get(nota % 12, 0)
            yield c, e, nota, dur


def melodia(p, instrument, pan=0.0, vol=0.2, octava=0, eco=0.0, major=False, swing=False, frases=(0, 1, 2), legato=0.5):
    for c, e, nota, dur in notes(major, frases):
        d = dur * CORXERA + legato
        x = instrument(midi(nota + 12 * octava), d)
        p.posa(x, quan(c, e, swing), pan=pan, vol=vol)
        if eco:
            # Eco a negra amb punt, a l'altre costat.
            p.posa(x, quan(c, e, swing) + 3 * CORXERA, pan=-pan, vol=vol * eco)


# ─── Instruments ─────────────────────────────────────────────────────────────

def xiulet(f, d, vibrat=0.006):
    """Xiulet de western: gairebé una sinusoide, amb alè i un vibrato que arriba tard."""
    x = t(d)
    vib = 1 + vibrat * np.sin(2 * np.pi * 5.5 * x) * np.minimum(1, x / 0.4)
    so = osc(f * vib, d) + 0.08 * osc(2 * f * vib, d)
    ale = band(np.random.default_rng(int(f)).uniform(-1, 1, len(x)), f * 0.8, f * 3) * 0.07
    return (so + ale) * env(d, 0.04, 0.25)


def theremin(f, d):
    """El theremin de l'espai: entra lliscant des de sota, amb un vibrato ample."""
    x = t(d)
    llisca = 2 ** (-(7 / 12) * np.exp(-x / 0.12))
    vib = 1 + 0.015 * np.sin(2 * np.pi * 6.2 * x)
    return (osc(f * llisca * vib, d) + 0.15 * osc(2 * f * llisca * vib, d)) * env(d, 0.15, 0.6)


@functools.lru_cache(maxsize=None)
def _corda(nota, d, brillo):
    """Corda puntejada (Karplus-Strong): un pols de soroll que es repeteix i s'apaga."""
    f = midi(nota)
    N = max(2, int(round(SR / f - 0.5)))
    total = int(SR * d)
    rng = np.random.default_rng(nota * 7 + int(brillo * 10))
    pols = rng.uniform(-1, 1, N + 1)
    # Com més fosc, més suau el pols (menys harmònics aguts).
    for _ in range(int((1 - brillo) * 6)):
        pols = 0.5 * (pols + np.roll(pols, 1))
    out = np.zeros(total + N + 1)
    out[: N + 1] = pols
    i = N + 1
    perdua = 0.996 if f < 200 else 0.993
    while i < len(out):
        k = min(N, len(out) - i)
        out[i:i + k] = perdua * 0.5 * (out[i - N:i - N + k] + out[i - N - 1:i - N - 1 + k])
        i += k
    out = out[N + 1:]
    out = out - np.mean(out)
    return out


def guitarra(f, d, brillo=0.6):
    nota = int(round(69 + 12 * np.log2(f / 440)))
    # (×3,5: el pols de Karplus-Strong surt fluix al costat dels altres instruments)
    return 3.5 * _corda(nota, round(d, 2), brillo)[: int(SR * d)] * env(d, 0.002, 0.08)


def guitarra_tremolo(f, d, rapid=2 / CORXERA):
    """Guitarra amb el tremolo de l'amplificador (dues pulsacions per corxera)."""
    x = t(d)
    return guitarra(f, d, 0.7) * (0.55 + 0.45 * np.sin(2 * np.pi * rapid * x))


def rasgueig(p, veus, inici, vol, pan=0.0, avall=True, d=2.0):
    """Un acord de guitarra rasguejat: les cordes, una darrere l'altra."""
    ordre = veus if avall else veus[::-1]
    for j, v in enumerate(ordre):
        p.posa(guitarra(midi(v), d, 0.5), inici + 0.018 * j, pan=pan, vol=vol * (1 - 0.08 * j))


def harmonica(f, d):
    """Harmònica: dues llengüetes una mica desafinades, l'alè i un vibrato de mà."""
    x = t(d)
    vib = 1 + 0.004 * np.sin(2 * np.pi * 4.8 * x) * np.minimum(1, x / 0.5)
    mà = 0.85 + 0.15 * np.sin(2 * np.pi * 4.8 * x + 1)
    so = (osc(f * vib * 2 ** (6 / 1200), d, 'square') + osc(f * vib * 2 ** (-6 / 1200), d, 'saw')) / 2
    so = band(so, 400, 3200)
    ale = band(np.random.default_rng(int(f) + 3).uniform(-1, 1, len(x)), 1000, 5000) * 0.05
    return 2 * (so + ale) * mà * env(d, 0.06, 0.2)


def metall_lead(f, d):
    """Un metall de banda de mina: serra filtrada, atac decidit."""
    x = t(d)
    vib = 1 + 0.003 * np.sin(2 * np.pi * 5 * x) * np.minimum(1, x / 0.5)
    obre = 0.6 + 0.4 * np.minimum(1, x / 0.15)
    return band(osc(f * vib, d, 'saw'), 180, 2200) * obre * env(d, 0.03, 0.15)


def pad(f, d, rng):
    """Tres sinusoides gairebé a l'uníson i l'octava fluixa."""
    x = sum(osc(f * 2 ** (c / 1200), d, phase=rng.uniform(0, 6.28)) for c in (-6, 0, 6)) / 3
    return x + 0.08 * osc(f * 2, d)


def cordes(f, d, rng):
    """Cordes sintètiques: el pad amb una mica de serra filtrada."""
    return 0.7 * pad(f, d, rng) + 0.3 * band(osc(f, d, 'saw'), 200, 1800)


def sinte(f, d, rng):
    """El sintetitzador de l'espai: serres desafinades, fosques."""
    x = sum(osc(f * 2 ** (c / 1200), d, 'saw', phase=rng.uniform(0, 6.28)) for c in (-9, 0, 9)) / 3
    return band(x, 120, 1400)


def rhodes(f, d):
    """Piano elèctric: la vareta (sinusoide i l'octava) i el cop metàl·lic que s'apaga de seguida."""
    so = osc(f, d) + 0.25 * osc(2 * f, d) * env(d, 0.002, 0.05, 0.4)
    cop = 0.15 * osc(f * 7.1, d) * env(d, 0.001, 0.02, 0.05)
    return (so + cop) * env(d, 0.004, 0.15, 1.6)


def vibrafon(f, d):
    """Vibràfon: barra de metall (fonamental i 4a harmònica) amb el ventilador que fa ondular el so."""
    x = t(d)
    so = osc(f, d) + 0.2 * osc(4 * f, d) * np.exp(-x / 0.3)
    return so * (0.75 + 0.25 * np.sin(2 * np.pi * 5.5 * x)) * env(d, 0.002, 0.15, 1.4)


def piano(f, d):
    """Piano: harmònics una mica desafinats cap amunt, que s'apaguen de pressa els aguts."""
    x = t(d)
    so = np.zeros(len(x))
    caiguda = 1.6 * (261 / f) ** 0.4
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 12000:
            break
        so += osc(fk, d) * np.exp(-x * k ** 0.6 / caiguda) / k ** 1.3
    return so * env(d, 0.002, 0.15)


def baix(f, d):
    return (osc(f, d) + 0.25 * osc(f * 2, d)) * env(d, 0.01, 0.12)


def contrabaix(f, d):
    """Contrabaix puntejat: cop i cos, que s'apaga."""
    return band(osc(f, d) + 0.4 * osc(2 * f, d) + 0.1 * osc(3 * f, d), 30, 900) * env(d, 0.006, 0.1, 0.5)


def bombo(rng, fort=True):
    """Pell greu que cau de to i un fregament."""
    d = 0.4
    x = t(d)
    f = 55 + 60 * np.exp(-x / 0.025)
    pell = osc(f, d) * env(d, 0.002, 0.05, 0.16 if fort else 0.07)
    return pell + 0.12 * band(rng.uniform(-1, 1, len(x)), 400, 3000) * env(d, 0.001, 0.05, 0.02)


def escombreta(rng, d=0.25):
    """Escombretes sobre la caixa: un fregament."""
    return band(rng.uniform(-1, 1, int(SR * d)), 1500, 8000) * env(d, 0.01, 0.05, d / 3)


def plat(rng, d=0.5):
    """El plat de ride, molt fluix."""
    x = band(rng.uniform(-1, 1, int(SR * d)), 5000, 12000) + 0.3 * osc(3800, d)
    return x * env(d, 0.001, 0.05, 0.18)


def cascavell(rng):
    """Maraca o grava: un gra de soroll aspre i curt."""
    d = 0.08
    return band(rng.uniform(-1, 1, int(SR * d)), 3000, 10000) * env(d, 0.003, 0.02, 0.025)


def fusta(f, d=0.15):
    """Bloc de fusta (cascos de cavall, el rellotge): to curt i sec."""
    return (osc(f, d) + 0.4 * osc(f * 2.7, d)) * env(d, 0.001, 0.02, 0.03)


def campana(f, d=4.0):
    """Campana (la boia, o un vidre): parcials inharmònics que s'apaguen a ritmes diferents."""
    parcials = ((0.5, 0.3, 2.5), (1, 1, 1.8), (1.19, 0.4, 1.2), (1.56, 0.3, 0.9), (2.0, 0.35, 1.0), (2.51, 0.2, 0.6), (3.01, 0.15, 0.4))
    return sum(a * osc(f * r, d) * env(d, 0.002, 0.2, dec) for r, a, dec in parcials) / 2


def metall(rng, f, d=1.2):
    """Un cop a una enclusa o un tub: metall inharmònic i un clic."""
    so = sum(a * osc(f * r, d) * env(d, 0.001, 0.1, dec) for r, a, dec in ((1, 1, 0.5), (2.76, 0.5, 0.3), (5.4, 0.3, 0.15), (8.93, 0.2, 0.08)))
    clic = band(rng.uniform(-1, 1, int(SR * d)), 1500) * env(d, 0.0005, 0.05, 0.01)
    return so + 0.5 * clic


def bip(f, d=0.25):
    """Puntet electrònic: sinusoide neta i curta."""
    return (osc(f, d) + 0.2 * osc(f * 3, d)) * env(d, 0.003, 0.05, 0.08)


# ─── Ambients que duren tot el bucle ─────────────────────────────────────────

def onades(p, rng, vol, pan=0.4):
    """Onades llunyanes: soroll greu que puja i baixa, dues capes de ritmes diferents."""
    for voltes, fase, costat in ((11, 0.0, -pan), (7, 2.0, pan)):
        x = band(p.soroll(rng), 80, 900)
        ona = p.lfo(voltes, fase) ** 3
        p.continu(x * (0.15 + ona), pan=costat, vol=vol)


def vent(p, rng, vol, xiula=True, fosc=1500):
    """El vent: un fregament ample i, a sobre, bandes estretes que s'encenen i s'apaguen (el xiulet)."""
    for ch, pan in ((0, -0.7), (1, 0.7)):
        base = band(p.soroll(rng), 150, fosc) * (0.5 + 0.5 * p.lfo(5, ch * 1.3))
        p.continu(base, pan=pan, vol=vol)
    if xiula:
        for k, (centre, voltes) in enumerate(((420, 3), (610, 4), (880, 6), (1250, 5))):
            x = ressonancia(p.soroll(rng), centre, centre * 0.03)
            x /= np.sqrt(np.mean(x ** 2))
            p.continu(x * p.lfo(voltes, k * 1.7) ** 4, pan=-0.6 + 0.4 * k, vol=vol * 0.25)


def pluja(p, rng, vol):
    """La pluja: un xiuxiueig ample i gotes soltes que piquen a tot arreu."""
    for pan in (-0.6, 0.6):
        p.continu(band(p.soroll(rng), 600, 7000) * (0.8 + 0.2 * p.lfo(3, pan)), pan=pan, vol=vol)
    gota = lambda: band(rng.uniform(-1, 1, int(SR * 0.03)), 2000, 9000) * env(0.03, 0.001, 0.01, 0.006)
    for _ in range(int(p.durada * 25)):
        p.posa(gota(), rng.uniform(0, p.durada), pan=rng.uniform(-0.9, 0.9), vol=vol * rng.uniform(0.5, 2.0))
