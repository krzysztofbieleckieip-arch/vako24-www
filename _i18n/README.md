# Języki strony vako24.com

Raz na komputerze: `npm install` w folderze `_i18n`.

- `podglad.cmd` (dwuklik) albo `node buduj.mjs --podglad` – podgląd ze wszystkimi językami na http://localhost:8024/uk/
- `node arkusze.mjs` – pliki do sprawdzenia w `do-sprawdzenia/`
- `node wczytaj.mjs uk` – wczytuje poprawki z `do-sprawdzenia/uk.xlsx` (można podać inną ścieżkę)
- `node buduj.mjs` – buduje stronę do publikacji

Włączenie języka: w `jezyki.json` zmień `"opublikowany"` na `"tak"`, potem `node buduj.mjs`, commit i push.

Czcionkę koreańską (`fonts/pretendard-ko.woff2`) przycina `buduj.mjs` do znaków z `teksty/ko.json`. Ładuje ją tylko `/ko/`.

Zrzuty ekranu w innym języku: wrzuć plik do `img/<język>/` pod tą samą nazwą co polski (np. `img/en/kalendarz.jpg`), potem `node buduj.mjs`.
Strona pokaże go i ukryje podpis „Ekrany z polskiej wersji aplikacji”. Bez pliku zostaje polski zrzut z podpisem.

Ponowne `node arkusze.mjs` nie kasuje wpisanych poprawek i uwag.

Po zmianie polskiego tekstu na stronie `buduj.mjs` poda, czego brakuje w `teksty/`.
Listę języków, hreflang i `sitemap.xml` ustawia skrypt, nie zmieniaj ich ręcznie.
Nie wpisuj tu danych osobowych: repozytorium jest publiczne.
