# Tèbia

*Un joc d'exploració en tercera persona a la Lluna Tèbia, al món de Vesper. El pla és a
[../_esbossos/tebia/pla.md](../_esbossos/tebia/pla.md).*

Ara mateix són les **proves tècniques** (fase 0 del pla): una sola escena de proves amb les quatre peces que han de funcionar abans de fer
contingut.

```bash
npm install
npm run mon          # cou el món de proves a public/mon (1,5 minuts; no és al git)
npm run dev          # http://localhost:5210
npm run mesura -- demo "?webgl&demo"      # la demo d'1 km amb mesures (cal el dev en marxa)
```

Tecles: clic per mirar amb el ratolí, WASD per córrer, Maj per esprintar, C per caminar, Espai per saltar. Anant contra una paret
dreta, la Bruna s'hi enfila (W amunt, Espai fa una estirada) mentre li quedi resistència. `[` i `]` (o el control lliscant) canvien l'aire.

A l'adreça: `?demo` (la Bruna corre 1 km sola i l'aire passa d'humit a sec; al final surten les mesures), `?webgl` (força WebGL2),
`?herba=512` (menys herba; `0`, cap), `?g=3.4` (la gravetat).

## Les quatre proves

| Prova | On | Com |
|---|---|---|
| 1. Terreny en streaming | `src/terreny.ts`, `src/tros-worker.ts`, `eines/cou-mon.ts` | 3×3 km en trossos de 128 m (Uint16, al centímetre). Un worker els baixa i en fa quatre LOD amb faldilles; un relleu de 6×6 km fa l'horitzó i s'amaga on ja hi ha trossos. La física (camps d'alçades de Rapier) només als 3×3 trossos del voltant |
| 2. La Bruna | `src/bruna.ts`, `models/bruna.py` | Controlador cinemàtic de Rapier: córrer, saltar amb la gravetat de la Tèbia (3,4 m/s²), enfilar-se a qualsevol paret de més de 60° (terreny o roca) amb resistència, i passar per damunt de la vora. Model propi fet a Blender, amb captura de moviment (vegeu més avall) |
| 3. El cel i l'aire | `src/atmosfera.ts` | Un sol número (la densitat de l'aire, d'1 a 0) mou el cel, la boira, el sol, la llum de les ombres, els núvols, les estrelles, el vent, el color de l'herba i el nivell del llac. Ferrum al cel |
| 4. L'herba | `src/herba.ts` | 1.048.576 brins (1024²) en 100×100 m al voltant de la càmera, sense dades a la CPU: cada bri sap on és per la seva posició a la graella. Vent amb ratxes, s'asseca i s'encongeix quan l'aire marxa |

## El model de la Bruna

`models/bruna.py` la fa sencera a Blender, sense obrir-lo, i exporta `public/models/bruna.glb` (1,62 m, 74 k cares, una malla
amb quatre materials: el color va als vèrtexs) i `bruna.json` (la velocitat de cada animació i on hi ha el peu esquerre davant).

    npm run rocketbox    # un cop: baixa l'esquelet de referència i les animacions a models/cache/ (fora de git)
    npm run model        # fa el glb (uns 3 minuts); amb -- --render carpeta [--pose=corre:8] fa renders de control

- **Esquelet i mocap de Rocketbox** (Microsoft, MIT; `public/models/LLICENCIA-rocketbox.md`): l'esquelet d'una dona adulta, sense els
  ossos de la cara, i quatre animacions (dreta, camina, corre, esprinta). Els fitxers d'animació tenen el repòs en T, i el model, en
  A: es passen os per os copiant-ne l'orientació a cada fotograma (com a la intro de Vesper), amb l'alçada de la pelvis i sense l'avanç.
- **La malla és pròpia.** Del cos de Rocketbox només se'n prenen les mides (les seccions de cada os, per ajustar la roba a l'esquelet)
  i els pesos de la pell. La roba (jaqueta curta, mocador, pantalons, botes, guants, bossa amb corretja), la cara (esculpida sobre
  les fites de l'esquelet: ulls, nas, boca), la mitja melena amb serrell i les ulleres d'aviador, d'aquí.
- **Al joc:** les quatre animacions es barregen per velocitat amb una fase de passa compartida, perquè els peus no rellisquin. Les
  velocitats del joc s'han ajustat a les del mocap: caminar 1,5 m/s, córrer 4,2 i esprintar 6,5. A l'aire es queda en el moment de
  vol del cicle de córrer; a la paret, els braços i les cames es posen per programa (`apunta`: cada os cap a una direcció).

## Notes

- **WebGPU a Linux.** En aquest portàtil (Intel + NVIDIA, Wayland), Chrome i el Chromium de Playwright no poden presentar el canvas de
  WebGPU amb finestra (`Requested allocation size ... is smaller than the image requires`). Sense finestra, amb `--use-angle=gl`, sí que pinta,
  però el bucle d'animació no avança. Les mesures, de moment, són amb el backend WebGL2 del mateix renderer (`?webgl`), que va bé
  amb les dues gràfiques. Cal provar WebGPU en un altre ordinador (Windows o Mac).
- Les proves de navegador: `proves/mesura.mjs` (`GPU=intel|nvidia` tria la gràfica; `FINESTRA=1` obre una finestra).
- Els colors dels shaders s'escriuen en sRGB amb `cs()` (`src/tsl.ts`), i els `smoothstep` decreixents amb `baixa()`: un
  `smoothstep` amb els límits girats no està definit a la GPU, i a WebGL fallava.

## Resultats (2026-12-16)

La demo `?demo`: la Bruna corre 1 km en línia recta a 8 m/s (més de pressa que esprintant, per forçar el streaming) i l'aire passa
d'humit a sec pel camí. Pantalla de 1600×900, backend WebGL2, en aquest portàtil.

| Gràfica | Herba | fps (mitjana) | ms p50 / p95 / p99 | Pitjor | Fotogrames > 50 ms |
|---|---|---|---|---|---|
| RTX 3060 Laptop | 1024² (1 M) | 52 | 16,7 / 30,5 / 35,7 | 49,9 ms | 0 |
| RTX 3060 Laptop | 512² (262 k) | **60** | 16,7 / 16,9 / 17,0 | 27,4 ms | 0 |
| Iris Xe (integrada) | 1024² (1 M) | 28 | 36,1 / 40,2 / 42,6 | 50,2 ms | 2 |
| Iris Xe (integrada) | 512² (262 k) | **35** | 28,5 / 33,1 / 35,1 | 44,5 ms | 0 |

- **Streaming:** 352 trossos carregats pel camí, cadascun llest en 11–16 ms de mitjana (22 ms el 95%), dins del worker; cap estrebada.
  La càrrega inicial (uns 220 trossos) triga 1,1 s en local.
- **Crides de dibuix:** unes 115 per fotograma; 7,4 M de triangles amb l'herba sencera (2,1 M sense).
- **L'herba és el que costa:** amb 262 k brins totes dues gràfiques compleixen el pressupost del pla (60 fps i més de 30). L'herba ha de tenir
  nivells de qualitat.
- **Enfilar-se:** la Bruna s'agafa a les parets de les meses, hi puja a 1,5 m/s durant 10 s, i quan s'esgota cau; si troba un replà, s'hi
  recupera i continua.
- **Per fer:** WebGPU en un altre ordinador; textures de prop a la roca; animacions
  de mocap per enfilar-se, saltar, nedar i el patí (Rocketbox no en té), i la cara de la Bruna de molt a prop. El pas per damunt
  de la vora encara no s'ha provat.
