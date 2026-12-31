# La Vet realista

Genera `public/models/vet.glb` (6,5 MB), `vet.json` i les textures de `public/vet/`. Fa servir el mateix sistema que l'Iri realista
(`../iri_real/`): cos de MakeHuman (MPFB 2.0.18 de `~/.cache/tebia-tmp/mh/bl/`), l'esquelet i els moviments de Rocketbox. Es treballa a
`~/.cache/tebia-tmp/vet/`, que enllaça els paquets (`packs/`, `tex/`) de la carpeta de l'Iri. Al joc: `?qui=vet` (a la vall i a `?presa`).

Com és: pell clara (decidit el 2026-12-22; a la Cota 90 i a Aigua Verne era morena), la cara barrejada de tres proves (sobretot europea, amb un toc asiàtic i un d'africà), cabell negre amb la clenxa al mig i dos monyos de corda torçada, les ulleres de
treball posades al cap, la granota blava amb les mànigues arremangades fins sota el colze, el cinturó de cuir amb una
bosseta al darrere i la clau anglesa, i botes d'aigua fosques.

Ordre (`bash run.sh <script> …`):

1. `v1.py`: el cos, la granota (`elvs_male_coveralls_1`) i les botes (`punkduck_winter_boots`), la postura i l'esquelet.
2. `v3.py <prefix> <vistes>`: ho munta tot en postura i en fa vistes prèvies (`cos,tres,perfil,darrere,dalt,cintura`…). El fan servir v5 i v6.
3. `v5.py 2048`: pesos, malla de joc i l'atles de la roba cuinat (uns 5 min).
4. `v6.py`: els moviments (els de l'Iri), els ossos dels ulls i les parpelles, i el GLB.
5. `node models/vet/botes.mjs`: els baixos de la granota, dins de les botes.
6. `node models/vet/camal.mjs`: cus la falca de tela que falta per fora del camal dret (1716) i posa al dia `ulleres.json`.
7. `coll.py` i després `node models/vet/coll.mjs`: el coll i les espatlles de la granota original, en lloc dels que l'alleugeriment de
   v5 deixava trencats, i les butxaques del pit, noves (1854). També aprima la pell que hi queda a sota i treu triangles mal pintats.
8. `node models/vet/bossa.mjs`: treu la bossa d'eines del costat dret del cinturó, que hi topava el braç (2026-12-31).
9. `v7.py` i després `python3 v8.py`: la pell (amb el fons del cabell i les celles pintats) i els webp. `CLAR=<exponent>` aclareix la
   pell (per defecte .4; 1, el to de MakeHuman).
10. `python3 models/vet/relleu.py`, un sol cop després de v8: treu del relleu les taques negres i hi pinta la tela de les butxaques.

`cabell.py` fa el cabell, els monyos i les ulleres; `vista.py` fa vistes d'un `.blend` qualsevol. La textura de la granota, sense les
etiquetes de marca, és `granota.png` a la carpeta de treball (l'original és `overallstexture1.png`, amb dos rectangles pintats del blau de fons).

## Llicències

- **CC-BY, cal dir-ho als crèdits: Elvaerwyn** (la granota `elvs_male_coveralls_1`) **i punkduck** (CC BY 3.0, les botes
  `punkduck_winter_boots`), de la comunitat de MakeHuman.
- CC0: MakeHuman (cos, pell, ulls), les pestanyes i les celles de Mindfront, i ambientCG (Leather037).
- MIT: animacions de Microsoft Rocketbox.
