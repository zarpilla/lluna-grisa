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

## Els moviments (`a6.py`)

Rocketbox desa la inclinació i el balanceig dels malucs a l'objecte, no als ossos: si no s'hi compta, camina 13° inclinada endavant. I els peus de
MakeHuman miren 11° més endins que els de Rocketbox: `OBRE` els obre, per a cada moviment, des del maluc i al turmell.
La trena té sis ossos propis (`Trena1`…`Trena6`, els posa `a6.py`) i la mou el joc, amb física: `src/trena.ts`.

Per afegir un clip sense refer el personatge (que després se li han cosit coses): es posa a `ANIMS` i a `OBRE`, aquí i a `../vet/v6.py`; amb
`NOMES=dreta6,dreta7 bash run.sh a6.py` surt només el clip, a `models/cache/`, i `node models/empelta.mjs iri-real vet` l'empelta als dos GLB.
Quines maneres d'estar quieta fa cadascuna, i cada quant: `QUIETES`, a `src/bruna.ts`.
