// node wczytaj.mjs uk [ścieżka do pliku .xlsx]  – wczytuje kolumnę „Poprawka” do tekstów i słownika.
// Odebrany plik trafia do odebrane/ (poza repozytorium, bo Excel zapisuje w nim nazwę użytkownika), a do-sprawdzenia/ dostaje czysty, aktualny plik.
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { I18N, jezyki, teksty, czytajJson, zapiszJson } from './lib.mjs';
import { zrobArkusz } from './arkusze.mjs';

const [j, plik] = process.argv.slice(2);
if (!jezyki()[j] || j === 'pl' || j === 'en') { console.error(`Podaj język: ${Object.keys(jezyki()).slice(2).join(', ')}`); process.exit(1); }
const zrodlo = path.resolve(plik || path.join(I18N, 'do-sprawdzenia', `${j}.xlsx`));
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(zrodlo);

const T = czytajJson(`teksty/${j}.json`);
const S = czytajJson('slownik.json');
const aktualne = new Set(teksty().map(t => t.pl));
const uwagi = [], bledy = [];
let zmian = 0;
const tekst = c => (c.text == null ? '' : String(c.text)).trim();

for (const [nazwa, ustaw] of [
  ['Tłumaczenie', (pl, p) => { if (!aktualne.has(pl)) return false; if (T[pl] !== p) { T[pl] = p; zmian++; } return true; }],
  ['Słownik', (pl, p) => { const s = S.find(x => x.pl === pl); if (!s) return false; if (s[j] !== p) { s[j] = p; zmian++; } return true; }],
]) {
  const ws = wb.getWorksheet(nazwa);
  if (!ws) { bledy.push(`Brak arkusza „${nazwa}”`); continue; }
  let kol = null;
  ws.eachRow((r, n) => {
    if (!kol) {
      const m = {};
      r.eachCell((c, i) => { m[tekst(c)] = i; });
      if (m.Polski && m.Poprawka && m.Uwagi) kol = m;
      return;
    }
    const pl = tekst(r.getCell(kol.Polski)), p = tekst(r.getCell(kol.Poprawka)), u = tekst(r.getCell(kol.Uwagi));
    if (p && !ustaw(pl, p)) bledy.push(`${nazwa}, wiersz ${n}: polski tekst się zmienił, poprawka pominięta: ${p}`);
    if (u) uwagi.push(`${nazwa}, wiersz ${n} (${pl.slice(0, 50)}): ${u}`);
  });
  if (!kol) bledy.push(`${nazwa}: nie ma nagłówków kolumn`);
}

const kopia = path.join(I18N, 'odebrane', `${j}-${new Date().toISOString().replace(/[:.]/g, '-')}.xlsx`);
fs.mkdirSync(path.dirname(kopia), { recursive: true });
fs.copyFileSync(zrodlo, kopia);
zapiszJson(`teksty/${j}.json`, T);
zapiszJson('slownik.json', S);
await zrobArkusz(j, false);
console.log(`Wczytane poprawki: ${zmian}`);
if (uwagi.length) console.log(`Uwagi do przeczytania (${uwagi.length}):\n- ${uwagi.join('\n- ')}`);
if (bledy.length) { console.log(`Problemy (${bledy.length}):\n- ${bledy.join('\n- ')}`); process.exitCode = 1; }
console.log('Teraz uruchom: node buduj.mjs');
