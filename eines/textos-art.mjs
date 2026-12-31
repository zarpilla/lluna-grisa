/**
 * Els textos que es poden veure escrits a l'art (parets, cartells, objectes): només els de src/gris/retols/permesos.json (1955). Falla si a `retols` o a `models` de
 * text/ca.json n'hi ha cap que no hi sigui, o si un text s'escriu directament al codi o als scripts de Blender.
 *
 * Abans d'afegir-ne un: només si sense ell no s'entén una cosa important, o si diu una direcció. Si no, un objecte que es miri amb la E i ho digui el personatge.
 * En cas de dubte, una captura i preguntar-ho a l'usuari.
 *
 *     node eines/textos-art.mjs
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ARREL = fileURLToPath(new URL('../', import.meta.url)), llegeix = (f) => readFileSync(ARREL + f, 'utf8'), T = JSON.parse(llegeix('src/gris/text/ca.json')); let mal = 0;
const claus = (o, cami) => Object.entries(o).filter(([k]) => k !== '_').flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? claus(v, `${cami}.${k}`) : [`${cami}.${k}`]));
const hi = new Set([...claus(T.retols, 'retols'), ...claus(T.models, 'models')]), { _, 'escrits als scripts de Blender, sense traduir': literals, ...grups } = JSON.parse(llegeix('src/gris/retols/permesos.json')), permes = new Set(Object.values(grups).flat());
for (const k of hi) if (!permes.has(k)) { console.error(`«${k}» és un text nou a l'art i no és a src/gris/retols/permesos.json (llegeix-ne la norma a eines/textos-art.mjs)`); mal++; }
for (const k of permes) if (!hi.has(k)) { console.error(`«${k}» és a permesos.json, però ja no existeix`); mal++; }

// un text amb dues lletres seguides escrit directament on es pinta (les fletxes, els números i les matrícules, sí)
const fitxers = (d, ext) => readdirSync(ARREL + d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? (f.name === '__pycache__' ? [] : fitxers(`${d}/${f.name}`, ext)) : f.name.endsWith(ext) ? [`${d}/${f.name}`] : []));
const mira = (L, re) => { for (const f of L) llegeix(f).split('\n').forEach((l, i) => { for (const m of l.matchAll(re)) if (/\p{L}{2}/u.test(m[2]) && !literals.includes(m[2])) { console.error(`${f}:${i + 1}: «${m[2]}» s'escriu a l'art sense passar per ca.json`); mal++; } }); };
mira(fitxers('src', '.ts'), /(?:\b(?:placa|rotul)\(\s*\w+\s*,\s*|\b(?:fillText|strokeText)\(\s*)(['"`])((?:(?!\1).)*)\1/g);
mira(fitxers('models', '.py'), /\b(?:lletra|lletres|retol|text)\(\s*(['"])((?:(?!\1).)*)\1\s*,/g);
if (mal) process.exit(1);
console.log(`textos a l'art: ${hi.size}, tots permesos`);
