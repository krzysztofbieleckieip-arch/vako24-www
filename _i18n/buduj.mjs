// node buduj.mjs            – buduje stronę według "opublikowany" w jezyki.json
// node buduj.mjs --podglad  – buduje kopię ze wszystkimi językami w _podglad/ i otwiera podgląd
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { exec } from 'node:child_process';
import { ROOT, DOMENA, STRONY, PRAWNE, jezyki, czytajJson, przetworz } from './lib.mjs';

const PODGLAD = process.argv.includes('--podglad');
const J = jezyki();
const NOWE = Object.keys(J).filter(k => k !== 'pl' && k !== 'en');
const WLACZONE = Object.keys(J).filter(k => PODGLAD || J[k].opublikowany === 'tak');
const CYRYLICA = ['uk', 'be', 'ru'];
const cyrNaLiscie = WLACZONE.some(j => CYRYLICA.includes(j));
const OUT = PODGLAD ? path.join(ROOT, '_podglad') : ROOT;

const czytaj = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const zapisz = (p, t) => {
  const f = path.join(OUT, p);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== t) fs.writeFileSync(f, t);
};
const adres = p => '/' + p.replace(/(^|\/)index\.html$/, '$1');
const adresW = (j, p) => adres(j === 'pl' ? p : `${j}/${p}`);

function lista(html, akt, adresy, opis) {
  const poz = WLACZONE.map(j => `<li><a href="${adresy(j)}" hreflang="${j}" lang="${j}" data-czytaj="${J[j].czytaj}"${j === akt ? ' aria-current="page"' : ''}>${J[j].nazwa}</a></li>`).join('');
  const nowa = `<details class="jezyki"><summary aria-label="${opis}: ${J[akt].nazwa}">${J[akt].nazwa}</summary><ul>${poz}</ul></details>`;
  const wzor = /<details class="jezyki">[\s\S]*?<\/details>|<span style="font-size: 13px; color: #8A97A8; white-space: nowrap">(?:(?!<\/span>).)*hreflang(?:(?!<\/span>).)*<\/span>/;
  if (!wzor.test(html)) throw new Error('Brak miejsca na listę języków');
  return html.replace(wzor, nowa);
}

// Koreańska czcionka: tylko znaki użyte na stronie, żeby plik był mały. Ładuje ją tylko /ko/.
async function czcionkaKo() {
  const { default: przytnij } = await import('subset-font');
  const zrodlo = fs.readFileSync(new URL('./node_modules/pretendard/dist/public/variable/PretendardVariable.ttf', import.meta.url));
  const znaki = [...new Set(Object.values(czytajJson('teksty/ko.json')).join('') + J.ko.nazwa + J.ko.czytaj)].filter(z => /\p{Script=Hangul}/u.test(z)).sort().join('');
  const f = path.join(OUT, 'fonts/pretendard-ko.woff2');
  const nowa = await przytnij(zrodlo, znaki, { targetFormat: 'woff2', variationAxes: { wght: { min: 400, max: 700 } } });
  fs.writeFileSync(f, nowa);
  console.log(`Czcionka koreańska: ${[...znaki].length} znaków, ${Math.round(nowa.length / 1024)} kB`);
}

function naglowek(html, { hreflang, cyr, ko }) {
  html = html.replace(/\n<link rel="stylesheet" href="\/(jezyki\/jezyki|fonts\/fonts-(?:cyr|ko))\.css">/g, '').replace(/\n<script src="\/jezyki\/jezyki\.js" defer><\/script>/g, '');
  html = html.replace(/<link rel="stylesheet" href="[^"]*fonts\/fonts\.css">/, m => m + (cyr ? '\n<link rel="stylesheet" href="/fonts/fonts-cyr.css">' : '')
    + (ko ? '\n<link rel="stylesheet" href="/fonts/fonts-ko.css">' : '')
    + '\n<link rel="stylesheet" href="/jezyki/jezyki.css">\n<script src="/jezyki/jezyki.js" defer></script>');
  if (hreflang) {
    const l = [...WLACZONE.map(j => [j, hreflang(j)]), ['x-default', hreflang('pl')]]
      .map(([j, u]) => `<link rel="alternate" hreflang="${j}" href="${DOMENA}${u}">`).join('\n');
    html = html.replace(/<link rel="alternate" hreflang=[^>]*>(\n<link rel="alternate" hreflang=[^>]*>)*/, l);
  }
  return html;
}

// Zrzuty ekranu: jeśli jest img/<język>/<nazwa>.jpg, strona go pokazuje. Jeśli nie ma, pokazuje polski z podpisem.
function zrzuty(html, j, podpis) {
  html = html.replace(/<span class="ekran-pl">[^<]*<\/span>/g, '');
  return html.replace(/(<img [^>]*src=")([^"]*?img\/)(?:[a-z]{2}\/)?([^"\/]+\.jpg)("[^>]*><\/div>)/g, (_, a, folder, nazwa, b) =>
    fs.existsSync(path.join(ROOT, 'img', j, nazwa)) ? a + folder + j + '/' + nazwa + b
      : a + folder + nazwa + b + '<span class="ekran-pl">' + podpis + '</span>');
}

