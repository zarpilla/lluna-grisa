#!/usr/bin/env python3
"""Les veus de l'Iri i la Vet, amb ElevenLabs (prova del 2026-12-29). Què es grava i com es diu: eines/veus.json.

    python3 eines/veus.py --prova                    què es gravaria i quants caràcters són, sense enviar res
    python3 eines/veus.py                            grava el que falta o ha canviat
    python3 eines/veus.py --escena casc [--refes]      una sola escena (--refes: una altra presa)
    python3 eines/veus.py --comprova                 transcriu cada línia tallada i diu quines no s'assemblen al text

Cada escena es grava sencera (text-to-dialogue: les rèpliques s'escolten l'una a l'altra), s'alinea lletra a lletra (forced-alignment) i es
talla. Els temps que torna la gravació mateixa no serveixen per tallar: es desplacen més d'un segon.
Les preses senceres es guarden a _esbossos/lluna-grisa/veus/<joc>/ i les línies, a public/veus/<joc>/<id>.mp3, amb index.json (la durada i els
temps de cada lletra, que mouen la boca: boca.ts). La clau, a ~/.elevenlabs.env; li calen els permisos de Speech to Text i Forced Alignment.
"""
import argparse, base64, difflib, hashlib, json, os, pathlib, re, subprocess, sys, unicodedata, urllib.error, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor

AQUI = pathlib.Path(__file__).resolve().parent.parent
CFG = json.loads((AQUI / 'eines/veus.json').read_text())
CA = json.loads((AQUI / 'src/gris/text/ca.json').read_text())
PRESES, SORTIDA = AQUI.parent / '_esbossos/lluna-grisa/veus', AQUI / 'public/veus'
LUFS = -19.0
ALHORA = 3      # (peticions a la vegada: el pla no n'admet gaires més)

def linia(i):
    """(qui, text) del joc."""
    q, t = ('iri', CA['tries'][i[2:]]) if i.startswith('t-') else CA['linies'][i]
    return q, re.sub(r'<[^>]*>', '', t).replace('…', '').strip()

def clau():
    k = os.environ.get('ELEVENLABS_API_KEY')
    return k or re.search(r'ELEVENLABS_API_KEY=["\']?([^"\'\s]+)', pathlib.Path('~/.elevenlabs.env').expanduser().read_text()).group(1)

def demana(url, dades, tipus):
    r = urllib.request.Request('https://api.elevenlabs.io' + url, dades, {'xi-api-key': clau(), 'content-type': tipus})
    try: return json.load(urllib.request.urlopen(r, timeout=300))
    except urllib.error.HTTPError as e: sys.exit(f'{url}: {e.code} {e.read().decode()[:600]}')

def formulari(url, so, **camps):
    v = uuid.uuid4().hex
    cos = b''.join(f'--{v}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{x}\r\n'.encode() for k, x in camps.items())
    cos += f'--{v}\r\nContent-Disposition: form-data; name="file"; filename="a.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n'.encode() + so + f'\r\n--{v}--\r\n'.encode()
    return demana(url, cos, f'multipart/form-data; boundary={v}')

def grava(joc, escena, refes):
    veus = CFG['jocs'][joc]; ent = []
    for l in CFG['escenes'][escena]:
        q, t = linia(l[0]); ent.append({'id': l[0], 'qui': q, 'envia': f"{CFG['etiqueta']} {l[1] if len(l) > 1 else t}"})
    emp = hashlib.sha1(json.dumps([veus, ent, CFG['model'], CFG['estabilitat']], ensure_ascii=False).encode()).hexdigest()
    d = PRESES / joc; d.mkdir(parents=True, exist_ok=True); fj, fa = d / f'{escena}.json', d / f'{escena}.mp3'
    if not refes and fj.exists() and json.loads(fj.read_text())['empremta'] == emp: return json.loads(fj.read_text()), fa
    cos = {'inputs': [{'text': e['envia'].replace('|', ''), 'voice_id': veus[e['qui']]} for e in ent], 'model_id': CFG['model'], 'language_code': 'ca', 'settings': {'stability': CFG['estabilitat']}}
    so = base64.b64decode(demana('/v1/text-to-dialogue/with-timestamps?output_format=mp3_44100_192', json.dumps(cos).encode(), 'application/json')['audio_base64'])
    # el que se sent, sense etiquetes, i on comença i acaba cada línia dins del text sencer
    tot = ''
    for e in ent:
        diu = re.sub(r'\s+', ' ', re.sub(r'\[[^\]]*\]', '', e['envia'])).strip(); abans, _, _ = diu.partition('|'); net = diu.replace('|', '')
        e['diu'] = net; e['fins'] = len(abans.rstrip()) if '|' in diu else len(net); e['de'] = len(tot); tot += net + ' '
    ali = formulari('/v1/forced-alignment', so, text=tot.strip()); cs = ali['characters']
    if ''.join(c['text'] for c in cs) != tot.strip(): sys.exit(f"{joc}/{escena}: l'alineació no torna el mateix text")
    fa.write_bytes(so); o = {'empremta': emp, 'linies': ent, 'perdua': ali['loss'], 'lletres': [[c['text'], c['start'], c['end']] for c in cs]}
    fj.write_text(json.dumps(o, ensure_ascii=False)); return o, fa

