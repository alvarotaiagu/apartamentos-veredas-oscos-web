/* Apartamentos Rurales Veredas · «¿MONTE O MAR?». Contrato: Veredas.plan.montar(el, { movimiento }) → { destruir(),
   estado(), dia(i) }. El HTML que ya tiene el (los dos lados con sus sitios y los minutos MEDIDOS con OSRM) es el respaldo:
   sin JS, sin red o si Open-Meteo falla, se queda tal cual (solo distancias, sin hueco roto).
   Con datos: el pronóstico REAL de los próximos 4 días en Santalla (la casa) y en la costa (Tapia de Casariego), de
   Open-Meteo (sin clave, CC BY 4.0: citado en la página). Se elige el día y cada lado dice su cielo, máxima y mínima y la
   probabilidad de lluvia; arriba, una frase con lo que dicen los datos (nada inventado: si se parecen, se dice). */
(function (w, d) {
  'use strict';
  var V = (w.Veredas = w.Veredas || {});
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  // códigos WMO de Open-Meteo → icono del sprite y palabra
  function cielo(c) {
    if (c === 0) return ['sol', 'Despejado'];
    if (c <= 2) return ['solnube', 'Sol y nubes'];
    if (c === 3) return ['nube', 'Cubierto'];
    if (c === 45 || c === 48) return ['niebla', 'Niebla'];
    if (c >= 51 && c <= 57) return ['llovizna', 'Llovizna'];
    if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return ['lluvia', 'Lluvia'];
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['nieve', 'Nieve'];
    if (c >= 95) return ['tormenta', 'Tormenta'];
    return ['nube', 'Nubes'];
  }
  var ico = function (n, t) { return '<svg class="ico" width="' + t + '" height="' + t + '" aria-hidden="true"><use href="#i-' + n + '" width="' + t + '" height="' + t + '"/></svg>'; };

  function montar(el) {
    var nodo = d.getElementById('datos-plan');
    if (!nodo) throw new Error('sin datos de «¿Monte o mar?»');
    var P = JSON.parse(nodo.textContent);
    var caja = el.querySelector('.plan__tiempo');
    var huecos = { monte: el.querySelector('[data-dia-de="monte"]'), mar: el.querySelector('[data-dia-de="mar"]') };
    var lados = { monte: el.querySelector('[data-lado="monte"]'), mar: el.querySelector('[data-lado="mar"]') };
    var vivo = true, datos = null, elegido = 1;
    var hoy = V.ahora ? V.ahora() : new Date();
    var ctrl = 'AbortController' in w ? new AbortController() : null;

    var url = 'https://api.open-meteo.com/v1/forecast?latitude=' + P.casa.lat + ',' + P.costa.lat + '&longitude=' + P.casa.lon + ',' + P.costa.lon +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Europe%2FMadrid&forecast_days=4';
    var listo = fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('Open-Meteo ' + r.status);
      return r.json();
    }).then(function (j) {
      if (!vivo) return;
      if (!Array.isArray(j) || j.length < 2 || !j[0].daily || !j[1].daily) throw new Error('respuesta rara');
      datos = { monte: j[0].daily, mar: j[1].daily };
      pintar();
    }).catch(function (er) {
      // sin red o con fallo: solo las distancias (el hueco del tiempo sigue oculto)
      if (vivo) { caja.hidden = true; huecos.monte.innerHTML = ''; huecos.mar.innerHTML = ''; }
      console.warn('El tiempo no está: solo distancias', er && er.message);
    });

    function nombreDia(i) {
      if (i === 0) return 'hoy';
      if (i === 1) return 'mañana';
      var f = datos.monte.time[i].split('-');
      return DIAS[new Date(Date.UTC(+f[0], +f[1] - 1, +f[2])).getUTCDay()];
    }
    function dato(lado, i) {
      var x = datos[lado];
      return { c: cielo(x.weather_code[i]), max: Math.round(x.temperature_2m_max[i]), min: Math.round(x.temperature_2m_min[i]), lluvia: x.precipitation_probability_max[i] };
    }
    function frase(i) {
      var a = dato('monte', i), b = dato('mar', i), dia = nombreDia(i);
      var Dia = dia.charAt(0).toUpperCase() + dia.slice(1);
      var l = function (v) { return v === null || v === undefined ? 'sin dato de lluvia' : v + ' % de lluvia'; };
      var base = Dia + ': en Santalla, ' + l(a.lluvia) + '; en la costa, ' + l(b.lluvia) + '.';
      if (a.lluvia === null || b.lluvia === null || a.lluvia === undefined || b.lluvia === undefined) return { t: base, mejor: null };
      if (b.lluvia + 25 <= a.lluvia) return { t: base + ' Día de mar.', mejor: 'mar' };
      if (a.lluvia + 25 <= b.lluvia) return { t: base + ' Día de monte.', mejor: 'monte' };
      return { t: base + ' Parecido en los dos.', mejor: null };
    }
    function pintar() {
      if (!datos || !vivo) return;
      var n = Math.min(datos.monte.time.length, datos.mar.time.length, 4);
      var botones = '';
      for (var i = 0; i < n; i++) botones += '<button type="button" data-dia="' + i + '" aria-pressed="' + (i === elegido) + '">' + nombreDia(i) + '</button>';
      var f = frase(elegido);
      caja.innerHTML = '<div class="plan__dias" role="group" aria-label="Elige el día"><span class="plan__dias-eti">El tiempo:</span>' + botones + '</div>' +
        '<p class="plan__veredicto" aria-live="polite">' + f.t + '</p>';
      caja.hidden = false;
      ['monte', 'mar'].forEach(function (lado) {
        var x = dato(lado, elegido);
        huecos[lado].innerHTML = ico(x.c[0], 40) + '<b class="cifra">' + x.max + '° <span>/ ' + x.min + '°</span></b><span>' + x.c[1] + (x.lluvia !== null && x.lluvia !== undefined ? ', ' + x.lluvia + ' % de lluvia' : '') + (lado === 'monte' ? ' en Santalla' : ' en Tapia') + '</span>';
        lados[lado].classList.toggle('es-mejor', f.mejor === lado);
      });
    }
    var alClic = function (e) {
      var b = e.target.closest('[data-dia]');
      if (!b) return;
      elegido = +b.dataset.dia;
      pintar();
      var q = caja.querySelector('[data-dia="' + elegido + '"]');
      if (q) q.focus();
    };
    el.addEventListener('click', alClic);

    return {
      listo: listo,
      dia: function (i) { elegido = i; pintar(); },
      estado: function () { return { datos: !!datos, elegido: elegido, frase: datos ? frase(elegido).t : null, hoy: hoy.toISOString().slice(0, 10) }; },
      destruir: function () {
        vivo = false;
        if (ctrl) ctrl.abort();
        el.removeEventListener('click', alClic);
        caja.hidden = true; caja.innerHTML = '';
        huecos.monte.innerHTML = ''; huecos.mar.innerHTML = '';
        lados.monte.classList.remove('es-mejor'); lados.mar.classList.remove('es-mejor');
      },
    };
  }
  V.plan = { montar: montar };
})(window, document);
