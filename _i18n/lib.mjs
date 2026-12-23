// Wspólne funkcje: ustawienia, wyciąganie polskich tekstów z HTML i podstawianie tłumaczeń.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const I18N = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.dirname(I18N);
export const DOMENA = 'https://vako24.com';

export const czytajJson = p => JSON.parse(fs.readFileSync(path.join(I18N, p), 'utf8'));
export const zapiszJson = (p, d) => {
  fs.mkdirSync(path.dirname(path.join(I18N, p)), { recursive: true });
  fs.writeFileSync(path.join(I18N, p), JSON.stringify(d, null, 2) + '\n');
};

export const jezyki = () => czytajJson('jezyki.json');

// Strony tłumaczone na nowe języki.
export const STRONY = [
  ['index.html', 'Strona główna'],
  ['jaki-system.html', 'Jaki system'],
  ['kalendarz.html', 'Kalendarz'],
  ['kartoteka.html', 'Kartoteka'],
  ['karta-urzadzenia.html', 'Karta urządzenia'],
  ['skaner.html', 'Skaner'],
  ['protokoly.html', 'Protokoły'],
  ['404.html', 'Błąd 404'],
];
// Strony tylko po polsku i angielsku: [polski, angielski]. Dwie ostatnie to stare adresy z przekierowaniem.
export const PRAWNE = [
  ['polityka-prywatnosci.html', 'en/polityka-prywatnosci.html'],
  ['regulamin.html', 'en/regulamin.html'],
  ['usun-dane/index.html', 'en/delete-data/index.html'],
  ['usuwanie-danych.html', 'en/usuwanie-danych.html'],
];

// Teksty dodawane przez skrypt, których nie ma w polskich plikach.
export const DODATKOWE = [
  ['Każda strona – dopisek w stopce przy dokumentach', '(po angielsku)'],
  ['Każda strona – opis listy języków (dla czytników ekranu)', 'Wybór języka'],
  ['Strona główna – dopisek pod przyciskami', 'Aplikacja jest na razie dostępna po polsku.'],
  ['Każda strona – mały podpis pod zrzutami ekranu', 'Ekrany z polskiej wersji aplikacji'],
];

const ENC = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&nbsp;': '\u00a0' };
export const odkoduj = s => s.replace(/&(amp|lt|gt|quot|nbsp);/g, m => ENC[m]);
export const zakoduj = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\u00a0/g, '&nbsp;');

// Nazwy własne i dane firmy: nie są tłumaczone.
const POMIN = new Set(['Vako24', 'Vako24 Service', 'Vako24 Pro', 'kontakt@vako24.com', 'PL', 'EN']);
const pomijany = t => !/\p{L}/u.test(t) || POMIN.has(t) || t.startsWith('©');

const RODZAJ = {
  title: 'tytuł w przeglądarce i Google', h1: 'duży nagłówek', h2: 'nagłówek', h3: 'nagłówek',
  a: 'link lub przycisk', figcaption: 'podpis zdjęcia', summary: 'pytanie', strong: 'tekst (pogrubiony)',
};

// Przechodzi przez HTML i podmienia każdy tekst wynikiem fn(polski, rodzaj).
export function przetworz(html, fn) {
  const podmien = (surowy, rodzaj) => {
    const m = surowy.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const t = odkoduj(m[2]);
    if (pomijany(t)) return surowy;
    return m[1] + zakoduj(fn(t, rodzaj)) + m[3];
  };
  const stos = [];
  let nav = false;
  return html.replace(/<style>[\s\S]*?<\/style>|<!--[\s\S]*?-->|<details class="jezyki"[\s\S]*?<\/details>|<[^>]+>|[^<]+/g, tok => {
    if (tok.startsWith('<style') || tok.startsWith('<!') || tok.startsWith('<details class="jezyki"')) return tok;
    if (tok[0] !== '<') return podmien(tok, (nav ? 'menu: ' : '') + (RODZAJ[stos.at(-1)] || 'tekst'));
    const z = tok.match(/^<(\/?)([a-z0-9]+)/i);
    const tag = z[2].toLowerCase();
    if (tag === 'nav') nav = !z[1];
    if (z[1]) { const i = stos.lastIndexOf(tag); if (i >= 0) stos.length = i; return tok; }
    if (!/^(meta|link|img|br|path|circle|rect)$/.test(tag)) stos.push(tag);
    let out = tok.replace(/ (alt|aria-label)="([^"]*)"/g, (_, a, v) =>
      ` ${a}="${podmien(v, a === 'alt' ? 'opis zdjęcia (niewidoczny)' : 'opis dla czytnika ekranu (niewidoczny)')}"`);
    if (/^<meta name="description"/.test(tok)) out = out.replace(/content="([^"]*)"/, (_, v) => `content="${podmien(v, 'opis w Google')}"`);
    out = out.replace(/href="mailto:([^"?]*)\?subject=([^"&]*)&amp;body=([^"]*)"/, (_, adr, s, b) => {
      const tl = (x, r) => encodeURIComponent(decodeURIComponent(x).split('\r\n').map(l => {
        const k = l.match(/^(.*?)(\s*)$/);
        return k[1] && !pomijany(k[1]) ? fn(k[1], r) + k[2] : l;
      }).join('\r\n'));
      return `href="mailto:${adr}?subject=${tl(s, 'temat gotowego e-maila')}&amp;body=${tl(b, 'treść gotowego e-maila')}"`;
    });
    return out;
  });
}

// Lista wszystkich polskich tekstów, każdy raz: [{ nr, gdzie, pl }].
export function teksty() {
  const m = new Map();
  for (const [plik, nazwa] of STRONY)
    przetworz(fs.readFileSync(path.join(ROOT, plik), 'utf8'), (pl, r) => {
      if (!m.has(pl)) m.set(pl, { gdzie: `${nazwa} – ${r}`, strony: new Set() });
      m.get(pl).strony.add(nazwa);
      return pl;
    });
  for (const [gdzie, pl] of DODATKOWE) m.set(pl, { gdzie, strony: new Set() });
  return [...m].map(([pl, v], i) => ({
    nr: i + 1, pl,
    gdzie: v.strony.size === STRONY.length ? v.gdzie.replace(/^[^–]*/, 'Każda strona ')
      : v.strony.size > 1 ? `${v.gdzie} (także: ${[...v.strony].slice(1).join(', ')})` : v.gdzie,
  }));
}