function przetlumacz(plik, j) {
  const T = czytajJson(`teksty/${j}.json`);
  const t = pl => { if (!T[pl]) throw new Error(`Brak tłumaczenia (${j}): ${pl}`); return T[pl]; };
  let h = przetworz(czytaj(plik), t);
  h = h.replace('<html lang="pl">', `<html lang="${j}">`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${DOMENA}${adresW(j, plik)}`)
    .replace(/(src|href)="(img|fonts)\//g, '$1="/$2/')
    .replace(/href="\/(#[^"]*)?"/g, `href="/${j}/$1"`)
  // Dokumenty prawne: wersja angielska z dopiskiem.
  for (const [pl, en] of PRAWNE.slice(0, 3))
    h = h.replace(new RegExp(`<a href="/?${adres(pl).slice(1).replace(/\./g, '\\.')}"([^>]*)>([^<]*)</a>`, 'g'),
      (_, a, n) => `<a href="${adres(en)}" hreflang="en"${a}>${n} ${t('(po angielsku)')}</a>`);
  // Informacja, że aplikacja jest po polsku (tak samo jak na stronie angielskiej).
  if (plik === 'index.html') {
    const info = t('Aplikacja jest na razie dostępna po polsku.');
    const przed = h;
    h = h.replace(/(<div style="display: flex; flex-wrap: wrap; gap: 14px"><a href="#funkcje".*?<\/div>)/, `$1<p style="margin: -8px 0 0; font-size: 14px; line-height: 1.45; color: #5B6676">${info}</p>`);
    const h2 = h.replace(/(<a href="mailto:[^"]*subject[^>]*>[^<]*<\/a>)/, `<div style="flex: 0 1 auto; display: flex; flex-direction: column; align-items: flex-start; gap: 10px">$1<p style="margin: 0; max-width: 280px; font-size: 14px; line-height: 1.45; color: #3A2410">${info}</p></div>`);
    if (h === przed || h2 === h) throw new Error('Nie znaleziono miejsca na informację o języku aplikacji');
    h = h2;
  }
  h = zrzuty(h, j, t('Ekrany z polskiej wersji aplikacji'));
  if (CYRYLICA.includes(j)) h = h.replace(/'Space Grotesk',/g, "'Space Grotesk','Vako24 Naglowki Cyr',");
  if (j === 'ko') h = h.replace(/'Space Grotesk',/g, "'Space Grotesk','Vako24 Ko',").replace(/font-family:Inter,/g, "font-family:Inter,'Vako24 Ko',");
  h = naglowek(h, { hreflang: k => adresW(k, plik), cyr: j !== 'ko' || cyrNaLiscie, ko: j === 'ko' });
  return lista(h, j, k => adresW(k, plik), t('Wybór języka'));
}

if (PODGLAD) {
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const f of fs.readdirSync(ROOT)) if (!/^[._]/.test(f) && !NOWE.includes(f)) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
}

const OPIS = { pl: 'Wybór języka', en: 'Choose language' };
for (const j of ['pl', 'en']) {
  for (const [p] of STRONY) {
    const f = j === 'pl' ? p : `en/${p}`;
    const html = j === 'en' ? zrzuty(czytaj(f), j, 'Screens from the Polish version of the app') : czytaj(f);
    zapisz(f, lista(naglowek(html, { hreflang: k => adresW(k, p), cyr: cyrNaLiscie }), j, k => adresW(k, p), OPIS[j]));
  }
  for (const para of PRAWNE) {
    const f = para[j === 'pl' ? 0 : 1];
    const cel = para[0] === 'usuwanie-danych.html' ? PRAWNE[2] : para;
    // Dokumenty są tylko po polsku i angielsku; pozostałe języki prowadzą do swojej strony głównej.
    zapisz(f, lista(naglowek(czytaj(f), { cyr: cyrNaLiscie }), j, k => k === 'pl' ? adres(cel[0]) : k === 'en' ? adres(cel[1]) : `/${k}/`, OPIS[j]));
  }
}
for (const j of NOWE) {
  if (WLACZONE.includes(j)) for (const [p] of STRONY) zapisz(`${j}/${p}`, przetlumacz(p, j));
  else fs.rmSync(path.join(OUT, j), { recursive: true, force: true });
}

if (WLACZONE.includes('ko')) await czcionkaKo();

const mapa = WLACZONE.flatMap(j => [
  ...STRONY.filter(([p]) => p !== '404.html').map(([p]) => adresW(j, p)),
  ...(j === 'pl' ? PRAWNE.slice(0, 3).map(p => adres(p[0])) : j === 'en' ? PRAWNE.slice(0, 3).map(p => adres(p[1])) : []),
]);
zapisz('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${mapa.map(u => `<url><loc>${DOMENA}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Gotowe: ${WLACZONE.map(j => J[j].nazwa).join(', ')}`);

if (PODGLAD && !process.argv.includes('--bez-serwera')) {
  const TYP = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', xml: 'application/xml' };
  http.createServer((q, r) => {
    let f = path.join(OUT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(OUT)) { r.writeHead(403); return r.end(); }
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
    const jest = fs.existsSync(f);
    if (!jest) f = path.join(OUT, '404.html');
    r.writeHead(jest ? 200 : 404, { 'content-type': TYP[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' });
    r.end(fs.readFileSync(f));
  }).listen(8024, '127.0.0.1', () => {
    console.log('Podgląd: http://localhost:8024/uk/   (zamknij to okno, żeby zakończyć)');
    if (process.platform === 'win32' && !process.argv.includes('--bez-okna')) exec('start http://localhost:8024/uk/');
  });
}
