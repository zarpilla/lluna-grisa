# L'Iri realista

Genera `public/models/iri-real.glb` i les textures de `public/iri/`. Es treballa a `~/.cache/tebia-tmp/mh/` (s'hi copien aquests fitxers), amb Blender 5.2.5 i MPFB 2.0.18 instal·lat només en aquella carpeta (`bl/`).

Ordre (`bash run.sh <script> …`):

1. `a1.py`: el cos, l'esquelet i la postura.
2. `a2.py jaqueta 1` i `a2.py vestit 1`: la roba, simulada com a tela (uns 10 min cada una).
3. `a5.py jaqueta 2048` i `a5.py vestit 2048`: peces, cabell i textures cuinades (4 i 7 min).
4. `a6.py`: els moviments i el GLB.
5. `a7.py` i després `python3 a8.py`: la pell (amb el fons del cabell i les celles pintats) i els webp.

`a3.py` munta les peces i en fa vistes prèvies; `cabell.py` i `peces.py` són els blens i tot el que va cosit. Cal haver baixat les animacions de Rocketbox a `models/cache/anim/`.

## Llicències

- **CC-BY, cal dir-ho als crèdits: Mindfront** (comunitat de MakeHuman): els pantalons `mindfront_male_trousers_1` i les botes `mindfront_shoes_biker_boots_female`.
- CC0: MakeHuman (cos, pell, ulls, pestanyes, celles) i ambientCG (Leather037, Fabric030).
- MIT: animacions de Microsoft Rocketbox.

Els paquets baixats (`packs/`, `tex/`) no són al git.
