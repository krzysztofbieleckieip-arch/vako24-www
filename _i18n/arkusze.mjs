// node arkusze.mjs [uk de be ru ko]  – tworzy pliki do sprawdzenia: do-sprawdzenia/<język>.xlsx
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { I18N, jezyki, teksty, czytajJson } from './lib.mjs';

const KOLUMNY = ['Numer', 'Gdzie na stronie', 'Polski', 'Tłumaczenie', 'Poprawka', 'Uwagi'];
const SZER = [8, 26, 48, 48, 48, 30];
const INSTR = {
  pl: ['JAK SPRAWDZAĆ', 'Wpisuj tylko w żółte kolumny „Poprawka” i „Uwagi”.', 'Dobre tłumaczenie? Zostaw puste.', 'W „Poprawka” wpisz cały poprawiony tekst.', 'Nie tłumacz nazw: Vako24, UDT, F-gaz, CRO.', 'Na dole jest drugi arkusz: Słownik. Nie wpisuj imion ani nazwisk.'],
  uk: ['ЯК ПЕРЕВІРЯТИ', 'Пишіть лише в жовтих колонках «Poprawka» (виправлення) та «Uwagi» (примітки).', 'Переклад добрий? Залиште порожнім.', 'У «Poprawka» впишіть увесь виправлений текст.', 'Не перекладайте назви: Vako24, UDT, F-gaz, CRO.', 'Унизу є другий аркуш: Słownik (словник). Не вписуйте імен і прізвищ.'],
  de: ['SO WIRD GEPRÜFT', 'Bitte nur in die gelben Spalten „Poprawka“ (Korrektur) und „Uwagi“ (Anmerkungen) schreiben.', 'Übersetzung gut? Feld leer lassen.', 'In „Poprawka“ den ganzen korrigierten Text eintragen.', 'Namen nicht übersetzen: Vako24, UDT, F-gaz, CRO.', 'Unten gibt es ein zweites Blatt: Słownik (Glossar). Bitte keine Personennamen eintragen.'],
  be: ['ЯК ПРАВЯРАЦЬ', 'Пішыце толькі ў жоўтых калонках «Poprawka» (выпраўленне) і «Uwagi» (заўвагі).', 'Пераклад добры? Пакіньце пустым.', 'У «Poprawka» упішыце ўвесь выпраўлены тэкст.', 'Не перакладайце назвы: Vako24, UDT, F-gaz, CRO.', 'Унізе ёсць другі аркуш: Słownik (слоўнік). Не ўпісвайце імёнаў і прозвішчаў.'],
  ru: ['КАК ПРОВЕРЯТЬ', 'Пишите только в жёлтых колонках «Poprawka» (исправление) и «Uwagi» (примечания).', 'Перевод хороший? Оставьте пустым.', 'В «Poprawka» впишите весь исправленный текст.', 'Не переводите названия: Vako24, UDT, F-gaz, CRO.', 'Внизу есть второй лист: Słownik (словарь). Не вписывайте имён и фамилий.'],
  ko: ['검토 방법', '노란색 열 „Poprawka”(수정)와 „Uwagi”(메모)에만 입력하세요.', '번역이 좋으면 비워 두세요.', '„Poprawka”에는 수정한 문장 전체를 입력하세요.', '다음 이름은 번역하지 마세요: Vako24, UDT, F-gaz, CRO.', '아래에 두 번째 시트 Słownik(용어집)이 있습니다. 사람 이름은 입력하지 마세요.'],
};
// Znaki koreańskie są dwa razy szersze.
const dlugosc = t => String(t).replace(/\p{Script=Hangul}/gu, 'xx').length;
const ramka = { style: 'thin', color: { argb: 'FFD5DCE5' } };
const kolor = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

