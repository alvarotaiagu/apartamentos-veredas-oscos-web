/* ------------------------------------------------------------------
   Apartamentos Rurales Veredas · lugar.js · «Del monte al mar» (agente Lugar 3D)
   window.Veredas.lugar.montar(el, { movimiento, densidad, webgl }) → { destruir(), estado(), ver3d(), verPlano(), irA(tramo) }

   Un vuelo con el scroll: sale de la casa (A Rúa, Santalla; planta del Catastro),
   sube sobre Los Oscos hasta ver la Reserva de la Biosfera Río Eo, Oscos y Terras
   de Burón y dibuja su límite real (OpenStreetMap), baja a la carretera y la sigue
   por el aire (ruta real de OSRM) por el monte, el valle del Eo, la ría y la costa
   hasta la Playa de las Catedrales. Relieve (MDT05/MDT25) y ortofoto (PNOA) del
   IGN, CC BY 4.0, a escala real. El sol y la luna son los de ahora
   (Veredas.ahora(), que admite ?fecha= y ?hora=); el relieve echa su sombra.
   - Three.js 0.160.0, copia propia en vendor/, pedido con import() solo cuando
     hace falta (nunca en el móvil antes de pulsar el botón).
   - Plan B en el mismo hueco (sin WebGL, movimiento reducido, «sobria», ahorro de
     datos, móvil antes del botón, navegador automatizado y mientras carga): el
     mapa del camino, con el límite de la Reserva, sus tramos y sus sitios.
   El HTML que trae `el` es el respaldo: se guarda y se repone al destruir.
   Parámetros: ?fps · ?ligera (relieve y ortofotos pequeños) · ?sin-webgl ·
   ?lugar=3d (fuerza el 3D en un navegador automatizado; solo para pruebas).
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  var A = (window.Veredas = window.Veredas || {});
  if (A.lugar && A.lugar.montar) return;

  var SCRIPT = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || '';
  var RAIZ = SCRIPT ? new URL('../', SCRIPT).href : (typeof location !== 'undefined' ? new URL('./', location.href).href : './');
  var VER = SCRIPT.indexOf('?') > 0 ? SCRIPT.slice(SCRIPT.indexOf('?')) : '';       // la misma huella que le ponga versionar.mjs
  var BASE = RAIZ + 'img/lugar/';
  var URL_RUTA = RAIZ + 'data/lugar-ruta.json' + VER;
  var URL_RES = RAIZ + 'data/lugar-reserva.json' + VER;
  var URL_MAPA = RAIZ + 'data/lugar-mapa.json' + VER;
  var URL_ESC = RAIZ + 'data/lugar-escena.json' + VER;
  var THREE_URL = RAIZ + 'vendor/three-0.160.0.module.min.js';
  var RAD = Math.PI / 180;

  /* ============ utilidades ============ */
  var lim = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var suave = function (a, b, x) { var t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  var hexA = function (c) { return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); }); };
  var mezcla = function (a, b, t) { var x = hexA(a), y = hexA(b); return '#' + x.map(function (v, i) { return pad(Math.round(lim(lerp(v, y[i], t), 0, 255)).toString(16)); }).join(''); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var coma = function (v, d) { return v.toFixed(d === undefined ? 1 : d).replace('.', ','); };
  var miles = function (v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  var RUMBOS = ['norte', 'nordeste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
  var rumbo = function (az) { return RUMBOS[Math.round((((az % 360) + 360) % 360) / 45) % 8]; };
  function ahora() { try { if (A.ahora) { var f = A.ahora(); if (f instanceof Date && !isNaN(f)) return f; } } catch (e) { /* sin ahora.js */ } return new Date(); }
  var fmtHora = null;
  function horaDe(f) {
    try { fmtHora = fmtHora || new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false }); return fmtHora.format(f); }
    catch (e) { return pad(f.getHours()) + ':' + pad(f.getMinutes()); }
  }

  /* ============ el sol (fórmulas de la NOAA / Meeus, como en Camín de Muniellos, validadas allí contra JPL Horizons) ============ */
  function sol(f, lat, lon) {
    var jd = f.valueOf() / 864e5 + 2440587.5, T = (jd - 2451545) / 36525;
    var L0 = (((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360) + 360) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T), Mr = M * RAD;
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
    var om = (125.04 - 1934.136 * T) * RAD;
    var lam = (L0 + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD;
    var eps = (23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om)) * RAD;
    var dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    var y = Math.tan(eps / 2); y *= y;
    var L0r = L0 * RAD;
    var eqT = 4 / RAD * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr));
    var minUTC = (((f.valueOf() % 864e5) + 864e5) % 864e5) / 6e4;
    var tst = (((minUTC + eqT + 4 * lon) % 1440) + 1440) % 1440;
    var ha = (tst / 4 - 180) * RAD, la = lat * RAD;
    var cosZ = lim(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha), -1, 1);
    var geo = 90 - Math.acos(cosZ) / RAD;
    var az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / RAD + 180 + 360) % 360;
    var refr = geo > -1 ? 1.02 / Math.tan((geo + 10.3 / (geo + 5.11)) * RAD) / 60 : 0;      // Bennett, en grados
    return { azimut: az, altura: geo + refr, alturaGeometrica: geo };
  }

  /* ============ la luna (fórmulas de SunCalc, V. Agafonkin) ============ */
  var J1970 = 2440588, J2000 = 2451545, OBL = RAD * 23.4397;
  var diasJ = function (f) { return f.valueOf() / 864e5 - 0.5 + J1970 - J2000; };
  var ascRec = function (l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); };
  var declin = function (l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); };
  function luna(f, lat, lon) {
    var d = diasJ(f), phi = RAD * lat;
    var L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F), dist = 385001 - 20905 * Math.cos(M);
    var ra = ascRec(l, b), dec = declin(l, b);
    var Ms = RAD * (357.5291 + 0.98560028 * d), Ls = Ms + RAD * (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms)) + RAD * 102.9372 + Math.PI;
    var sra = ascRec(Ls, 0), sdec = declin(Ls, 0);
    var H = RAD * (280.16 + 360.9856235 * d) + RAD * lon - ra;
    var alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
    var az = (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD + 180 + 360) % 360;
    var fi = Math.acos(Math.sin(sdec) * Math.sin(dec) + Math.cos(sdec) * Math.cos(dec) * Math.cos(sra - ra));
    var inc = Math.atan2(149598000 * Math.sin(fi), dist - 149598000 * Math.cos(fi));
    var ang = Math.atan2(Math.cos(sdec) * Math.sin(sra - ra), Math.sin(sdec) * Math.cos(dec) - Math.cos(sdec) * Math.sin(dec) * Math.cos(sra - ra));
    return { alt: alt, az: az, luz: (1 + Math.cos(inc)) / 2, fase: 0.5 + 0.5 * inc * (ang < 0 ? -1 : 1) / Math.PI };
  }

  /* ============ el cielo según la altura del sol (el anochecer tira a rosa y violeta, como el de su foto) ============ */
  var CIELO = [            // [altura del sol, cenit, horizonte]
    [-18, '#05060f', '#0b0e1f'],
    [-10, '#0d1131', '#2a2350'],
    [-4, '#2b2c63', '#a35f8e'],
    [0, '#46559a', '#ee93a2'],
    [5, '#5d80bf', '#f2c2b0'],
    [15, '#6e97cd', '#dbe4ec'],
    [40, '#4f84c4', '#d0dfea'],
  ];
  function cieloPara(alt) {
    if (alt <= CIELO[0][0]) return { cz: CIELO[0][1], ch: CIELO[0][2] };
    for (var i = 1; i < CIELO.length; i++) {
      if (alt <= CIELO[i][0]) { var a = CIELO[i - 1], b = CIELO[i], t = (alt - a[0]) / (b[0] - a[0]); return { cz: mezcla(a[1], b[1], t), ch: mezcla(a[2], b[2], t) }; }
    }
    var u = CIELO[CIELO.length - 1]; return { cz: u[1], ch: u[2] };
  }
  function fraseCielo(f, lat, lon, fijada) {
    var s = sol(f, lat, lon), h = horaDe(f), ini = fijada ? 'A las ' + h : 'Ahora, ' + h;
    if (s.altura > 0.5) return ini + ' en Santalla: el sol está al ' + rumbo(s.azimut) + ', a ' + Math.round(s.altura) + '° sobre el horizonte.';
    if (s.altura > -6) return ini + ' en Santalla: el sol está justo bajo el horizonte, al ' + rumbo(s.azimut) + '.';
    var l = luna(f, lat, lon);
    return ini + ' en Santalla: es de noche' + (l.alt > 0 && l.luz > 0.05 ? '; la luna está al ' + rumbo(l.az) + ', a ' + Math.round(l.alt) + '°.' : '.');
  }

  /* ============ interpolación monótona (Hermite, Fritsch-Butland), la misma de scripts/lugar-datos.py ============ */
  function monotona(ps, vs) {
    var n = ps.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d[i] = (vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]);
    m[0] = 0; m[n - 1] = 0;
    for (i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
      var h0 = ps[i] - ps[i - 1], h1 = ps[i + 1] - ps[i];
      m[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
    var k = 0;
    return function (p) {
      if (p <= ps[0]) return vs[0];
      if (p >= ps[n - 1]) return vs[n - 1];
      if (p < ps[k]) k = 0;
      while (k < n - 2 && p > ps[k + 1]) k++;
      var h = ps[k + 1] - ps[k], t = (p - ps[k]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * vs[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * vs[k + 1] + (t3 - t2) * h * m[k + 1];
    };
  }
  function lineal(xs, ys) {
    var k = 0, n = xs.length;
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      if (x < xs[k]) k = 0;
      while (k < n - 2 && x > xs[k + 1]) k++;
      return ys[k] + (ys[k + 1] - ys[k]) * (x - xs[k]) / (xs[k + 1] - xs[k]);
    };
  }
  function camino(vuelo) {
    var ps = vuelo.map(function (r) { return r.p; });
    var f = [0, 1, 2].map(function (k) { return monotona(ps, vuelo.map(function (r) { return r.pos[k]; })); });
    var g = [0, 1, 2].map(function (k) { return monotona(ps, vuelo.map(function (r) { return r.mira[k]; })); });
    var km = lineal(ps, vuelo.map(function (r) { return r.km; }));
    return function (p) { return { pos: [f[0](p), f[1](p), f[2](p)], mira: [g[0](p), g[1](p), g[2](p)], km: km(p) }; };
  }
  // el sitio en el que se está (el último ya pasado) y el siguiente
  function hitoEn(hitos, km) {
    var i = 0;
    for (var k = 0; k < hitos.length; k++) if (hitos[k].km_desde_casa <= km + 0.05) i = k;
    return { actual: hitos[i], indice: i, siguiente: hitos[i + 1] || null };
  }
  // el tramo (monte, valle, ría, costa) de un km
  function tramoEn(tramos, km) {
    for (var i = 0; i < tramos.length; i++) if (km < tramos[i].hasta - 1e-6) return i;
    return tramos.length - 1;
  }

  /* ============ alturas: PNG RGB → metros ============ */
  function cargarAlturas(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('alturas ' + r.status); return r.blob(); })
      .then(function (b) {
        var op = { colorSpaceConversion: 'none', premultiplyAlpha: 'none' };
        return (window.createImageBitmap ? createImageBitmap(b, op).catch(function () { return createImageBitmap(b); }) : Promise.reject(new Error('sin createImageBitmap')));
      })
      .then(function (bmp) {
        var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
        var g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
        var d = g.getImageData(0, 0, c.width, c.height).data, n = c.width * c.height, out = new Float32Array(n);
        for (var i = 0; i < n; i++) out[i] = (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100;
        if (bmp.close) bmp.close();
        return { w: c.width, h: c.height, data: out };
      });
  }
  function muestreador(r) {
    var sx = (r.w - 1) / (r.x1 - r.x0), sz = (r.h - 1) / (r.z1 - r.z0), w = r.w, h = r.h, a = r.data;
    return function (x, z) {
      var fx = lim((x - r.x0) * sx, 0, w - 1.0001), fz = lim((z - r.z0) * sz, 0, h - 1.0001);
      var i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * w + i;
      return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v;
    };
  }
  function pesoCaja(r, x, z, b) { var d = Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z); return lim(d / b, 0, 1); }

  /* ============ la sombra del relieve (en el navegador, sin GPU; como en Camín de Muniellos) ============ */
  function sombraRelieve(hFn, caja, W, H, az, alt, out, j0, j1, hMax) {
    var dx = Math.sin(az * RAD), dz = -Math.cos(az * RAD), tanS = Math.tan(alt * RAD);
    var pw = (caja.x1 - caja.x0) / W, ph = (caja.z1 - caja.z0) / H, wd = 0.0047 * (1 + tanS * tanS);
    for (var j = j0; j < j1; j++) {
      for (var i = 0; i < W; i++) {
        var luz = 0;
        if (alt > -1) {
          var x = caja.x0 + (i + 0.5) * pw, z = caja.z0 + (j + 0.5) * ph, y = hFn(x, z) + 2, t = 30, maxT = -10;
          while (t < 16000) {
            var a = (hFn(x + dx * t, z + dz * t) - y) / t;
            if (a > maxT) { maxT = a; if (maxT > tanS + wd) break; }
            if (y + (tanS + wd) * t > hMax) break;
            t += Math.min(t * 0.14 + 20, 260);
          }
          luz = suave(-wd, wd, tanS - maxT);
        }
        var k = (j * W + i) * 4, v = Math.round(luz * 255);
        out[k] = v; out[k + 1] = v; out[k + 2] = v; out[k + 3] = 255;
      }
    }
  }

  /* ============ texturas dibujadas (ligeras) ============ */
  function azar(semilla) { var s = semilla >>> 0 || 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function lienzo(lado, pintar, alto) { var c = document.createElement('canvas'); c.width = lado; c.height = alto || lado; pintar(c.getContext('2d'), lado, alto || lado); return c; }
  function ruidoPlano(g, L, r, k) {
    var im = g.getImageData(0, 0, L, L), d = im.data;
    for (var i = 0; i < d.length; i += 4) { var n = (r() - 0.5) * k; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(im, 0, 0);
  }
  // sus muros: lajas de pizarra y cuarcita en hiladas finas, pardas, grises y ocres, con junta oscura (fotos de la fachada)
  function texMuro(semilla) {
    return lienzo(512, function (g, L) {
      var r = azar(semilla);
      g.fillStyle = '#5a4c3e'; g.fillRect(0, 0, L, L);
      var y = 0;
      while (y < L) {
        var hh = 9 + r() * 12, x = -r() * 40;
        while (x < L + 40) {
          var ww = 26 + r() * 64, q = r();
          var base = q < 0.38 ? '#8a7258' : q < 0.62 ? '#6f6a64' : q < 0.82 ? '#a88a62' : '#5e5146';
          g.fillStyle = mezcla(base, r() < 0.5 ? '#3a322b' : '#c9b08a', r() * 0.3);
          g.fillRect(x + 1.2, y + 1.2 + (r() - 0.5) * 1.5, ww - 2.4, hh - 2.4);
          g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 1.2, y + hh - 3, ww - 2.4, 1.8);
          x += ww;
        }
        y += hh;
      }
      ruidoPlano(g, L, r, 14);
    });
  }
  // el tejado: pizarra en escama (losas de punta redonda en hiladas al tresbolillo), gris azulado
  function texEscama(semilla) {
    return lienzo(256, function (g, L) {
      var r = azar(semilla), fh = L / 8, ancho = L / 8;
      g.fillStyle = '#2a3038'; g.fillRect(0, 0, L, L);
      for (var j = -1; j < 9; j++) {
        var off = (j % 2) * ancho / 2;
        for (var i = -1; i < 9; i++) {
          var x = i * ancho + off, y = j * fh;
          g.fillStyle = mezcla('#56606b', r() < 0.5 ? '#3a414a' : '#7a848f', r() * 0.55);
          g.beginPath();
          g.moveTo(x + 1, y); g.lineTo(x + ancho - 1, y); g.lineTo(x + ancho - 1, y + fh * 0.9);
          g.arc(x + ancho / 2, y + fh * 0.9, ancho / 2 - 1, 0, Math.PI, false); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(10,12,16,.55)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x + ancho / 2, y + fh * 0.9, ancho / 2 - 1, 0, Math.PI, false); g.stroke();
        }
      }
      ruidoPlano(g, L, r, 10);
    });
  }
  function texMadera(base, semilla) {
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      for (var x = 0; x < L; x += 32) {
        g.fillStyle = mezcla(base, r() < 0.5 ? '#2a1a0e' : '#d39a5a', r() * 0.2); g.fillRect(x, 0, 31, L);
        g.fillStyle = 'rgba(20,10,4,.5)'; g.fillRect(x + 31, 0, 1.5, L);
      }
      for (var k = 0; k < 160; k++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '40,24,10' : '200,150,90') + ',' + (0.05 + r() * 0.1).toFixed(2) + ')'; g.fillRect(r() * L, r() * L, 1 + r() * 2, 20 + r() * 80); }
    });
  }
  function texRevoco(base, semilla) {
    return lienzo(256, function (g, L) {
      var r = azar(semilla); g.fillStyle = base; g.fillRect(0, 0, L, L);
      ruidoPlano(g, L, r, 9);
    });
  }
  function texBaldosa(semilla) {             // la terraza: baldosa de barro rojo
    return lienzo(128, function (g, L) {
      var r = azar(semilla), n = 4, t = L / n;
      g.fillStyle = '#6b3a28'; g.fillRect(0, 0, L, L);
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { g.fillStyle = mezcla('#a65a3c', r() < 0.5 ? '#7d4330' : '#bf7452', r() * 0.4); g.fillRect(i * t + 1, j * t + 1, t - 2, t - 2); }
      ruidoPlano(g, L, r, 8);
    });
  }
  function texTejado(semilla) {             // hileras neutras: el color de cada tejado de A Rúa lo pone la ortofoto
    return lienzo(128, function (g, L) {
      var r = azar(semilla); g.fillStyle = '#e4e2de'; g.fillRect(0, 0, L, L);
      for (var j = 0; j < 8; j++) { g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(0, (j + 1) * L / 8 - 2, L, 2); }
      ruidoPlano(g, L, r, 20);
    });
  }

  /* ============ el mapa (SVG sobre la imagen del mapa; lo usan el plan B y el mapa pequeño del vuelo) ============ */
  // lat/lon → píxeles del mapa (la imagen va en metros locales desde la casa: x al este, z al sur; norte arriba)
  function proyMapa(M) {
    var kx = M.kx, kz = M.kz, la0 = M.lat, lo0 = M.lon, mp = M.mapa;
    return function (lon, lat) {
      var x = (lon - lo0) * kx, z = (la0 - lat) * kz;
      return [(x - mp.x0) / (mp.x1 - mp.x0) * mp.w, (z - mp.z0) / (mp.z1 - mp.z0) * mp.h];
    };
  }
  function trazo(puntos, px, cerrar) {
    var s = '', ant = null;
    for (var i = 0; i < puntos.length; i++) {
      var q = px(puntos[i][0], puntos[i][1]);
      if (ant && Math.abs(q[0] - ant[0]) < 0.6 && Math.abs(q[1] - ant[1]) < 0.6 && i < puntos.length - 1) continue;
      s += (s ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); ant = q;
    }
    return s + (cerrar ? 'Z' : '');
  }

  /* ============ módulo ============ */
  function montar(el, opciones) {
    opciones = opciones || {};
    var q = new URLSearchParams(location.search);
    var reduce = opciones.movimiento === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sobria = opciones.densidad === 'sobria';
    var movil = matchMedia('(max-width: 820px)').matches || matchMedia('(pointer: coarse)').matches;
    var ahorro = !!(navigator.connection && navigator.connection.saveData);
    var ligera = q.has('ligera');
    var forzar3d = q.get('lugar') === '3d';                                       // solo para pruebas
    var automatizado = !!navigator.webdriver && !forzar3d;                         // Playwright: nunca pinta el 3D
    var sinWebgl = opciones.webgl === false || q.has('sin-webgl') || automatizado;
    if (!sinWebgl && !sobria && !reduce && !forzar3d) {
      try { var cv0 = document.createElement('canvas'); sinWebgl = !cv0.getContext('webgl2'); } catch (e) { sinWebgl = true; }
    }
    var puede3d = !sinWebgl && !sobria && !reduce;
    var auto3d = puede3d && !movil && !ahorro;
    var fijada = A.deprueba !== undefined ? !!A.deprueba : (q.has('hora') || q.has('fecha'));
    var respaldo = el.innerHTML;
    var estado = { modo: 'plano', destruido: false, error3d: null, cargado: false, p: 0, pVis: 0, km: 0, calidad: 0, hito: '', tramo: -1, fase: '' };
    var escuchas = [];
    var escucha = function (o, ev, fn, op) { o.addEventListener(ev, fn, op); escuchas.push(function () { o.removeEventListener(ev, fn, op); }); };
    var t3 = null, R = null, RES = null, M = null, cargando = null, intervalo = 0, planoB = null, mini = null;

    /* ---------- DOM ---------- */
    el.classList.add('lugar-mod');
    el.innerHTML =
      '<div class="lugar__pista">' +
        '<div class="lugar__escenario">' +
          '<p class="lugar__sr" data-l="resumen"></p>' +
          '<p class="lugar__botones"><button type="button" class="lugar__btn lugar__btn--suave" data-l="saltar">Saltar el vuelo</button>' +
          '<button type="button" class="lugar__btn lugar__btn--suave" data-l="aplano">Ver el mapa</button></p>' +
          '<div class="lugar__espera" data-l="espera"><p class="lugar__espera-t">Del monte al mar</p><p class="lugar__aviso" data-l="aviso" role="status"></p></div>' +
          '<div class="lugar__rotulos" aria-hidden="true"></div>' +
          '<div class="lugar__hud" aria-hidden="true">' +
            '<p class="lugar__fase" data-l="fase"></p>' +
            '<p class="lugar__donde"><b data-l="donde"></b><span data-l="dondeSub"></span></p>' +
          '</div>' +
          '<div class="lugar__mini" data-l="mini" aria-hidden="true"></div>' +
          '<p class="lugar__cielo" data-l="cielo3d"></p>' +
          '<p class="lugar__creditos">Relieve y ortofoto: IGN (CC BY 4.0) · Carretera, nombres y límite de la Reserva: OpenStreetMap (ODbL) · Casa: Catastro</p>' +
        '</div>' +
      '</div>' +
      '<div class="lugar__planob">' +
        '<div class="lugar__cifras" data-l="cifras"></div>' +
        '<div class="lugar__plano">' +
          '<figure class="lugar__mapa" data-l="mapa"></figure>' +
          '<div class="lugar__lado">' +
            '<p class="lugar__tramos-t" id="lugar-tramos-t">El camino, por tramos</p>' +
            '<div class="lugar__tramos" data-l="tramos" role="group" aria-labelledby="lugar-tramos-t"></div>' +
            '<div class="lugar__lectura" data-l="lectura" aria-live="polite"></div>' +
            '<ol class="lugar__sitios" data-l="sitios"></ol>' +
          '</div>' +
        '</div>' +
        '<p class="lugar__cielo" data-l="cielo2d"></p>' +
        '<p class="lugar__acciones"><button type="button" class="lugar__btn" data-l="a3d" hidden>Ver el vuelo en 3D</button></p>' +
      '</div>' +
      '<p class="lugar__fuente">Relieve MDT05 y MDT25 y ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0), a escala real y sin exagerar. Carretera, nombres y límite de la Reserva de la Biosfera © colaboradores de OpenStreetMap (ODbL; el límite viene del Instituto de Estudos do Territorio y del MITECO); kilómetros y minutos calculados con OSRM. Planta de la casa © Dirección General del Catastro. El sol y la luna se calculan en tu navegador para Santalla.</p>';
    var $ = function (k, raiz) { return (raiz || el).querySelector('[data-l="' + k + '"]'); };
    var pista = el.querySelector('.lugar__pista'), escenario = el.querySelector('.lugar__escenario');
    var capaRot = el.querySelector('.lugar__rotulos');
    var aviso = $('aviso');
    var avisar = function (t) { aviso.textContent = t || ''; };

    function ponModo(m) {
      estado.modo = m;
      el.dataset.modo = m;
      $('a3d').hidden = !(puede3d && m === 'plano' && !estado.error3d);
      if (t3) t3.activo(m === '3d');
    }

    /* ---------- el cielo de ahora (texto) ---------- */
    function ponCielo() {
      if (!M) return;
      var f = ahora(), t = fraseCielo(f, M.lat, M.lon, fijada);
      $('cielo3d').textContent = t; $('cielo2d').textContent = t + (puede3d ? ' En el vuelo en 3D, la luz y las sombras del relieve son las de este momento.' : '');
      if (t3) t3.luces(f);
    }

    /* ---------- el mapa (plan B) y su versión pequeña para el vuelo ---------- */
    function svgMapa(grande) {
      var mp = M.mapa, px = proyMapa(M), W = mp.w, H = mp.h;
      var anillos = RES.anillos.map(function (a) { return trazo(a, px, true); }).join('');
      var ruta = trazo(R.ruta.map(function (p) { return [p[0], p[1]]; }), px, false);
      var s = '<svg class="lugar__mapa-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" ' + (grande ? 'role="img" aria-label="Mapa del camino de la casa, en Santalla, a la Playa de las Catedrales, con el norte arriba: ' + coma(R.km) + ' kilómetros dentro del límite de la Reserva de la Biosfera"' : 'aria-hidden="true"') + '>' +
        '<image href="' + BASE + mp.archivos[grande && !movil ? 'alta' : 'baja'] + VER + '" x="0" y="0" width="' + W + '" height="' + H + '"/>' +
        '<path class="lugar__fuera" fill-rule="evenodd" d="M-40 -40H' + (W + 40) + 'V' + (H + 40) + 'H-40Z' + anillos + '"/>' +
        '<path class="lugar__limite" d="' + anillos + '"/>' +
        '<path class="lugar__ruta-fondo" d="' + ruta + '"/><path class="lugar__ruta" data-l="' + (grande ? 'rutaG' : 'rutaM') + '" d="' + ruta + '"/>' +
        '<path class="lugar__ruta-tramo" data-l="' + (grande ? 'tramoG' : 'tramoM') + '" d=""/>';
      if (grande) {
        M.lugares.forEach(function (l) { var p = px(l.lon, l.lat); s += '<text class="lugar__lugar lugar__lugar--' + l.tipo + '" x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '" text-anchor="middle">' + esc(l.nombre) + '</text>'; });
        var pr = px(M.rotuloReserva[0], M.rotuloReserva[1]);
        s += '<text class="lugar__lugar lugar__lugar--limite" x="' + pr[0].toFixed(1) + '" y="' + pr[1].toFixed(1) + '" text-anchor="middle">Límite de la Reserva</text>';
      }
      R.hitos.forEach(function (h, i) {
        var p = px(h.lon, h.lat), fin = h.tipo === 'casa' || h.tipo === 'destino';
        s += '<circle class="lugar__punto es-' + h.tipo + '" data-i="' + i + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (fin ? (grande ? 9 : 14) : (grande ? 5.5 : 0)) + '"/>';
      });
      s += '<circle class="lugar__yo" data-l="' + (grande ? 'yoG' : 'yoM') + '" cx="-99" cy="-99" r="' + (grande ? 11 : 22) + '"/>';
      s += '<g class="lugar__norte" transform="translate(' + (W - 46) + ' 58)"><path d="M0 18V-18M-8 -6L0 -18L8 -6"/><text y="40" text-anchor="middle">N</text></g></svg>';
      return s;
    }
    function tramoPath(t) {
      var px = proyMapa(M), pts = R.ruta.filter(function (p) { return p[3] >= t.desde - 0.01 && p[3] <= t.hasta + 0.01; });
      return trazo(pts.map(function (p) { return [p[0], p[1]]; }), px, false);
    }
    function montarPlano() {
      var caja = $('mapa'), px = proyMapa(M);
      caja.innerHTML = '<div class="lugar__mapa-marco">' + svgMapa(true) +
        '<div class="lugar__mapa-botones">' + R.hitos.map(function (h, i) {
          var p = px(h.lon, h.lat);
          return '<button type="button" class="lugar__marca es-' + h.tipo + '" data-i="' + i + '" style="left:' + (p[0] / M.mapa.w * 100).toFixed(2) + '%;top:' + (p[1] / M.mapa.h * 100).toFixed(2) + '%"><span class="lugar__sr">' + esc(h.nombre) + ', km ' + coma(h.km_desde_casa) + '</span></button>';
        }).join('') + '</div></div>' +
        '<figcaption>El camino real en coche (OSRM), sobre la ortofoto y el relieve del IGN, con el norte arriba. La línea clara es el límite de la Reserva de la Biosfera; lo sombreado, lo que queda fuera.</figcaption>';
      var dentro = R.reserva_biosfera && R.reserva_biosfera.rutaDentro;
      $('cifras').innerHTML =
        '<p><b>' + coma(R.km) + '</b><span>km en coche hasta la playa</span></p>' +
        '<p><b>' + R.minutos + '</b><span>min sin tráfico (OSRM)</span></p>' +
        '<p><b>' + miles(R.cotaMax) + '</b><span>m, lo más alto del camino (km ' + coma(R.kmCotaMax) + ')</span></p>' +
        '<p><b>' + (dentro ? '100 %' : miles(RES.areaKm2)) + '</b><span>' + (dentro ? 'del camino, dentro de la Reserva de la Biosfera' : 'km² de Reserva de la Biosfera') + '</span></p>';
      $('tramos').innerHTML = M.tramos.map(function (t, i) { return '<button type="button" class="lugar__tramo" data-t="' + i + '" aria-pressed="false"><span class="lugar__tramo-n">' + (i + 1) + '</span>' + esc(t.nombre) + '</button>'; }).join('');
      $('sitios').innerHTML = R.hitos.map(function (h) {
        return '<li class="es-' + h.tipo + '"><span class="lugar__sitio-km">' + (h.tipo === 'casa' ? 'km 0' : 'km ' + coma(h.km_desde_casa)) + '</span><b>' + esc(h.nombre) + '</b>' + (h.detalle ? '<small>' + esc(h.detalle) + '</small>' : '') + '</li>';
      }).join('');
      var tramoG = $('tramoG', caja), yo = $('yoG', caja), botones = [].slice.call($('tramos').querySelectorAll('button')), marcas = [].slice.call(caja.querySelectorAll('.lugar__marca')), act = -1;
      function elegir(i) {
        act = i;
        var t = M.tramos[i];
        botones.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
        tramoG.setAttribute('d', tramoPath(t));
        $('lectura').innerHTML = '<p class="lugar__lectura-t"><b>' + esc(t.nombre) + '</b> · km ' + coma(t.desde) + ' a ' + coma(t.hasta) + '</p><p>' + esc(t.texto) + '</p>';
        marcas.forEach(function (b) { var h = R.hitos[+b.dataset.i]; b.classList.toggle('es-tramo', h.km_desde_casa >= t.desde - 0.05 && h.km_desde_casa <= t.hasta + 0.05); });
        yo.setAttribute('cx', -99);
        estado.tramo = i;
      }
      function sitio(i) {
        var h = R.hitos[i], p = px(h.lon, h.lat);
        yo.setAttribute('cx', p[0].toFixed(1)); yo.setAttribute('cy', p[1].toFixed(1));
        $('lectura').innerHTML = '<p class="lugar__lectura-t"><b>' + esc(h.nombre) + '</b> · ' + (h.tipo === 'casa' ? 'km 0 · ' + h.cota + ' m' : 'km ' + coma(h.km_desde_casa) + ' de ' + coma(R.km) + ' · ' + h.cota + ' m') + '</p><p>' + esc(h.detalle || (h.tipo === 'casa' ? 'A Rúa, Santalla: de aquí sale el camino.' : 'De paso, por la carretera.')) + '</p>';
        estado.hito = h.nombre;
      }
      escucha($('tramos'), 'click', function (e) { var b = e.target.closest('button[data-t]'); if (b) elegir(+b.dataset.t); });
      escucha(caja, 'click', function (e) { var b = e.target.closest('button[data-i]'); if (b) sitio(+b.dataset.i); });
      elegir(0);
      return { elegir: elegir, sitio: sitio };
    }
    function montarMini() {
      var caja = $('mini');
      caja.innerHTML = svgMapa(false);
      var px = proyMapa(M), yo = $('yoM', caja), tr = $('tramoM', caja), kmLon = lineal(R.ruta.map(function (p) { return p[3]; }), R.ruta.map(function (p) { return p[0]; })), kmLat = lineal(R.ruta.map(function (p) { return p[3]; }), R.ruta.map(function (p) { return p[1]; }));
      var andadoPts = function (km) { return R.ruta.filter(function (p) { return p[3] <= km; }).map(function (p) { return [p[0], p[1]]; }).concat([[kmLon(km), kmLat(km)]]); };
      var ultimo = -1;
      return { mover: function (km, enRuta) {
        if (Math.abs(km - ultimo) < 0.05 && enRuta === caja.dataset.ruta) return;
        ultimo = km; caja.dataset.ruta = enRuta;
        var p = enRuta === '1' ? px(kmLon(km), kmLat(km)) : px(M.lon, M.lat);
        yo.setAttribute('cx', p[0].toFixed(1)); yo.setAttribute('cy', p[1].toFixed(1));
        tr.setAttribute('d', enRuta === '1' && km > 0.05 ? trazo(andadoPts(km), px, false) : '');
      } };
    }

    /* ---------- datos ---------- */
    var pDatos = Promise.all([URL_RUTA, URL_RES, URL_MAPA].map(function (u) {
      return fetch(u).then(function (r) { if (!r.ok) throw new Error(u.split('/').pop() + ' ' + r.status); return r.json(); });
    })).then(function (r) {
      R = r[0]; RES = r[1]; M = r[2];
      if (estado.destruido) return null;
      $('resumen').textContent = 'Vuelo en 3D sobre el relieve real: sale de la casa, en A Rúa (Santalla), sube sobre Los Oscos hasta ver el límite de la Reserva de la Biosfera Río Eo, Oscos y Terras de Burón y sigue por el aire la carretera hasta la Playa de las Catedrales: ' +
        coma(R.km) + ' kilómetros, unos ' + R.minutos + ' minutos en coche, por ' + R.hitos.slice(1, -1).map(function (h) { return h.nombre + ' (km ' + coma(h.km_desde_casa) + ')'; }).join(', ') + '. Todo el camino va por dentro de la Reserva. El vuelo avanza al bajar por la página; con «Saltar el vuelo» se pasa de largo.';
      planoB = montarPlano(); mini = montarMini();
      ponCielo();
      return M;
    });
    pDatos.catch(function (e) {
      console.warn('Lugar: sin datos', e);
      if (!estado.destruido) { el.classList.remove('lugar-mod'); delete el.dataset.modo; el.innerHTML = respaldo; estado.destruido = true; }
    });

    /* ---------- el 3D ---------- */
    function cargar3d() {
      if (t3) return Promise.resolve(t3);
      if (cargando) return cargando;
      avisar('Cargando el relieve de Los Oscos y la ría del Eo…');
      var hiDef = !movil && !ahorro && !ligera;
      cargando = pDatos.then(function () {
        return fetch(URL_ESC).then(function (r) { if (!r.ok) throw new Error('lugar-escena.json ' + r.status); return r.json(); });
      }).then(function (m) {
        var RR = m.rasters, v = hiDef ? RR.corredor : RR.corredor60;
        return Promise.all([
          import(THREE_URL),
          cargarAlturas(BASE + v.archivo + VER), cargarAlturas(BASE + RR.casa.archivo + VER), cargarAlturas(BASE + RR.catedrales.archivo + VER), cargarAlturas(BASE + RR.lejos.archivo + VER),
        ]).then(function (r) {
          if (estado.destruido) return null;
          var RX = {};
          [['corredor', v], ['casa', RR.casa], ['catedrales', RR.catedrales], ['lejos', RR.lejos]].forEach(function (x, i) { var b = r[i + 1]; RX[x[0]] = Object.assign({}, x[1], { w: b.w, h: b.h, data: b.data }); });
          return crear3d(r[0], m, RX, hiDef);
        });
      }).then(function (t) { return t; }, function (e) {
        estado.error3d = String((e && e.message) || e);
        console.warn('Lugar: el 3D no está disponible:', e);
        avisar(''); cargando = null; ponModo('plano');
        return null;
      });
      return cargando;
    }

    function crear3d(THREE, m, RX, hiDef) {
      var cv = document.createElement('canvas');
      cv.className = 'lugar__lienzo'; cv.setAttribute('aria-hidden', 'true');
      escenario.insertBefore(cv, escenario.firstChild);
      var ren = new THREE.WebGLRenderer({ canvas: cv, antialias: hiDef, powerPreference: 'high-performance', alpha: false, stencil: false });
      var topeDPR = function () { return estado.calidad >= 1 ? 1 : (movil ? 1.25 : 1.5); };
      ren.setPixelRatio(Math.min(devicePixelRatio || 1, topeDPR()));
      ren.outputColorSpace = THREE.SRGBColorSpace;
      ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.shadowMap.autoUpdate = false;
      var anis = Math.min(8, ren.capabilities.getMaxAnisotropy());
      var esc3 = new THREE.Scene();
      var cam = new THREE.PerspectiveCamera(46, 1.6, 1, 420000);
      var disponer = [];
      var guarda = function (o) { disponer.push(o); return o; };
      var i, j;
      var CAS = m.casa, DES = m.destino, CJ = m.caja, TR = m.tramos;
      var estilo = getComputedStyle(el);
      var colorDe = function (v, def) { var c = (estilo.getPropertyValue(v) || '').trim(); return /^#[0-9a-f]{6}$/i.test(c) ? c : def; };
      var COL_TRAZO = mezcla(colorDe('--acento', colorDe('--ardilla', '#c8743a')), '#ffffff', 0.12);
      var COL_LIMITE = '#e9f3c6';

      /* --- alturas: corredor (30 m; 60 en el móvil), la casa (4 m), Las Catedrales (6 m) y lejos (250 m). A escala real. --- */
      var hV = muestreador(RX.corredor), hC = muestreador(RX.casa), hT = muestreador(RX.catedrales), hL = muestreador(RX.lejos);
      function altura(x, z) {
        if (x <= CJ.x0 || x >= CJ.x1 || z <= CJ.z0 || z >= CJ.z1) return Math.max(0, hL(x, z));
        var h = hV(x, z), w = pesoCaja(RX.casa, x, z, 60);
        if (w > 0) return lerp(h, hC(x, z), w);
        w = pesoCaja(RX.catedrales, x, z, 60);
        return w > 0 ? lerp(h, hT(x, z), w) : h;
      }
      var hMax = 0; for (i = 0; i < RX.corredor.data.length; i += 7) if (RX.corredor.data[i] > hMax) hMax = RX.corredor.data[i];
      hMax += 30;

      /* --- la sombra del relieve: una textura que se rehace en el navegador (por tandas) solo cuando el sol cambia --- */
      var SW = hiDef ? 300 : 150, SH = hiDef ? 640 : 320;
      var sDatos = new Uint8Array(SW * SH * 4).fill(255), sTrabajo = new Uint8Array(SW * SH * 4);
      var sTex = guarda(new THREE.DataTexture(sDatos, SW, SH, THREE.RGBAFormat, THREE.UnsignedByteType));
      sTex.minFilter = sTex.magFilter = THREE.LinearFilter; sTex.generateMipmaps = false; sTex.flipY = false; sTex.needsUpdate = true;
      var uSom = { sRelieve: { value: sTex }, scRelieve: { value: new THREE.Vector4(CJ.x0, CJ.z0, CJ.x1, CJ.z1) } };
      var sombra = { tarea: 0, fila: 0, az: 0, alt: 0, lista: false, veces: 0, pend: null };
      function pasoSombra() {
        sombra.tarea = 0;
        if (estado.destruido) return;
        var t0 = performance.now();
        while (sombra.fila < SH && performance.now() - t0 < 9) {
          var j1 = Math.min(SH, sombra.fila + 6);
          sombraRelieve(altura, CJ, SW, SH, sombra.az, sombra.alt, sTrabajo, sombra.fila, j1, hMax);
          sombra.fila = j1;
        }
        if (sombra.fila < SH) { sombra.tarea = setTimeout(pasoSombra, 0); return; }
        sDatos.set(sTrabajo); sTex.needsUpdate = true; sombra.lista = true; sombra.veces++;
        if (sombra.pend) { var n = sombra.pend; sombra.pend = null; pideSombra(n[0], n[1]); }
        pedir(true);
      }
      function pideSombra(az, alt) {
        if (sombra.tarea) { sombra.pend = [az, alt]; return; }
        sombra.az = az; sombra.alt = alt; sombra.fila = 0;
        sombra.tarea = setTimeout(pasoSombra, 0);
      }
      // Lambert + la sombra del relieve en la luz direccional (sol o luna); el suelo, además, funde la ortofoto de detalle
      function parchea(mat, cerca) {
        var u = cerca ? { mapCerca: { value: null }, cerCaja: { value: new THREE.Vector4(0, 0, 1, 1) }, cercaListo: { value: 0 } } : null;
        mat.userData.u = u;
        mat.onBeforeCompile = function (sh) {
          Object.assign(sh.uniforms, uSom); if (u) Object.assign(sh.uniforms, u);
          sh.vertexShader = 'varying vec3 vMundo;\n' + sh.vertexShader.replace('#include <begin_vertex>', [
            '#include <begin_vertex>',
            'vec4 mw_ = vec4( transformed, 1.0 );',
            '#ifdef USE_INSTANCING', 'mw_ = instanceMatrix * mw_;', '#endif',
            'vMundo = ( modelMatrix * mw_ ).xyz;'].join('\n'));
          var luces = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',
            'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= factorRelieve;');
          var fs = sh.fragmentShader.replace('#include <lights_fragment_begin>',
            'vec2 uvRelieve = clamp( ( vMundo.xz - scRelieve.xy ) / ( scRelieve.zw - scRelieve.xy ), 0.0, 1.0 );\nfloat factorRelieve = texture2D( sRelieve, uvRelieve ).r;\n' + luces);
          if (u) fs = fs.replace('#include <map_fragment>', [
            '#ifdef USE_MAP',
            '  vec4 texelSuelo = texture2D( map, vMapUv );',
            '  vec2 cu = ( vMundo.xz - cerCaja.xy ) / ( cerCaja.zw - cerCaja.xy );',
            '  float wCerca = cercaListo * smoothstep( 0.0, 0.12, min( min( cu.x, 1.0 - cu.x ), min( cu.y, 1.0 - cu.y ) ) );',
            '  vec4 texelCerca = texture2D( mapCerca, clamp( vec2( cu.x, 1.0 - cu.y ), 0.0, 1.0 ) );',
            '  texelSuelo = mix( texelSuelo, texelCerca, wCerca );',
            // la ortofoto trae las sombras del día del vuelo: se aclaran un poco los oscuros (las de ahora las pone el relieve)
            '  texelSuelo.rgb = pow( texelSuelo.rgb, vec3( 0.88 ) );',
            '  diffuseColor *= texelSuelo;',
            '#endif'].join('\n'));
          sh.fragmentShader = 'varying vec3 vMundo;\nuniform sampler2D sRelieve;\nuniform vec4 scRelieve;\n' + (u ? 'uniform sampler2D mapCerca;\nuniform vec4 cerCaja;\nuniform float cercaListo;\n' : '') + fs;
          mat.userData.sh = sh;
        };
        mat.customProgramCacheKey = function () { return cerca ? 'veredas-suelo' : 'veredas-relieve'; };
        return mat;
      }

      /* --- texturas del suelo: la base (todo el corredor) y, según se acerca la cámara, la de cada bloque --- */
      var ldr = new THREE.TextureLoader(), pendientes = 0, tListo = performance.now() + 9000;
      var cargaTex = function (url, alListo) {
        pendientes++;
        return ldr.load(url, function (t) { if (estado.destruido) { t.dispose(); return; } t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; guarda(t); if (alListo) alListo(t); pendientes--; pedir(true); },
          undefined, function () { pendientes--; console.warn('Lugar: no carga', url); pedir(true); });
      };
      var O = m.orto, cal = hiDef ? 'alta' : 'baja';
      var NBX = O.nbx, NBZ = O.nbz, BW = (CJ.x1 - CJ.x0) / NBX, BH = (CJ.z1 - CJ.z0) / NBZ;
      var cajaV4 = function (o) { return new THREE.Vector4(o.x0, o.z0, o.x1, o.z1); };
      var texBase = null, matPar = [];
      var bloques = O.bloques.map(function (b) {
        var mat = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5f6a55' })), true);
        return { b: b, mat: mat, cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, pedido: false, pos: [], uv: [], nor: [], idx: [], n: 0 };
      });
      cargaTex(BASE + O.base.archivos[cal] + VER, function (t) { texBase = t; bloques.forEach(function (B) { if (!B.mat.map) { B.mat.map = t; B.mat.color.set('#ffffff'); B.mat.needsUpdate = true; } }); matPar.forEach(function (mp) { if (!mp.map) { mp.map = t; mp.color.set('#ffffff'); mp.needsUpdate = true; } }); });
      var enCola = 0, nBloques = 0;
      function pideBloques(x, z, hc) {              // los bloques a menos de 7 km de lo que se mira, si la cámara va baja
        if (enCola >= 2 || hc > 4500) return;
        var mejor = null, dm = 7000;
        bloques.forEach(function (B) { if (B.b.archivos && !B.pedido) { var d = Math.hypot(B.cx - x, B.cz - z); if (d < dm) { dm = d; mejor = B; } } });
        if (!mejor) return;
        mejor.pedido = true; enCola++;
        var fin = function () { enCola--; };
        pendientes++;
        ldr.load(BASE + mejor.b.archivos[cal] + VER, function (t) {
          pendientes--; fin(); if (estado.destruido) { t.dispose(); return; }
          t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = anis; guarda(t);
          // las UV del suelo van en coordenadas de todo el corredor: la textura del bloque se coloca con repeat/offset
          t.repeat.set(NBX, NBZ); t.offset.set(-mejor.b.i, mejor.b.j + 1 - NBZ);
          mejor.mat.map = t; mejor.mat.color.set('#ffffff'); nBloques++; pedir(true);
        }, undefined, function () { pendientes--; fin(); pedir(true); });
      }
      // las dos ortofotos de detalle (la casa y Las Catedrales): se funden en el sombreado del suelo
      var cercas = [{ o: O.casa, tex: null, pedido: false }, { o: O.catedrales, tex: null, pedido: false }];
      function ponCerca(mat, x0, z0, x1, z1) {
        cercas.forEach(function (c) { if (x1 > c.o.x0 && x0 < c.o.x1 && z1 > c.o.z0 && z0 < c.o.z1) { mat.userData.cerca = c; mat.userData.u.cerCaja.value.copy(cajaV4(c.o)); if (c.tex) { mat.userData.u.mapCerca.value = c.tex; mat.userData.u.cercaListo.value = 1; } } });
      }
      function pideCerca(c) {
        if (c.pedido) return; c.pedido = true;
        cargaTex(BASE + c.o.archivos[cal] + VER, function (t) { c.tex = t; bloques.map(function (B) { return B.mat; }).concat(matPar).forEach(function (mt) { if (mt.userData.cerca === c) { mt.userData.u.mapCerca.value = t; mt.userData.u.cercaListo.value = 1; } }); });
      }

      /* --- el relieve: teselas de 480 m, más finas junto a la carretera; dos parches finos (la casa y Las Catedrales) --- */
      var TES = CJ.tes, NTX = Math.round((CJ.x1 - CJ.x0) / TES), NTZ = Math.round((CJ.z1 - CJ.z0) / TES);
      var cinta = m.cinta, pasoTes = new Float32Array(NTX * NTZ);
      var PASOS = hiDef ? [[550, 30], [2000, 60], [5000, 120]] : [[800, 60], [3000, 120]], RESTO = hiDef ? 240 : 240;
      var CT = O.catedrales;
      var HUECOS = [[-120, -120, 120, 120, hiDef ? 2.5 : 5], [CT.x0, CT.z0, CT.x1, CT.z1, hiDef ? 8 : 12]];
      var enHueco = function (x, z, s) { for (var k = 0; k < HUECOS.length; k++) { var hh = HUECOS[k]; if (x >= hh[0] - 0.01 && x + s <= hh[2] + 0.01 && z >= hh[1] - 0.01 && z + s <= hh[3] + 0.01) return k + 1; } return 0; };
      var normalEn = function (x, z, d, out, o) {
        var nx = (altura(x - d, z) - altura(x + d, z)) / (2 * d), nz = (altura(x, z - d) - altura(x, z + d)) / (2 * d), l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
        out[o] = nx * l; out[o + 1] = l; out[o + 2] = nz * l;
      };
      // una rejilla regular (nx × nz celdas de paso s) con faldón; la mete en el lote B (pos, uv, nor, idx)
      function rejilla(B, x0, z0, nx, nz, s, saltar, faldon, uvFn) {
        var base = B.n, nv = nx + 1, ii, jj, nor = [0, 0, 0];
        for (jj = 0; jj <= nz; jj++) for (ii = 0; ii <= nx; ii++) {
          var x = x0 + ii * s, z = z0 + jj * s;
          B.pos.push(x, altura(x, z), z); uvFn(B.uv, x, z);
          normalEn(x, z, Math.max(s, 10), nor, 0); B.nor.push(nor[0], nor[1], nor[2]);
        }
        B.n += nv * (nz + 1);
        for (jj = 0; jj < nz; jj++) for (ii = 0; ii < nx; ii++) {
          if (saltar && saltar(x0 + ii * s, z0 + jj * s, s)) continue;
          var a = base + jj * nv + ii, b = a + 1, c = a + nv, d = c + 1;
          B.idx.push(a, c, b, b, c, d);
        }
        // el borde baja como una pared: tapa las rendijas entre teselas de distinto paso
        var borde = [];
        for (ii = 0; ii <= nx; ii++) borde.push(ii);
        for (jj = 1; jj <= nz; jj++) borde.push(jj * nv + nx);
        for (ii = nx - 1; ii >= 0; ii--) borde.push(nz * nv + ii);
        for (jj = nz - 1; jj > 0; jj--) borde.push(jj * nv);
        var f0 = B.n;
        borde.forEach(function (v) {
          var k = (base + v) * 3, ku = (base + v) * 2;
          B.pos.push(B.pos[k], B.pos[k + 1] - faldon, B.pos[k + 2]); B.uv.push(B.uv[ku], B.uv[ku + 1]); B.nor.push(B.nor[k], B.nor[k + 1], B.nor[k + 2]);
        });
        B.n += borde.length;
        for (var q2 = 0; q2 < borde.length; q2++) {
          var v0 = base + borde[q2], v1 = base + borde[(q2 + 1) % borde.length], w0 = f0 + q2, w1 = f0 + (q2 + 1) % borde.length;
          B.idx.push(v0, w0, v1, v1, w0, w1, v0, v1, w0, v1, w1, w0);
        }
      }
      var uvCaja = function (uv, x, z) { uv.push((x - CJ.x0) / (CJ.x1 - CJ.x0), 1 - (z - CJ.z0) / (CJ.z1 - CJ.z0)); };
      function geoDe(B) {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.pos), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.nor), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(B.uv), 2));
        g.setIndex(B.n > 65535 ? new THREE.Uint32BufferAttribute(B.idx, 1) : new THREE.Uint16BufferAttribute(B.idx, 1));
        g.computeBoundingSphere();
        B.pos = B.uv = B.nor = B.idx = null;
        return guarda(g);
      }
      for (j = 0; j < NTZ; j++) for (i = 0; i < NTX; i++) {
        var tx0 = CJ.x0 + i * TES, tz0 = CJ.z0 + j * TES, tcx = tx0 + TES / 2, tcz = tz0 + TES / 2, dmin = 1e9;
        for (var c4 = 0; c4 < cinta.length; c4 += 4) { var dd = Math.hypot(cinta[c4][0] - tcx, cinta[c4][1] - tcz); if (dd < dmin) dmin = dd; }
        var s = RESTO; for (var pp = 0; pp < PASOS.length; pp++) if (dmin < PASOS[pp][0]) { s = PASOS[pp][1]; break; }
        pasoTes[j * NTX + i] = s;
        var B = bloques[Math.min(NBZ - 1, Math.floor((tcz - CJ.z0) / BH)) * NBX + Math.min(NBX - 1, Math.floor((tcx - CJ.x0) / BW))];
        rejilla(B, tx0, tz0, TES / s, TES / s, s, enHueco, Math.max(12, s * 0.45), uvCaja);
      }
      var suelo = new THREE.Group(); esc3.add(suelo);
      bloques.forEach(function (B) {
        if (!B.n) return;
        ponCerca(B.mat, B.b.x0, B.b.z0, B.b.x1, B.b.z1);
        var me = new THREE.Mesh(geoDe(B), B.mat); me.name = 'bloque ' + B.b.i + '-' + B.b.j; suelo.add(me);
      });
      HUECOS.forEach(function (hh, k) {
        var mat = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5f6a55' })), true), B = { pos: [], uv: [], nor: [], idx: [], n: 0 };
        matPar.push(mat); ponCerca(mat, hh[0], hh[1], hh[2], hh[3]);
        rejilla(B, hh[0], hh[1], Math.round((hh[2] - hh[0]) / hh[4]), Math.round((hh[3] - hh[1]) / hh[4]), hh[4], null, 8, uvCaja);
        var me = new THREE.Mesh(geoDe(B), mat); me.name = 'parche ' + k; me.receiveShadow = k === 0; suelo.add(me);
      });
      // la altura de la MALLA en un punto (no la del MDT): la cinta y el límite se apoyan en los triángulos que se pintan
      function alturaMalla(x, z) {
        if (x <= CJ.x0 || x >= CJ.x1 || z <= CJ.z0 || z >= CJ.z1) return altura(x, z);
        var k = enHueco(x, z, 0), s = k ? HUECOS[k - 1][4] : pasoTes[Math.min(NTZ - 1, Math.floor((z - CJ.z0) / TES)) * NTX + Math.min(NTX - 1, Math.floor((x - CJ.x0) / TES))];
        var ox = k ? HUECOS[k - 1][0] : CJ.x0, oz = k ? HUECOS[k - 1][1] : CJ.z0;
        var gx = Math.floor((x - ox) / s), gz = Math.floor((z - oz) / s), xa = ox + gx * s, za = oz + gz * s, fx = (x - xa) / s, fz = (z - za) / s;
        var hb = altura(xa + s, za), hc = altura(xa, za + s);
        if (fx + fz <= 1) { var ha = altura(xa, za); return ha + (hb - ha) * fx + (hc - ha) * fz; }
        var hd = altura(xa + s, za + s); return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
      }
      // el anillo lejano (MDT25 a 250 m): toda la Reserva, las sierras de alrededor y el mar
      var matLejos = parchea(guarda(new THREE.MeshLambertMaterial({ color: '#5c6658', polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 })), false);
      cargaTex(BASE + O.lejos.archivos[cal] + VER, function (t) { matLejos.map = t; matLejos.color.set('#ffffff'); matLejos.needsUpdate = true; });
      (function () {
        var L = RX.lejos, B = { pos: [], uv: [], nor: [], idx: [], n: 0 }, sx = (L.x1 - L.x0) / (L.w - 1), sz = (L.z1 - L.z0) / (L.h - 1), ii, jj, paso = hiDef ? 1 : 2;
        var cols = Math.floor((L.w - 1) / paso) + 1, filas = Math.floor((L.h - 1) / paso) + 1;
        for (jj = 0; jj < filas; jj++) for (ii = 0; ii < cols; ii++) {
          var x = L.x0 + ii * paso * sx, z = L.z0 + jj * paso * sz, y = Math.max(0, L.data[jj * paso * L.w + ii * paso]);
          B.pos.push(x, y, z); B.uv.push(ii * paso / (L.w - 1), 1 - jj * paso / (L.h - 1));
          var nx = (hL(x - sx, z) - hL(x + sx, z)) / (2 * sx), nz = (hL(x, z - sz) - hL(x, z + sz)) / (2 * sz), l = 1 / Math.sqrt(nx * nx + nz * nz + 1);
          B.nor.push(nx * l, l, nz * l);
        }
        B.n = cols * filas;
        var hu = L.hueco;
        for (jj = 0; jj < filas - 1; jj++) for (ii = 0; ii < cols - 1; ii++) {
          if (ii * paso >= hu[0] && (ii + 1) * paso <= hu[2] && jj * paso >= hu[1] && (jj + 1) * paso <= hu[3]) continue;
          var a = jj * cols + ii, b = a + 1, c = a + cols, d = c + 1;
          B.idx.push(a, c, b, b, c, d);
        }
        var me = new THREE.Mesh(geoDe(B), matLejos); me.name = 'lejos'; esc3.add(me);
      })();
      // más allá: un plano grande, bajo todo, para que el horizonte no quede vacío desde lo alto (lo tapa la bruma)
      var allende = new THREE.Mesh(guarda(new THREE.PlaneGeometry(900000, 900000)), guarda(new THREE.MeshBasicMaterial({ color: '#3d4a4c' })));
      allende.rotation.x = -Math.PI / 2; allende.position.y = -6; allende.name = 'más allá'; esc3.add(allende);

      /* --- cielo: cúpula con el degradado en los vértices (sin shader propio), sol y luna dibujados, estrellas --- */
      var RC = 300000;
      var geoCielo = guarda(new THREE.SphereGeometry(RC, 48, 24)), nC = geoCielo.attributes.position.count;
      geoCielo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nC * 3), 3));
      var cielo = new THREE.Mesh(geoCielo, guarda(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false })));
      cielo.renderOrder = -10; cielo.frustumCulled = false; esc3.add(cielo);
      var cZ = new THREE.Color(), cH = new THREE.Color(), cL = new THREE.Color('#ffb59a');
      function pintarCielo(c, dir, brillo) {
        cZ.set(c.cz); cH.set(c.ch);
        var P = geoCielo.attributes.position.array, Cc = geoCielo.attributes.color.array;
        for (var k = 0; k < nC; k++) {
          var x = P[k * 3] / RC, y = P[k * 3 + 1] / RC, z = P[k * 3 + 2] / RC;
          var t = y < -0.02 ? 0 : suave(-0.02, 0.5, y), sd = Math.max(0, x * dir.x + y * dir.y + z * dir.z), vel = 1 - suave(0, 0.5, Math.abs(y));
          var g = brillo * (Math.pow(sd, 5) * 0.45 + Math.pow(sd, 40) * 0.4) * vel;
          Cc[k * 3] = lerp(cH.r, cZ.r, t) + cL.r * g; Cc[k * 3 + 1] = lerp(cH.g, cZ.g, t) + cL.g * g; Cc[k * 3 + 2] = lerp(cH.b, cZ.b, t) + cL.b * g;
        }
        geoCielo.attributes.color.needsUpdate = true;
      }
      esc3.fog = new THREE.FogExp2('#d9e2e9', 1 / 30000);
      var rnd = azar(23), nE = hiDef ? 1000 : 500, ePos = new Float32Array(nE * 3);
      for (i = 0; i < nE; i++) {
        var a0 = rnd() * Math.PI * 2, hh0 = Math.asin(0.02 + rnd() * 0.97);
        ePos[i * 3] = Math.cos(hh0) * Math.sin(a0) * 250000; ePos[i * 3 + 1] = Math.sin(hh0) * 250000; ePos[i * 3 + 2] = -Math.cos(hh0) * Math.cos(a0) * 250000;
      }
      var eGeo = guarda(new THREE.BufferGeometry()); eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
      var estrellas = new THREE.Points(eGeo, guarda(new THREE.PointsMaterial({ color: '#f3eee4', size: movil ? 1.4 : 1.7, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })));
      estrellas.frustumCulled = false; estrellas.visible = false; esc3.add(estrellas);
      var texDe = function (lado, f) { var c = lienzo(lado, f), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return guarda(t); };
      var solS = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: texDe(128, function (g, l) { var r = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); r.addColorStop(0, 'rgba(255,248,226,1)'); r.addColorStop(0.13, 'rgba(255,236,190,1)'); r.addColorStop(0.3, 'rgba(255,205,160,.35)'); r.addColorStop(1, 'rgba(255,205,160,0)'); g.fillStyle = r; g.fillRect(0, 0, l, l); }), fog: false, depthWrite: false, transparent: true, toneMapped: false })));
      solS.scale.set(22000, 22000, 1); esc3.add(solS);
      var lunaCv = document.createElement('canvas'); lunaCv.width = lunaCv.height = 128;
      var lunaTex = guarda(new THREE.CanvasTexture(lunaCv)); lunaTex.colorSpace = THREE.SRGBColorSpace;
      var lunaS = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: lunaTex, fog: false, depthWrite: false, transparent: true, toneMapped: false })));
      lunaS.scale.set(8500, 8500, 1); lunaS.visible = false; esc3.add(lunaS);
      var faseLuna = -1;
      function pintarLuna(fase) {
        var g = lunaCv.getContext('2d'), Ld = 128, r = Ld * 0.36, c = Ld / 2;
        g.clearRect(0, 0, Ld, Ld); g.save(); g.translate(c, c);
        g.fillStyle = 'rgba(40,50,70,.5)'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
        var crec = fase < 0.5, p = crec ? fase : 1 - fase; if (!crec) g.scale(-1, 1);
        var kk = Math.cos(2 * Math.PI * p);
        g.shadowColor = 'rgba(242,236,227,.55)'; g.shadowBlur = Ld * 0.1; g.fillStyle = '#f1ebdc';
        g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
        g.ellipse(0, 0, Math.max(0.01, Math.abs(kk)) * r, r, 0, Math.PI / 2, kk >= 0 ? -Math.PI / 2 : 3 * Math.PI / 2, kk >= 0);
        g.fill(); g.restore(); lunaTex.needsUpdate = true;
      }

      /* --- luces --- */
      var YC = CAS.sueloCamino;
      var CASA3 = new THREE.Vector3(CAS.x, YC, CAS.z);
      var luzSol = new THREE.DirectionalLight('#ffffff', 2.6);
      luzSol.castShadow = true;
      var SM = hiDef ? 2048 : 1024;
      luzSol.shadow.mapSize.set(SM, SM);
      Object.assign(luzSol.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 900 });
      luzSol.shadow.camera.updateProjectionMatrix();
      luzSol.shadow.bias = -0.0005; luzSol.shadow.normalBias = 0.05;
      luzSol.target.position.copy(CASA3);
      var luzLuna = new THREE.DirectionalLight('#a8bce0', 0);
      luzLuna.target.position.copy(CASA3);
      var hemi = new THREE.HemisphereLight('#dfe8f0', '#5d5444', 1.6);
      esc3.add(luzSol, luzSol.target, luzLuna, luzLuna.target, hemi);

      /* --- materiales y piezas --- */
      var texRep = function (c) { var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis; return guarda(t); };
      var lam = function (o) { return parchea(guarda(new THREE.MeshLambertMaterial(o)), false); };
      var MAT = {
        muro: lam({ map: texRep(texMuro(7)) }), escama: lam({ map: texRep(texEscama(3)), side: THREE.DoubleSide }), madera: lam({ map: texRep(texMadera('#8b5a2e', 9)) }),
        oscura: lam({ map: texRep(texMadera('#4a3220', 5)) }), revoco: lam({ map: texRep(texRevoco('#e9dcbc', 11)) }), cristal: lam({ color: '#262c33' }),
        baldosa: lam({ map: texRep(texBaldosa(13)) }), hormigon: lam({ color: '#b9b4aa' }), hierro: lam({ color: '#2b2d30' }), claro: lam({ map: texRep(texRevoco('#d8d1c4', 17)) }),
        tejado: lam({ map: texRep(texTejado(4)), vertexColors: true, side: THREE.DoubleSide }),
      };
      function cajaGeo(w, h, d, tesela) {           // caja con la textura a escala real, por cara
        var g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, T = tesela || 2.4;
        var dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
        for (var f = 0; f < 6; f++) for (var v = 0; v < 4; v++) { var ix = f * 4 + v; uv.setXY(ix, uv.getX(ix) * dims[f][0] / T, uv.getY(ix) * dims[f][1] / T); }
        return g;
      }
      // tejado a CUATRO aguas sobre un rectángulo lu × lv (cumbrera a lo largo de x, de lu − lv): el de la casa
      function cuatroAguas(lu, lv, pend, vuelo) {
        var hu = lu / 2 + vuelo, hv = lv / 2 + vuelo, alto = (lv / 2) * pend, cr = Math.max(0, lu / 2 - lv / 2), ye = -vuelo * pend, T = 2.2;
        var P = { a: [-hu, ye, -hv], b: [hu, ye, -hv], c: [hu, ye, hv], d: [-hu, ye, hv], e: [-cr, alto, 0], f: [cr, alto, 0] };
        var caras = [['a', 'e', 'f', 'b'], ['c', 'f', 'e', 'd'], ['b', 'f', 'c'], ['d', 'e', 'a']];
        var pos = [], uv = [];
        caras.forEach(function (cara, n) {
          var tris = cara.length === 4 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]];
          tris.forEach(function (t) {
            t.forEach(function (k) {
              var p = P[cara[k]]; pos.push(p[0], p[1], p[2]);
              // las hileras de escama van paralelas al alero de cada faldón
              var along = n < 2 ? p[0] : p[2], down = n < 2 ? Math.hypot(Math.abs(p[2]) - 0, alto - p[1]) : Math.hypot(Math.abs(p[0]) - cr, alto - p[1]);
              uv.push(along / T, down / T);
            });
          });
        });
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return g;
      }
      function tejadoGeo(lu, lv, pend, vuelo, vueloH) {   // dos aguas (los vecinos)
        var hu = lu / 2 + vueloH, hv = lv / 2 + vuelo, pos = [], uv = [], T = 2.0, alto = lv / 2 * pend, ye = -vuelo * pend;
        var Pp = [[-hu, ye, -hv], [hu, ye, -hv], [hu, alto, 0], [-hu, alto, 0], [-hu, ye, hv], [hu, ye, hv]];
        [[0, 1, 2, 0, 2, 3], [4, 3, 2, 4, 2, 5]].forEach(function (ids) {
          ids.forEach(function (id) { var p = Pp[id]; pos.push(p[0], p[1], p[2]); uv.push((p[0] + hu) / T, Math.hypot(p[2], p[1] - alto) / T); });
        });
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return g;
      }
      function hastialGeo(lv, alto) {
        var g = new THREE.BufferGeometry(), hv = lv / 2;
        g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, hv, 0, 0, -hv, 0, alto, 0], 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute([hv / 2.4, 0, -hv / 2.4, 0, 0, alto / 2.4], 2));
        g.computeVertexNormals();
        return g;
      }
      function muroGeo(anillo, y0, y1) {           // muros sobre una planta (anillo de [x, z]); las caras miran hacia fuera
        var pos = [], uv = [], u = 0, n = anillo.length, ar = 0, k;
        for (k = 0; k < n; k++) { var p0 = anillo[k], p1 = anillo[(k + 1) % n]; ar += p0[0] * p1[1] - p1[0] * p0[1]; }
        var sg = ar > 0 ? 1 : -1;
        for (k = 0; k < n; k++) {
          var a = anillo[k], b = anillo[(k + 1) % n], lg = Math.hypot(b[0] - a[0], b[1] - a[1]);
          var qd = [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]];
          var o = sg > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3], uvs = [[u, y0], [u + lg, y0], [u + lg, y1], [u, y1]];
          o.forEach(function (id) { pos.push(qd[id][0], qd[id][1], qd[id][2]); uv.push(uvs[id][0] / 2.4, uvs[id][1] / 2.4); });
          u += lg;
        }
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        return g;
      }
      // lotes: las piezas de un mismo material se unen en una sola malla (pocas llamadas de dibujo)
      var mPieza = new THREE.Matrix4(), qPieza = new THREE.Quaternion(), ePieza = new THREE.Euler(), vPieza = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
      function coloca(g, x, y, z, ry) { ePieza.set(0, ry || 0, 0); qPieza.setFromEuler(ePieza); mPieza.compose(vPieza.set(x, y, z), qPieza, uno); g.applyMatrix4(mPieza); return g; }
      function junta(lista, conColor) {
        var n = 0; lista.forEach(function (x) { n += x.g.attributes.position.count; });
        var Pp = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), Cc = conColor ? new Float32Array(n * 3) : null, o = 0;
        lista.forEach(function (x) {
          var g = x.g, c = g.attributes.position.count;
          Pp.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2);
          if (Cc) for (var k = 0; k < c; k++) { Cc[(o + k) * 3] = x.c.r; Cc[(o + k) * 3 + 1] = x.c.g; Cc[(o + k) * 3 + 2] = x.c.b; }
          o += c; g.dispose();
        });
        var r = new THREE.BufferGeometry();
        r.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.BufferAttribute(U, 2));
        if (Cc) r.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
        r.computeBoundingSphere();
        return guarda(r);
      }
      function Lote() { this.l = {}; this.n = 0; }
      Lote.prototype.pon = function (mat, g, x, y, z, ry, color) { if (g.index) { var g2 = g.toNonIndexed(); g.dispose(); g = g2; } coloca(g, x, y, z, ry); (this.l[mat] = this.l[mat] || []).push({ g: g, c: color }); this.n++; return this; };
      Lote.prototype.caja = function (mat, w, h, d, x, y, z, ry) { return this.pon(mat, cajaGeo(w, h, d), x, y, z, ry); };
      Lote.prototype.mallas = function (grupo, sombra) {
        var l = this.l;
        Object.keys(l).forEach(function (k) { var me = new THREE.Mesh(junta(l[k], k === 'tejado'), MAT[k]); me.name = k; me.castShadow = !!sombra; me.receiveShadow = !!sombra; grupo.add(me); });
      };

      /* --- la casa (Catastro: tres parcelas bajo un mismo tejado). Marco propio: x a lo largo (+x hacia el noroeste, la
             Casona), z de lado (el camino en z = sz · fondo/2), y desde el suelo del camino. Largo y fondo salen de la
             planta del Catastro; las alturas, los huecos, las chimeneas y la terraza, a ojo de sus fotos (LUGAR.md). --- */
      var ux = CAS.u[0], uz = CAS.u[1], vx = CAS.v[0], vz = CAS.v[1];
      var rotY = Math.atan2(-uz, ux), sz = (vx * Math.sin(rotY) + vz * Math.cos(rotY)) >= 0 ? 1 : -1;
      var casa = new THREE.Group(); casa.position.set(CAS.x, YC, CAS.z); casa.rotation.y = rotY; esc3.add(casa); casa.updateMatrixWorld(true);
      var LC = new Lote();
      var Lg = CAS.largo, hx = Lg / 2, Fd = CAS.fondo, hz = Fd / 2, ALERO = 2.85, PEND = 0.52, BAJO = Math.min(-3, CAS.sueloValle - YC - 1.5);
      var cumbre = ALERO + hz * PEND;
      var zc = sz * hz, zv = -sz * hz;                    // z de la fachada del camino y de la del valle
      (function () {
        var x;
        // los muros de piedra (por el valle bajan dos plantas: el terreno cae) y la franja clara bajo el alero
        LC.caja('muro', Lg, ALERO - BAJO, Fd, 0, (ALERO + BAJO) / 2, 0);
        LC.caja('revoco', Lg + 0.06, 0.34, Fd + 0.06, 0, ALERO - 0.17, 0);
        // el tejado de pizarra en escama, a cuatro aguas, con su alero
        LC.pon('escama', cuatroAguas(Lg, Fd, PEND, 0.45), 0, ALERO + 0.02, 0);
        // fachada del camino: puertas y ventanas de madera con el marco claro (de la punta sureste, x = −hx, al noroeste)
        var huecos = [[3.4, 'v'], [6.3, 'p'], [9.6, 'v'], [13.0, 'v'], [16.2, 'p'], [19.6, 'v'], [23.4, 'v'], [26.6, 'p'], [30.0, 'v'], [33.6, 'v']];
        huecos.forEach(function (h) {
          var xx = -hx + h[0]; if (xx > hx - 1.2) return;
          var alto = h[1] === 'p' ? 2.15 : 1.25, y0 = h[1] === 'p' ? 0.02 : 0.95, an = h[1] === 'p' ? 1.0 : 0.95;
          LC.caja('revoco', an + 0.3, alto + 0.22, 0.12, xx, y0 + alto / 2 + 0.06, zc + sz * 0.03);
          LC.caja(h[1] === 'p' ? 'madera' : 'oscura', an, alto, 0.14, xx, y0 + alto / 2, zc + sz * 0.06);
          if (h[1] === 'v') { LC.caja('cristal', an - 0.2, alto - 0.2, 0.12, xx, y0 + alto / 2, zc + sz * 0.1); LC.caja('madera', 0.06, alto - 0.2, 0.14, xx, y0 + alto / 2, zc + sz * 0.12); }
        });
        // punta sureste (la de la foto): ventanal de tres hojas y puerta, con su farolillo
        LC.caja('revoco', 0.12, 1.55, 2.4, -hx - 0.03, 1.55, 1.6 * sz); LC.caja('madera', 0.14, 1.35, 2.2, -hx - 0.06, 1.55, 1.6 * sz);
        LC.caja('cristal', 0.1, 1.15, 2.0, -hx - 0.1, 1.55, 1.6 * sz); [-0.66, 0.66].forEach(function (d) { LC.caja('madera', 0.12, 1.15, 0.07, -hx - 0.12, 1.55, 1.6 * sz + d); });
        LC.caja('madera', 0.14, 2.15, 1.0, -hx - 0.06, 1.07, -2.2 * sz);
        // la terraza de baldosa roja delante de la punta sureste, un poco más baja que el camino, con su murete
        LC.caja('baldosa', 4.2, 0.25, Fd, -hx - 2.1, -0.95, 0);
        LC.caja('muro', 4.2, 1.6, 0.35, -hx - 2.1, -1.7, zv); LC.caja('muro', 0.35, 1.6, Fd, -hx - 4.2, -1.7, 0);
        // fachada del valle: dos plantas de ventanas y el balcón de madera de La Madriguera (su sitio, a ojo)
        for (x = -hx + 3.5; x < hx - 2; x += 4.6) {
          [BAJO + 2.4, 0.95].forEach(function (y0) {
            if (y0 < BAJO + 1.5) return;
            LC.caja('oscura', 1.0, 1.2, 0.14, x, y0 + 0.6, zv - sz * 0.06); LC.caja('cristal', 0.8, 1.0, 0.12, x, y0 + 0.6, zv - sz * 0.1);
          });
        }
        var bx = hx - 7.5;
        LC.caja('madera', 4.2, 0.16, 1.2, bx, 0.15, zv - sz * 0.6);
        for (x = bx - 2.0; x <= bx + 2.0; x += 0.25) LC.caja('madera', 0.06, 0.95, 0.06, x, 0.7, zv - sz * 1.15);
        LC.caja('madera', 4.2, 0.08, 0.1, bx, 1.2, zv - sz * 1.15);
        // las chimeneas: la de piedra (en el faldón del camino) y la pequeña de la punta sureste; el tubo de la estufa
        LC.caja('muro', 0.9, 2.4, 0.9, -hx + 23.0, cumbre - 0.6, sz * 1.4); LC.caja('escama', 1.15, 0.12, 1.15, -hx + 23.0, cumbre + 0.62, sz * 1.4);
        LC.caja('revoco', 0.55, 1.4, 0.55, -hx + 5.4, cumbre - 0.9, -sz * 0.8);
        var tubo = new THREE.CylinderGeometry(0.09, 0.09, 2.2, 8); LC.pon('hierro', tubo, -hx + 29.0, cumbre + 0.1, sz * 1.0);
      })();
      LC.mallas(casa, true);
      // la farola de la esquina sureste (en su foto, junto al poste; de noche, encendida)
      var farola = new THREE.Group(); casa.add(farola);
      var LF = new Lote(); LF.caja('hierro', 0.12, 4.4, 0.12, -hx - 1.2, 2.0, zc + sz * 2.4); LF.caja('hierro', 0.5, 0.08, 0.08, -hx - 1.2, 4.15, zc + sz * 2.2); LF.caja('hierro', 0.42, 0.5, 0.42, -hx - 1.2, 3.85, zc + sz * 1.95); LF.mallas(farola, true);
      var luzV = new THREE.Group(); luzV.visible = false; casa.add(luzV);
      var matLuz = guarda(new THREE.MeshBasicMaterial({ color: '#ffc883', toneMapped: false, transparent: true, opacity: 0 }));
      var haloTex = texDe(64, function (g, l) { var r = g.createRadialGradient(l / 2, l / 2, 0, l / 2, l / 2, l / 2); r.addColorStop(0, 'rgba(255,214,150,.9)'); r.addColorStop(0.3, 'rgba(255,200,120,.28)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, l, l); });
      var matHalo = guarda(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, opacity: 0, toneMapped: false, fog: false }));
      var geoLuz = guarda(new THREE.PlaneGeometry(0.75, 1.05));
      [9.6, 19.6, 30.0].forEach(function (xx) {
        var pl = new THREE.Mesh(geoLuz, matLuz); pl.position.set(-hx + xx, 1.58, zc + sz * 0.17); pl.rotation.y = sz > 0 ? 0 : Math.PI; luzV.add(pl);
      });
      var luzF = new THREE.Mesh(guarda(new THREE.BoxGeometry(0.34, 0.4, 0.34)), matLuz); luzF.position.set(-hx - 1.2, 3.85, zc + sz * 1.95); luzV.add(luzF);
      var haloF = new THREE.Sprite(matHalo); haloF.scale.set(7, 7, 1); haloF.position.set(-hx - 1.2, 3.85, zc + sz * 1.95); luzV.add(haloF);

      /* --- los vecinos de A Rúa (plantas del Catastro, con la Casona): muros claros y tejado a dos aguas; el color del
             tejado es el de la ortofoto --- */
      var colTmp = new THREE.Color(), nVecinos = 0;
      (function () {
        var L = new Lote();
        m.edificios.forEach(function (e) {
          if (!hiDef && Math.hypot(e.rect.cx, e.rect.cz) > 200) return;
          var alto = Math.max(1, e.pisos) * 2.85 + 0.15, techo = e.sueloMax + alto, rc = e.rect;
          L.pon('claro', muroGeo(e.anillo, e.suelo - 1.5, techo), 0, 0, 0);
          var c = hexA(e.tejado), lu = (c[0] + c[1] + c[2]) / 3;
          colTmp.set(lu > 215 ? '#8c9198' : mezcla(e.tejado, '#5f656d', 0.25));
          L.pon('tejado', tejadoGeo(rc.lu, rc.lv, 0.5, 0.4, 0.3), rc.cx, techo, rc.cz, -rc.ang, colTmp.clone());
          [-1, 1].forEach(function (sg) { L.pon('claro', hastialGeo(rc.lv, rc.lv / 2 * 0.5), rc.cx + Math.cos(rc.ang) * sg * rc.lu / 2, techo, rc.cz + Math.sin(rc.ang) * sg * rc.lu / 2, -rc.ang + (sg > 0 ? 0 : Math.PI)); });
          nVecinos++;
        });
        var g = new THREE.Group(); g.name = 'A Rúa'; esc3.add(g); L.mallas(g, true);
      })();

      /* --- cintas sobre el relieve: la carretera (lo andado en color, lo que queda en claro) y el límite de la Reserva --- */
      function Cinta(puntos, nombre) {             // puntos: [[x, z, km?], …]; una cinta de 3 filas de vértices apoyada en la malla
        var nP = puntos.length, pos = new Float32Array(nP * 9), idx = [], nor = new Float32Array(nP * 2);
        for (var k = 0; k < nP; k++) {
          var pa = puntos[Math.max(0, k - 1)], pb = puntos[Math.min(nP - 1, k + 1)], tx = pb[0] - pa[0], tz = pb[1] - pa[1], tl = Math.hypot(tx, tz) || 1;
          nor[k * 2] = -tz / tl; nor[k * 2 + 1] = tx / tl;
          if (k < nP - 1) { var v0 = k * 3; idx.push(v0, v0 + 3, v0 + 1, v0 + 1, v0 + 3, v0 + 4, v0 + 1, v0 + 4, v0 + 2, v0 + 2, v0 + 4, v0 + 5); }
        }
        this.p = puntos; this.n = nP; this.pos = pos; this.nor = nor; this.ancho = -1; this.nombre = nombre;
        this.atr = new THREE.BufferAttribute(pos, 3); this.ind = nP * 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1);
        this.nIdx = idx.length;
      }
      Cinta.prototype.geo = function () { var g = guarda(new THREE.BufferGeometry()); g.setAttribute('position', this.atr); g.setIndex(this.ind); return g; };
      Cinta.prototype.anchar = function (w, alzar) {
        if (this.ancho > 0 && Math.abs(w - this.ancho) / this.ancho < 0.08) return false;
        this.ancho = w;
        for (var k = 0; k < this.n; k++) for (var e3 = -1; e3 <= 1; e3++) {
          var px = this.p[k][0] + this.nor[k * 2] * w * e3, pz = this.p[k][1] + this.nor[k * 2 + 1] * w * e3, o = (k * 3 + e3 + 1) * 3;
          this.pos[o] = px; this.pos[o + 1] = alturaMalla(px, pz) + alzar; this.pos[o + 2] = pz;
        }
        this.atr.needsUpdate = true;
        return true;
      };
      var opCinta = { side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
      var CR = new Cinta(cinta, 'carretera'), kmCinta = new Float32Array(cinta.length);
      for (i = 0; i < cinta.length; i++) kmCinta[i] = cinta[i][2];
      var geoHecho = CR.geo(), geoFalta = CR.geo();
      var cHecho = new THREE.Mesh(geoHecho, guarda(new THREE.MeshBasicMaterial(Object.assign({ color: COL_TRAZO }, opCinta))));
      var cFalta = new THREE.Mesh(geoFalta, guarda(new THREE.MeshBasicMaterial(Object.assign({ color: '#fff3dc', transparent: true, opacity: 0.6 }, opCinta))));
      cHecho.name = 'carretera andada'; cFalta.name = 'carretera por andar'; cHecho.frustumCulled = cFalta.frustumCulled = false; cHecho.renderOrder = 3; cFalta.renderOrder = 2;
      esc3.add(cHecho, cFalta);
      // el límite de la Reserva: el anillo grande se dibuja poco a poco (de lo más cerca de la casa, alrededor); los islotes, al final
      var anillosR = m.reserva.anillos.map(function (a, k) { return new Cinta(a.concat([a[0]]), 'límite ' + k); });
      var matLim = guarda(new THREE.MeshBasicMaterial(Object.assign({ color: COL_LIMITE, transparent: true, opacity: 0 }, opCinta)));
      var limites = anillosR.map(function (cr) { var me = new THREE.Mesh(cr.geo(), matLim); me.frustumCulled = false; me.renderOrder = 4; me.name = cr.nombre; esc3.add(me); return me; });
      var xDe = lineal(cinta.map(function (p) { return p[2]; }), cinta.map(function (p) { return p[0]; })), zDe = lineal(cinta.map(function (p) { return p[2]; }), cinta.map(function (p) { return p[1]; }));
      var marca = new THREE.Sprite(guarda(new THREE.SpriteMaterial({ map: texDe(96, function (g, l) {
        g.beginPath(); g.arc(l / 2, l / 2, l * 0.42, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
        g.beginPath(); g.arc(l / 2, l / 2, l * 0.26, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
        g.beginPath(); g.arc(l / 2, l / 2, l * 0.17, 0, Math.PI * 2); g.fillStyle = COL_TRAZO; g.fill();
      }), depthTest: false, depthWrite: false, transparent: true, toneMapped: false, fog: false })));
      marca.renderOrder = 20; marca.name = 'marca del km'; esc3.add(marca);
      function ponCinta(km) {
        var a = 0, b = CR.n - 1;
        while (b - a > 1) { var c = (a + b) >> 1; if (kmCinta[c] <= km) a = c; else b = c; }
        var n = (km >= kmCinta[CR.n - 1] ? CR.n - 1 : a) * 12;
        geoHecho.setDrawRange(0, n); geoFalta.setDrawRange(n, CR.nIdx - n);
        var x = xDe(km), z = zDe(km);
        marca.position.set(x, alturaMalla(x, z) + 6, z);
        return n;
      }
      function ponLimite(f) {                       // f: 0 → nada; 1 → el límite entero
        var gr = anillosR[0], n = Math.round(lim(f, 0, 1) * (gr.n - 1)) * 12;
        limites[0].geometry.setDrawRange(0, n);
        for (var k = 1; k < limites.length; k++) limites[k].visible = f >= 0.999;
        return n / Math.max(1, gr.nIdx);
      }

      /* --- rótulos (HTML encima del lienzo) --- */
      var lugaresR = M.lugares.map(function (l) { var x = (l.lon - M.lon) * M.kx, z = (M.lat - l.lat) * M.kz; return { nombre: l.nombre, tipo: 'lugar-' + l.tipo, x: x, z: z, y: altura(x, z), alto: l.tipo === 'mar' ? 0 : 60 }; });
      var rr = m.reserva.rotulo;
      lugaresR.push({ nombre: 'Límite de la Reserva', tipo: 'limite', x: rr[0], z: rr[1], y: altura(rr[0], rr[1]), alto: 40 });
      var rotulos = R.hitos.map(function (h, k) { return { nombre: h.nombre, tipo: h.tipo, km: h.km_desde_casa, cota: h.cota, x: m.hitos[k].x, z: m.hitos[k].z, y: m.hitos[k].y, alto: 26 }; }).concat(lugaresR).map(function (h) {
        var s = document.createElement('span');
        s.className = 'lugar__rotulo lugar__rotulo--' + h.tipo;
        var sub = h.tipo === 'casa' ? 'A Rúa · ' + h.cota + ' m' : h.km !== undefined ? 'km ' + coma(h.km) + ' · ' + h.cota + ' m' : '';
        s.innerHTML = '<span><b>' + esc(h.tipo === 'casa' ? 'Veredas' : h.nombre) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>';
        capaRot.appendChild(s);
        var v = h.tipo === 'casa' ? casa.localToWorld(new THREE.Vector3(0, cumbre + 2.5, 0)) : new THREE.Vector3(h.x, h.y + h.alto, h.z);
        return { el: s, h: h, v: v, visto: false };
      });
      function tapado(a, b) {
        for (var n = 1; n < 24; n++) {
          var t = n / 24, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t;
          if (altura(x, z) > y + 4) return true;
        }
        return false;
      }
      var v3 = new THREE.Vector3(), vista = { w: 0, h: 0 };
      function colocarRotulos(p, km, fase) {
        var w = vista.w, h = vista.h, n = 0, MAX = fase === 'alto' ? (movil ? 6 : 9) : (movil ? 3 : 6);
        rotulos.forEach(function (r) {
          var t = r.h.tipo, ok = n < MAX;
          if (ok) {
            if (t === 'casa') ok = p < TR.casa + 0.04;
            else if (t.indexOf('lugar-') === 0 || t === 'limite') ok = fase === 'alto' && (t !== 'limite' || p > TR.alto + (TR.limite - TR.alto) * 0.5);
            else if (t === 'destino') ok = (fase === 'ruta' && km > m.kmFinal - 5) || fase === 'fin';
            else ok = fase === 'ruta' && r.h.km > km - 0.4 && r.h.km < km + 5;
          }
          if (ok) {
            v3.copy(r.v).project(cam);
            ok = v3.z < 1 && Math.abs(v3.x) < 0.92 && v3.y > -0.6 && v3.y < 0.8;
            if (ok && t !== 'casa' && fase !== 'alto') ok = !tapado(cam.position, r.v);
          }
          if (ok) { n++; r.el.style.transform = 'translate3d(' + ((v3.x + 1) / 2 * w).toFixed(1) + 'px,' + ((1 - v3.y) / 2 * h).toFixed(1) + 'px,0)'; }
          if (ok !== r.visto) { r.visto = ok; r.el.classList.toggle('es-visible', ok); }
        });
      }

      /* --- la luz de un instante: sol, luna, cielo y la sombra del relieve --- */
      var dirSol = new THREE.Vector3(0, 1, 0), dirLuna = new THREE.Vector3(0, 1, 0), dirPase = new THREE.Vector3(), ultPase = new THREE.Vector3(9, 9, 9);
      var dirDe = function (az, alt, v) { return v.set(Math.sin(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD), -Math.cos(az * RAD) * Math.cos(alt * RAD)); };
      var noche = 0, solAhora = { azimut: 180, altura: 30 }, colNiebla = '#d9e2e9';
      function luces(f) {
        f = f || ahora();
        var s = sol(f, m.lat, m.lon), l = luna(f, m.lat, m.lon), c = cieloPara(s.altura);
        solAhora = s;
        noche = lim((-s.altura - 2) / 10, 0, 1);
        var diaL = lim((s.altura + 4) / 14, 0, 1);
        dirDe(s.azimut, s.altura, dirSol); dirDe(l.az, l.alt, dirLuna);
        pintarCielo(c, dirSol, lim(1 - Math.abs(s.altura - 2) / 16, 0, 1));
        colNiebla = mezcla(c.ch, c.cz, 0.15); esc3.fog.color.set(colNiebla);
        allende.material.color.set(mezcla(colNiebla, '#26343a', 0.45));
        luzSol.position.copy(CASA3).addScaledVector(dirSol, 400);
        luzSol.intensity = 2.6 * suave(-1, 8, s.altura);
        luzSol.color.set(mezcla('#fff4e6', '#ff9a6a', lim(1 - s.altura / 20, 0, 1)));
        solS.visible = s.altura > -3; solS.material.opacity = lim((s.altura + 3) / 4, 0, 1);
        luzLuna.position.copy(CASA3).addScaledVector(dirLuna, 400);
        luzLuna.intensity = l.alt > 0 ? (0.2 + 0.8 * l.luz) * noche : 0;
        lunaS.visible = l.alt > -1.5 && l.luz > 0.03;
        if (lunaS.visible) { var fk = Math.round(l.fase * 100); if (fk !== faseLuna) { faseLuna = fk; pintarLuna(l.fase); } lunaS.material.opacity = lim((l.alt + 1.5) / 3, 0, 1); }
        hemi.intensity = lerp(0.5, 1.6, diaL);
        hemi.color.set(mezcla('#3d4886', '#d8e4f0', diaL)); hemi.groundColor.set(mezcla('#15131c', '#5a5040', diaL));
        estrellas.visible = noche > 0.02; estrellas.material.opacity = noche * noche;
        var deSol = s.altura > -4;
        dirPase.copy(deSol ? dirSol : dirLuna);
        if (dirPase.distanceToSquared(ultPase) > 2e-6) { ultPase.copy(dirPase); pideSombra(deSol ? s.azimut : l.az, deSol ? s.altura : l.alt); }
        cFalta.material.color.set(mezcla('#fff3dc', '#6d7384', noche)); cFalta.material.opacity = 0.6 - 0.2 * noche;
        luzV.visible = noche > 0.05; matLuz.opacity = lim(noche * 1.4, 0, 1); matHalo.opacity = noche * 0.9;
        ren.shadowMap.needsUpdate = true;
        pedir(true);
      }

      /* --- cámara: el vuelo con el scroll --- */
      var ruta = camino(m.vuelo), hCam = 0;
      function ajustar() {
        var w = escenario.clientWidth, h = escenario.clientHeight;
        if (!w || !h) return;
        // la barra del navegador del móvil cambia solo el alto: no se rehace nada (si no, salta)
        if (vista.w === w && Math.abs(vista.h - h) < 160 && vista.h) { if (vista.h !== h) { vista.h = h; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); pedir(true); } return; }
        vista.w = w; vista.h = h;
        ren.setPixelRatio(Math.min(devicePixelRatio || 1, topeDPR()));
        ren.setSize(w, h, false);
        cam.aspect = w / h;
        cam.fov = w / h < 1 ? 64 : w / h < 1.3 ? 54 : 46;
        cam.updateProjectionMatrix();
        pedir(true);
      }
      var kmAnt = -1, andado = 0, limiteF = 0;
      function faseDe(p) { return p < TR.casa ? 'casa' : p < TR.sigue ? 'alto' : p <= TR.llega ? 'ruta' : 'fin'; }
      function situar(p) {
        var r = ruta(p), fase = faseDe(p);
        cam.position.set(r.pos[0], r.pos[1], r.pos[2]);
        cam.lookAt(r.mira[0], r.mira[1], r.mira[2]);
        cam.updateMatrixWorld();
        hCam = Math.max(1, r.pos[1] - altura(r.pos[0], r.pos[2]));
        // la bruma y los planos de recorte siguen a la altura de la cámara (desde lo alto se ve toda la Reserva)
        esc3.fog.density = 1 / lerp(26000, 150000, suave(400, 14000, hCam));
        var cerca2 = lim(hCam * 0.1, 0.3, 400);
        if (Math.abs(cerca2 - cam.near) / cam.near > 0.1) { cam.near = cerca2; cam.updateProjectionMatrix(); }
        if (CR.anchar(lim(hCam * 0.03, 4.5, 260), 2.2)) { geoHecho.computeBoundingSphere(); }
        var wl = lim(hCam * 0.0035, 6, 120); anillosR.forEach(function (cr) { cr.anchar(wl, Math.max(3, wl * 0.6)); });
        // el límite: aparece al subir y se dibuja entre «alto» y «límite»; se queda tenue mientras se sigue la ruta
        limiteF = suave(TR.alto - 0.02, TR.limite, p);
        ponLimite(limiteF);
        matLim.opacity = p < TR.casa ? 0 : lerp(0.95, 0.55, suave(TR.sigue, TR.sigue + 0.06, p)) * suave(TR.casa, TR.casa + 0.03, p);
        var kmV = fase === 'ruta' || fase === 'fin' ? r.km : 0;
        if (Math.abs(kmV - kmAnt) > 0.0005) { kmAnt = kmV; andado = ponCinta(kmV); }
        cFalta.visible = p > TR.casa * 0.7; cHecho.visible = kmV > 0.01;
        marca.visible = fase === 'ruta' || fase === 'fin';
        var dm = marca.position.distanceTo(cam.position); marca.scale.setScalar(dm * 0.03);
        pideBloques(r.pos[0] * 0.4 + r.mira[0] * 0.6, r.pos[2] * 0.4 + r.mira[2] * 0.6, hCam);
        if (r.km > m.kmFinal - 8) pideCerca(cercas[1]);
        ponHud(p, kmV, fase);
        return { r: r, fase: fase, km: kmV };
      }

      /* --- bucle: pinta solo si algo cambia; se para fuera de pantalla --- */
      var raf = 0, tPrev = 0, activo = false, visible = true, sucio = true, primero = true, pAnt = -1;
      var fpsEl = null, fN = 0, fT0 = 0, tAc = 0, nAc = 0;
      if (q.has('fps')) { fpsEl = document.createElement('p'); fpsEl.className = 'lugar__fps'; escenario.appendChild(fpsEl); }
      function leerScroll() {
        var r = pista.getBoundingClientRect(), largo = pista.offsetHeight - escenario.offsetHeight;
        estado.p = largo > 0 ? lim(-r.top / largo, 0, 1) : 0;
      }
      function paso(t) {
        raf = 0;
        if (estado.destruido || !activo || !visible) return;
        var dt = tPrev ? Math.min(0.1, (t - tPrev) / 1000) : 0.016; tPrev = t;
        leerScroll();
        var kk = reduce ? 1 : 1 - Math.exp(-dt * 5.5);                  // inercia suave, independiente de los fps
        var pV = estado.pVis + (estado.p - estado.pVis) * kk;
        if (Math.abs(estado.p - pV) < 0.00003) pV = estado.p;
        var mueve = Math.abs(pV - pAnt) > 0.000005;
        estado.pVis = pV;
        if (mueve || sucio || primero) {
          var s = situar(pV);
          cielo.position.copy(cam.position); estrellas.position.copy(cam.position);
          solS.position.copy(cam.position).addScaledVector(dirSol, 240000);
          lunaS.position.copy(cam.position).addScaledVector(dirLuna, 240000);
          allende.position.x = cam.position.x; allende.position.z = cam.position.z;
          ren.render(esc3, cam);
          colocarRotulos(pV, s.km, s.fase);
          pAnt = pV; sucio = false;
          if (primero && ((sombra.lista && texBase && pendientes <= 0) || t > tListo)) { primero = false; escenario.classList.add('lugar--listo'); estado.cargado = true; avisar(''); }
          if (fpsEl) { fN++; if (!fT0) fT0 = t; if (t - fT0 > 500) { fpsEl.textContent = (fN * 1000 / (t - fT0)).toFixed(0) + ' fps · calidad ' + estado.calidad + (hiDef ? '' : ' (ligera)') + ' · DPR ' + ren.getPixelRatio().toFixed(2) + ' · ' + s.fase + ' · cámara a ' + Math.round(hCam) + ' m del suelo · ' + Math.round(ren.info.render.triangles / 1000) + ' k triángulos · ' + ren.info.render.calls + ' llamadas · bloques ' + nBloques + ' · sol ' + solAhora.altura.toFixed(1) + '° al ' + Math.round(solAhora.azimut) + '° · sombras ' + sombra.veces; fN = 0; fT0 = t; } }
          if (mueve) { tAc += dt; nAc++; }
          if (nAc >= 50) { var media = tAc / nAc; tAc = 0; nAc = 0; if (media > 0.03 && estado.calidad < 2 && !document.hidden) bajarCalidad(); }
          raf = requestAnimationFrame(paso);
        }
      }
      function pedir(ensuciar) { if (ensuciar) sucio = true; if (!raf && activo && visible && !estado.destruido) { tPrev = 0; raf = requestAnimationFrame(paso); } }
      function bajarCalidad() {
        estado.calidad++;
        if (estado.calidad === 1) { ren.setPixelRatio(1); ren.setSize(vista.w, vista.h, false); }
        if (estado.calidad === 2) { ren.shadowMap.enabled = false; luzSol.castShadow = false; ren.setPixelRatio(0.8); ren.setSize(vista.w, vista.h, false); esc3.traverse(function (o) { if (o.material) o.material.needsUpdate = true; }); }
        pedir(true);
      }
      var alRedim = new ResizeObserver(function () { ajustar(); });
      alRedim.observe(escenario);
      var io = new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) pedir(true); else { cancelAnimationFrame(raf); raf = 0; }
      }, { rootMargin: '160px' });
      io.observe(pista);
      escucha(window, 'scroll', function () { pedir(false); }, { passive: true });
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); estado.error3d = 'contexto perdido'; ponModo('plano'); });

      pideCerca(cercas[0]);
      ajustar();
      try { ren.compile(esc3, cam); } catch (e) { /* sin compilación previa */ }

      t3 = {
        luces: luces,
        activo: function (si) { activo = si; cv.hidden = !si; if (si) { vista.w = 0; ajustar(); pedir(true); } else { cancelAnimationFrame(raf); raf = 0; } },
        estado: function () {
          return { p: estado.p, pVis: estado.pVis, km: kmAnt, fase: estado.fase, calidad: estado.calidad, near: cam.near, fov: cam.fov, hCam: hCam, triangulos: ren.info.render.triangles, llamadas: ren.info.render.calls,
            piezasCasa: LC.n, vecinos: nVecinos, bloques: nBloques, sombras: sombra.veces, sombraMedia: (function () { var sm = 0; for (var k = 0; k < sDatos.length; k += 4) sm += sDatos[k]; return sm / (sDatos.length / 4) / 255; })(),
            sol: solAhora, noche: noche, cam: [cam.position.x, cam.position.y, cam.position.z], andado: geoHecho.drawRange.count, limite: limiteF, limiteOpacidad: matLim.opacity,
            marca: [marca.position.x, marca.position.y, marca.position.z], niebla: esc3.fog.density, hiDef: hiDef };
        },
        // para las pruebas (no pinta): los shaders de Lambert ya parcheados, con los #include resueltos
        shaders: function () {
          var res = function (s) { for (var n = 0; n < 6 && /#include <\w+>/.test(s); n++) s = s.replace(/^[ \t]*#include <(\w+)>/gm, function (_, c) { return THREE.ShaderChunk[c] || ''; }); return s; };
          return [bloques[0].mat, matLejos, MAT.madera].map(function (mt) {
            var sh = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
            mt.onBeforeCompile(sh);
            return { clave: mt.customProgramCacheKey(), uniformes: Object.keys(sh.uniforms), v: res(sh.vertexShader), f: res(sh.fragmentShader) };
          });
        },
        alturaMalla: alturaMalla, altura: altura,
        casaMundo: function (x, y, z) { var v = casa.localToWorld(new THREE.Vector3(x, y, z)); return [v.x, v.y, v.z]; },
        destruir: function () {
          cancelAnimationFrame(raf); raf = 0; clearTimeout(sombra.tarea); alRedim.disconnect(); io.disconnect();
          disponer.forEach(function (o) { try { o.dispose(); } catch (e) { /* ya */ } });
          esc3.traverse(function (o) { if (o.geometry && o.geometry.dispose) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
          try { ren.dispose(); ren.forceContextLoss(); } catch (e) { /* ya */ }
          cv.remove(); capaRot.innerHTML = '';
        },
      };
      luces(ahora());
      return t3;
    }

    /* ---------- el texto del vuelo: en qué tramo se está, dónde y lo que viene ---------- */
    var hudAnt = '';
    function ponHud(p, km, fase) {
      if (!M || !R) return;
      var t, sub, fa, tr = -1;
      if (fase === 'casa') { fa = 'La casa'; t = 'Veredas, en A Rúa'; sub = 'Santalla · ' + R.casa.cota + ' m · bajo el monte'; }
      else if (fase === 'alto') { fa = 'Desde lo alto'; t = 'La Reserva de la Biosfera'; sub = 'Río Eo, Oscos y Terras de Burón · ' + miles(RES.areaKm2) + ' km² · la casa, la ría y Las Catedrales, dentro'; }
      else {
        tr = tramoEn(M.tramos, km);
        var h = hitoEn(R.hitos, km), T = M.tramos[tr];
        fa = (tr + 1) + ' · ' + T.nombre;
        if (fase === 'fin' || km >= R.km - 0.05) { fa = 'Del monte al mar'; t = R.destino; sub = coma(R.km) + ' km y unos ' + R.minutos + ' min de la casa a la playa, sin salir de la Reserva'; }
        else { t = h.actual.tipo === 'casa' ? 'Saliendo de Santalla' : h.actual.nombre; sub = 'km ' + coma(km) + ' de ' + coma(R.km) + (h.siguiente ? ' · siguiente: ' + h.siguiente.nombre + ', a ' + coma(Math.max(0, h.siguiente.km_desde_casa - km)) + ' km' : ''); }
        estado.hito = h.actual.nombre;
      }
      estado.km = km; estado.fase = fase; estado.tramo = tr;
      var clave = fa + '|' + t + '|' + sub;
      if (clave !== hudAnt) { hudAnt = clave; $('fase').textContent = fa; $('donde').textContent = t; $('dondeSub').textContent = sub; }
      if (mini) mini.mover(km, fase === 'ruta' || fase === 'fin' ? '1' : '0');
    }

    function irA(tramo) {                        // el tramo i del camino (0: el monte … 3: la costa); en el plan B, lo resalta
      if (!M) return;
      if (estado.modo !== '3d') { if (planoB) planoB.elegir(lim(tramo, 0, M.tramos.length - 1)); return; }
      var t = M.tramos[lim(tramo, 0, M.tramos.length - 1)], tr = M.fases, km = t.desde + 0.2;
      var p = tr.sigue + (tr.llega - tr.sigue) * km / R.km;
      var r = pista.getBoundingClientRect(), largo = pista.offsetHeight - escenario.offsetHeight;
      window.scrollTo({ top: r.top + window.scrollY + p * largo, behavior: reduce ? 'auto' : 'smooth' });
    }

    /* ---------- mandos ---------- */
    function activar3d(desdeBoton) {
      ponModo('3d');
      if (desdeBoton) el.scrollIntoView({ block: 'start', behavior: 'auto' });
      cargar3d().then(function (t) { if (t && !estado.destruido && estado.modo === '3d') t.activo(true); });
    }
    escucha($('a3d'), 'click', function () { activar3d(true); });
    escucha($('aplano'), 'click', function () { ponModo('plano'); el.scrollIntoView({ block: 'start', behavior: 'auto' }); });
    escucha($('saltar'), 'click', function () {
      var r = pista.getBoundingClientRect();
      window.scrollTo({ top: r.bottom + window.scrollY - Math.min(120, window.innerHeight * 0.2), behavior: 'auto' });
      var f = el.querySelector('.lugar__fuente'); if (f) { f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
    });

    intervalo = setInterval(function () { if (!document.hidden) ponCielo(); }, 60000);
    if (auto3d) activar3d(false); else ponModo('plano');
    if (puede3d && (movil || ahorro)) pDatos.then(function () { var b = $('a3d'); if (b) b.textContent = 'Ver el vuelo en 3D · descarga unos ' + (M && M.pesoLigeraMB ? coma(M.pesoLigeraMB) : '3') + ' MB'; });
    el.dataset.montado = '1';

    return {
      destruir: function () {
        estado.destruido = true;
        clearInterval(intervalo);
        escuchas.forEach(function (f) { f(); });
        if (t3) t3.destruir();
        t3 = null;
        el.classList.remove('lugar-mod'); delete el.dataset.modo; delete el.dataset.montado;
        el.innerHTML = respaldo;
      },
      estado: function () { return { modo: estado.modo, puede3d: puede3d, auto3d: auto3d, error3d: estado.error3d, cargado: estado.cargado, km: estado.km, hito: estado.hito, tramo: estado.tramo, fase: estado.fase, t3: t3 ? t3.estado() : null }; },
      ver3d: function () { activar3d(false); },
      verPlano: function () { ponModo('plano'); },
      irA: irA,
      _t3: function () { return t3; },
    };
  }

  A.lugar = { montar: montar, sol: sol, luna: luna, monotona: monotona, lineal: lineal, camino: camino, hitoEn: hitoEn, tramoEn: tramoEn, cieloPara: cieloPara, fraseCielo: fraseCielo, sombraRelieve: sombraRelieve, muestreador: muestreador, proyMapa: proyMapa };
})();