def volum(f):
    s = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(f), '-af', 'apad=pad_dur=1,ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', s)[-1])

def talla(joc, o, fa, index):
    L, ls = o['lletres'], o['linies']; d = SORTIDA / joc; d.mkdir(parents=True, exist_ok=True)
    dura = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(fa)], capture_output=True, text=True).stdout)
    lim = [(L[e['de']][1], L[e['de'] + len(e['diu']) - 1][2]) for e in ls]
    for i, e in enumerate(ls):
        cs = L[e['de']:e['de'] + e['fins']]; ini, fi = cs[0][1], cs[-1][2]; tallada = e['fins'] < len(e['diu'])
        ant = lim[i - 1][1] if i else 0; seg = lim[i + 1][0] if i + 1 < len(ls) else dura
        alè = re.search(r'\[(sighs|inhales|scoffs)', e['envia'])
        a = max(ant + 0.12, ini - 1.4) if alè else max((ant + ini) / 2, ini - 0.09); a = min(a, ini - 0.01) if ini > 0.01 else 0
        b = L[e['de'] + e['fins'] + 1][1] if tallada else min(fi + 0.28, (fi + seg) / 2 if seg > fi else fi + 0.02)
        f = d / f"{e['id']}.mp3"; t = f.with_suffix('.wav'); n = b - a; surt = 0.015 if tallada else 0.06
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a:.3f}', '-t', f'{n:.3f}', '-i', str(fa), '-ac', '1', '-af', f'afade=t=in:d=0.02,afade=t=out:st={n - surt:.3f}:d={surt}', str(t)], check=True)
        g = max(-8, min(8, 0.75 * (LUFS - volum(t))))      # (no del tot: el que es diu fluix ha de quedar una mica més fluix)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(t), '-af', f'volume={g:.2f}dB,alimiter=limit=0.89:level=false', '-c:a', 'libmp3lame', '-b:a', '96k', str(f)], check=True); t.unlink()
        index[e['id']] = {'d': round(n, 3), 'c': ''.join(c[0] for c in cs), 's': [round(c[1] - a, 3) for c in cs], 'e': [round(c[2] - a, 3) for c in cs]}

net = lambda s: re.sub(r'[^a-z0-9 ]', '', unicodedata.normalize('NFD', re.sub(r"[-'’·]", ' ', s.lower())).encode('ascii', 'ignore').decode()).split()

def comprova(joc, ids):
    index = json.loads((SORTIDA / joc / 'index.json').read_text()); mal = 0
    escolta = lambda i: formulari('/v1/speech-to-text', (SORTIDA / joc / f'{i}.mp3').read_bytes(), model_id='scribe_v2', language_code='ca', tag_audio_events='true')['text']
    with ThreadPoolExecutor(ALHORA) as p: sent = list(p.map(escolta, ids))
    for i, r in zip(ids, sent):
        x = index[i]; k = difflib.SequenceMatcher(None, ''.join(net(x['c'])), ''.join(net(re.sub(r'[\[(][^\])]*[\])]', '', r)))).ratio()
        ritme = len(x['c']) / max(0.1, x['e'][-1] - x['s'][0]); ull = k < 0.93 or (len(x['c']) > 14 and not 8 < ritme < 24); mal += ull
        print(f"{'!!' if ull else '  '} {joc:12} {i:18} {k:.2f} {x['d']:5.2f}s {ritme:4.1f} ll/s  {r}" + (f"   ← {x['c']}" if ull else ''))
    print(f'{joc}: {mal} per mirar de {len(ids)}')

if __name__ == '__main__':
    p = argparse.ArgumentParser(); p.add_argument('--joc', action='append'); p.add_argument('--escena', action='append'); p.add_argument('--refes', action='store_true'); p.add_argument('--prova', action='store_true'); p.add_argument('--comprova', action='store_true'); a = p.parse_args()
    jocs, escenes = a.joc or list(CFG['jocs']), a.escena or list(CFG['escenes'])
    if a.prova:
        n = [len(l[1] if len(l) > 1 else linia(l[0])[1]) for e in escenes for l in CFG['escenes'][e]]; print(f'{len(n)} línies, {sum(n)} caràcters per versió, {len(jocs)} versions'); sys.exit()
    for j in jocs:
        if a.comprova: comprova(j, [l[0] for e in escenes for l in CFG['escenes'][e]]); continue
        f = SORTIDA / j / 'index.json'; index = json.loads(f.read_text()) if f.exists() else {}
        with ThreadPoolExecutor(ALHORA) as p: preses = list(p.map(lambda e: grava(j, e, a.refes), escenes))
        for e, (o, fa) in zip(escenes, preses): talla(j, o, fa, index); print(f"{j}/{e}: {len(o['linies'])} línies, pèrdua {o['perdua']:.2f}")
        f.write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')))
