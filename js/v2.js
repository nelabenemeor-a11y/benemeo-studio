/* Benemeo Studio — rediseño v2 (prueba). Sin dependencias. Todo es mejora: sin este archivo la web se ve completa. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || d).querySelectorAll(s)); };

  /* Parte un texto en palabras envueltas, respetando <em> y demás etiquetas */
  function splitWords(el, wrap) {
    var n = 0;
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = d.createDocumentFragment();
          c.nodeValue.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(d.createTextNode(' ')); return; }
            frag.appendChild(wrap(part, n++));
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1) { walk(c); }
      });
    })(el);
    return n;
  }

  /* ---------- Barra de avance ---------- */
  var bar = d.createElement('div'); bar.className = 'v2-progress'; bar.setAttribute('aria-hidden', 'true'); d.body.appendChild(bar);

  /* ---------- Cabecera: cristal al bajar ---------- */
  var header = $('.site-header');
  if (header) {
    var solid = function () { header.classList.toggle('v2-solid', window.scrollY > 24 || !!$('.nav.open')); };
    window.addEventListener('scroll', solid, { passive: true });
    var mb = $('.menu-btn'); if (mb) mb.addEventListener('click', function () { setTimeout(solid, 0); });
    solid();
  }

  /* ---------- Portada: el titular sube palabra por palabra ---------- */
  var hero = $('.hero'), h1 = $('.hero h1');
  if (hero && h1 && !reduce) {
    splitWords(h1, function (word, i) {
      var o = d.createElement('span'), s = d.createElement('span');
      o.className = 'v2-w'; s.style.setProperty('--i', i); s.textContent = word; o.appendChild(s); return o;
    });
    var extra = $$('.hero .eyebrow, .hero .lead, .hero .cta-row, .hero__nota, .hero__stage');
    extra.forEach(function (el, i) { el.classList.add('v2-hero-in'); el.style.setProperty('--d', (i === 0 ? 0 : 0.25 + i * 0.07) + 's'); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { hero.classList.add('v2-go'); }); });
  }

  /* ---------- Apariciones al bajar (una sola vez) ---------- */
  if ('IntersectionObserver' in window && !reduce) {
    var targets = [];
    $$('main > section:not(.hero)').forEach(function (sec) {
      $$('.eyebrow, h2, .section-lead, .ex, .pk, .mt, .faq, .form, .contact__alt, .more-links', sec).forEach(function (el) { targets.push(el); });
    });
    var io = new IntersectionObserver(function (entries) {
      var k = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty('--d', (k++ * 0.07) + 's');
        e.target.classList.add('v2-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    targets.forEach(function (el) {
      /* Lo que ya está en pantalla al cargar no se esconde */
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.classList.add('v2-r'); io.observe(el);
    });
  }

  /* ---------- Paquetes: foco de luz que sigue al puntero ---------- */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    $$('#paquetes .pk').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }
})();
