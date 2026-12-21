/**
 * L'entrada del joc (index.html): tria quina part es carrega, la vall (main.ts) o dins de la presa (presa/main.ts).
 * Cada part és una escena a part i el pas d'una a l'altra recarrega la pàgina; on és el jugador es desa (desa.ts, `zona`).
 *   ?presa, o un ?inici= de la presa (resclosa, bombes, gabia, tunel, comptadors, menjador, oficines, caseta)   dins de la presa
 *   sense ?inici, ?bot ni ?nou       on era la partida desada
 */
import { zonaDesada } from './desa';

const Q = new URLSearchParams(location.search), INICI = Q.get('inici');
const INICIS_PRESA = ['resclosa', 'bombes', 'gabia', 'tunel', 'comptadors', 'menjador', 'oficines', 'caseta'];
const presa = Q.has('presa') || (INICI ? INICIS_PRESA.includes(INICI) : !Q.has('bot') && !Q.has('nou') && zonaDesada() === 'presa');
document.documentElement.dataset.zona = presa ? 'presa' : 'vall';
await (presa ? import('./presa/main') : import('./main'));
