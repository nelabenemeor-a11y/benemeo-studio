/* Benemeo Studio — tarjetas con inclinación 3D (v3). Sin dependencias. Todo es mejora: sin este archivo la web se ve completa.
   Solo con mouse (hover + puntero fino) y sin movimiento reducido. Escribe únicamente variables CSS en la tarjeta
   bajo el puntero y le pone .t3-on; el dibujo lo hace css/v3-3d.css. Al terminar quita todo: en reposo no queda nada. */
(function () {
  'use strict';
  var w = window, d = document, root = d.documentElement;
  if (!w.matchMedia || !w.requestAnimationFrame || !root.classList) return;

  var MAX = 5.5;   /* grados de giro en el borde de la tarjeta */
  var TAU = 110;   /* ms: qué tan rápido alcanza al puntero */
  var EPS = 0.004;
  var VARS = ['--t3-rx', '--t3-ry', '--t3-k', '--t3-gx', '--t3-gy'];

  var mqFine = w.matchMedia('(hover: hover) and (pointer: fine)');
  var mqReduce = w.matchMedia('(prefers-reduced-motion: reduce)');
  var cards = [].slice.call(d.querySelectorAll('#ejemplos .ex, #paquetes .pk'));
  if (!cards.length) return;

  var live = [], raf = 0, last = 0;

  function off() { return !mqFine.matches || mqReduce.matches || root.classList.contains('rm'); }
  /* No se inclina mientras la tarjeta aparece (v2) ni mientras está abierta o cambiando de alto (paquetes-tarjetas.js) */
  function blocked(el) {
    var c = el.classList;
    return c.contains('is-open') || c.contains('pk-grow') || (c.contains('v2-r') && !c.contains('v2-in'));
  }
  function appearing(el) {
    if (!el.classList.contains('v2-in') || !w.getComputedStyle) return false;
    return parseFloat(w.getComputedStyle(el).opacity) < 0.99;
  }
  function clamp(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }

  function measure(s) {
    var r = s.el.getBoundingClientRect();
    /* El centro casi no cambia con el giro; el tamaño se toma sin transformar */
    s.cx = r.left + r.width / 2; s.cy = r.top + r.height / 2;
    s.hw = (s.el.offsetWidth || r.width) / 2 || 1; s.hh = (s.el.offsetHeight || r.height) / 2 || 1;
    s.stale = false;
  }
  function write(s) {
    var st = s.el.style;
    st.setProperty('--t3-rx', (-s.y * MAX).toFixed(2));
    st.setProperty('--t3-ry', (s.x * MAX).toFixed(2));
    st.setProperty('--t3-k', s.k.toFixed(3));
    st.setProperty('--t3-gx', (50 + s.x * 42).toFixed(1) + '%');
    st.setProperty('--t3-gy', (50 + s.y * 42).toFixed(1) + '%');
  }
  function clear(s) {
    var i;
    s.el.classList.remove('t3-on');
    for (i = 0; i < VARS.length; i++) s.el.style.removeProperty(VARS[i]);
    s.hover = s.on = false; s.x = s.y = s.k = s.tx = s.ty = 0;
  }
  /* Corte seco: movimiento reducido o deja de haber mouse */
  function resetAll() {
    var i;
    for (i = 0; i < live.length; i++) clear(live[i]);
    live.length = 0;
    if (raf) { w.cancelAnimationFrame(raf); raf = 0; }
  }
  function kick() { if (!raf) { last = 0; raf = w.requestAnimationFrame(frame); } }

  function frame(now) {
    var dt = last ? Math.min(64, Math.max(0, now - last)) : 16, a = 1 - Math.exp(-dt / TAU), busy = false, i, s, tk;
    raf = 0; last = now;
    if (off()) { resetAll(); return; }
    for (i = live.length - 1; i >= 0; i--) {
      s = live[i];
      if (blocked(s.el)) { clear(s); live.splice(i, 1); continue; }
      if (s.hover && s.dirty) {
        if (s.stale) measure(s);
        s.tx = clamp((s.px - s.cx) / s.hw); s.ty = clamp((s.py - s.cy) / s.hh);
        s.dirty = false;
      }
      if (!s.hover) s.tx = s.ty = 0;
      tk = s.hover ? 1 : 0;
      s.x += (s.tx - s.x) * a; s.y += (s.ty - s.y) * a; s.k += (tk - s.k) * a;
      if (!s.hover && s.k < EPS && Math.abs(s.x) < EPS && Math.abs(s.y) < EPS) { clear(s); live.splice(i, 1); continue; }
      write(s);
      if (!s.hover || Math.abs(s.tx - s.x) > EPS || Math.abs(s.ty - s.y) > EPS || 1 - s.k > EPS) busy = true;
    }
    if (busy) raf = w.requestAnimationFrame(frame);
  }

  function bind(el) {
    var s = { el: el, hover: false, on: false, x: 0, y: 0, k: 0, tx: 0, ty: 0, px: 0, py: 0, cx: 0, cy: 0, hw: 1, hh: 1, dirty: false, stale: true };
    function move(e) {
      if (e.pointerType === 'touch') return;
      if (off()) { if (live.length) resetAll(); return; }
      if (!s.hover) {
        if (blocked(el) || appearing(el)) return;
        s.hover = true; s.stale = true;
        if (!s.on) { s.on = true; live.push(s); el.classList.add('t3-on'); write(s); }
      }
      s.px = e.clientX; s.py = e.clientY; s.dirty = true;
      kick();
    }
    function leave() { if (s.hover) { s.hover = false; kick(); } }
    /* Si la tarjeta se abre o cambia de alto con el puntero quieto: corte seco, sin esperar otro evento */
    function cut() {
      var i;
      if (!s.on || !blocked(el)) return;
      i = live.indexOf(s);
      if (i >= 0) live.splice(i, 1);
      clear(s);
    }
    if (w.MutationObserver) new w.MutationObserver(cut).observe(el, { attributes: true, attributeFilter: ['class'] });
    if ('PointerEvent' in w) {
      el.addEventListener('pointerenter', move);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      el.addEventListener('pointercancel', leave);
    } else {
      el.addEventListener('mouseenter', move);
      el.addEventListener('mousemove', move);
      el.addEventListener('mouseleave', leave);
    }
  }
  cards.forEach(bind);

  /* Al bajar o cambiar el tamaño, la tarjeta se mueve bajo el puntero: se vuelve a medir */
  function moved() {
    var i, any = false;
    for (i = 0; i < live.length; i++) if (live[i].hover) { live[i].stale = live[i].dirty = true; any = true; }
    if (any) kick();
  }
  w.addEventListener('scroll', moved, { passive: true });
  w.addEventListener('resize', moved);
  w.addEventListener('blur', function () { var i; for (i = 0; i < live.length; i++) live[i].hover = false; if (live.length) kick(); });

  /* Movimiento reducido o tipo de puntero cambiados en vivo */
  function check() { if (live.length && off()) resetAll(); }
  [mqFine, mqReduce].forEach(function (mq) {
    if (mq.addEventListener) mq.addEventListener('change', check);
    else if (mq.addListener) mq.addListener(check);
  });
  if (w.MutationObserver) new w.MutationObserver(check).observe(root, { attributes: true, attributeFilter: ['class'] });
})();
