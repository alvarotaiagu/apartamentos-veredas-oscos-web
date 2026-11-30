/* Apartamentos Rurales Veredas · PORTADA «Detrás del monte». Contrato: Veredas.portada.montar(el, { movimiento })
   → { destruir(), estado() }. el = .portada__escena. El HTML ya trae las tres capas (el cielo en CSS, «Veredas» trazado
   y el monte con la casa, que es el LCP): eso es el respaldo, y se ve igual sin JS.
   - ASOMAR: al llegar, las letras suben desde detrás del monte (animación CSS «asomar», con un retraso de seguridad por si
     este JS no llega). Aquí se adelanta en cuanto el monte está pintado (.monte-listo), para que nunca suban por delante
     de un monte que aún no está.
   - GESTO: el puntero (ratón) o el arrastre (dedo; touch-action: pan-y, nunca el giroscopio) mueven las capas con
     distinta profundidad, con muelle: el monte y la casa mucho (están cerca), las letras poco (están detrás del monte),
     el cielo nada. Al soltar, vuelven.
   - AL BAJAR: las letras se hunden detrás del monte (--hundir de 0 a 1 en el primer 55 % de pantalla). Un rAF por
     fotograma de scroll, pasivo; solo transform. */
(function (w, d) {
  'use strict';
  var V = (w.Veredas = w.Veredas || {});
  var lim = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  function montar(el, op) {
    op = op || {};
    var seccion = el.closest('.portada');
    var monte = el.querySelector('.portada__monte img');
    var titular = el.querySelector('.portada__titular');
    var vivo = true;
    var t0 = performance.now();

    function listo() {
      if (!vivo) return;
      // si la animación de seguridad ya ha empezado (2,6 s), no se vuelve a lanzar
      if (performance.now() - t0 < 2400 || !op.movimiento) seccion.classList.add('monte-listo');
    }
    if (monte && monte.complete && monte.naturalWidth) listo();
    else if (monte) { monte.addEventListener('load', listo, { once: true }); monte.addEventListener('error', listo, { once: true }); }
    var alFinAsomar = function () { seccion.classList.add('ya-asomo'); };
    if (titular) titular.addEventListener('animationend', alFinAsomar);

    if (!op.movimiento) {
      return {
        destruir: function () { vivo = false; if (titular) titular.removeEventListener('animationend', alFinAsomar); },
        estado: function () { return { movimiento: false }; },
      };
    }

    seccion.classList.add('es-viva');
    var altoVista = innerHeight, anchoVista = innerWidth;
    var obj = { x: 0, y: 0 }, pos = { x: 0, y: 0 }, vel = { x: 0, y: 0 };
    var arrastre = null, raf = 0, hundir = 0;
    function escribir() {
      var s = seccion.style;
      s.setProperty('--px', pos.x.toFixed(4));
      s.setProperty('--py', pos.y.toFixed(4));
    }
    function paso() {
      raf = 0;
      var k = 0.07, amort = 0.8;
      vel.x = (vel.x + (obj.x - pos.x) * k) * amort;
      vel.y = (vel.y + (obj.y - pos.y) * k) * amort;
      pos.x += vel.x; pos.y += vel.y;
      escribir();
      if (Math.abs(vel.x) + Math.abs(vel.y) + Math.abs(obj.x - pos.x) + Math.abs(obj.y - pos.y) > 0.0008) raf = requestAnimationFrame(paso);
    }
    var mover = function () { if (!raf) raf = requestAnimationFrame(paso); };
    function alPuntero(e) {
      if (e.pointerType === 'mouse') {
        var r = el.getBoundingClientRect();
        obj.x = lim(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
        obj.y = lim(((e.clientY - r.top) / Math.min(r.height, altoVista) - 0.5) * 2, -1, 1);
        mover();
      } else if (arrastre && e.pointerId === arrastre.id) {
        obj.x = lim((e.clientX - arrastre.x) / 110, -1.4, 1.4);
        obj.y = lim((e.clientY - arrastre.y) / 400, -0.3, 0.3);
        mover();
      }
    }
    function alBajar(e) { if (e.pointerType !== 'mouse') arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY }; }
    function alSoltar(e) { if (arrastre && e.pointerId === arrastre.id) { arrastre = null; obj.x = 0; obj.y = 0; mover(); } }
    function alSalir(e) { if (e.pointerType === 'mouse') { obj.x = 0; obj.y = 0; mover(); } }
    el.addEventListener('pointermove', alPuntero, { passive: true });
    el.addEventListener('pointerdown', alBajar, { passive: true });
    el.addEventListener('pointerup', alSoltar, { passive: true });
    el.addEventListener('pointercancel', alSoltar, { passive: true });
    el.addEventListener('pointerleave', alSalir, { passive: true });

    /* al bajar: las letras se hunden detrás del monte */
    var ult = -1;
    function alScroll() {
      var r = el.getBoundingClientRect();
      hundir = lim(-r.top / (altoVista * 0.55), 0, 1);
      if (Math.abs(hundir - ult) < 0.001) return;
      ult = hundir;
      seccion.style.setProperty('--hundir', (hundir * hundir * (3 - 2 * hundir)).toFixed(4));
    }
    var pendS = 0;
    var alScrollRaf = function () { if (!pendS) pendS = requestAnimationFrame(function () { pendS = 0; alScroll(); }); };
    addEventListener('scroll', alScrollRaf, { passive: true });
    function alResize() {
      if (innerWidth === anchoVista && Math.abs(innerHeight - altoVista) < 160) return;   // la barra del móvil (checklist 10)
      anchoVista = innerWidth; altoVista = innerHeight; ult = -1; alScroll();
    }
    d.addEventListener('veredas:resize', alResize);
    alScroll();

    return {
      destruir: function () {
        vivo = false;
        if (raf) cancelAnimationFrame(raf);
        removeEventListener('scroll', alScrollRaf);
        d.removeEventListener('veredas:resize', alResize);
        el.removeEventListener('pointermove', alPuntero);
        el.removeEventListener('pointerdown', alBajar);
        el.removeEventListener('pointerup', alSoltar);
        el.removeEventListener('pointercancel', alSoltar);
        el.removeEventListener('pointerleave', alSalir);
        if (titular) titular.removeEventListener('animationend', alFinAsomar);
        seccion.classList.remove('es-viva');
        ['--px', '--py', '--hundir'].forEach(function (v) { seccion.style.removeProperty(v); });
      },
      estado: function () { return { movimiento: true, px: pos.x, py: pos.y, hundir: hundir }; },
    };
  }

  V.portada = { montar: montar };
})(window, document);
