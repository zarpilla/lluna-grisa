# Lluna Grisa

*Un joc d'exploració en tercera persona al món de Vesper: l'Iri cau en una vall de la Lluna Grisa on no hi hauria d'haver ni aire ni aigua.
Fins al 2026-12-21 es deia Tèbia. El pla: [../_esbossos/lluna-grisa/pla-gris.md](../_esbossos/lluna-grisa/pla-gris.md); el guió,
[guio.md](../_esbossos/lluna-grisa/guio.md).*

El joc és a `index.html` (la vall i, amb `?presa`, dins de la presa). Més avall hi ha també les **proves tècniques** del primer pla, a
`proves.html` ([pla.md](../_esbossos/lluna-grisa/pla.md), a la Lluna Tèbia).

```bash
npm install
npm run mon          # cou el món de proves a public/mon (1,5 minuts; no és al git)
npm run dev          # http://localhost:5210/proves.html
npm run mesura -- demo "?webgl&demo"      # la demo d'1 km amb mesures (cal el dev en marxa)
```

Tecles: clic per mirar amb el ratolí, WASD per córrer, Maj per esprintar, C per caminar, Espai per saltar. Anant contra una paret
dreta, la Bruna s'hi enfila (W amunt, Espai fa una estirada) mentre li quedi resistència. `[` i `]` (o el control lliscant) canvien l'aire.

A l'adreça: `?demo` (la Bruna corre 1 km sola i l'aire passa d'humit a sec; al final surten les mesures), `?webgl` (força WebGL2),
`?herba=512` (menys herba; `0`, cap), `?g=3.4` (la gravetat).

## La prova de la Lluna Grisa (10 minuts, caixes grises)

Un gir del pla, més petit: [../_esbossos/lluna-grisa/pla-gris.md](../_esbossos/lluna-grisa/pla-gris.md). L'Iri, sola en una vall amb un poble buit, i la Vet per ràdio.
De moment, edificis de caixes i so provisional, tret de la cuina de la bomba i la plaça, que ja tenen l'acabat definitiu (vegeu més avall).

    npm run gris         # cou la vall a public/mon-gris (no és al git)
    npm run dev          # http://localhost:5210/
    node proves/gris.mjs bot|perdut [carpeta]    # la juga sola i en treu captures
    node proves/gris.mjs bot /tmp/gris treu      # només fins que el guió arriba a una fase (aquí, treure la vàlvula)

**Com es mou:** camina (1,5 m/s) i, amb **Maj**, corre (4,2). Amb **BloqMaj** corre sempre, i llavors Maj fa caminar. Ni salta ni s'enfila per les parets: al terrat de la casa de la bomba s'hi puja per
l'escala de mà (`src/gris/escala.ts`, **E** per pujar i per baixar), i les mans i els peus van als graons de debò (`aLEscala`, a `bruna.ts`).
La prova vella del món obert (`proves.html`) encara salta i s'enfila (`lliure`).

`?inici=poble|casa|cuina|tornada` comença més endavant, `?dbg` ensenya les mesures, `?bot` la juga a la pantalla. Al final surt quant ha durat cada tram.

- `src/gris/guio.ts`: què es pot tocar, les converses i el trencaclosques. `text/ca.json`: tot el que es diu.
- `src/gris/lloc.ts`: la vall amb caixes i les càmeres fixes de dins. `mides.ts`: on és cada cosa (també ho fa servir `eines/cou-gris.ts`).
- **Per resoldre:** la Llavor hi és a 1,6 vegades el model (uns 6,7 m; el cànon de Vesper en diu 3,4), perquè l'Iri hi càpiga; el límit
  de la vall encara és un cercle invisible de 560 m; i agafar coses és el braç posat per programa.

**Mesures (2026-12-19, 1600×900, 512² brins, quiet i sense límit de vsync on ho diu):**

| Gràfica | A fora, al començament | A la cuina acabada |
|---|---|---|
| RTX 3060, WebGL2 sense límit | 163 fps | 479 fps |
| Iris Xe, WebGL2 sense límit | 36 fps | 123 fps |
| Iris Xe, WebGPU (Chrome amb finestra, límit de 60) | 37 fps | 60 fps |
| RTX 3060, WebGPU (Chrome amb finestra i ANGLE sobre Vulkan, límit de 60) | — | 60 fps |