async function arkusz(wb, nazwa, jez, wiersze, stare) {
  const ws = wb.addWorksheet(nazwa, { views: [{ state: 'frozen', ySplit: 2, topLeftCell: 'A3', activeCell: 'E3' }], pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '2:2' } });
  SZER.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (const [zakres, j] of [['A1:C1', 'pl'], ['D1:F1', jez]]) {
    ws.mergeCells(zakres);
    const c = ws.getCell(zakres.split(':')[0]);
    c.value = { richText: [{ font: { bold: true, size: 11 }, text: INSTR[j][0] + '\n' }, { font: { size: 11 }, text: INSTR[j].slice(1).map(x => '• ' + x).join('\n') }] };
    c.alignment = { wrapText: true, vertical: 'top' };
    c.fill = kolor('FFEEF4FB');
  }
  ws.getRow(1).height = 112;
  ws.getRow(2).values = KOLUMNY;
  ws.getRow(2).height = 24;
  ws.getRow(2).eachCell(c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = kolor('FF0F1B2D'); c.alignment = { vertical: 'middle' }; });
  for (const w of wiersze) {
    const r = ws.addRow([...w, ...(stare.get(w[2]) || [null, null])]);
    stare.delete(w[2]);
    const linie = Math.max(...w.map((t, i) => Math.ceil(dlugosc(t) * 1.15 / SZER[i])));
    r.height = Math.max(20, linie * 15 + 5);
    for (let i = 1; i <= 6; i++) {
      const c = r.getCell(i);
      c.alignment = { wrapText: true, vertical: 'top' };
      c.border = { top: ramka, bottom: ramka, left: ramka, right: ramka };
      if (i > 1) c.numFmt = '@';
      if (i > 4) { c.fill = kolor('FFFFF9DB'); c.protection = { locked: false }; }
      if (i < 3) c.font = { color: { argb: 'FF5B6676' } };
    }
  }
  // Blokada bez hasła: chroni przed przypadkową zmianą, zdejmuje się ją w menu Recenzja.
  await ws.protect('', { formatColumns: true, formatRows: true, selectLockedCells: true, selectUnlockedCells: true, spinCount: 1000 });
}

// Wpisane już „Poprawka” i „Uwagi” z istniejącego pliku: { arkusz: Map(polski → [poprawka, uwagi]) }.
async function wpisane(p) {
  const w = { 'Tłumaczenie': new Map(), 'Słownik': new Map() };
  if (!fs.existsSync(p)) return w;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(p);
  for (const nazwa in w) wb.getWorksheet(nazwa)?.eachRow((r, n) => {
    const [pl, popr, uw] = [3, 5, 6].map(i => String(r.getCell(i).text ?? '').trim());
    if (n > 2 && (popr || uw)) w[nazwa].set(pl, [popr || null, uw || null]);
  });
  return w;
}

// Zachowuje wpisane poprawki, chyba że zachowaj = false (po ich wczytaniu).
export async function zrobArkusz(j, zachowaj = true) {
  const T = czytajJson(`teksty/${j}.json`);
  const wb = new ExcelJS.Workbook();
  wb.creator = wb.lastModifiedBy = 'Vako24';
  const p = path.join(I18N, 'do-sprawdzenia', `${j}.xlsx`);
  const stare = zachowaj ? await wpisane(p) : { 'Tłumaczenie': new Map(), 'Słownik': new Map() };
  await arkusz(wb, 'Tłumaczenie', j, teksty().map(t => [t.nr, t.gdzie, t.pl, T[t.pl]]), stare['Tłumaczenie']);
  await arkusz(wb, 'Słownik', j, czytajJson('slownik.json').map((s, i) => [i + 1, s.kategoria, s.pl, s[j]]), stare['Słownik']);
  const zgubione = Object.values(stare).flatMap(m => [...m.keys()]);
  if (zgubione.length) throw new Error(`${j}: są poprawki do tekstów, których już nie ma na stronie. Najpierw: node wczytaj.mjs ${j}. Teksty: ${zgubione.join(' | ')}`);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  await wb.xlsx.writeFile(p);
  return p;
}

if (process.argv[1]?.endsWith('arkusze.mjs')) {
  const wyb = process.argv.slice(2);
  for (const j of wyb.length ? wyb : Object.keys(jezyki()).filter(k => k !== 'pl' && k !== 'en')) console.log(await zrobArkusz(j));
}
