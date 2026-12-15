/* Benemeo Studio — fondo v3 "Aurora + Constelación 3D + Clientes que llegan". Reemplaza a fondo-ia.js. Sin dependencias.
   1) Aurora: tres manchas de luz (azul, violeta, cian) detrás del titular de la portada. Se crean aquí y las
      anima el CSS (bloque "Fondo v3" de v2.css): solo transform, sin costo por cuadro en JS.
   2) Constelación: una nube de puntos en 3D de verdad (cada punto tiene x, y, z y se ve en perspectiva). La nube
      gira despacio, así que los puntos de cerca pasan por delante de los de lejos; con ratón, el ángulo sigue un
      poco al cursor. Los puntos cercanos al cursor o al dedo se le acercan y se enlazan con pocas líneas.
      Detrás de los bloques de texto se ve más suave (75 % menos), para que se lea bien.
   3) Clientes que llegan (solo en la portada con celular, #hero-phone): se dibujan rutas punteadas desde los bordes
      y por ellas viajan luces que entran al celular; al recibirlas, el celular suelta anillos y su resplandor sube.
      Al abrir la portada la primera luz llega al celular en 1,45 s; después, un ciclo tras otro (unos 9 s cada uno),
      con apenas 1 a 2 s sin luces entre ciclo y ciclo. Va en un lienzo propio DENTRO de la portada y detrás de todo su contenido (el titular, los
      botones y el celular quedan siempre por delante). Sin celular en la página, esta parte no existe.
      Con el celular debajo del texto (celular y tableta) las rutas son cortas y entran por los dos lados. */
