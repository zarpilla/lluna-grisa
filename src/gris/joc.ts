/**
 * L'entrada del joc (index.html): tria quina part es carrega, la vall (main.ts) o dins de la presa (presa/main.ts).
 * Cada part és una escena a part i el pas d'una a l'altra recarrega la pàgina; on és el jugador es desa (desa.ts, `zona`).
 *   ?presa, o un ?inici= de la presa (resclosa, bombes, gabia, tunel, comptadors, menjador, oficines, caseta)   dins de la presa
 *   ?cisterna, o un ?inici= de la cisterna (cabina, maquines, manega, nimbus, vestidors, magatzem, torna2, comptadors6, hangar, revisio, baixar)   la part 2, la de la Vet (cisterna/main.ts)
 *   ?terminal, o un ?inici= de la terminal (cabal, serveis, escolta, torna4, signa, canal4, moll3)   la part 4, la de la Vet (terminal/main.ts)
 *   ?hangar, o un ?inici= de l'hangar (cambra5, purga5, cursa5, trobada5)   la part 5, totes dues (hangar/main.ts)
 *   ?vestit, o ?vestit=nit        Nimbus per fora, el vol amb el vestit (nimbus/main.ts), com a prova: no desa res; amb &part, torna a la cisterna
 *   ?barri      el barri del personal de Cabal (barri/main.ts): seguir la dona de Lessa, que té la targeta. Com a prova, no desa res; &tros=got|ronda|doble|fosc|pati. Amb &part,
 *                                 en acabar passa a la tempesta de Cabal; a la partida, hi entra des de la terminal i es desa
 *   ?cabalfora, o =vent, o =tempesta   Cabal per fora, el camp de dipòsits (cabal/main.ts), com a prova: no desa res. Amb &part, en acabar cada
 *                                 travessa torna a la terminal (?inici=); a la partida, hi entra des de la terminal i es desa
 *   ?proleg, o =fora, =carlinga, =prop, =cau, =para, =boira   el pròleg (proleg/main.ts). Surt sol en començar una partida; ?senseproleg, directe a la vall
 *   sense ?inici, ?bot ni ?nou       on era la partida desada
 */
import { copia, zonaDesada } from './desa';
import { engegaEstadistiques } from './estadistiques';
import { posaTextos, posaTitolPart } from './part';
import { engegaPausa } from './pausa';
import { engegaPartides } from './partides';

const Q = new URLSearchParams(location.search), INICI = Q.get('inici');
const INICIS_PRESA = ['resclosa', 'bombes', 'gabia', 'tunel', 'comptadors', 'menjador', 'oficines', 'caseta'];
const INICIS_CISTERNA = ['cabina', 'maquines', 'manega', 'nimbus', 'vestidors', 'magatzem', 'torna2', 'comptadors6', 'hangar', 'revisio', 'baixar'];
const INICIS_TERMINAL = ['cabal', 'serveis', 'escolta', 'torna4', 'signa', 'canal4', 'moll3'];
const INICIS_HANGAR = ['cambra5', 'embus5', 'purga5', 'cursa5', 'bomba5', 'trobada5', 'paper5'];
const desada = !Q.has('bot') && !Q.has('nou') ? zonaDesada() : 'vall';
const vestit = Q.has('vestit') || !INICI && desada === 'nimbus', cabalfora = Q.has('cabalfora') || !INICI && desada === 'cabal', barri = Q.has('barri') || !INICI && desada === 'barri';
const epileg = INICI ? INICI === 'epileg' : desada === 'epileg';
const hangar = !epileg && (Q.has('hangar') || (INICI ? INICIS_HANGAR.includes(INICI) : desada === 'hangar'));
const terminal = !epileg && !hangar && (Q.has('terminal') || (INICI ? INICIS_TERMINAL.includes(INICI) : desada === 'terminal'));
const cisterna = !hangar && !terminal && (Q.has('cisterna') || (INICI ? INICIS_CISTERNA.includes(INICI) : desada === 'cisterna'));
const presa = !hangar && !cisterna && !terminal && (Q.has('presa') || (INICI ? INICIS_PRESA.includes(INICI) : desada === 'presa'));
posaTextos(); posaTitolPart(); engegaEstadistiques(!copia(), document.documentElement.dataset.part); engegaPartides(); engegaPausa();      // (les partides primer: amb la llista oberta, les tecles són seves)
/** (1644) Una partida nova comença pel pròleg. No surt amb cap paràmetre de prova, si es ve d'una altra part ni si en aquesta pestanya ja s'ha vist (i encara no s'ha desat res). */
const proleg = Q.has('proleg') || !INICI && !document.documentElement.dataset.part && !vestit && !barri && !cabalfora && !epileg && !hangar && !terminal && !cisterna && !presa && desada === 'vall' && (Q.has('nou') || !copia() && !vist())
  && !['bot', 'auto', 'vol', 'bici', 'casc', 'qui', 'dbg', 'gris', 'tros', 'senseproleg'].some((k) => Q.has(k));
function vist(): boolean { try { return sessionStorage.getItem('lluna-grisa-proleg') === 'fet'; } catch { return false; } }
document.documentElement.dataset.zona = proleg ? 'proleg' : vestit ? 'nimbus' : barri ? 'barri' : cabalfora ? 'cabal' : epileg ? 'cisterna' : hangar ? 'hangar' : terminal ? 'terminal' : cisterna ? 'cisterna' : presa ? 'presa' : 'vall';
await (proleg ? import('./proleg/main') : vestit ? import('./nimbus/main') : barri ? import('./barri/main') : cabalfora ? import('./cabal/main') : epileg ? import('./epileg/main') : hangar ? import('./hangar/main') : terminal ? import('./terminal/main') : cisterna ? import('./cisterna/main') : presa ? import('./presa/main') : import('./main'));
