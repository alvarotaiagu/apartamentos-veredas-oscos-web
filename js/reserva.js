/* Apartamentos Rurales Veredas · «Reservar»: el SIMULADOR de reservas. Su web manda a Booking y no tiene motor propio;
   esto enseña cómo funcionaría el suyo. Contrato: Veredas.reserva.montar(el, { movimiento }) → { destruir(), apto(id),
   estado(), elegir(a, b), personas(n), cuna(si) }. El HTML que ya tiene el es el respaldo. Receta de
   ../mirador-del-oso-web/js/reserva.js.
   DEMOSTRACIÓN, marcada en la página: los días ocupados son de ejemplo (siempre los mismos para cada apartamento y mes) y
   los precios también: La Madriguera 75 €/noche, El Alpendre 110 €/noche; temporada alta +20 % en julio, agosto, Semana
   Santa y puentes (supuesto); estancia mínima de 2 noches (supuesto). Lo suyo de verdad: personas (La Madriguera 1-3, El
   Alpendre 1-5), parque cuna desde 10 € y el −10 % por reservar directo, que se enseña frente al precio sin descuento.
   No envía ni guarda nada y no pide datos. Al terminar: llamada, WhatsApp y un mailto con todo escrito. */
(function (w, d) {
  'use strict';
  var V = (w.Veredas = w.Veredas || {});
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var SEM = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  var DIA = 86400000;
  var clave = function (t) { var f = new Date(t); return f.getUTCFullYear() + '-' + String(f.getUTCMonth() + 1).padStart(2, '0') + '-' + String(f.getUTCDate()).padStart(2, '0'); };
  var largo = function (t) { var f = new Date(t); return DIAS[f.getUTCDay()] + ' ' + f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; };
  var corto = function (t) { var f = new Date(t); return f.getUTCDate() + ' de ' + MESES[f.getUTCMonth()]; };
  var euros = function (n) { var r = Math.round(n * 100) / 100; return (r % 1 ? r.toFixed(2) : String(r)).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €'; };
  var desdeClave = function (k) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null; };
  var ico = function (n, t) { return '<svg class="ico" width="' + t + '" height="' + t + '" aria-hidden="true"><use href="#i-' + n + '" width="' + t + '" height="' + t + '"/></svg>'; };

  /* el Domingo de Pascua de un año (algoritmo anónimo gregoriano) */
  function pascua(a) {
    var b = a % 19, c = Math.floor(a / 100), e = a % 100, f = Math.floor(c / 4), g = c % 4, h = Math.floor((c + 8) / 25), i = Math.floor((c - h + 1) / 3);
    var k = (19 * b + c - f - i + 15) % 30, l = Math.floor(e / 4), m = e % 4, n = (32 + 2 * g + 2 * l - k - m) % 7, o = Math.floor((b + 11 * k + 22 * n) / 451);
    var mes = Math.floor((k + n - 7 * o + 114) / 31), dia = ((k + n - 7 * o + 114) % 31) + 1;
    return Date.UTC(a, mes - 1, dia);
  }
  /* temporada alta (SUPUESTO de la demostración): julio y agosto; Semana Santa (del Domingo de Ramos al de Pascua); y los
     puentes de los festivos nacionales (la noche de antes y la del día): 1 de mayo, 12 de octubre, 1 de noviembre, 6 y 8 de
     diciembre y Nochevieja. Las noches que caen en alta cuestan un 20 % más. */
  function temporadas(anios) {
    var alta = {};
    var poner = function (ini, fin, nombre) { for (var x = ini; x <= fin; x += DIA) alta[clave(x)] = nombre; };
    anios.forEach(function (a) {
      poner(Date.UTC(a, 6, 1), Date.UTC(a, 7, 31), 'verano');
      var p = pascua(a); poner(p - 7 * DIA, p, 'Semana Santa');
      [[5, 1], [10, 12], [11, 1], [12, 6], [12, 8]].forEach(function (f) { var t = Date.UTC(a, f[0] - 1, f[1]); poner(t - DIA, t, 'puente'); });
      poner(Date.UTC(a, 11, 31), Date.UTC(a, 11, 31), 'Nochevieja');
    });
    return alta;
  }
  /* ocupación de EJEMPLO: estancias de 2 a 6 noches con huecos, sembradas por apartamento (siempre las mismas) */
  function ejemplo(id, desde, hasta, alta) {
    var sem = 11; for (var i = 0; i < id.length; i++) sem = (sem * 31 + id.charCodeAt(i)) % 2147483647;
    var azar = function () { sem = (sem * 16807) % 2147483647; return sem / 2147483647; };
    var oc = {}, t = desde - 20 * DIA + Math.floor(azar() * 5) * DIA;
    while (t < hasta) {
      var f = new Date(t), lleno = !!alta[clave(t)], finde = f.getUTCDay() === 5 || f.getUTCDay() === 6;
      var noches = 2 + Math.floor(azar() * (lleno ? 5 : 3));
      for (var k = 0; k < noches; k++) oc[clave(t + k * DIA)] = 1;
      t += (noches + (lleno ? 1 : finde ? 3 : 2) + Math.floor(azar() * (lleno ? 3 : 9))) * DIA;
    }
    return oc;
  }

  function montar(el) {
    var nodo = d.getElementById('datos-reserva');
    if (!nodo) throw new Error('sin datos de la reserva');
    var R = JSON.parse(nodo.textContent);
    var respaldo = el.innerHTML;
    var hoyD = V.ahora ? V.ahora() : new Date();
    var m = V.madrid ? V.madrid(hoyD) : { anio: hoyD.getFullYear(), mes: hoyD.getMonth() + 1, dia: hoyD.getDate() };
    var HOY = Date.UTC(m.anio, m.mes - 1, m.dia);
    var MES0 = Date.UTC(m.anio, m.mes - 1, 1);
    var LIMITE = Date.UTC(m.anio, m.mes - 1 + 12, 1);
    var ALTA = temporadas([m.anio - 1, m.anio, m.anio + 1]);
    var ocup = {};
    R.aptos.forEach(function (a) { ocup[a.id] = ejemplo(a.id, HOY, LIMITE + 40 * DIA, ALTA); });
    var MIN = R.minimo_noches, MAS = R.alta_mas, CUNA = R.cuna, DTO = R.descuento;
    var est = { a: R.aptos[0].id, mes0: MES0, entrada: null, salida: null, personas: 2, cuna: false, aviso: '' };
    var ap = function () { return R.aptos.filter(function (a) { return a.id === est.a; })[0]; };
    var precio = function (a, t) { return ALTA[clave(t)] ? Math.round(a.precio * (1 + MAS / 100)) : a.precio; };

    var raiz = d.createElement('div');
    raiz.className = 'sim__in';
    raiz.innerHTML =
      '<fieldset class="sim__aptos"><legend>¿Cuál?</legend>' + R.aptos.map(function (a, i) {
        return '<label class="sim__apto"><input type="radio" name="sim-a" value="' + a.id + '"' + (i === 0 ? ' checked' : '') + '><span><b>' + a.nombre + '</b><small>hasta ' + a.max + ' personas · ejemplo: ' + a.precio + ' € la noche</small></span></label>';
      }).join('') + '</fieldset>' +
      '<div class="sim__nav"><button type="button" data-mes="-1" aria-label="Mes anterior"><svg class="ico" width="20" height="20" aria-hidden="true" style="transform:scaleX(-1)"><use href="#i-flecha" width="20" height="20"/></svg></button>' +
      '<p class="sim__aviso" aria-live="polite"></p>' +
      '<button type="button" data-mes="1" aria-label="Mes siguiente"><svg class="ico" width="20" height="20" aria-hidden="true"><use href="#i-flecha" width="20" height="20"/></svg></button></div>' +
      '<div class="sim__meses"></div>' +
      '<p class="sim__leyenda"><span><i class="l-libre"></i>Libre</span><span><i class="l-alta"></i>Temporada alta, +' + MAS + ' % (supuesto)</span><span><i class="l-ocupado"></i>Ocupado (de ejemplo)</span><span><i class="l-elegido"></i>Tus fechas</span></p>' +
      '<section class="resumen" aria-labelledby="t-resumen"><h3 id="t-resumen">Tu estancia</h3><div class="resumen__cuerpo" aria-live="polite"></div></section>';
    el.innerHTML = '';
    el.appendChild(raiz);
    el.classList.add('es-vivo');
    var meses = raiz.querySelector('.sim__meses'), aviso = raiz.querySelector('.sim__aviso'), cuerpo = raiz.querySelector('.resumen__cuerpo');
    var focoDia = null;

    function libre(t) { return t >= HOY && !ocup[est.a][clave(t)]; }
    function nochesLibres(a, b) { for (var t = a; t < b; t += DIA) if (!libre(t)) return false; return true; }
    function mesHtml(m0) {
      var f = new Date(m0), anio = f.getUTCFullYear(), mes = f.getUTCMonth();
      var primero = (new Date(Date.UTC(anio, mes, 1)).getUTCDay() + 6) % 7, dias = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
      var a = ap();
      var h = '<div class="mes"><h3>' + MESES[mes] + ' ' + anio + '</h3><div class="mes__sem" aria-hidden="true">' + SEM.map(function (s) { return '<span>' + s + '</span>'; }).join('') + '</div><div class="mes__dias" role="group" aria-label="' + MESES[mes] + ' de ' + anio + '">';
      for (var i = 0; i < primero; i++) h += '<span aria-hidden="true"></span>';
      for (var dd = 1; dd <= dias; dd++) {
        var t = Date.UTC(anio, mes, dd), k = clave(t);
        var pasado = t < HOY, ocupado = !pasado && ocup[est.a][k], alta = ALTA[k];
        var cls = 'dia', estado = 'libre, ' + precio(a, t) + ' euros la noche (ejemplo)';
        if (pasado) { cls += ' es-pasado'; estado = 'ya pasó'; }
        else if (ocupado) { cls += ' es-ocupado'; estado = 'ocupado (de ejemplo)'; }
        if (alta && !pasado) { cls += ' es-alta'; estado += ', temporada alta (' + alta + ', supuesto)'; }
        if (t === HOY) cls += ' es-hoy';
        if (est.entrada === t) { cls += ' es-entrada'; estado += ', tu entrada'; }
        if (est.salida === t) { cls += ' es-salida'; estado += ', tu salida'; }
        if (est.entrada && est.salida && t > est.entrada && t < est.salida) cls += ' es-rango';
        // el día de salida puede ser uno ocupado (se sale por la mañana): solo cuenta la noche anterior
        var dis = pasado || (ocupado && !(est.entrada && !est.salida && t > est.entrada && nochesLibres(est.entrada, t)));
        h += '<button type="button" class="' + cls + '" data-t="' + t + '" data-dia="' + k + '" tabindex="-1"' + (dis ? ' aria-disabled="true"' : '') + ' aria-label="' + largo(t) + ': ' + estado + '">' + dd + '</button>';
      }
      return h + '</div></div>';
    }
    function pintarMeses() {
      var f0 = new Date(est.mes0), m2 = Date.UTC(f0.getUTCFullYear(), f0.getUTCMonth() + 1, 1);
      meses.innerHTML = mesHtml(est.mes0) + mesHtml(m2);
      raiz.querySelector('[data-mes="-1"]').disabled = est.mes0 <= MES0;
      raiz.querySelector('[data-mes="1"]').disabled = m2 >= LIMITE - DIA;
      var cand = meses.querySelector('.dia.es-entrada') || meses.querySelector('.dia:not([aria-disabled])');
      if (cand) cand.tabIndex = 0;
      if (focoDia) { var b = meses.querySelector('.dia[data-t="' + focoDia + '"]'); if (b) { meses.querySelectorAll('.dia').forEach(function (x) { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); } focoDia = null; }
    }
    function cuenta() {
      var a = ap(), n = est.entrada && est.salida ? Math.round((est.salida - est.entrada) / DIA) : 0;
      if (!n) return null;
      var porPrecio = {}, base = 0;
      for (var t = est.entrada; t < est.salida; t += DIA) { var p = precio(a, t); porPrecio[p] = (porPrecio[p] || 0) + 1; base += p; }
      var descuento = Math.round(base * DTO) / 100;
      var cuna = est.cuna ? CUNA : 0;
      return { n: n, porPrecio: porPrecio, base: base, descuento: descuento, cuna: cuna, sin: base + cuna, total: base - descuento + cuna };
    }
    function pintarResumen() {
      var a = ap(), c = cuenta();
      var lineas = '';
      if (c) {
        lineas = '<dl class="resumen__lineas">' + Object.keys(c.porPrecio).sort().map(function (p) { return '<div><dt>' + c.porPrecio[p] + (c.porPrecio[p] === 1 ? ' noche' : ' noches') + ' × ' + p + ' €' + (+p > a.precio ? ' (temporada alta)' : '') + '</dt><dd>' + euros(c.porPrecio[p] * p) + '</dd></div>'; }).join('') +
          '<div class="es-descuento"><dt>Reservando directo con la casa, −' + DTO + ' %</dt><dd>−' + euros(c.descuento) + '</dd></div>' +
          (c.cuna ? '<div><dt>Parque cuna (la estancia, desde)</dt><dd>' + euros(c.cuna) + '</dd></div>' : '') + '</dl>' +
          '<p class="resumen__total"><span>Total de ejemplo <span class="resumen__sin">' + euros(c.sin) + '</span></span><b class="cifra">' + euros(c.total) + '</b></p>';
      }
      var estado = !est.entrada ? 'Elige el día de entrada en el calendario.' : !est.salida ? 'Entrada el ' + largo(est.entrada) + '. Ahora, el día de salida.' : 'Del ' + largo(est.entrada) + ' al ' + largo(est.salida) + ' (entrada de ' + R.entrada + ' a 0:00, salida antes de las ' + R.salida + ').';
      var fechas = c ? ' del ' + largo(est.entrada) + ' al ' + largo(est.salida) + ' (' + c.n + (c.n === 1 ? ' noche' : ' noches') + ')' : '';
      var texto = 'Hola. Me gustaría reservar ' + a.nombre + fechas + ' para ' + est.personas + (est.personas === 1 ? ' persona' : ' personas') + (est.cuna ? ', con parque cuna' : '') + '. ¿Está libre? Lo reservo directo con vosotros (el 10 % de descuento).';
      var asunto = 'Reserva en ' + a.nombre + (c ? ': del ' + corto(est.entrada) + ' al ' + corto(est.salida) : '');
      var mail = 'mailto:' + R.contacto.correo + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(texto);
      var wa = 'https://wa.me/' + R.contacto.wa + '?text=' + encodeURIComponent(texto);
      cuerpo.innerHTML = '<p class="resumen__estado"><b>' + a.nombre + '</b>. ' + estado + '</p>' +
        '<div class="resumen__fila"><span id="t-personas">Personas</span><span class="paso"><button type="button" data-personas="-1" aria-label="Una persona menos"' + (est.personas <= 1 ? ' disabled' : '') + '>' + ico('menos', 18) + '</button><output aria-labelledby="t-personas">' + est.personas + '</output><button type="button" data-personas="1" aria-label="Una persona más"' + (est.personas >= a.max ? ' disabled' : '') + '>' + ico('mas', 18) + '</button></span><small class="fino">hasta ' + a.max + '</small>' +
        '<label class="casilla"><input type="checkbox" data-cuna' + (est.cuna ? ' checked' : '') + '> Parque cuna (desde ' + CUNA + ' €)</label></div>' +
        lineas +
        '<ul class="resumen__supuestos"><li>Demostración: los precios son de ejemplo (' + R.aptos.map(function (x) { return x.nombre + ', ' + x.precio + ' €'; }).join('; ') + ' la noche) y la temporada alta, +' + MAS + ' % en julio, agosto, Semana Santa y puentes, es un supuesto.</li><li>Estancia mínima de ' + MIN + ' noches (supuesto).</li><li>El −' + DTO + ' % por reservar directo y el parque cuna desde ' + CUNA + ' € sí son suyos.</li></ul>' +
        '<p class="resumen__acc"><a class="btn btn--marca" id="sim-tel" href="tel:' + R.contacto.tel + '">' + ico('tel', 20) + 'Llamar al ' + R.contacto.telTxt + '</a>' +
        '<a class="btn btn--linea" id="sim-wa" href="' + wa + '" target="_blank" rel="noopener">' + ico('whatsapp', 20) + 'WhatsApp<span class="vh"> (se abre en otra pestaña)</span></a>' +
        '<a class="btn btn--linea" id="sim-correo" href="' + mail + '">' + ico('correo', 20) + 'Correo</a></p>' +
        '<p class="fino">El WhatsApp y el correo se abren con el apartamento, las fechas y las personas ya escritas: lo envías tú.</p>';
    }
    function pintar() { pintarMeses(); pintarResumen(); aviso.textContent = est.aviso; }
    function elegirDia(t) {
      est.aviso = '';
      if (t < HOY) return;
      if (!est.entrada || est.salida || t <= est.entrada) {
        if (!libre(t)) { est.aviso = 'Ese día está ocupado (de ejemplo): elige otro.'; pintar(); return; }
        est.entrada = t; est.salida = null;
      } else {
        if (!nochesLibres(est.entrada, t)) { est.aviso = 'Entre esas fechas hay noches ocupadas (de ejemplo).'; if (libre(t)) est.entrada = t; pintar(); return; }
        var n = Math.round((t - est.entrada) / DIA);
        if (n < MIN) { est.aviso = 'La estancia mínima es de ' + MIN + ' noches (supuesto de la demostración).'; pintar(); return; }
        est.salida = t;
      }
      pintar();
    }
    function cambiarApto(id, conAviso) {
      est.a = id; est.entrada = null; est.salida = null;
      var a = ap(); if (est.personas > a.max) est.personas = a.max;
      raiz.querySelectorAll('input[name="sim-a"]').forEach(function (i) { i.checked = i.value === id; });
      est.aviso = conAviso ? 'Calendario de ' + a.nombre + '.' : '';
      pintar();
    }
    var alClic = function (e) {
      var b = e.target.closest('.dia');
      if (b && b.getAttribute('aria-disabled') !== 'true') { focoDia = +b.dataset.t; elegirDia(+b.dataset.t); return; }
      var mm = e.target.closest('[data-mes]');
      if (mm && !mm.disabled) { var f = new Date(est.mes0); est.mes0 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + +mm.dataset.mes, 1); pintar(); return; }
      var p = e.target.closest('[data-personas]');
      if (p && !p.disabled) { est.personas += +p.dataset.personas; pintarResumen(); var q = cuerpo.querySelector('[data-personas="' + p.dataset.personas + '"]'); (q.disabled ? cuerpo.querySelector('[data-personas]:not([disabled])') : q).focus(); }
    };
    var alCambio = function (e) {
      if (e.target.name === 'sim-a') cambiarApto(e.target.value, true);
      else if (e.target.hasAttribute('data-cuna')) { est.cuna = e.target.checked; pintarResumen(); cuerpo.querySelector('[data-cuna]').focus(); }
    };
    var alTecla = function (e) {
      var b = e.target.closest('.dia');
      if (!b) return;
      var paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!paso) return;
      e.preventDefault();
      var todos = Array.prototype.slice.call(meses.querySelectorAll('.dia'));
      var i = todos.indexOf(b) + paso;
      if (i < 0 || i >= todos.length) return;
      b.tabIndex = -1; todos[i].tabIndex = 0; todos[i].focus();
    };
    el.addEventListener('click', alClic);
    el.addEventListener('change', alCambio);
    el.addEventListener('keydown', alTecla);
    pintar();
    if (V.aptoPedido) { cambiarApto(V.aptoPedido, true); V.aptoPedido = null; }

    return {
      apto: function (id) { if (R.aptos.some(function (a) { return a.id === id; })) cambiarApto(id, true); },
      estado: function () { var c = cuenta(); return { a: est.a, entrada: est.entrada && clave(est.entrada), salida: est.salida && clave(est.salida), personas: est.personas, cuna: est.cuna, cuenta: c, ocupados: Object.keys(ocup[est.a]), alta: Object.keys(ALTA) }; },
      // para las pruebas: elige entrada y salida como lo haría un clic (y mueve el calendario a ese mes)
      elegir: function (a, b) { var ta = desdeClave(a); var f = new Date(ta); est.mes0 = Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), 1); est.entrada = null; est.salida = null; elegirDia(ta); if (b) elegirDia(desdeClave(b)); return this.estado(); },
      personas: function (n) { est.personas = n; pintarResumen(); },
      cuna: function (si) { est.cuna = !!si; pintarResumen(); },
      destruir: function () { el.removeEventListener('click', alClic); el.removeEventListener('change', alCambio); el.removeEventListener('keydown', alTecla); el.classList.remove('es-vivo'); el.innerHTML = respaldo; delete el.dataset.montado; },
    };
  }
  V.reserva = { montar: montar };
})(window, document);
