/* Benemeo Studio · Sobre mí (2026-12-01): menú en celular y aparición suave de las líneas. */
(function () {
  'use strict';
  // Menú en celular (igual que en la portada)
  var btn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  if (btn && nav) {
    var setMenu = function (open) { btn.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open); };
    btn.addEventListener('click', function () { setMenu(btn.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }
  // Las líneas aparecen una tras otra
  var lines = document.querySelector('.sm-lines');
  if (lines && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('sm-js');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { lines.classList.add('on'); io.disconnect(); } });
    }, { threshold: 0.2 });
    io.observe(lines);
    setTimeout(function () { lines.classList.add('on'); }, 1500);
  }
})();
