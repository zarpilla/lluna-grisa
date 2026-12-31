/**
 * Quin so fa cada acció quan la mà hi arriba (So.accio) i quin gest hi fa (Bruna.triaGesto): per famílies, segons el que es toca. `mira`: s'ho mira, sense tocar-ho; `res`: ni això (parlar, cridar). La clau és el nom de l'acció
 * (text/ca.json → accions), i val per a la vall i per a dins de la presa. El que l'element fa després (la trapa que cau, la
 * porta que s'obre del tot...) el posa cada `fes`.
 */
export type Familia = 'cap' | 'res' | 'resta' | 'dial' | 'mira' | 'paper' | 'porta' | 'baldo' | 'trapa' | 'roda' | 'aixeta' | 'palanca' | 'boto' | 'agafa' | 'munta' | 'pica' | 'vidre' | 'escala';

const PER_FAMILIA: Record<Exclude<Familia, 'cap' | 'resta'>, string[]> = {
  mira: ['motor', 'rebut', 'agulla', 'plats', 'escola', 'gota', 'cadira', 'capsa', 'ganxo', 'bomba', 'caseta', 'vall', 'antena', 'planta', 'pissarra', 'marcaAula', 'retol', 'avall', 'marques', 'retolVell',
    'pintada', 'cabina', 'botiga', 'tauler', 'maletaMira', 'prPenjadors', 'prSopa', 'prVidre', 'prPreu', 'ciRuta', 'ciBodega', 'ciGranotes', 'ciPrestatge', 'ciEtiqueta4', 'ciEtiqueta6', 'ciPanell', 'ciQuadreMira', 'ciLlancadora', 'ciLa6',
    'te6', 'teRoda', 'teComporta', 'teRegistre', 'teOmbra', 'teGuarda', 'cfPila', 'cfGuix', 'cfEspera', 'cfGuarda', 'cfPont', 'cfComportaE', 'baGot', 'baPorta', 'nRetol', 'nPlaca', 'nPurga', 'nReixa', 'nClaraboia', 'haQuadre', 'haReixa', 'haBomba'],
  res: ['haVolta', 'teRadio', 'eco', 'pou', 'baParla'],
  paper: ['llibreta', 'ciFirma', 'ciQuadre', 'teQuadre'],
  porta: ['nEscotilla', 'portaFora', 'prPorta', 'prPuja'],
  baldo: ['portaDins', 'armari', 'prBaldo', 'maleta'],
  trapa: ['trapa'],
  roda: ['comporta', 'rodaObre', 'rodaTanca', 'maneta', 'rodaAula', 'rodaAulaT', 'compPuja', 'compBaixa', 'desOmple', 'desTalla', 'portaPresa', 'prDesguas', 'prDesguasT', 'prEntradaT', 'prEntradaO', 'prFletxa', 'compPujaH', 'compBaixaH', 'ciUnio', 'haPurga', 'haRoda', 'haProva', 'nValvula', 'cfComporta'],
  dial: ['prDial', 'ciComptador'],
  aixeta: ['clauTanca', 'clauObre', 'aixetaObre', 'aixetaTanca', 'purgaTanca', 'purgaObre', 'bombaTreu', 'ciFiltreA', 'ciFiltreB', 'ciFiltreC'],
  palanca: ['palanca', 'desObre', 'prTanca', 'prObre', 'prFre', 'prCadena', 'prPouA', 'prPouB', 'prPouAe', 'prPouBe', 'prAqua', 'haBombar'],
  boto: ['engega', 'ciLlum', 'prBomba', 'prBombaT', 'prRadio', 'prRadioTreu', 'ciMoll', 'ciTornada', 'ciInterfon', 'ciControl', 'teInterfon', 'teSirena', 'tePorta', 'cfSirenes'],
  agafa: ['treu', 'ganxoAgafa', 'gomaAula', 'prMicro', 'cfMicro', 'ciAcoblament', 'ciRodet', 'ciFiltre', 'ciBruta', 'ciCaixa', 'tePinca', 'cfMascareta'],
  munta: ['munta', 'tapa', 'ciAcoblamentP', 'ciRodetP', 'ciFiltreP', 'ciRacord', 'ciPosaValvula'],
  pica: ['diposit', 'mesurador'],
  vidre: ['prVidreA', 'prVidreB', 'prVidreC', 'prVistaA', 'prVistaB', 'prVistaC'],
  escala: ['puja', 'baixa'],
};
const FAMILIA = new Map<string, Familia>(Object.entries(PER_FAMILIA).flatMap(([f, ns]) => ns.map((n) => [n, f as Familia])));

/** La família d'una acció pel seu nom ('resta', les que no són a cap llista: sonen com 'mira', però poden ser d'agafar coses); la campana, la bicicleta, l'eco i la finestra del barri ja fan el seu so. */
export const familia = (nom: string): Familia => FAMILIA.get(nom) ?? (nom.startsWith('bici') || nom === 'campana' || nom === 'baPica' || nom === 'nEstira' || nom === 'nEntra' ? 'cap' : 'resta');
/** Quan arriba la mà a l'element des que es prem la tecla (Bruna.allarga: el gest dura 0,9 s i el braç és a dalt a la meitat). */
export const MA = 0.4;
