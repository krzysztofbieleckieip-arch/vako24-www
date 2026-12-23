// Zapamiętuje wybrany język w przeglądarce. Nigdy nie przekierowuje: pokazuje tylko link.
(function () {
  var lista = document.querySelector('.jezyki');
  if (!lista) return;
  var KLUCZ = 'vako24-jezyk';

  lista.addEventListener('click', function (e) {
    var a = e.target.closest('a[lang]');
    if (a) try { localStorage.setItem(KLUCZ, a.lang); } catch (_) {}
  });
  document.addEventListener('click', function (e) { if (!lista.contains(e.target)) lista.open = false; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && lista.open) { lista.open = false; lista.querySelector('summary').focus(); }
  });

  var wybrany = null;
  try { wybrany = localStorage.getItem(KLUCZ); } catch (_) {}
  if (!wybrany || wybrany === document.documentElement.lang) return;
  lista.querySelectorAll('a[lang]').forEach(function (a) {
    if (a.lang !== wybrany) return;
    var p = document.createElement('p'), l = document.createElement('a');
    p.className = 'jezyk-podpowiedz';
    l.href = a.href; l.lang = a.lang; l.textContent = a.dataset.czytaj + ' →';
    p.appendChild(l);
    document.querySelector('header').appendChild(p);
  });
})();