(function () {
  'use strict';
  var cv = document.createElement('canvas');
  if (!cv.getContext) return;
  var ctx = cv.getContext('2d');
  if (!ctx) return;
  cv.className = 'fondo-ia';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  var root = document.documentElement;
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  // "Reducir movimiento": la preferencia del sistema o la clase rm en <html>
  function isReduce() { return mqReduce.matches || root.classList.contains('rm'); }
  var reduce = isReduce();
  // Ciclo de las luces (ms): a los 0,3 s aparecen las rutas y a los 0,7 s salen las luces (tres tandas, una cada 1,65 s;
  // cada viaje dura unos 2 s). Cuando la última entra al celular, las rutas se apagan y FUERA ms después empieza el
  // ciclo siguiente: el ciclo no tiene largo fijo, dura lo que tarden sus luces (unos 9 s en computadora).
  // LLEGA: al abrir la portada (o al volver a verse el celular), lo que tarda la primera luz en llegar al celular.
  // STILL: momento del ciclo que se pinta, quieto, con "reducir movimiento"
  var T_RUT = 300, T_FLU = 700, VIAJE = 2000, FUERA = 1000, LLEGA = 1450, STILL = 3300, TAU = 6.2832;
  // 3D: FOC distancia de la cámara; ZMIN lo más cerca que puede quedar un punto (nunca detrás ni encima de la cámara)
  var FOC = 900, ZMIN = -FOC * .55;
  // Giro de la nube: una vuelta cada 105 s, con una inclinación leve. Con ratón, la vista sigue al cursor hasta ±6° y ±4°
  var ROT = 6.2832 / 105000, TILT = .1, VMAXY = .1047, VMAXX = .0698;
  var W = 0, H = 0, cx = 0, cy = 0, s = 0, N = 0;
  // clock: reloj de la constelación. ciclo: momento del ciclo de las luces; solo corre con el ciclo en marcha (arr).
  // fin: momento en que entró la última luz del ciclo (0 = aún quedan); vuelo: en el último cuadro había luces a la vista
  var clock = 0, last = 0, running = false, raf = 0, ciclo = 0, fin = 0, arr = false, vuelo = false;
  // La portada espera a la clase v2-ready de <html> para aparecer (css/v2.css; a los 1,6 s aparece sola): hasta entonces
  // el ciclo no arranca, para no gastar el efecto con la portada aún invisible
  var T0 = window.performance && performance.now ? performance.now() : 0, ya = false;
  function listo() {
    return ya || (ya = !root.classList.contains('js') || root.classList.contains('v2-ready') || !window.performance || performance.now() - T0 >= 1600);
  }
  var hero = document.getElementById('inicio');
  // Celular de la portada: el destino de las luces. Sin él (portafolio, contacto, gracias, 404) no hay luces
  var phone = hero ? document.getElementById('hero-phone') : null;

  // ---------- Colores: todas las cadenas se arman una sola vez, aquí ----------
  // NAVY y BLUE son los de siempre (se ven sobre azul marino y sobre blanco); SKY solo encima de la portada oscura
  var NAVY = '96,140,220', BLUE = '59,123,255', SKY = '157,196,255';
  // Pasos intermedios, para que un punto que se acerca cambie de color de a poco: hacia el celeste (portada) y hacia el azul (blanco)
  // El último (blanco) es solo para la cabeza de las luces
  var COLS = [NAVY, BLUE, SKY, '116,159,232', '137,177,243', '84,134,232', '71,129,243', '255,255,255'], NC = COLS.length, CW = 7;
  // Líneas: 10 escalones de opacidad (tope .42, como hoy). Puntos y líneas del puntero: 32 escalones por color
  var NB = 10, LSTEP = .042, CAP = 256, PB = 32;
  var LNAVY = [], PSTR = [];
  (function () {
    var i, c;
    for (i = 0; i < NB; i++) LNAVY.push('rgba(' + NAVY + ',' + ((i + .5) * LSTEP).toFixed(3) + ')');
    for (c = 0; c < NC; c++) for (i = 0; i < PB; i++) PSTR.push('rgba(' + COLS[c] + ',' + ((i + .5) / PB).toFixed(3) + ')');
  })();
  // Tramos de línea en espera, por escalón: se trazan juntos, con un solo cambio de color por escalón
  var SEG = new Float32Array(NB * CAP * 4), CNT = new Uint16Array(NB), KC = new Uint8Array(NC * PB);
  function flush(b) {
    var n = CNT[b], o = b * CAP * 4, k;
    ctx.strokeStyle = LNAVY[b]; ctx.beginPath();
    for (k = 0; k < n; k++, o += 4) { ctx.moveTo(SEG[o], SEG[o + 1]); ctx.lineTo(SEG[o + 2], SEG[o + 3]); }
    ctx.stroke(); CNT[b] = 0;
  }

  // ---------- Puntos: todo en arreglos de números, sin objetos ----------
  // (X,Y,Z) posición en la nube, medida desde su centro;
  // (PX,PY) dónde se pinta; PD cercanía 0..1 (1 = cerca: más grande y más brillante)
  var F = Float32Array, E = new F(0);
  var X = E, Y = E, Z = E, VX = E, VY = E, VZ = E, OX = E, OY = E, PX = E, PY = E, PG = E, PD = E, PR = E, PA = E, TW = E, PH = E;
  var PC = new Uint8Array(0), KEY = new Uint8Array(0);
  // Nube: cilindro de radio rho y media altura ly
  var rho = 1, rho2 = 1, ly = 1, invD = 0;

  // ---------- Puntero (cursor o dedo) ----------
  // (mx,my) posición real; (hx,hy) posición suavizada que siguen las líneas; mag fuerza 0..1; R alcance
  // snap: el puntero acaba de aparecer (toque nuevo o ratón que vuelve)
  var mx = 0, my = 0, hx = 0, hy = 0, mag = 0, active = false, snap = false, byMouse = false, R = 160, lastTouch = 0;
  // Hacia dónde mira la vista, solo con ratón (entre -1 y 1)
  var plx = 0, ply = 0;
  // Dedo: si la página se desplaza más de 8 px durante el toque, se suelta
  var tOn = false, tGone = false, tY0 = 0;
  // Las 5 líneas más cortas del puntero
  var KMAX = 5, KI = new Int16Array(KMAX), KD = new F(KMAX);

  // ---------- Aurora: tres manchas dentro de la portada, detrás de todo su contenido ----------
  var au = hero ? hero.querySelector('.aurora') : null;
  if (hero && !au) {
    var n;
    au = document.createElement('div');
    au.className = 'aurora';
    au.setAttribute('aria-hidden', 'true');
    for (n = 1; n <= 3; n++) {
      var blob = document.createElement('i');
      blob.className = 'aurora__b aurora__b--' + n;
      au.appendChild(blob);
    }
    hero.insertBefore(au, hero.firstChild);
    // Fuera de pantalla se pausa, para no gastar batería
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) {
        au.classList.toggle('aurora--off', !en[en.length - 1].isIntersecting);
      }).observe(hero);
    }
  }

  // Bloques de texto donde la constelación se suaviza
  var TXT = '#hero-phone, .tv .screens, .tv__hint, .tv__end, .tryit, .reco, .plan, .launch, .mant, .mt, .pk-note, main h1, main h2, .lead, .trust, .section-lead, .timeline, .free-box, .bio__text, .bio__facts, .faq, .plans__note, .contact__alt, .ex__kind, .hero .cta-row, .hero .eyebrow, .hero__nota';
  var blocks = [], clean = [], hblocks = [];
  function soften() {
    var i, r;
    ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.75)';
    for (i = 0; i < blocks.length; i++) {
      r = blocks[i].getBoundingClientRect();
      if (r.bottom < 0 || r.top > H || !r.width) continue;
      ctx.beginPath();
      // La pantalla del celular que se puede usar queda completamente limpia
      if (clean[i]) {
        ctx.fillStyle = '#000';
        if (ctx.roundRect) ctx.roundRect(r.left, r.top, r.width, r.height, 28); else ctx.rect(r.left, r.top, r.width, r.height);
        ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.75)';
        continue;
      }
      if (ctx.roundRect) ctx.roundRect(r.left - 14, r.top - 10, r.width + 28, r.height + 20, 16); else ctx.rect(r.left - 14, r.top - 10, r.width + 28, r.height + 20);
      ctx.fill();
    }
    ctx.restore();
  }

  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var ease = function (u) { return u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; };
  var unit = function (v) { return v < -1 ? -1 : v > 1 ? 1 : v; };

  // ---------- Clientes que llegan: luces que viajan desde los bordes y entran al celular de la portada ----------
  // Lienzo propio dentro de la portada (en la capa de las manchas: detrás del titular, los botones y el celular).
  // Todo se mide desde la esquina de la portada, así que al bajar la página se va con ella sin perseguir nada.
  // Origen de cada ruta en el borde de lo que se ve de la portada (fracción de ancho y alto) y lado hacia el que se curva
  var ORIG = [[0, .16, 1], [0, .8, -1], [.3, 0, -1], [.72, 0, 1], [1, .2, -1], [1, .84, 1], [.55, 1, 1]];
  // Con el celular de la portada debajo del texto (celular y tableta): rutas cortas que entran por los dos lados, a la
  // altura del celular, donde no hay texto. [lado (0 izquierda, 1 derecha), altura dentro del celular, curva]
  var ORIGM = [[0, .2, 1], [1, .3, -1], [0, .5, -1], [1, .55, 1], [0, .8, 1], [1, .8, -1]];
  var NRT = 7, NLJ = 3, NRG = 12, NTR = 12;
  // RT: los 4 puntos de cada curva; ROK: la ruta tiene curva; EA: avance en el que la luz toca el marco del celular
  var RT = new F(NRT * 8), ROK = new Uint8Array(NRT), EA = new F(NRT), CUR = new F(NRT), ORD = new Uint8Array(NRT), ORN = new Uint8Array(NRT);
  // OBJ: la ruta cabe ahora mismo (1) o no (0); RA: cuánto se ve (va hacia OBJ de a poco, así ninguna ruta aparece ni
  // desaparece de golpe al bajar la página); DS: cuánto se acorta el viaje en las rutas cortas
  var OBJ = new Uint8Array(NRT), RA = new F(NRT), DS = new F(NRT);
  // Salida y duración de cada luz (3 por ruta), sorteadas en cada ciclo para que el ritmo no sea de reloj
  var LT0 = new F(NRT * NLJ), LDU = new F(NRT * NLJ);
  // Anillos y destellos de llegada: cuándo y en qué punto (medido desde el centro del celular)
  var RG = new Float64Array(NRG), SPX = new F(NRG), SPY = new F(NRG), rgi = 0;
  // lit: cuánto se ven las luces (0..1, entra y sale suave); heat: resplandor del celular, sube con cada llegada
  var cv2 = null, c2 = null, cw = 0, ch = 0, dirty = false, dash = false, DASH = [2, 9], NODASH = [];
  var lit = 0, heat = 0, seed = 7, qx = 0, qy = 0;
  // apila: el celular está debajo del texto (una sola columna); tCal: momento del ciclo en que ya no queda ninguna luz
  // ni ruta (no se sabe hasta que entra la última luz); tRing: último anillo; cap: tope de píxeles del lienzo
  var apila = false, tCal = 1e9, tRing = -1e9, cap = 0;
  // Columna de texto de la portada y cajas del velo (medidas desde la portada)
  var hcopy = null, MB = E;
  // Firma de la última imagen pintada en el lienzo de las luces cuando no cambia sola (1 = cuadro quieto, 2 = calma
  // del ciclo): si es la misma, no se repinta
  var sM = 0, sMs = 0, sTl = 0, sTt = 0, sTw = 0, sTh = 0, sCw = 0, sCh = 0, sW = 0, sH = 0;
  // Celular (tl, tt, tw, th) y lo que se ve de la portada (vx0..vy1), en medidas de la portada
  var tl = 0, tt = 0, tw = 0, th = 0, vx0 = 0, vy0 = 0, vx1 = 0, vy1 = 0;
  var grad = null, gX = 0, gY = 0, gR = 0, SPH = null, SPT = null;
  function brillo(cols, stops) {
    try {
      var o = document.createElement('canvas'), g = o.getContext('2d'), q, i;
      o.width = o.height = 64;
      q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      for (i = 0; i < cols.length; i++) q.addColorStop(stops[i], cols[i]);
      g.fillStyle = q; g.fillRect(0, 0, 64, 64);
      return o;
    } catch (e) { return null; }
  }
  function azar() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
  function sube(c, ini, dur) { var u = (c - ini) / dur; u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  // Cuánto se ven las rutas en el momento c del ciclo: entran a los 0,3 s y se apagan cuando entra la última luz
  function vis(c) { return sube(c, T_RUT, 1200) * (fin ? 1 - sube(c, fin, 900) : 1); }
  // Orden de salida de las rutas, curvatura y ritmo de cada luz: cambian en cada ciclo (cuando no hay ninguna a la vista)
  function sorteo() {
    var i, j, k, n = 0, q = 1e9;
    for (i = 0; i < NRT; i++) { ORD[i] = i; n += OBJ[i]; }
    for (i = NRT - 1; i > 0; i--) { j = Math.floor(azar() * (i + 1)); k = ORD[i]; ORD[i] = ORD[j]; ORD[j] = k; }
    // Las rutas que caben ahora mismo (OBJ) toman los primeros puestos de salida, en el orden sorteado. Si no, con el
    // celular visto a medias (2 rutas de 7) podían tocarles los últimos y pasar más de 3 s sin ninguna luz
    if (n) {
      for (i = 0; i < NRT; i++) {
        for (j = 0, k = OBJ[i] ? 0 : n; j < NRT; j++) if (OBJ[j] === OBJ[i] && ORD[j] < ORD[i]) k++;
        ORN[i] = k;
      }
      for (i = 0; i < NRT; i++) ORD[i] = ORN[i];
    }
    fin = 0; tCal = 1e9;
    for (i = 0; i < NRT; i++) {
      CUR[i] = .22 + .14 * azar();
      for (j = 0; j < NLJ; j++) {
        k = i * NLJ + j;
        LT0[k] = T_FLU + ORD[i] * 320 + j * 1650 + (azar() - .5) * 520;
        LDU[k] = VIAJE * (.86 + .3 * azar());
        if (OBJ[i] && LT0[k] < q) q = LT0[k];
      }
    }
    // La primera luz del ciclo sale justo a los 0,7 s (T_FLU), sin el azar de las demás: así la pausa entre un ciclo
    // y el siguiente es siempre la misma (unos 1,6 s sin luces) y no depende de la suerte
    if (n) for (k = 0, q -= T_FLU; k < NRT * NLJ; k++) LT0[k] -= q;
  }
  if (phone) {
    cv2 = document.createElement('canvas');
    c2 = cv2.getContext && cv2.getContext('2d');
    if (c2 && au) {
      cv2.className = 'aurora__luces';
      cv2.setAttribute('aria-hidden', 'true');
      cv2.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
      au.appendChild(cv2);
      dash = !!c2.setLineDash;
      for (n = 0; n < NRG; n++) RG[n] = -1e9;
      sorteo();
      // Brillos ya pintados, una sola vez: cabeza (centro blanco y halo celeste) y estela (celeste). Así cada luz es
      // una imagen suave que solo se escala, sin sombras ni degradados por cuadro
      SPH = brillo(['rgba(255,255,255,1)', 'rgba(255,255,255,.96)', 'rgba(' + SKY + ',.5)', 'rgba(' + SKY + ',.13)', 'rgba(' + SKY + ',0)'], [0, .1, .24, .52, 1]);
      SPT = brillo(['rgba(' + SKY + ',.95)', 'rgba(' + SKY + ',.42)', 'rgba(' + SKY + ',0)'], [0, .34, 1]);
    } else phone = null; // sin lienzo o sin capa donde ponerlo: la página queda como las que no tienen celular
  }
  // El lienzo de las luces mide lo que la portada. Tope de 3,5 millones de píxeles (pantallas grandes con mucha densidad);
  // con el celular debajo del texto la portada es muy alta y el aparato suele ser modesto: tope de 1,2 millones
  function size2(w, h) {
    var tope = apila ? 1.2e6 : 3.5e6;
    if (Math.abs(w - cw) < .5 && Math.abs(h - ch) < .5 && tope === cap) return;
    cw = w; ch = h; cap = tope; grad = null; sM = 0;
    var d = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(tope / (w * h)));
    cv2.width = Math.max(1, Math.round(w * d)); cv2.height = Math.max(1, Math.round(h * d));
    c2.setTransform(cv2.width / w, 0, 0, cv2.height / h, 0, 0);
  }
  // Curvas en S desde el borde de lo que se ve de la portada hasta un punto bajo el marco del celular.
  // Una ruta que no cabe (demasiado corta, o su origen cae bajo el celular o fuera de lo que se ve) deja de ser objetivo:
  // conserva su última curva y se apaga de a poco (RA)
  function rutas() {
    var inn = Math.min(tw, th) * .16, minL = apila ? 30 : 130, no = apila ? ORIGM.length : ORIG.length;
    var l = tl + inn, rr = tl + tw - inn, t = tt + inn, b = tt + th - inn, mx0 = tl + tw / 2, my0 = tt + th / 2;
    var i, o, ox, oy, dx, dy, sx, sy, q, k, d;
    for (i = 0; i < NRT; i++) {
      OBJ[i] = 0;
      if (i >= no) continue;
      if (apila) {
        // Desde el borde izquierdo o derecho, a la altura del celular, casi en horizontal
        o = ORIGM[i]; ox = o[0] ? vx1 : vx0; oy = tt + th * o[1];
        if (oy < vy0 + 8 || oy > vy1 - 8) continue;
        dx = mx0 - ox; dy = (my0 - oy) * .3;
      } else {
        o = ORIG[i]; ox = vx0 + o[0] * (vx1 - vx0); oy = vy0 + o[1] * (vy1 - vy0);
        dx = mx0 - ox; dy = my0 - oy;
      }
      // Dónde la recta hacia el celular cruza su caja (ya metida bajo el marco)
      sx = dx > 0 ? (l - ox) / dx : dx < 0 ? (rr - ox) / dx : -1;
      sy = dy > 0 ? (t - oy) / dy : dy < 0 ? (b - oy) / dy : -1;
      q = sx > sy ? sx : sy;
      if (!(q > 0 && q < 1)) continue; // el origen cae debajo del celular
      dx *= q; dy *= q; d = Math.sqrt(dx * dx + dy * dy);
      if (d - inn < minL) continue;
      k = CUR[i] * o[2]; q = i * 8;
      RT[q] = ox; RT[q + 1] = oy;
      RT[q + 2] = ox + dx * .33 - dy * k; RT[q + 3] = oy + dy * .33 + dx * k;
      RT[q + 4] = ox + dx * .7 + dy * k * .55; RT[q + 5] = oy + dy * .7 - dx * k * .55;
      RT[q + 6] = ox + dx; RT[q + 7] = oy + dy;
      EA[i] = 1 - inn * .85 / d; ROK[i] = 1; OBJ[i] = 1;
      // Ruta corta: viaje más breve, para que la luz no vaya a paso de tortuga
      DS[i] = apila ? (d < 140 ? .35 : d > 400 ? 1 : d / 400) : 1;
    }
  }
  // Punto de la ruta i en el avance u (0..1): queda en qx, qy
  function bez(i, u) {
    var o = i * 8, v = 1 - u, a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
    qx = a * RT[o] + b * RT[o + 2] + c * RT[o + 4] + d * RT[o + 6];
    qy = a * RT[o + 1] + b * RT[o + 3] + c * RT[o + 5] + d * RT[o + 7];
  }
  // Traza la ruta i desde su origen hasta el avance p
  function tramo(i, p) {
    var o = i * 8, x0 = RT[o], y0 = RT[o + 1], x1 = RT[o + 2], y1 = RT[o + 3], x2 = RT[o + 4], y2 = RT[o + 5], x3 = RT[o + 6], y3 = RT[o + 7];
    c2.moveTo(x0, y0);
    if (p >= 1) { c2.bezierCurveTo(x1, y1, x2, y2, x3, y3); return; }
    var ax = x0 + (x1 - x0) * p, ay = y0 + (y1 - y0) * p, bx = x1 + (x2 - x1) * p, by = y1 + (y2 - y1) * p, ex = x2 + (x3 - x2) * p, ey = y2 + (y3 - y2) * p;
    var fx = ax + (bx - ax) * p, fy = ay + (by - ay) * p, gx = bx + (ex - bx) * p, gy = by + (ey - by) * p;
    c2.bezierCurveTo(ax, ay, fx, fy, fx + (gx - fx) * p, fy + (gy - fy) * p);
  }
  // Brillo suave de radio r y opacidad a. Si el navegador no dejó preparar la imagen, un disco liso más pequeño
  function luz(img, x, y, r, a, col) {
    if (a < .02) return;
    if (img) { c2.globalAlpha = a > 1 ? 1 : a; c2.drawImage(img, x - r, y - r, r * 2, r * 2); }
    else disco(x, y, r * .3, col, a);
  }
  // Disco de color col con opacidad a (los colores ya están armados, por escalones)
  function disco(x, y, r, col, a) {
    var b = (a * PB) | 0;
    if (b < 1) return;
    c2.fillStyle = PSTR[col * PB + (b >= PB ? PB - 1 : b)];
    c2.beginPath(); c2.arc(x, y, r, 0, TAU); c2.fill();
  }
  function caja(x, y, w, h, r) {
    c2.beginPath();
    if (c2.roundRect) c2.roundRect(x, y, w, h, r); else c2.rect(x, y, w, h);
  }
  // Rutas punteadas: m = -1 traza juntas todas las que se ven enteras; m = i, solo la ruta i (a medio apagar).
  // par = true pinta el origen y las dos paradas en vez de la curva
  function trazar(c, still, m, par) {
    var i, q, u, n = 0;
    c2.beginPath();
    for (i = 0; i < NRT; i++) {
      if (!ROK[i] || (m < 0 ? RA[i] < .98 : i !== m)) continue;
      q = still ? 1 : sube(c, T_RUT + ORD[i] * 110, 1100);
      if (q <= 0) continue;
      n++;
      if (!par) { tramo(i, q); continue; }
      c2.moveTo(RT[i * 8] + 6, RT[i * 8 + 1]); c2.arc(RT[i * 8], RT[i * 8 + 1], 6, 0, TAU);
      for (u = .3; u < .7; u += .3) {
        if (q < u) break;
        bez(i, u); c2.moveTo(qx + 3.5, qy); c2.arc(qx, qy, 3.5, 0, TAU);
      }
    }
    if (n) c2.stroke();
  }
  // t: reloj; c: momento del ciclo; f: avance del cuadro; still: cuadro quieto; hr: caja de la portada en la pantalla
  function luces(t, c, f, still, hr) {
    var want = 0, dt = f * 16.667, pr, i, j, k, n, u, e, a, q, x, y, rl, nj, aR, sp, r0, modo, ms, pend, ver;
    if (hr && hr.width > 0 && hr.height > 0 && hr.bottom > 0 && hr.top < H) {
      pr = phone.getBoundingClientRect();
      if (pr.width > 40 && pr.height > 40) {
        // Cuenta si se ve al menos el 30 % del celular. Quieto no se mira: la imagen no depende de dónde va la página
        x = Math.min(W, hr.left + hr.width, pr.left + pr.width) - Math.max(0, hr.left, pr.left);
        y = Math.min(H, hr.top + hr.height, pr.top + pr.height) - Math.max(0, hr.top, pr.top);
        if (still || (x > 0 && y > 0 && x * y >= .3 * pr.width * pr.height)) {
          want = 1;
          tl = pr.left - hr.left; tt = pr.top - hr.top; tw = pr.width; th = pr.height;
          // ¿El celular está debajo del texto? Se mira la disposición real (centrado en la portada), no el ancho de la
          // ventana: el CSS lo apila hasta 960 px
          apila = tl + tw / 2 < hr.width * .62;
          vx0 = 0; vx1 = hr.width;
          if (still) {
            // Cuadro quieto: los orígenes se fijan a la portada (una pantalla de alto alrededor del celular), no a la ventana
            vy0 = Math.max(0, Math.min(tt - H * .25, hr.height - H)); vy1 = Math.min(hr.height, vy0 + H);
          } else {
            vx0 = Math.max(0, -hr.left); vx1 = Math.min(hr.width, W - hr.left);
            vy0 = Math.max(0, -hr.top); vy1 = Math.min(hr.height, H - hr.top);
          }
          size2(hr.width, hr.height);
          rutas();
        }
      }
    }
    // Arranque (al abrir la portada, o cuando el celular vuelve a verse): el ciclo se coloca de modo que la primera luz
    // llegue al celular LLEGA ms después. Las luces que ya iban de camino aparecen suaves, con todo lo demás (lit)
    if (!still && !arr && want && listo()) {
      arr = true; q = 1e9; nj = apila ? 2 : NLJ;
      for (i = 0; i < NRT; i++) {
        if (!OBJ[i]) continue;
        // Avance del viaje en que la luz toca el marco: el u que da .45u + .55u² = EA
        u = (Math.sqrt(.2025 + 2.2 * EA[i]) - .45) / 1.1;
        for (j = 0; j < nj; j++) { k = LT0[i * NLJ + j] + LDU[i * NLJ + j] * DS[i] * u; if (k < q) q = k; }
      }
      ciclo = c = q < 1e9 && q > LLEGA ? q - LLEGA : 0; fin = 0; tCal = 1e9;
    }
    // Si el celular deja de verse, las luces se apagan donde están (se van con la portada): no lo persiguen.
    // Antes del arranque no se encienden
    lit = still ? want : lit + ((arr ? want : 0) - lit) * Math.min(1, .1 * f);
    if (lit > .999) lit = 1;
    // Cada ruta entra y sale suave. Si no hay nada de ella a la vista (calma, cuadro quieto, luces apagadas) va directo
    n = !still && lit >= .02 && c >= T_RUT && c <= tCal; k = Math.min(1, .15 * f);
    for (i = 0; i < NRT; i++) {
      RA[i] = n ? RA[i] + (OBJ[i] - RA[i]) * k : OBJ[i];
      if (!OBJ[i] && RA[i] < .02) { RA[i] = 0; ROK[i] = 0; }
    }
    if (lit < .004) {
      lit = 0; heat = 0; vuelo = false;
      // Apagadas del todo y sin celular a la vista: el ciclo se detiene y vuelve a arrancar cuando el celular se vea
      if (!want && !still) arr = false;
      if (dirty) { c2.clearRect(0, 0, cw, ch); dirty = false; }
      return;
    }
    // Cajas del velo (columna de texto y avisos de la portada), medidas desde la portada
    ms = 0;
    for (i = 0; i < hblocks.length; i++) {
      pr = hblocks[i].getBoundingClientRect(); k = i * 4;
      MB[k] = pr.left - hr.left; MB[k + 1] = pr.top - hr.top; MB[k + 2] = pr.width; MB[k + 3] = pr.height;
      ms += (i + 1) * (MB[k] + 3 * MB[k + 1] + 5 * MB[k + 2] + 7 * MB[k + 3]);
    }
    heat = still ? .6 : Math.max(0, Math.min(1.4, heat) - dt / 1500);
    // Imagen que no cambia sola: el cuadro quieto (1) y la calma entre ciclos (2: sin rutas, luces, anillos ni calor).
    // Si ya está pintada tal cual, no se borra ni se repinta
    modo = still ? 1 : lit === 1 && heat <= 0 && (c < T_RUT || c > tCal) && t - tRing >= 1300 ? 2 : 0;
    if (modo && dirty && sM === modo && sMs === ms && sTl === tl && sTt === tt && sTw === tw && sTh === th && sCw === cw && sCh === ch && sW === W && sH === H) return;
    sM = modo; sMs = ms; sTl = tl; sTt = tt; sTw = tw; sTh = th; sCw = cw; sCh = ch; sW = W; sH = H;
    c2.clearRect(0, 0, cw, ch); dirty = true;
    x = tl + tw / 2; y = tt + th / 2;

    // Resplandor detrás del celular: sube con cada luz que llega y se enfría solo
    if (c2.createRadialGradient) {
      k = Math.max(tw * 1.25, th * .7);
      if (!grad || Math.abs(x - gX) > .5 || Math.abs(y - gY) > .5 || Math.abs(k - gR) > .5) {
        gX = x; gY = y; gR = k;
        grad = c2.createRadialGradient(x, y, 0, x, y, k);
        grad.addColorStop(0, 'rgba(' + BLUE + ',.9)'); grad.addColorStop(.55, 'rgba(' + BLUE + ',.28)'); grad.addColorStop(1, 'rgba(' + BLUE + ',0)');
      }
      c2.globalAlpha = lit * (.1 + .42 * Math.min(1, heat));
      c2.fillStyle = grad; c2.fillRect(x - gR, y - gR, gR * 2, gR * 2);
      c2.globalAlpha = 1;
    }

    // Rutas punteadas, como en un mapa: se trazan desde el borde, con su origen y dos paradas.
    // Las que se ven enteras van juntas; las que están entrando o saliendo, cada una con su opacidad
    aR = (still ? 1 : vis(c)) * lit;
    if (aR > .03) {
      c2.lineWidth = 1.5;
      for (j = -1; j < NRT; j++) {
        if (j >= 0 && !(ROK[j] && RA[j] < .98)) continue;
        k = (.42 * aR * (j < 0 ? 1 : RA[j]) * PB) | 0;
        if (j >= 0 && k < 1) continue;
        c2.strokeStyle = PSTR[2 * PB + k];
        if (dash) c2.setLineDash(DASH);
        trazar(c, still, j, false);
        if (dash) c2.setLineDash(NODASH);
        trazar(c, still, j, true);
      }
    }

    // Luces: hasta tres por ruta. Aceleran al acercarse y dejan una estela que se afina; la cabeza es blanca
    // pend: aún queda alguna luz por entrar al celular en este ciclo; vuelo: hay alguna a la vista
    rl = apila ? 3.6 : Math.max(4.6, Math.min(6.4, W / 260)); nj = apila ? 2 : NLJ; pend = 0; vuelo = false;
    for (i = 0; i < NRT; i++) {
      ver = ROK[i] && RA[i] >= .02;
      if (!ver && !OBJ[i]) continue;
      for (j = 0; j < nj; j++) {
        k = i * NLJ + j; n = LDU[k] * DS[i]; u = (c - LT0[k]) / n;
        // Cerrado el ciclo (fin), ya no sale ninguna luz más
        if (fin && !still && LT0[k] > fin) continue;
        if (u < 1 && OBJ[i]) pend = 1;
        if (!ver || u <= 0 || u >= 1.16) continue;
        vuelo = true;
        e = .45 * u + .55 * u * u;
        if (!still && OBJ[i] && lit > .5 && e >= EA[i]) {
          // Acaba de tocar el marco del celular: anillo, destello y más resplandor
          q = u - dt / n; q = .45 * q + .55 * q * q;
          if (q < EA[i]) {
            bez(i, EA[i]);
            RG[rgi] = tRing = t; SPX[rgi] = qx - x; SPY[rgi] = qy - y; rgi = (rgi + 1) % NRG;
            heat += .4;
          }
        }
        a = (u < .16 ? u / .16 : 1) * lit * RA[i];
        for (n = NTR; n >= 0; n--) {
          q = e - n * .011;
          if (q <= 0 || q >= 1) continue;
          bez(i, q);
          k = 1 - n / (NTR + 1);
          if (n) luz(SPT, qx, qy, rl * (1.1 + 1.5 * k), a * k * k * .8, 2);
          else luz(SPH, qx, qy, rl * 5, a, CW);
        }
      }
    }
    c2.globalAlpha = 1;
    // Entró la última luz: las rutas se apagan (0,9 s) y el ciclo siguiente empieza FUERA ms después
    if (!still && !fin && !pend && c >= T_FLU) { fin = c; tCal = c + 900; }

    // Detrás de la columna de texto y de los avisos de la portada todo queda mucho más tenue (un 80 % menos),
    // con el borde difuminado en tres pasos
    c2.globalCompositeOperation = 'destination-out';
    for (i = 0; i < hblocks.length; i++) {
      k = i * 4; u = MB[k]; e = MB[k + 1]; q = MB[k + 2]; a = MB[k + 3];
      if (!q || e + a < 0 || e > ch) continue;
      c2.fillStyle = 'rgba(0,0,0,.34)'; caja(u - 26, e - 22, q + 52, a + 44, 26); c2.fill();
      c2.fillStyle = 'rgba(0,0,0,.42)'; caja(u - 14, e - 10, q + 28, a + 20, 16); c2.fill();
      c2.fillStyle = 'rgba(0,0,0,.5)'; caja(u - 3, e - 2, q + 6, a + 4, 10); c2.fill();
    }
    c2.globalCompositeOperation = 'source-over';

    // Anillos: el contorno del celular se abre y se desvanece; en el punto de llegada, un destello corto.
    // Van después del velo para salir enteros (el aviso de encima del celular no los corta); solo se recortan
    // en la columna de texto, donde no se pintan
    sp = apila ? 30 : Math.max(56, Math.min(84, tw * .26)); r0 = Math.min(tw, th) * .15;
    n = hcopy && MB[2] > 0 && c2.clip && c2.closePath;
    if (n) {
      // Hueco en el recorte: el rectángulo de la columna se recorre al revés que el del lienzo
      u = MB[0] - 14; e = MB[1] - 10; q = MB[2] + 28; a = MB[3] + 20;
      c2.save(); c2.beginPath();
      c2.moveTo(0, 0); c2.lineTo(cw, 0); c2.lineTo(cw, ch); c2.lineTo(0, ch); c2.closePath();
      c2.moveTo(u, e); c2.lineTo(u, e + a); c2.lineTo(u + q, e + a); c2.lineTo(u + q, e); c2.closePath();
      c2.clip();
    }
    for (i = 0; i < NRG; i++) {
      e = still ? (i ? -1 : .35) : (t - RG[i]) / 1300;
      if (e < 0 || e >= 1) continue;
      q = 1 - e; k = 6 + sp * (1 - q * q);
      a = (.62 * q * q * lit * PB) | 0;
      if (a > 0) {
        c2.lineWidth = 2.6 * q + .6; c2.strokeStyle = PSTR[2 * PB + a];
        caja(tl - k, tt - k, tw + 2 * k, th + 2 * k, r0 + k); c2.stroke();
      }
      if (!still && e < .4) { q = e / .4; luz(SPH, x + SPX[i], y + SPY[i], rl * (5 + 9 * q), .7 * (1 - q) * (1 - q) * lit, CW); c2.globalAlpha = 1; }
    }
    c2.globalAlpha = 1;
    if (n) c2.restore();
  }

  function build() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2), i, a, k;
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Centro y tamaño de la nube: al centro en celular, un poco a la derecha en computadora
    s = Math.min(H * .78, W < 760 ? W * .9 : W * .46, 620);
    cx = W < 760 ? W / 2 : W * .52; cy = H * .52;
    R = Math.max(120, Math.min(200, s * .33));
    N = W < 480 ? 72 : W < 760 ? 80 : 110;
    rho = Math.max(1, s * .72); rho2 = rho * rho; ly = Math.max(1, s * .6); invD = .5 / rho;
    X = new F(N); Y = new F(N); Z = new F(N); VX = new F(N); VY = new F(N); VZ = new F(N); OX = new F(N); OY = new F(N);
    PX = new F(N); PY = new F(N); PG = new F(N); PD = new F(N); PR = new F(N); PA = new F(N); TW = new F(N); PH = new F(N);
    PC = new Uint8Array(N); KEY = new Uint8Array(N);
    for (i = 0; i < N; i++) {
      a = rnd(0, 6.2832); k = rho * Math.sqrt(Math.random());
      X[i] = Math.cos(a) * k; Z[i] = Math.sin(a) * k; Y[i] = rnd(-ly, ly);
      k = rnd(.7, 1.1);
      VX[i] = rnd(-.25, .25) * k; VY[i] = rnd(-.25, .25) * k; VZ[i] = rnd(-.25, .25) * k;
      TW[i] = rnd(.0008, .0022); PH[i] = rnd(0, 6.28);
    }
    active = false; mag = 0; plx = 0; ply = 0;
  }

  // t = reloj en ms (con still, el momento del ciclo que se pinta); f = cuánto avanzar (1 = un cuadro a 60 por segundo);
  // still = cuadro quieto ("reducir movimiento"): sin puntero, giro ni desvíos, y las luces detenidas a medio camino
  function draw(t, f, still) {
    ctx.clearRect(0, 0, W, H);
    // Ciclo nuevo: cuando ya entró la última luz, pasó la pausa y no queda ninguna a la vista (ritmo sorteado otra vez)
    if (!still && fin && ciclo >= fin + FUERA && !vuelo) { ciclo -= fin + FUERA; sorteo(); }
    var c = still ? t : ciclo;
    var r = hero && hero.getBoundingClientRect(), heroT = r ? r.top : 0, heroB = r ? r.bottom : -1e9;
    // Mientras hay rutas a la vista, la constelación de la portada baja un 35 % para no competir con ellas
    var dim = phone && lit > 0 && !still ? 1 - .35 * vis(c) * lit : 1;

    var i, j, k, b, o, x, y, z, dx, dy, d2, u, g, a, e, tox, toy;
    // Puntero: la posición seguida va suavizada y la fuerza entra y sale de a poco
    if (still) { mag = 0; plx = 0; ply = 0; }
    else {
      // Al aparecer no viene "volando" desde el sitio anterior: si reaparece lejos, salta allí y entra suave de nuevo
      if (active && snap && (mx - hx > R || hx - mx > R || my - hy > R || hy - my > R)) { hx = mx; hy = my; mag = 0; }
      else if (active && mag < .02) { hx = mx; hy = my; }
      snap = false;
      k = Math.min(1, .22 * f); hx += (mx - hx) * k; hy += (my - hy) * k;
      mag += ((active ? 1 : 0) - mag) * Math.min(1, (active ? .12 : .06) * f);
      if (mag < .004) mag = 0;
      k = Math.min(1, .06 * f); u = active && byMouse;
      plx += ((u ? unit((hx / (W || 1) - .5) * 2) : 0) - plx) * k;
      ply += ((u ? unit((hy / (H || 1) - .5) * 2) : 0) - ply) * k;
    }
    // Ángulos del cuadro (la trigonometría se calcula aquí, una vez, no por punto).
    // Nube: giro lento sobre el eje vertical + inclinación leve, más lo que pide el ratón
    var va = plx * VMAXY, vb = -ply * VMAXX;
    a = t * ROT + va; var cA = Math.cos(a), sA = Math.sin(a);
    a = TILT + .04 * Math.sin(t * .00011) + vb; var cB = Math.cos(a), sB = Math.sin(a);
    var pull = mag, R2 = R * R;
    for (i = 0; i < N; i++) {
      if (!still) {
        X[i] += VX[i] * f; Y[i] += VY[i] * f; Z[i] += VZ[i] * f;
        // Rebote: siempre de vuelta hacia dentro (así no se queda pegado al borde)
        if (Y[i] > ly) VY[i] = -Math.abs(VY[i]); else if (Y[i] < -ly) VY[i] = Math.abs(VY[i]);
        d2 = X[i] * X[i] + Z[i] * Z[i];
        if (d2 > rho2) {
          k = X[i] * VX[i] + Z[i] * VZ[i];
          if (k > 0) { k = 2 * k / d2; VX[i] -= k * X[i]; VZ[i] -= k * Z[i]; }
        }
      }
      // Giro (eje vertical, luego inclinación) y perspectiva
      x = X[i] * cA + Z[i] * sA; z = Z[i] * cA - X[i] * sA;
      y = Y[i] * cB - z * sB; z = Y[i] * sB + z * cB;
      if (z < ZMIN) z = ZMIN;
      k = FOC / (FOC + z);
      x = cx + x * k; y = cy + y * k;
      e = .5 - z * invD; if (e < 0) e = 0; else if (e > 1) e = 1;
      // Cerca = más grande y más brillante. Color: de 0 (lejos) a 3 (cerca)
      PD[i] = e; u = e * e; PR[i] = 1.4 + 1.7 * u; PA[i] = .26 + .46 * u;
      k = ((e - .5) * 12.5) | 0; PC[i] = k < 0 ? 0 : k > 3 ? 3 : k;
      tox = 0; toy = 0; g = 0;
      if (pull > 0) {
        dx = hx - x;
        if (dx < R && dx > -R) {
          dy = hy - y; d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            // Cuanto más cerca, más se acerca, pero nunca llega al puntero: queda una telaraña y no un montón
            u = Math.sqrt(d2) / R; k = .7 * (1 - u * u) * pull * (.8 + .2 * e);
            tox = dx * k; toy = dy * k; g = (1 - u) * mag;
          }
        }
      }
      if (still) { OX[i] = 0; OY[i] = 0; }
      else {
        // Resorte desigual: se acerca rápido y vuelve despacio
        k = Math.min(1, (tox || toy ? .18 : .08) * f);
        OX[i] += (tox - OX[i]) * k; OY[i] += (toy - OY[i]) * k;
      }
      PX[i] = x + OX[i]; PY[i] = y + OY[i]; PG[i] = g;
    }

    // Líneas entre puntos vecinos (ya proyectados), más tenues si alguno está lejos. Se juntan por escalón de opacidad
    var L = s * .16, L2 = L * L, inv = L > 0 ? 1 / L : 0, base = .22, xi, yi, fi, bi;
    ctx.lineWidth = 1;
    for (i = 0; i < N; i++) {
      xi = PX[i]; yi = PY[i]; fi = .534 + .182 * PD[i]; bi = yi > heroT && yi < heroB ? base * dim : base;
      for (j = i + 1; j < N; j++) {
        dx = xi - PX[j]; if (dx > L || dx < -L) continue;
        dy = yi - PY[j]; d2 = dx * dx + dy * dy;
        if (d2 < L2) {
          a = fi + .084 + .182 * PD[j]; if (a > 1) a = 1;
          b = ((1 - Math.sqrt(d2) * inv) * bi * a / LSTEP) | 0; if (b >= NB) b = NB - 1;
          o = (b * CAP + CNT[b]) * 4;
          SEG[o] = xi; SEG[o + 1] = yi; SEG[o + 2] = PX[j]; SEG[o + 3] = PY[j];
          if (++CNT[b] === CAP) flush(b);
        }
      }
    }
    for (b = 0; b < NB; b++) if (CNT[b]) flush(b);

    // Líneas del puntero: solo a los 5 puntos más cercanos, opacidad máxima .4.
    // Más claras sobre la portada oscura; el azul de marca sobre blanco
    if (mag > .01) {
      var RL = R * .8, RL2 = RL * RL, nk = 0, pc = (hy > heroT && hy < heroB ? 2 : 1) * PB;
      for (i = 0; i < N; i++) {
        dx = hx - PX[i]; if (dx > RL || dx < -RL) continue;
        dy = hy - PY[i]; d2 = dx * dx + dy * dy;
        if (d2 >= RL2 || (nk === KMAX && d2 >= KD[KMAX - 1])) continue;
        j = nk < KMAX ? nk++ : KMAX - 1;
        while (j > 0 && KD[j - 1] > d2) { KD[j] = KD[j - 1]; KI[j] = KI[j - 1]; j--; }
        KD[j] = d2; KI[j] = i;
      }
      for (k = 0; k < nk; k++) {
        b = (.4 * (1 - Math.sqrt(KD[k]) / RL) * mag * PB) | 0;
        if (b < 1) continue;
        ctx.strokeStyle = PSTR[pc + b];
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(PX[KI[k]], PY[KI[k]]); ctx.stroke();
      }
    }

    // Puntos: titilan suave y brillan un poco más junto al puntero. Los de cerca van hacia el celeste sobre la
    // portada oscura y hacia el azul de siempre sobre blanco. Se pintan juntos por color y escalón de opacidad
    for (i = 0; i < N; i++) {
      a = PA[i] * (still ? 1 : .74 + .26 * Math.sin(t * TW[i] + PH[i])) + PG[i] * .3;
      k = PC[i]; u = PY[i] > heroT && PY[i] < heroB;
      if (u) a *= dim;
      b = (a * PB) | 0; if (b >= PB) b = PB - 1; else if (b < 0) b = 0;
      k = (k === 0 ? 0 : k === 3 ? (u ? 2 : 1) : (u ? 2 : 4) + k) * PB + b;
      KEY[i] = k; KC[k]++;
    }
    for (k = 0; k < NC * PB; k++) {
      if (!KC[k]) continue;
      KC[k] = 0;
      ctx.fillStyle = PSTR[k]; ctx.beginPath();
      for (i = 0; i < N; i++) {
        if (KEY[i] !== k) continue;
        a = PR[i] + PG[i] * 1.2;
        ctx.moveTo(PX[i] + a, PY[i]); ctx.arc(PX[i], PY[i], a, 0, 6.2832);
      }
      ctx.fill();
    }
    soften();
    if (phone) luces(t, c, f, still, r); // fin del cuadro
  }

  function loop(now) {
    if (!running) return;
    var dt = now - last; last = now;
    // Saltos raros (primer cuadro, pestaña que vuelve): nunca más de 50 ms de golpe
    if (!(dt > 0)) dt = 0; else if (dt > 50) dt = 50;
    clock += dt; // reloj propio: al volver de una pestaña oculta el ciclo sigue donde iba
    if (arr) ciclo += dt;
    draw(clock, dt / 16.667, false);
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (running || reduce || document.hidden) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  // Con "reducir movimiento" se queda quieta: la constelación y las luces detenidas a medio camino
  function render() {
    reduce = isReduce();
    if (reduce) { stop(); active = false; draw(STILL, 0, true); }
    else start();
  }

  // En el celular la barra del navegador cambia el alto al bajar: solo rehacer si cambia el ancho o mucho el alto
  var lastW = 0, lastH = 0;
  function onResize() {
    if (window.innerWidth === lastW && Math.abs(window.innerHeight - lastH) < 150) return;
    lastW = window.innerWidth; lastH = window.innerHeight;
    blocks = [].slice.call(document.querySelectorAll(TXT));
    clean = blocks.map(function (el) { return el.matches('.tv .screens'); });
    // Textos de la portada (sin el celular): detrás de ellos las luces pasan mucho más tenues. La columna de texto
    // (.hero__copy) cuenta como una sola caja, para que no queden rayas sin atenuar entre un texto y el siguiente
    hcopy = phone && hero.querySelector ? hero.querySelector('.hero__copy') : null;
    hblocks = phone && hero.contains ? blocks.filter(function (el) { return el !== phone && hero.contains(el) && !phone.contains(el) && !el.contains(phone) && !(hcopy && hcopy.contains && hcopy.contains(el)); }) : [];
    if (hcopy) hblocks.unshift(hcopy);
    MB = new F(hblocks.length * 4);
    build(); if (reduce) draw(STILL, 0, true);
  }
  window.addEventListener('resize', onResize);
  if (mqReduce.addEventListener) mqReduce.addEventListener('change', render);
  else if (mqReduce.addListener) mqReduce.addListener(render);
  // Si otra capa pone o quita la clase rm en <html>, seguirla
  if ('MutationObserver' in window) {
    new MutationObserver(function () { if (isReduce() !== reduce) render(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
  }
  // Pestaña oculta: se detiene el dibujo de verdad; al volver, sigue donde iba
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { stop(); active = false; } else render();
  });

  // ---------- Puntero: se escucha en la ventana y en modo pasivo; el lienzo no recibe toques, así que nunca frena el desplazamiento ----------
  var PASSIVE = { passive: true };
  function scrollY() { return window.pageYOffset || 0; }
  function ptrOff() { active = false; }
  window.addEventListener('mousemove', function (e) {
    // Tras un toque el navegador inventa un movimiento de ratón: no contarlo, o el puntero quedaría pegado
    if (reduce || Date.now() - lastTouch < 1200) return;
    if (!active) snap = true;
    mx = e.clientX; my = e.clientY; byMouse = true; active = true;
  }, PASSIVE);
  root.addEventListener('mouseleave', ptrOff, PASSIVE);
  window.addEventListener('blur', ptrOff);
  // Dedo: atrae al tocar o dejar apretado; en cuanto la página se desplaza más de 8 px, se suelta hasta el próximo toque
  function onTouch(e) {
    lastTouch = Date.now();
    var t = e.touches && e.touches[0];
    if (!t || reduce) return;
    if (e.type === 'touchstart') {
      // Solo el primer dedo arma el toque; un segundo dedo (pellizco) lo suelta
      if (e.touches.length === 1) { tOn = true; tGone = false; tY0 = scrollY(); snap = true; }
      else { tGone = true; active = false; }
    }
    if (tGone) return;
    if (Math.abs(scrollY() - tY0) > 8) { tGone = true; active = false; return; }
    mx = t.clientX; my = t.clientY; byMouse = false; active = true;
  }
  function onTouchEnd(e) {
    lastTouch = Date.now();
    if (!e.touches || !e.touches.length) { tOn = false; active = false; }
  }
  window.addEventListener('touchstart', onTouch, PASSIVE);
  window.addEventListener('touchmove', onTouch, PASSIVE);
  window.addEventListener('touchend', onTouchEnd, PASSIVE);
  window.addEventListener('touchcancel', onTouchEnd, PASSIVE);
  window.addEventListener('scroll', function () {
    if (tOn && !tGone && Math.abs(scrollY() - tY0) > 8) { tGone = true; active = false; }
    // Con "reducir movimiento" el dibujo está quieto: rehacer la constelación al bajar para que el suavizado siga al
    // texto (el lienzo de las luces va fijado a la portada y no se repinta si su imagen no cambió)
    if (reduce) draw(STILL, 0, true);
  }, PASSIVE);

  onResize(); render();
  // Al terminar de cargar (letras, imágenes) el celular puede haber cambiado de sitio: rehacer el cuadro quieto
  window.addEventListener('load', function () { if (reduce) draw(STILL, 0, true); });
})();
