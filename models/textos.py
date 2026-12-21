"""Els textos que queden cuits als models (rètols pintats, cartells): surten de src/gris/text/<llengua>.json, a «models».

    LLUNA_GRISA_LLENGUA=en blender -b -P models/sales.py      el model amb els rètols en una altra llengua
"""
import json, os

_F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'gris', 'text', os.environ.get('LLUNA_GRISA_LLENGUA', 'ca') + '.json')
MODELS = json.load(open(_F, encoding='utf-8'))['models']


def text(clau): return MODELS[clau]
