/**
 * L'entrada del joc (index.html): tria quina part es carrega, la vall (main.ts) o dins de la presa (presa/main.ts).
 * Cada part és una escena a part i el pas d'una a l'altra recarrega la pàgina; on és el jugador es desa (desa.ts, `zona`).
 *   ?presa, o un ?inici= de la presa (resclosa, bombes, gabia, tunel, comptadors, menjador, oficines, caseta)   dins de la presa
 *   ?cisterna, o un ?inici= de la cisterna (cabina, maquines, manega, nimbus, vestidors, magatzem, comptadors6, hangar, revisio, baixar)   la part 2, la de la Vet (cisterna/main.ts)
 *   ?terminal, o un ?inici= de la terminal (cabal, serveis, escolta, signa, moll3)   la part 4, la de la Vet (terminal/main.ts)
 *   sense ?inici, ?bot ni ?nou       on era la partida desada
 */
import { zonaDesada } from './desa';

const Q = new URLSearchParams(location.search), INICI = Q.get('inici');
const INICIS_PRESA = ['resclosa', 'bombes', 'gabia', 'tunel', 'comptadors', 'menjador', 'oficines', 'caseta'];
const INICIS_CISTERNA = ['cabina', 'maquines', 'manega', 'nimbus', 'vestidors', 'magatzem', 'comptadors6', 'hangar', 'revisio', 'baixar'];
const INICIS_TERMINAL = ['cabal', 'serveis', 'escolta', 'signa', 'moll3'];
const desada = !Q.has('bot') && !Q.has('nou') ? zonaDesada() : 'vall';
const terminal = Q.has('terminal') || (INICI ? INICIS_TERMINAL.includes(INICI) : desada === 'terminal');
const cisterna = !terminal && (Q.has('cisterna') || (INICI ? INICIS_CISTERNA.includes(INICI) : desada === 'cisterna'));
const presa = !cisterna && !terminal && (Q.has('presa') || (INICI ? INICIS_PRESA.includes(INICI) : desada === 'presa'));
document.documentElement.dataset.zona = terminal ? 'terminal' : cisterna ? 'cisterna' : presa ? 'presa' : 'vall';
await (terminal ? import('./terminal/main') : cisterna ? import('./cisterna/main') : presa ? import('./presa/main') : import('./main'));