La partida sencera del bot (RTX 3060, WebGL2): 60 fps de mitjana i cap fotograma de més de 50 ms; 5:16 sense dubtar i 5:52 equivocant-se a posta (amb el caminar i l'escala de mà, 2026-12-20: 5:55 i 6:32, corrent els trossos llargs).

**Com camina:** barreja a poc a poc tres captures (`f_walk_neutral`, `f_walk_fast_01` i `f_walk_self-assured`), perquè no hi hagi dues
passes iguals; el cap mira una mica cap als costats i els dits van mig plegats (`mira` i `relaxa`, a `bruna.ts`). La d'abans,
`f_walk_neutral_01`, gairebé no movia els braços.

### La cuina de la bomba, amb l'acabat definitiu

    npm run cuina        # la cou a public/cuina (uns 20 minuts amb la RTX 3060); amb -- --render carpeta [--rapid] [--sec], render de control
    npm run iri          # l'Iri d'abans, la dels estils de dibuix (models/bruna.py)
    npm run dev          # http://localhost:5210/?inici=cuina

Amb `?dbg`, la tecla **G** la compara amb les caixes grises, i `[` i `]` hi canvien l'aire. (La G, a totes les parts, i la H, el casc de l'Iri, només
responen amb `?dbg` a l'adreça: són de proves.)

- **L'habitació** (`models/cuina.py`): tota per programa, sense cap textura de fora. Els materials són procedurals i es cuinen en un sol
  atles (color 4096, normals 2048, rugositat 1024). Les cares que la càmera fixa no veu mai no s'exporten.
- **La llum** (`src/gris/cuina.ts`): la indirecta es cuina amb Cycles *tal com es veu des de la càmera*, brillantors incloses, en dues versions
  (aire d'ara i sense aire), que el joc barreja. El sol directe és en temps real, amb un mapa d'ombres propi. **Si es mou la càmera de la
  cuina o el sol, s'ha de recuinar** (`CAM` a `cuina.py`).
- **L'Iri i el que es mou** (clau, aixeta, agulla, porta, cortina) reben la indirecta d'un mapa d'entorn fet de la mateixa cuina.
- Baixada: 4,6 MB la cuina i 3,8 l'Iri. A la gràfica, les textures sense comprimir en són uns 175 MB; amb més habitacions, caldrà KTX2.
- La física és encara la de les caixes. Dins la cuina, el món de fora no es dibuixa: els vidres són bruts i només s'hi veu claror.
- **Les mesures amb WebGPU només valen amb el Chrome de debò i amb finestra.** El Chromium de Playwright hi fa servir SwiftShader (un
  emulador) i perd el dispositiu als pocs segons, però el comptador continua dient 60 fps amb la pantalla en negre.

### El taller, al costat

    npm run taller       # el cou a public/taller (uns 15 minuts amb la RTX 3060); mateixes opcions que la cuina, i --obert (l'armari obert)

- `models/taller.py` fa servir els materials, les formes i el bake de `cuina.py`; al joc, `src/gris/taller.ts` penja de `cuina.ts`.
  La llum es cou amb la trapa i l'armari oberts. **Si es mou la seva càmera (`CAMERES.taller`), s'ha de recuinar.**
- Baixada: 5,2 MB. Va a 60 fps (límit de la pantalla) amb la RTX 3060 i amb la Iris Xe.
- **L'escala**: mentre hi és, l'Iri només puja, baixa o s'atura (`graons` a `main.ts`, mides a `GRAONS` de `lloc.ts`). `pasGraons`
  (`bruna.ts`) la mou per la línia de l'escala i posa cada peu al seu graó, amb els braços lliures i sense agafar-se a la barana (1829);
  aturada, acaba la passa. `alsGraons` fa la postura: el maluc puja tant com deixa la cama que aguanta, i baixar no és pujar a l'inrevés. No és
  captura de moviment: Rocketbox no en té cap d'escales, i no se n'ha trobat cap amb una llicència clara. A sota hi ha una rampa invisible, per si hi cau. La trapa també s'obre de dins.
- La cuina es va coure amb un error: els materials que només són a les peces que es mouen (la porta de fora) hi feien una mica de llum.
  Ja està arreglat a `cuina.py`: si es recou, la llum canviarà una mica.

### El tros de carrer

    npm run carrer       # el cou a public/carrer (uns 10 minuts amb la RTX 3060); amb -- --render carpeta [--rapid] [--nomes faca], renders de control
    npm run dev          # http://localhost:5210/?inici=casa   (o ?inici=poble, per arribar-hi caminant)

La plaça, la casa de la bomba per fora, la del forn (nova, perquè hi hagi un carreró), la dels plats i la cisterna. Les altres set
cases tenen el mateix acabat amb menys detall. La tecla **G** també ho compara amb les caixes.

- **La llum no depèn de la càmera** (aquí és lliure): `*_l.webp` desa quanta claror de cel (vermell) i quants rebots de sol (verd) arriben a
  cada punt, i `src/gris/carrer.ts` hi posa el color i la força segons l'aire que queda. El sol, en temps real. **Si es mou el sol o una
  casa, s'ha de recuinar.**
- Un atles per al que es toca (4096), un per al terra (4096) i un per a les cases del fons (2048), més un gra fi repetit per a les distàncies curtes.
- Les banderoles es mouen amb el vent i s'aturen quan marxa l'aire.
- Els obstacles nous (arbre, pal, tàpia, banc, dipòsit) també hi són, invisibles, amb les caixes grises.
- Ha canviat per a tota la vall: més calitja, sol una mica més càlid, exposició d'1,35 a 1,5, i el terra del poble del color de la plaça.
- **Baixada:** 14 MB (9,6 són el `carrer.glb`, sense comprimir).
- **Mesures (2026-12-19, 1600×900, amb un altre procés fent servir la màquina; cal repetir-les):** RTX 3060, entre 137 i 177 fps sense límit
  (WebGL2). Iris Xe davant la façana: 25 ms per fotograma amb l'acabat i 23 amb caixes en els millors casos (WebGL2), fins a 42 en els
  pitjors; 27 fps amb WebGPU. La partida sencera a la RTX: 58 fps de mitjana i 11 fotogrames de més de 50 ms (abans del carrer, cap).

### El gravat de les pistes

La tecla **Q** ensenya la vall uns segons en gravat: una sola tinta sobre paper, amb el que es pot tocar en vermell. Es veu també a dins de casa. Malles,
càmeres i lògica són les mateixes; només canvien els materials i un pas final (`fets`, a `src/gris/dibuix.ts`; la cuina i el taller, a
`src/gris/cuina-dibuix.ts`). Les ratlles van enganxades al món; a l'Iri, la segueixen a la pantalla. És l'únic estil dibuixat que queda: la
tinta i la prova de la finestra que es trencava (tecles V i T) es van treure el 2026-12-30, i la línia clara, l'aquarel·la i la risografia són
al commit 16ca74c.

- Els colors dibuixats (`*_d.webp`, 6 MB) tenen les mateixes UV que els realistes i es baixen en carregar la vall. Els cou cada script
  (`npm run carrer`, etc.); la cuina i el taller, a part i sobre el model que hi ha: `blender -b -P models/cuina.py -- --dibuix` (o `taller.py`).
- El terreny, l'herba i les altres cases es dibuixen sols a partir del material realista.
- Els materials es compilen en carregar (`prepara`), perquè la primera pista no faci una estrebada.

## Les quatre proves

| Prova | On | Com |
|---|---|---|
| 1. Terreny en streaming | `src/terreny.ts`, `src/tros-worker.ts`, `eines/cou-mon.ts` | 3×3 km en trossos de 128 m (Uint16, al centímetre). Un worker els baixa i en fa quatre LOD amb faldilles; un relleu de 6×6 km fa l'horitzó i s'amaga on ja hi ha trossos. La física (camps d'alçades de Rapier) només als 3×3 trossos del voltant |
| 2. La protagonista | `src/bruna.ts`, `models/` | Controlador cinemàtic de Rapier: córrer, saltar amb la gravetat de la Tèbia (3,4 m/s²), enfilar-se a qualsevol paret de més de 60° (terreny o roca) amb resistència, i passar per damunt de la vora. Model propi fet a Blender, amb captura de moviment (vegeu més avall) |
| 3. El cel i l'aire | `src/atmosfera.ts` | Un sol número (la densitat de l'aire, d'1 a 0) mou el cel, la boira, el sol, la llum de les ombres, els núvols, les estrelles, el vent, el color de l'herba i el nivell del llac. Ferrum al cel |
| 4. L'herba | `src/herba.ts` | 1.048.576 brins (1024²) en 100×100 m al voltant de la càmera, sense dades a la CPU: cada bri sap on és per la seva posició a la graella. Vent amb ratxes, s'asseca i s'encongeix quan l'aire marxa |

## Els models de les protagonistes

- **L'Iri realista** (`models/iri_real/`, el seu README): cos de MakeHuman, roba simulada com a tela, la caçadora i el vestit amb casc.
- **La Vet realista** (`models/vet/`, el seu README): el mateix sistema, amb la granota blava, dos monyos, les ulleres al cap i el
  cinturó amb eines. `?qui=vet` la posa al joc en lloc de l'Iri (a la vall i a `?presa`), per veure-la caminar pel terreny.
- **L'Iri d'abans** (`models/bruna.py`, `public/models/iri.glb`): la dels estils de dibuix (`?estil`) i de `?iri=vella`. Era el model
  de la Bruna, la protagonista del principi, vestit com l'Iri; el de la Bruna es va esborrar el 2026-12-22.

    npm run rocketbox    # un cop: baixa l'esquelet de referència i les animacions a models/cache/ (fora de git)
    npm run iri          # fa iri.glb (uns 3 minuts); amb `--render carpeta` [--pose=corre:8] fa renders de control

- **Esquelet i mocap de Rocketbox** (Microsoft, MIT; `public/models/LLICENCIA-rocketbox.md`): l'esquelet d'una dona adulta, sense els
  ossos de la cara, i les animacions (dreta, camina, corre, esprinta). Els fitxers d'animació tenen el repòs en T, i el model, en
  A: es passen os per os copiant-ne l'orientació a cada fotograma (com a la intro de Vesper), amb l'alçada de la pelvis i sense l'avanç.
- **Al joc:** les quatre animacions es barregen per velocitat amb una fase de passa compartida, perquè els peus no rellisquin. Les
  velocitats del joc s'han ajustat a les del mocap: caminar 1,5 m/s, córrer 4,2 i esprintar 6,5. A l'aire es queda en el moment de
  vol del cicle de córrer; a la paret, els braços i les cames es posen per programa (`apunta`: cada os cap a una direcció).

## Notes

- **WebGPU a Linux.** En portàtils amb dues gràfiques (aquest: Intel + NVIDIA, Wayland), WebGPU només presenta el canvas si pinta
  amb la mateixa gràfica amb què Chrome compon la finestra; si no, surt `Requested allocation size ... is smaller than the image
  requires` i la pantalla queda en negre. Amb el Chrome de sèrie la que compon és la Intel; amb ANGLE sobre Vulkan, la NVIDIA. Per
  això, a Linux el joc prova primer la integrada (`low-power`), després la potent, i si totes dues fallen torna a carregar amb WebGL2
  (al panell: «WebGL2 (WebGPU ha fallat)»). Els errors es vigilen des que arrenca fins al fotograma 120. `?gpu=alta` o `?gpu=baixa`
  en proven només una.
- **Per desenvolupar amb WebGPU a la NVIDIA:** `google-chrome-stable --use-angle=vulkan --enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan`
  (o, a `chrome://flags`, «Choose ANGLE graphics backend» → Vulkan i «Vulkan» activat). Llavors tot Chrome va a la NVIDIA: gasta
  més bateria, i val la pena fer-ho en un perfil apart (`--user-data-dir`).
- **Ombres:** en cascades (`CSMShadowNode`: fins a 10, 45 i 220 m), amb el biaix de cada cascada proporcional al seu texel. Amb una
  sola ombra de 140 m calia un biaix de 60 cm i la de la Bruna se separava dels peus. El biaix és mig texel de profunditat i un de normal
  (a prop, menys d'1 cm cada un), i el model baixa els 3 cm que el controlador de Rapier la deixa amunt: amb el sol baix, cada
  centímetre de més separa l'ombra uns dos centímetres de les botes. A sota dels peus, una ombra de contacte
  (`contacte()` a `src/tsl.ts`) enfosqueix el terreny i l'herba i s'esvaeix quan salta.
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
- **WebGPU (2026-12-17, escena quieta a l'inici, herba sencera):** Iris Xe amb el Chrome de sèrie, 37 fps (WebGL2, 35); RTX 3060 amb
  ANGLE sobre Vulkan, 144 fps sense límit de vsync (WebGL2, 140).
- **Enfilar-se:** la Bruna s'agafa a les parets de les meses, hi puja a 1,5 m/s durant 10 s, i quan s'esgota cau; si troba un replà, s'hi
  recupera i continua.
- **Per fer:** la demo d'1 km amb WebGPU, amb calma (les dues primeres passades han donat 55 i 136 fps), i WebGPU en un altre ordinador (Windows o Mac); textures de prop a la roca; animacions
  de mocap per enfilar-se, saltar, nedar i el patí (Rocketbox no en té), i una llum de retrat per a les converses (la cara a contrallum queda fosca). El pas per damunt
  de la vora encara no s'ha provat.

## El rendiment (index.html)

- **Les ombres, per torns** ([src/atmosfera.ts](src/atmosfera.ts)): la cascada de prop es pinta a cada fotograma, la del mig un de cada dos i la de lluny
  un de cada quatre (totes alhora si la càmera salta o gira de cop). Amb això i el terreny, que només calcula cada soroll on es veu
  ([src/terreny.ts](src/terreny.ts)), una Intel Iris Xe triga un 20% menys per fotograma amb la mateixa imatge.
- **La qualitat s'adapta** ([src/gris/quadre.ts](src/gris/quadre.ts)): si no s'arriba a 60 fps, primer se suavitzen les vores amb FXAA en lloc de
  quatre mostres per píxel, i després es pinta al 85, al 72 i al 60%. Puja a poc a poc quan torna a anar bé. Amb `?dbg` es veu a quin grau va.
  `?resfixa` l'atura i `?vores=mostres` o `?vores=fxaa` fixen les vores. L'FXAA no és el normal perquè trenca els cables i les cordes.
- **Materials simples de lluny:** provats a les cases i descartats, no s'hi guanyava res que es pogués mesurar.
- **Memòria:** una partida ocupa uns 2,5 GB a la gràfica, gairebé tot textures (les de 4096, 85 MB cada una; les del dibuix, `*_d`, a 2048 com a molt). Amb dues o tres alhora en una targeta de 6 GB s'omple, i alguns
  materials es queden amb la llum encallada (terreny negre o malva). No mesuris res amb més d'una partida oberta.

## El menú de pausa (Esc o P)

`src/gris/pausa.ts`: volum dels sons i de la música, sensibilitat del ratolí, pantalla completa (`opcions.ts`, es recorda) i els controls del lloc on
ets (`pausa.controls` a `text/ca.json`: a peu, la vall negada, bicicleta, barca, vol i sales). Mentre és obert, el joc s'atura del tot: per això el que
compta temps d'escena ha de fer servir `tempsJoc`, `despres` i `cancella` (`temps.ts`), no `performance.now` ni `setTimeout`. Amb `?bot` no hi és.

## Abans d'obrir el negre

`src/gris/escalfa.ts` ho pinta tot un cop darrere la portada (també el que és amagat) i espera la gràfica: si no, les textures i els materials es
carreguen al primer fotograma i el joc s'encalla d'1 a 3 segons (1635). Una part nova l'ha de cridar just abans del títol o del «Clica».

## Les pistes (tecla Q, a index.html)

Durant nou segons el món es veu en gravat. En vermell només hi ha el que es pot tocar ara (`caixa` de cada acció, a `src/gris/guio.ts`), un
cercle o una fletxa marquen on s'ha d'anar i l'Iri en diu una frase (`pistes`, a `src/gris/text/ca.json`). Què toca a cada moment ho decideix
`Guio.pista`: si s'afegeix un objectiu, cal afegir-hi la pista. Els shaders del gravat es compilen en carregar (`Dibuix.prepara`).
Amb la tecla V, el gravat continua com sempre: el vermell ve del color de les coses.

## La vall (npm run gris)

La forma és a `src/gris/vall.ts`: un riu que entra per l'oest, omple l'embassament i surt per un congost, darrere la presa (plànol a
`_esbossos/lluna-grisa/planol`, proposta A). `eines/cou-gris.ts` en fa el terreny i `aigua.bin`, que diu on hi ha embassament, on hi ha rierol i a
quina alçada és el fons: en surten la riba, la transparència de l'aigua, l'herba i la llera. `public/mon-gris` no és a git: **després de
canviar la vall, o en clonar el repo, cal `npm run gris`** (mig minut). L'embarcador és a `models/moll.py` (`npm run moll`).

## La bicicleta

A la porta de la casa de bombes (`src/gris/bici.ts`, model `models/bici.py`, `npm run bici`, 15 segons). E per pujar-hi i per baixar, Maj per córrer, Espai per al
timbre, i es queda on es deixa. Va amb la mateixa càpsula de quan va a peu (`Bruna.mouBici`); dos raigs, un per roda, en donen l'alçada i el
pendent, i `Bruna.animaBici` posa els peus als pedals i les mans al manillar. A pas normal fa 7 m/s, corrent 10,5, i a les baixades fins a 13; a
les pujades en perd. `?inici=bici` comença al costat, i `?bici` la posa allà on es comenci (amb `?inici=` que sigui).

Pujar-hi i baixar-ne (la bici i «La Puntual») és una sola animació per programa per a cada una, que es fa del dret per pujar i del revés per baixar
(`src/gris/munta.ts`, i `pasTram` a `bici.ts` i a `barca.ts`): primer l'Iri camina fins al lloc (`Bruna.vesI`), i després el cos i els turmells
passen per uns punts. A la bici, la cama passa per darrere de la caixa; a la barca, per sobre de la borda (de costat, o per la punta amb una passa
més), i des d'una teulada hi salta. En avarar-la, l'Iri queda dreta al costat, amb l'aigua fins a la cuixa, i hi puja. Per mirar-ho a poc a poc, des
de la consola: `__gris.bici.tram.dura = 20` just després de la E.

La boia de la part 3 té la barana oberta davant de l'escala (`models/boia.py`), i s'hi baixa per allà: si «La Puntual» és en una altra banda, la E
la porta tota sola fins al pas, arran de la boia (`ronda`, a `barca.ts`; el lloc, `barca.pas_`, a `negada.ts`), i llavors l'Iri en surt.

## El camí

Del poble a la presa, per la riba (430 m), amb un trencall a l'embarcador. El traçat és a `src/gris/cami.ts`: el forn (`npm run gris`) hi aplana el
terreny i en treu les roques, i `src/gris/cami-joc.ts` hi posa les roderes i l'herba curta i diu com s'hi corre (`VEL`): al camí, un 8% més a peu i un
15% més amb bicicleta; a l'herba alta, un 13% i un 32% menys. **Si es canvia el traçat, cal `npm run gris`.**

## Els racons

Quatre coses per trobar que no calen per avançar: un pou entre la nau i el poble, un cartell de la Kessel amb un banc i una barca a la vora del
camí, i un trampolí en una bassa seca. El codi és a `src/gris/racons.ts`, els llocs a `RACONS` (`src/gris/mides.ts`) i el model a
`models/racons.py` (`npm run racons`, un minut). El pou, la barca i el cartell diuen una altra cosa quan el llac ja ha baixat.

Dos més (1694), amb un model a part, `models/troballes.py`: la maleta de l'herba, davant del poble (`src/gris/maleta.ts`, `MALETA` a `mides.ts`), i el micròfon
de sota el termos, a la caseta de la pols de Cabal (`elMicro`, a `src/gris/cabal/main.ts`). El que hi diu la Vet depèn de la ràdio de la presa.

## Les veus

L'Iri i la Vet, amb ElevenLabs i les veus d'Aigua Verne (els mateixos personatges), des del pròleg fins que s'arriba al poble. La resta surt escrita,
com sempre, i `?veus=no` les treu totes.

- **Gravar:** `python3 eines/veus.py` (`--prova` diu què costaria; `--escena casc --refes`, una altra presa; `--comprova` transcriu cada línia i avisa de les que no
  s'assemblen al text). Què es grava i amb quin to, a `eines/veus.json`. El model és l'Eleven v4: el v3 barrejava accents entre frases. Cada conversa es grava sencera, perquè les rèpliques lliguin, i es talla. Si es canvia una
  frase d'aquest tros a `ca.json`, s'ha de tornar a gravar.
- **Al joc:** `src/gris/locucio.ts`. Els MP3 són nets; la ràdio de la Vet, els talls i el casc de l'Iri es fan en directe. La música i els sons baixen mentre parla algú
  (`opcions.ts`), i la boca de l'Iri segueix els temps de la gravació (`boca.ts`).
- A les tries, l'Iri diu la resposta que s'ha triat.

## La música

Sintetitzada, amb el tema d'Aigua Verne (el mateix món): `python3 eines/musica.py` fa `public/so/musica/*.ogg` (cal numpy i ffmpeg). Set ambients
(vall, poble, dins, presa, kessel, seguir —el barri de Cabal— i fora —Nimbus amb el vestit—), cadascun amb un fons que sona sempre fluix i un tema que entra de tant en tant i se'n va (`src/gris/musica.ts`). A sobre de qualsevol, la tensió
(`tensio`: una nota greu i un pols), i la música del pròleg, que torna al vol del final i creix (`forca`). Tot comparteix compàs.
`main.ts` (`triaMusica`) tria l'ambient per on és l'Iri i per la fase; a la presa, `presa/main.ts`. Tecla M, a totes les parts: l'apaga o l'encén (es recorda; el volum, al menú de pausa); `?sensemusica`.

## L'obertura

Sense `?inici=`, el joc comença dins del casc (`Guio.obertura`, `intro: 'visera'`): la càmera als ulls de l'Iri (`Bruna.ull`), la visera i els
números del vestit (`#visera`, `pintaVisera` a `src/gris/main.ts`). Després es treu el casc de cara: l'os `Casc` (fill de l'esquena, `models/iri_real/a6.py`)
porta la closca, el marc, les orelles, el llum i la visera, i `Bruna.casc` (0–1) l'aixeca amb les dues mans (`treuCasc`). El vestit es treu fora de càmera
i queda plegat al costat de la nau (`lloc.nau.vestit`). Amb `?inici=` o sense l'Iri realista, comença com abans.

## El raig i els avisos

El raig aboca aigua robada al mig de l'embassament. Normalment només és llum; quan descarrega (`raigForca` per sobre de 0,4, `src/gris/lloc.ts`)
s'hi veu caure l'aigua. Els avisos de la Kessel (`Guio.avis`) són sempre per al seu personal: ningú no ha de saber que l'Iri hi és. El llac no baixa
fins a l'acte 3, quan ella obri el desguàs; les frases dels racons amb el llac baix ja hi són, esperant.

## L'acte 2: l'antena de dalt de la presa

El guió és a `_esbossos/lluna-grisa/guio.md`. El rellotge de la història és l'aigua (`atm.nivell`, `NIVELL` a `src/gris/guio.ts`); l'aire ja no baixa.
Després del final de l'acte 1, el dipòsit perd i la Vet se sent poca estona: cal l'antena (`src/gris/antena.ts`, model `models/antena.py`,
`npm run antena`). `?inici=acte2` comença a la nau i `?inici=antena`, dalt de la presa. Les peces que es mouen es couen juntes (`Z.ajunta`): si es couen una darrere l'altra, el marge de cada una trepitja les altres.

## L'acte 2: l'escola

L'aula és plena d'aigua i la goma que cal és al voltant de la porta. El codi és a `src/gris/escola.ts`, i el model, a `models/escola.py`
(`npm run escola`, uns 6 minuts amb la RTX 3060; la cou a `public/escola`). La roda del costat buida l'aula en una pica amb dues comportes: cap al
carrer (es perd) o cap als horts dels nens. Triar malament no barra el pas. `?inici=goma` comença davant de l'escola i `?inici=aula`, a dins, ja
buida. L'antena i l'escola es poden fer en qualsevol ordre. La prova s'acaba quan el dipòsit és tapat i la Vet se sent bé.

La llum de l'aula es cou amb més mostres i multiplicada per 8 (`llums` a `Z.cou`), perquè a dins n'hi ha molt poca i en 8 bits feia gra; el joc
ho desfà amb `clar`. `models/carrer.py` hi té una tapa en lloc de l'escola perquè faci ombra: si es mou l'edifici, s'han de coure tots dos.

## La part 3, la vall negada (`?inici=negada`)

La part de l'Iri després del salt, sobre la vall de la part 1 amb el llac a 17,9 m (el guió:
[guio-vall-negada.md](../_esbossos/lluna-grisa/guio-vall-negada.md)). No és una escena a part: és `src/gris/negada.ts`, que `guio.ts` crea
quan la fase és `negada` i que hi posa les seves accions (les de la part 1 no es mostren). S'hi arriba amb el botó «Continua amb l'Iri» del
final de la cisterna (o amb `?inici=negada`); `negada-barca`, `negada-rem`, `negada-boia` i `negada-dins` comencen més endavant. Es desa
amb la partida de la vall (`p3`, a `desa.ts`). La tecla **L** encén el llum del casc.

- **El pròleg:** la nit a la teulada de l'escola (`guio.foscor`), el llum del casc, l'alba amb la llançadora de la Vet que passa (la ràdio
  diu «…sóc jo…») i la guarda que surt de la muntanya, beu a la boia i se'n va.
- **La corda (acte 1):** la barca és a l'altra banda de la plaça. Estirar des de la xemeneia només va bé si la corda passa pel ganxo de la
  canal; estirar-la tot recte la fa escapar. Tres estirades i «La Puntual» toca l'escola.
- **A rem (acte 2):** el focus de la caseta de la presa escombra el llac i l'enxampa si res no la tapa (un raig de física: les teulades fan
  ombra). La plaça, l'aula (per la claraboia, a peu dalt de la teulada) i la bicicleta, sota l'aigua; les marques i l'antena, a la presa.
- **La guarda (acte 3):** la Guarda 3 (el model de Vesper, `public/models/guarda.glb`) surt, beu a la boia uns 30 s i se'n va. Amb la vàlvula
  de la boia a mitges es purga i obre l'escotilla 12 s; s'hi entra quan la llanterna mira a l'altra banda. Tancada del tot, se'n va buida.
- **Cabal (acte 4):** la cambra de bombes, a part (a 420 m d'alçada, tancada), amb càmera fixa (`guio.camFixa`): la placa, la vàlvula de
  purga, la reixa i l'escotilla. Després, l'arribada, el precinte i la ràdio amb la Vet.
- **L'acabat:** les peces de la part 3 (la xemeneia, el ganxo, la boia, la marca, la porta de la muntanya, el focus, l'escotilla, la
  llançadora i la cambra de bombes) es fan amb formes i materials de three.js a `fesEscena`, sense coure (tasca 1412).

## La part 5, l'hangar (`?hangar`)

Els actes 1 i 2 en caixes grises, a `src/gris/hangar/main.ts`: les sales de la terminal (`terminal/sales.ts`) per a la Vet, i la cambra de bombes per dins
per a l'Iri (unes caixes a part, a x = 200). El joc canvia sol de l'una a l'altra. Buidar: el quadre de l'escotilla, la comporta del moll 3 i el comptador,
i la purga des de dins. La cursa: la Guarda 2 descarrega, l'Iri tapa la reixa amb la banderola (mantenir E) i la Vet corre fins a la comporta abans que
es tanqui la porta del canal (11 s; si no, la volta llarga). L'aigua de la cambra no puja mentre parlen. Després, la trobada: una escena sense res a fer
(l'escotilla s'obre, primer pla des de dins, sense música fins que l'Iri és a la passarel·la). I el paper: al quadre del moll, el motiu de la sortida
(tres respostes; la bona és el que va fer la 6 en sortir de Nimbus: prova de vol), i la guarda s'enlaira; si la Vet va parlar amb l'ombra d'existències a la part 4 (`desa.ts`,
`marcaOmbra`), és a baix i mira amunt. S'hi arriba amb el botó del final de la part 4; `?inici=` `cambra5`, `purga5`, `cursa5`, `trobada5` o `paper5`
(`&ombra`: com si hi hagués parlat) comença més endavant. Sense `?inici` es desa sola (`desa.ts`, `lluna-grisa-hangar`): si es recarrega a mitges
d'una escena, es torna just abans (la cursa, amb la porta oberta fins que la Vet arrenca). Al final, el botó «Continua: el vol» posa la zona `vol`.

Després de l'hangar, la zona desada és `vol` (la vall amb `volta.ts`, que desa el tros: `lluna-grisa-vol`, '' · `porta` · `raig`) i després
`epileg`; en obrir el joc sense `?inici`, `joc.ts` hi torna.

Les guardes de l'hangar miren l'escotilla cap al moll (la porta és el node `escotilla` de `guarda.glb`, que gira a la frontissa), i davant de cada una
hi ha una passarel·la amb escala (caixes de color `PASSARELLA` a `terminal/sales.ts`, vestides a `models/terminal.py`).

## La part 5, el vol (`?inici=negada-vol`)

El vol amb «La Puntual», en caixes grises: `src/gris/volta.ts`, sobre l'escena de la part 3 i la guarda de `vol.ts`. Congost, presa, boia (beure i
agafar la barca), plaça, teulada de l'escola i raig. `&tros=porta` comença amb la barca ja penjada i `&tros=raig`, amb la barca deixada. Al final, el botó
«Continua: Setze» porta a l'epíleg.

## La part 5, l'epíleg «Setze» (`?inici=epileg`)

Una escena sense res a fer, a `src/gris/epileg/main.ts`, a la Cantimplora de la part 2 (`cisterna/sales.ts`, amb el seu acabat): totes dues entren pel
túnel d'acoblament, la Kessel fa l'última broma (a negre), la Vet torna a posar el rodet, el Moll 7 a la ràdio, l'Iri penja la banderola a la cabina, de costella a costella per davant de dues finestres, i els
crèdits (`ui.credits` a `ca.json`; hi ha d'haver els autors CC-BY de la roba). El botó «La vall» porta al pla final, `?inici=negada-vol&tros=epileg`:
la barca a la teulada de l'escola, la corda de les banderoles i el raig, i «Fi».

- **El focus** (`escombraVol`, a `negada.ts`): 12 s per anar i tornar, 0,16 rad a cada costat, i no compta a menys de 110 m del poble. Està calculat perquè la
  vora del llac sigui sempre segura i anar recte costi una enxampada o dues (en una partida n'hi va haver tres). La primera només atura la guarda 3 s i la Vet
  avisa; des de la segona, la Kessel la fa tornar 40 m enrere cap a la boia (`ENRERE`, `volta.ts`): pel mig ja no surt a compte. Si se'n toca un número, cal tornar-ho a comprovar.

## La part 4, la terminal (`?terminal`)

La part de la Vet a Cabal (el guió: [guio-terminal.md](../_esbossos/lluna-grisa/guio-terminal.md)). Escena a part, com la
cisterna: `src/gris/terminal/sales.ts` (en fila al llarg de x: el taller, el passadís de serveis amb el lavabo, comptadors, el canal i l'hangar
de les guardes) i `src/gris/terminal/main.ts`. S'hi arriba amb el botó «Continua amb la Vet» del final de la part 3, o amb `?terminal`;
`?inici=` `cabal`, `serveis`, `escolta`, `signa` o `moll3` comença més endavant. Es desa sola (`lluna-grisa-terminal`).

- **El taller:** l'interfon revisa la 6 (el 41, prova de vol, «No hi ha fora de servei») i la grua se l'endú. La roda groga de la Draga.
- **La ràdio als racons:** al lavabo, la primera conversa amb l'Iri. Després, al lavabo i al canal, «Parlar amb l'Iri» li pregunta què ha sentit.
- **Escoltar:** les sirenes del passadís (cada moll, el seu to; l'Iri diu si l'ha sentida a sobre, darrere d'una paret o lluny), les
  comportes del canal (primer la sortida al comptador tancada; si no, el comptador ho nota) i el registre de precintes de comptadors.
- **La revisió:** amb les tres coses, el quadre de torns (dues preguntes del cap de torn), i la targeta i la pinça al taller. L'ombra
  d'existències, a comptadors, és opcional.
- **El moll 3:** la targeta obre l'hangar; picar a l'escotilla de la Guarda 3 acaba la part.
- `window.__terminal` serveix per jugar-la des de la consola. Amb un bot dura uns 3 minuts i mig.
- **L'acabat** (tasca 1413): `models/terminal.py`, com el de la cisterna (amb els seus materials, i una paret de Cabal més vella i humida),
  cou `public/terminal/` (`npm run terminal`, uns 7 minuts) en quatre atles: el taller, els serveis, el canal i l'hangar. Les caixes surten de
  `models/terminal.json` (`npx tsx models/caixes-terminal.mts`). G compara amb les caixes grises i `?gris` les deixa grises. Les guardes de
  l'hangar són `guarda.glb`, amb l'origen al mig (uns 6,7 × 6,1 × 5 m): `GUARDA_Y` les posa damunt del moll.

## La part 2, la cisterna (`?cisterna`)

La part de la Vet (el guió: [guio-cisterna.md](../_esbossos/lluna-grisa/guio-cisterna.md)). És una escena a part, com la presa:
`src/gris/cisterna/sales.ts` (les sales, tot a terra i en fila al llarg de x) i `src/gris/cisterna/main.ts` (els trencaclosques, les càmeres i
les preguntes d'interfon). S'hi arriba amb el botó «Continua amb la Vet» del final de la part 1, o amb `?cisterna`; `?inici=` `cabina`,
`maquines`, `manega`, `nimbus`, `vestidors`, `magatzem`, `comptadors6`, `hangar`, `revisio` o `baixar` comença més endavant. Es desa sola
(`lluna-grisa-cisterna`, a `desa.ts`).

- **La Cantimplora:** el filtre de la ràdio (tres peces; l'agulla diu quantes en són bones), el Moll 7, la ruta, la bomba (cal treure un rodet,
  no l'acoblament: ho diu la Vet si el treu) i la tornada. La trapa del túnel no s'obre fins que tot és fet.
- **El túnel d'acoblament** (2026-12-30, tasca 1879; abans, una mànega amb vàlvules i purgues): `src/gris/cisterna/tunel.ts`, de x 40 a 80, rodó, amb la mànega de l'aigua
  a la paret del fons i tres portes. A la unió (x 60) es gira la roda i es connecta la mànega; la Kessel diu que no surtin i, després, que hi vagi algú a signar el retard, i
  obre la porta. A la de Nimbus es tria el motiu (el curt). A dins, la porta es tanca i compta una visita, i la dels vestidors no s'obre mentre n'hi ha: se signa a la
  finestreta i, quan l'ombra es gira, s'obre i es tanca la porta sense passar-hi. `e.unio`, `e.crida`, `e.motiu`, `e.entrat` i `e.signat` diuen on és.
  `models/tunel.py` (el crida `cisterna.py`) en fa el model, amb les mateixes mides: el tub, a l'atles `manega`; el que es mou, a `peces.glb`, en repòs (portes tancades
  i mànega connectada). L'escletxa de la unió la tanca una manxa, i l'anell s'amaga mentre es cou el terra, que el travessa.
- **Nimbus:** la granota del cistell de les brutes i la caixa d'eines, la porta del passadís (interfon), l'adaptador del magatzem (tres cables:
  les potes de la vella, en l'ordre de la placa de la 6), el cap de torn (pregunta en entrar a comptadors i diu «disset» quan contesta una porta),
  el quadre de torns, la purga, i la revisió del control a l'hangar. Una resposta dolenta fa venir el
  supervisor: cal sortir de la sala o amagar-se a l'armari dels vestidors; si no, torna als vestidors. Res no es perd.
- **El comptador de la mànega** (2026-12-31), a comptadors: opcional, i cap pista no en parla. La Vet n'afluixa el cargol (`CARGOL`, `e.comptador`), l'agulla va més a poc a poc
  i, quan la Cantimplora marxa, li cobren quatre contenidors en lloc de setze. No en parla ningú més endavant.
- **Nimbus per dins** (2027-01-01, tasques 2132–2134): la primera sala és un moll de 10 × 16 m amb tres portes rodones, i només la nostra és ocupada.
  `src/gris/cisterna/moll.ts` té el que topa i el que es veu pels ulls de bou (la Cantimplora al final del túnel i els altres dos túnels, plegats); la càmera hi és
  lliure. `models/sales_nimbus.py` (el crida `cisterna.py`) fa la volta i les costelles de les cinc sales, el carret i els rotlles de mànega, i les canonades de
  comptadors. El passadís (`PAS`, a `moll.ts`) fa 3,7 × 2,75 m i la càmera va darrere de la Vet; quan ve el supervisor es gira, que se'l vegi venir. Per fora
  (`nimbus/formes.ts`, `MOLLS_BUITS`), els dos túnels plegats són al costat del nostre. Si canvien les mides, `npx tsx models/caixes-cisterna.mts` i
  tornar a coure, `-- --nomes nimbus` (uns 15 minuts).
- **Res de cartells que expliquin el joc** (2026-12-30, tasca 1880): què s'ha de contestar a cada interfon se sent abans, d'un altre (`escolta()` a `cisterna/main.ts`: l'altaveu
  dels vestidors, la porta del passadís i el cap de torn), i si la Vet s'equivoca, ho torna a sentir. A la porta de les visites, el mateix comptador (una figura i un número,
  `tunel.compta`) és a sobre de les dues portes. A les parets només queda el que és de l'objecte: noms de comptadors, etiquetes, números.
  A Cabal i a l'hangar, igual (tasca 1881): de quins molls és cada sirena, canonada i comporta ho diu la Vet quan les toca, i al barri no hi ha cap cartell de la Kessel.
- **El final:** escenes en una cabina amb una finestra pintada (`vistaFinal`), i la tria de baixar a buscar l'Iri o seguir el pla de vol.
- `window.__cisterna` (`e`, `toca`, `prova.va`, `pista`…) serveix per jugar-la des de la consola. La partida sencera amb un bot dura uns 10 minuts
  sense llegir res; jugada de debò, n'hauria de fer uns 70 (guió).
- **La cabina** (2026-12-30): a la proa, ovalada, amb finestres tot al voltant i la consola en ferradura. `models/proa.py` (el crida `cisterna.py`) en fa la
  closca, la consola, la ràdio, la pantalla de la ruta i les butaques, a l'atles `proa`; la llum de la consola es cou a part i en color (`proa_c.webp`,
  `extra` a `llum.json`), per això, amb els llums del sostre apagats, només il·lumina ella (`art.consola`). La part comença amb la llum encesa; l'interruptor taronja de la
  consola (acció `llum`, objecte `llum` a `main.ts`) l'apaga, i al cap de 4,5 s la Vet sempre la torna a encendre («No. Millor encesa.»). `src/gris/cisterna/proa.ts` té la
  mateixa planta i les mateixes mides (si es toca una, també l'altra), el que topa, el que es veu a fora, i els botons i les pantalletes que es mouen; on va
  cada un ho escriu `proa.py` a `public/cisterna/llumets.json`. El passadís, la bodega i la sala de la bomba són de `models/buc.py`, amb els mateixos materials:
  cada sala és una secció estirada, i la de la bomba s'acaba en un fons rodó amb la trapa del túnel. L'epíleg hi col·loca les escenes amb `marc(s)` i `davant(s, d, y)`.
- **La Cantimplora per fora** (40 × 18 m, la mida del cànon de Vesper): `models/cantimplora.py` (`npm run cantimplora`, un minut) la cou a `public/cantimplora/`, amb la
  planta i les finestres de `proa.py`; al joc la fa `feCantimplora` (`src/gris/cantimplora.ts`). Surt a fora de Nimbus, al pròleg i al pla final de l'epíleg
  (`src/gris/epileg/fora.ts`, 10 s; per veure'l sol, `?inici=epileg&tros=fora`). La lluna i el raig de la Draga, compartits, són a `src/gris/grisa.ts`.
- **La cabina de la llançadora 6** (1967), al final: `models/cabina6.py` la fa amb les mides de la nau per fora (`llancadora.py`), i la cou a part, a
  `public/cisterna/cabina6.*`; on van les pantalles, els llumets i la Vet ho escriu a `src/gris/cisterna/cabina6.json`. Si canvia la nau per fora, s'ha de refer.
- **L'acabat** (tasca 1411): `models/cisterna.py` fa servir `models/sales.py` (el de la presa) amb els seus materials i llums, i cou
  `public/cisterna/` (`npm run cisterna`; només uns atles, `-- --nomes proa,cantimplora`): la cabina, a part (a dalt), la Cantimplora (verd de vaixell i llum càlida), el túnel (lona i cèrcols) i Nimbus (panells nets i llum freda). Les caixes surten de `models/cisterna.json`, que fa `npx tsx models/caixes-cisterna.mts`
  sense navegador: s'ha de refer si canvien les caixes fixes de `cisterna/sales.ts`. Al joc el posa `AcabatSales` (`presa/acabat.ts`, amb la
  carpeta `cisterna`). La tecla **G** el compara amb les caixes grises, `?gris` les deixa grises, i amb els llums de la cabina apagats la llum cuita baixa.

## Els rètols dels models

Les lletres dels cartells i les parets no són als models: el joc les escriu en carregar-los (`src/gris/retols.ts`), amb els textos de `models` a
`text/ca.json`. **Canviar o traduir un rètol és només canviar el JSON**, sense Blender. Un text més llarg que el català s'encongeix per no sortir del cartell.

- Els scripts de Blender fan les lletres catalanes i les couen, per tenir-ne el color i la llum, i apunten on van (`models/retols/<script>.json`,
  `models/textos.py`). `npm run build` les treu del `.glb` (`npm run retols`) i ho deixa tot a `src/gris/retols/llocs.json`.
- **A l'art hi ha els mínims textos possibles** (1955): un de nou, només si sense ell no s'entén una cosa important o si diu una direcció; si no, un objecte que es
  miri amb la E. La llista dels que hi ha, i per què, és a `src/gris/retols/permesos.json`, i `npm run textos-art` (també a `npm run build`) falla si n'hi ha cap més.
- Treure una placa d'un model sense tornar-lo a coure: `eines/treu-placa.mjs`.
- Rètol nou o mogut: cal tornar a coure el model, com sempre. `blender -b -P models/<script>.py -- --retols` només torna a apuntar on van, sense coure.
- El que no surt de `text()` (números, matrícules) es queda al model. «KESSEL» a la paret de la presa està pintat a la textura.
- Si falta un caràcter: `CARACTERS` a `models/lletra.py` i `npm run lletra`.
- Al voltant de les lletres, la paret té cuita una ombra fluixa del text català. Amb un text diferent s'hi pot endevinar (es nota sobre fusta).

## Dins de la presa (`?presa`)

Les set sales de dins de la presa, a la mateixa pàgina que la vall però en una escena a part (`src/gris/joc.ts` tria quina es carrega; el pas d'una
a l'altra recarrega la pàgina, i `lluna-grisa-zona`, a `desa.ts`, recorda on és el jugador perquè un F5 hi torni; `presa.html` només hi redirigeix): `src/gris/presa/sales.ts` (les parets i les peces) i
`src/gris/presa/main.ts` (els trencaclosques, les càmeres i la gent). Amb `?presa` s'hi entra, i s'hi pot començar a qualsevol sala amb `?inici=` `resclosa`, `bombes`,
`gabia`, `tunel`, `comptadors`, `menjador`, `oficines` o `caseta`. La gent de la Kessel no es veu mai: són ombres (`ombra()`) i veus. Les ombres són homes
(làmines de `models/silueta.py` i `silueta_seu.py`), tret de la dona de Lessa de Cabal, que és un personatge.

S'hi arriba des de la vall: quan s'acaba l'acte 2, l'Iri obre el desguàs de dalt de la presa (`src/gris/desguas.ts`), el llac baixa a 2,15 m i la porta
de sota porta a la presa. `index.html?inici=desguas` comença dalt de la presa i `?inici=porta`, amb el llac ja buit. La comporta no s'obre fins
que el tub és ple: les dues agulles han de marcar igual. Si es canvia la porta o la seva escala a `models/presa.py`, s'han de canviar també els
cossos de `desguas.ts`.

### L'holograma de la Draga (tasca 1942)

    npm run draga && npm run comprimeix        # public/sales/draga.glb, uns segons

Quan encaixen els tres vidres de la taula de llum, la Draga s'aixeca del plànol i passa sola per tres vistes (proa, dalt i babord), cadascuna amb les
seves mides i la seva part de la conversa (`ensenyaDraga()`, a `presa/main.ts`). Després, cada pinça de la taula torna a una vista (A i D, les altres;
E, deixar-ho). `models/draga.py` parteix de la Draga de Vesper (`../vesper/models/blender/draga.py`, que no es toca) i n'exporta les cares i, a part,
les arestes; `src/gris/presa/holograma.ts` les pinta i hi posa les mides. Tots els textos surten de `ca.json` (`retols` i `models`) i els escriu el joc:
per traduir-los no s'ha de tornar a fer el model. Al model només hi ha pintada la marca, «KESSEL». Per veure'l sol: `proves/pagines/draga.html`.

### L'acabat de les sales

    npm run sales        # el cou a public/sales (uns 8 minuts amb la RTX 3060); amb -- --render carpeta [--rapid] [--nomes resclosa,bombes], vistes de control

`models/sales.py` llegeix les caixes fixes de `models/sales.json` (les mateixes que el joc; si canvien a `sales.ts`, s'ha de tornar a treure
`JSON.stringify(__presa.caixes.llista)` de `?presa`), els hi posa materials de debò i hi afegeix els llums de sostre. La llum dels llums es cou
(`_l`, no depèn de la càmera) i `src/gris/presa/acabat.ts` hi posa el color. Quatre atles: `baix` (resclosa, bombes, gàbia i túnel), `mig`
(comptadors i menjador), `dalt` (escales, oficines i caseta) i `pista`. La tecla **G** ho compara amb les caixes; `?gris`, sense l'acabat.
Hi ha també els objectes de cada sala (la bomba, els dipòsits, els abrics, la calaixera, la cuineta, la plataforma de la pista…), cuits amb les sales: les
caixes grises que fan aquests papers (colors a `MODEL` de `sales.py`) no es couen, i `acabat.ts` amaga les peces grises que els repetien.
La guarda de la pista (sala 4) no es cou: és el model de Vesper (`public/models/guarda.glb`, còpia de `vesper/models/guarda.glb`), que
`sales.ts` posa a sobre de la plataforma, sense les flames dels motors. És la Guarda 3 de la part 3, la que s'endú l'aigua del llac.

    npm run sales -- -- --peces    # les peces que es mouen: public/sales/peces.glb (+ peces.webp, peces_r.webp), un minut

Les peces que es mouen (les cinc portes, les rodes, les palanques, la fletxa, la gàbia, el dipòsit i la politja) són a `peces.glb`, cadascuna
amb el nom de la seva a `sales.ts`, en coordenades del món i en repòs. `acabat.ts` les penja de la peça grisa (que deixa de pintar-se) i es
mouen amb ella; tenen llum de debò: els quatre llums de sostre més pròxims a l'Iri. Dels tubs de les bombes, el gris queda en un visor curt,
que encara diu per on passa l'aigua.
