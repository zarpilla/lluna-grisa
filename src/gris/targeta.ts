/**
 * La targeta d'un acte, dins de la vall (2026-12-24): el lloc i qui hi juga («L'antena i l'escola · l'Iri»), sense números, com les de les parts
 * (part.ts) però sense recarregar. Només el títol: el negre el posa el guió (guio.negre), que ja hi és entre un acte i el següent. Espera que no
 * parli ningú, i mentre hi és, la resta de la UI s'amaga (index.html, body.targeta).
 */
import { despres } from './temps';
const espera = (s: number) => new Promise<void>((r) => despres(r, s * 1000));

export async function targeta(titol: string, sub: string, lliure: () => boolean = () => true, segons = 2.6): Promise<void> {
  while (!lliure()) await espera(0.1);
  let t = document.getElementById('targeta');
  if (!t) { t = document.createElement('div'); t.id = 'targeta'; document.body.append(t); }
  t.innerHTML = `<h1>${titol}</h1>${sub ? `<p>${sub}</p>` : ''}`;
  document.body.classList.add('targeta'); await espera(0.05); t.classList.add('hi');
  await espera(0.9 + segons); t.classList.remove('hi'); await espera(0.8);
  document.body.classList.remove('targeta');
}
