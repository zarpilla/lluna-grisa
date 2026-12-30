/**
 * Quin so fa cada acció quan la mà hi arriba (So.accio): per famílies, segons el que es toca. La clau és el nom de l'acció
 * (text/ca.json → accions), i val per a la vall i per a dins de la presa. El que l'element fa després (la trapa que cau, la
 * porta que s'obre del tot...) el posa cada `fes`.
 */
export type Familia = 'cap' | 'resta' | 'mira' | 'paper' | 'porta' | 'baldo' | 'trapa' | 'roda' | 'aixeta' | 'palanca' | 'boto' | 'agafa' | 'munta' | 'pica' | 'vidre' | 'escala';

const PER_FAMILIA: Record<Exclude<Familia, 'cap' | 'resta'>, string[]> = {
  mira: ['motor', 'agulla', 'plats', 'escola', 'gota', 'cadira', 'capsa', 'ganxo', 'bomba', 'caseta', 'vall', 'antena', 'planta', 'pissarra', 'marcaAula', 'retol', 'avall', 'marques', 'retolVell',
    'prPenjadors', 'prSopa', 'prVidre'],
  paper: ['botiga', 'tauler', 'llibreta', 'rebut'],
  porta: ['portaFora', 'armari', 'prPorta', 'prPuja'],
  baldo: ['portaDins', 'prBaldo', 'maleta'],
  trapa: ['trapa'],
  roda: ['comporta', 'rodaObre', 'rodaTanca', 'maneta', 'rodaAula', 'rodaAulaT', 'compPuja', 'compBaixa', 'desOmple', 'desTalla', 'portaPresa', 'prDesguas', 'prDesguasT', 'prEntradaT', 'prEntradaO', 'prFletxa', 'prDial'],
  aixeta: ['clauTanca', 'clauObre', 'aixetaObre', 'aixetaTanca', 'purgaTanca', 'purgaObre', 'bombaTreu'],
  palanca: ['palanca', 'desObre', 'prTanca', 'prObre', 'prFre', 'prCadena', 'haBombar'],
  boto: ['engega', 'ciLlum', 'prBomba', 'prBombaT', 'prPouA', 'prPouB', 'prPouAe', 'prPouBe', 'prAqua', 'prRadio', 'prRadioTreu'],
  agafa: ['treu', 'ganxoAgafa', 'gomaAula', 'pou', 'prMicro', 'cfMicro'],
  munta: ['munta', 'tapa'],
  pica: ['diposit', 'mesurador'],
  vidre: ['prVidreA', 'prVidreB', 'prVidreC'],
  escala: ['puja', 'baixa'],
};
const FAMILIA = new Map<string, Familia>(Object.entries(PER_FAMILIA).flatMap(([f, ns]) => ns.map((n) => [n, f as Familia])));

/** La família d'una acció pel seu nom ('resta', les que no són a cap llista: sonen com 'mira', però poden ser d'agafar coses); la campana, la bicicleta, l'eco i la finestra del barri ja fan el seu so. */
export const familia = (nom: string): Familia => FAMILIA.get(nom) ?? (nom.startsWith('bici') || nom === 'campana' || nom === 'baPica' || nom === 'eco' ? 'cap' : 'resta');
/** Quan arriba la mà a l'element des que es prem la tecla (Bruna.allarga: el gest dura 0,9 s i el braç és a dalt a la meitat). */
export const MA = 0.4;
