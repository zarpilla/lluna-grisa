// Falla si algun JSON de textos té una clau repetida dins del mateix objecte: JSON.parse es queda la darrera
// i l'altra línia no surt mai (1583). Ús: node eines/claus.mjs [fitxers...] (per defecte, src/gris/text/*.json).
import { readFileSync, readdirSync } from 'node:fs';

const fitxers = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync('src/gris/text').filter((f) => f.endsWith('.json')).map((f) => `src/gris/text/${f}`);
let errors = 0;
for (const f of fitxers) {
  const s = readFileSync(f, 'utf8'); let i = 0;
  const linia = (k) => s.slice(0, k).split('\n').length;
  const blanc = () => { while (/\s/.test(s[i])) i++; };
  const cadena = () => { const k = i; i++; while (s[i] !== '"') i += s[i] === '\\' ? 2 : 1; i++; return JSON.parse(s.slice(k, i)); };
  const valor = (cami) => {
    blanc();
    if (s[i] === '{') {
      i++; const vistes = new Map(); blanc();
      while (s[i] !== '}') {
        blanc(); const k = i, clau = cadena(); blanc(); i++;      // ':'
        if (vistes.has(clau)) { console.error(`${f}:${linia(k)}: clau repetida «${clau}» a ${cami || '(arrel)'} (abans a la línia ${vistes.get(clau)})`); errors++; }
        vistes.set(clau, linia(k)); valor(cami ? `${cami}.${clau}` : clau); blanc(); if (s[i] === ',') i++; blanc();
      }
      i++;
    } else if (s[i] === '[') { i++; blanc(); let n = 0; while (s[i] !== ']') { valor(`${cami}[${n++}]`); blanc(); if (s[i] === ',') i++; blanc(); } i++; }
    else if (s[i] === '"') cadena();
    else while (i < s.length && !/[\s,}\]]/.test(s[i])) i++;
  };
  JSON.parse(s); valor('');
}
if (errors) { console.error(`${errors} clau(s) repetida(es)`); process.exit(1); }
console.log(`claus: cap repetida (${fitxers.join(', ')})`);
