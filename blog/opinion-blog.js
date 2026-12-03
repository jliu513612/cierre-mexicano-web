/* Retroalimentación y reporte de correcciones en guías de /blog/ (taxcerteza.mx).
   Envía únicamente: articulo (slug), tipo (UTIL | CORRECCION | SUGERENCIA), comentario y fecha
   al formulario Netlify `opinion-blog`. No solicita ni almacena datos personales; elimina cualquier
   patrón de RFC o correo electrónico antes de enviar. Sin scripts en línea (CSP script-src 'self'). */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.TCOpinionBlog = fabrica(raiz);
})(this, function (ventana) {
  'use strict';

  var FORMULARIO = 'opinion-blog';
  var TIPOS = ['UTIL', 'CORRECCION', 'SUGERENCIA'];
  var RE_ARTICULO = /^[a-z0-9-]{2,80}$/;
  var RE_RFC = /[A-ZÑ&]{3,4}[ -]?\d{6}[ -]?[A-Z0-9]{3}/gi;
  var RE_CORREO = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
  var MAX_COMENTARIO = 500;
  var MIN_COMENTARIO = 4;
  var MAX_ENVIOS = 3;

  function limpiarComentario(texto) {
    var t = String(texto === null || texto === undefined ? '' : texto).replace(/\s+/g, ' ').trim();
    return t
      .replace(RE_RFC, '[RFC omitido]')
      .replace(RE_CORREO, '[correo omitido]')
      .slice(0, MAX_COMENTARIO);
  }

  function construir(d) {
    d = d || {};
    if (d.sitio) return { ok: false, motivo: 'TRAMPA' };
    if (!RE_ARTICULO.test(String(d.articulo || ''))) return { ok: false, motivo: 'ARTICULO' };
    if (TIPOS.indexOf(d.tipo) < 0) return { ok: false, motivo: 'TIPO' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.fecha || ''))) return { ok: false, motivo: 'FECHA' };
    var comentario = d.tipo === 'UTIL' ? '' : limpiarComentario(d.comentario);
    if (d.tipo !== 'UTIL' && comentario.length < MIN_COMENTARIO) {
      return { ok: false, motivo: 'CORTO' };
    }
    var campos = {
      'form-name': FORMULARIO,
      articulo: d.articulo,
      tipo: d.tipo,
      comentario: comentario,
      fecha: d.fecha,
    };
    var pares = [];
    for (var k in campos) {
      pares.push(encodeURIComponent(k) + '=' + encodeURIComponent(campos[k]));
    }
    return { ok: true, campos: campos, cuerpo: pares.join('&') };
  }

  var api = {
    construir: construir,
    limpiarComentario: limpiarComentario,
    FORMULARIO: FORMULARIO,
    MAX_COMENTARIO: MAX_COMENTARIO,
    MAX_ENVIOS: MAX_ENVIOS,
  };
  if (!ventana || !ventana.document) return api;

  var doc = ventana.document;
  var envios = 0;

  function el(tag, clase, texto) {
    var n = doc.createElement(tag);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  function hoy() {
    var h = new Date();
    var m = h.getMonth() + 1;
    var d = h.getDate();
    return h.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
  }

  function enviar(datos, alTerminar) {
    var e = construir(datos);
    if (!e.ok) {
      alTerminar(e.motivo === 'TRAMPA' ? 'OK' : e.motivo);
      return;
    }
    if (envios >= MAX_ENVIOS) {
      alTerminar('TOPE');
      return;
    }
    envios++;
    try {
      ventana
        .fetch('/blog/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: e.cuerpo,
        })
        .then(function (r) {
          alTerminar(r && r.ok ? 'OK' : 'FALLO');
        })
        .catch(function () {
          alTerminar('FALLO');
        });
    } catch (x) {
      alTerminar('FALLO');
    }
  }

  function montar(contenedor) {
    var articulo = contenedor.getAttribute('data-articulo') || '';
    if (!RE_ARTICULO.test(articulo)) return;

    var card = el('section', 'blog-op-card');
    card.setAttribute('aria-label', 'Comentarios y correcciones sobre esta guía');

    var cab = el('div', 'blog-op-cab');
    var pregunta = el('p', 'blog-op-pregunta', '¿Te sirvió esta guía o viste algo por corregir?');
    var pid = 'blog-op-p-' + articulo;
    pregunta.id = pid;

    var botones = el('div', 'blog-op-botones');
    botones.setAttribute('role', 'group');
    botones.setAttribute('aria-labelledby', pid);

    var bUtil = el('button', 'blog-op-btn', 'Sí, me sirvió');
    var bErr = el('button', 'blog-op-btn', 'Reportar un error');
    var bSug = el('button', 'blog-op-btn', 'Sugerir un tema');
    bUtil.type = bErr.type = bSug.type = 'button';
    botones.appendChild(bUtil);
    botones.appendChild(bErr);
    botones.appendChild(bSug);

    cab.appendChild(pregunta);
    cab.appendChild(botones);
    card.appendChild(cab);

    var forma = el('div', 'blog-op-forma');
    forma.hidden = true;

    var label = el('label', 'blog-op-label', '');
    var ta = el('textarea', 'blog-op-ta');
    var tid = 'blog-op-ta-' + articulo;
    ta.id = tid;
    label.htmlFor = tid;
    ta.maxLength = MAX_COMENTARIO;
    ta.rows = 3;

    var nota = el(
      'p',
      'blog-op-nota',
      'No escribas RFC, correos ni datos personales. Solo se envía el nombre de esta guía y tu comentario.'
    );
    var nid = 'blog-op-n-' + articulo;
    nota.id = nid;
    ta.setAttribute('aria-describedby', nid);

    var trampa = el('input', 'blog-op-trampa');
    trampa.type = 'text';
    trampa.name = 'sitio';
    trampa.tabIndex = -1;
    trampa.autocomplete = 'off';
    trampa.setAttribute('aria-hidden', 'true');

    var acciones = el('div', 'blog-op-acciones');
    var bEnviar = el('button', 'blog-op-enviar', 'Enviar');
    var bCancelar = el('button', 'blog-op-cancelar', 'Cancelar');
    bEnviar.type = bCancelar.type = 'button';
    acciones.appendChild(bEnviar);
    acciones.appendChild(bCancelar);

    var aviso = el('p', 'blog-op-aviso');
    aviso.setAttribute('role', 'alert');
    aviso.hidden = true;

    forma.appendChild(label);
    forma.appendChild(ta);
    forma.appendChild(nota);
    forma.appendChild(trampa);
    forma.appendChild(acciones);
    forma.appendChild(aviso);
    card.appendChild(forma);

    var estado = el('p', 'blog-op-estado');
    estado.setAttribute('role', 'status');
    estado.hidden = true;
    card.appendChild(estado);

    contenedor.appendChild(card);

    var modo = null;

    function abrirModo(nuevoModo) {
      modo = nuevoModo;
      aviso.hidden = true;
      if (modo === 'CORRECCION') {
        label.textContent = '¿Qué dato, artículo de ley o ejemplo conviene revisar?';
        ta.placeholder = 'Ej.: en la regla 2.7.1.32 o en el ejemplo del campo 54...';
      } else {
        label.textContent = '¿Qué tema fiscal o herramienta gratuita te gustaría ver?';
        ta.placeholder = 'Ej.: guía sobre retenciones en plataformas o calculadora de...';
      }
      bErr.setAttribute('aria-pressed', modo === 'CORRECCION' ? 'true' : 'false');
      bSug.setAttribute('aria-pressed', modo === 'SUGERENCIA' ? 'true' : 'false');
      forma.hidden = false;
      ta.focus();
    }

    function terminar(res, tipoEnviado) {
      if (res === 'OK') {
        cab.hidden = true;
        forma.hidden = true;
        estado.hidden = false;
        estado.textContent =
          tipoEnviado === 'UTIL'
            ? 'Gracias. Tu valoración quedó registrada.'
            : tipoEnviado === 'CORRECCION'
              ? 'Gracias por avisarnos. Revisaremos este punto contra las fuentes oficiales.'
              : 'Gracias. Anotamos tu sugerencia para próximas guías y herramientas.';
      } else if (res === 'CORTO') {
        aviso.hidden = false;
        aviso.textContent = 'Escribe un comentario breve antes de enviar (al menos 4 caracteres).';
        ta.focus();
      } else {
        aviso.hidden = false;
        aviso.textContent = 'No se pudo enviar en este momento. Puedes escribirnos a support@taxcerteza.mx.';
      }
    }

    bUtil.addEventListener('click', function () {
      bUtil.disabled = bErr.disabled = bSug.disabled = true;
      enviar({ articulo: articulo, tipo: 'UTIL', fecha: hoy(), sitio: trampa.value }, function (r) {
        if (r !== 'OK') bUtil.disabled = bErr.disabled = bSug.disabled = false;
        terminar(r, 'UTIL');
      });
    });

    bErr.addEventListener('click', function () {
      abrirModo('CORRECCION');
    });

    bSug.addEventListener('click', function () {
      abrirModo('SUGERENCIA');
    });

    bCancelar.addEventListener('click', function () {
      modo = null;
      forma.hidden = true;
      aviso.hidden = true;
      bErr.setAttribute('aria-pressed', 'false');
      bSug.setAttribute('aria-pressed', 'false');
    });

    bEnviar.addEventListener('click', function () {
      if (!modo) return;
      aviso.hidden = true;
      bEnviar.disabled = true;
      enviar(
        { articulo: articulo, tipo: modo, comentario: ta.value, fecha: hoy(), sitio: trampa.value },
        function (r) {
          bEnviar.disabled = false;
          terminar(r, modo);
        }
      );
    });
  }

  function iniciar() {
    var nodos = doc.querySelectorAll('.blog-opinion[data-articulo]');
    for (var i = 0; i < nodos.length; i++) {
      try {
        montar(nodos[i]);
      } catch (x) {
        /* nunca afecta la lectura del artículo */
      }
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();

  api.montar = montar;
  return api;
});
