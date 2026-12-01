/* Interfaz de la carga batch DIOT 2026 (54 campos). Logica pura en diot.js; cotejo opcional 69-B en el navegador.
   Nada de lo pegado ni los archivos elegidos salen del equipo. */
(function () {
  'use strict';
  var D = window.TCDiot;
  var formGen = document.getElementById('f-diot-gen');
  var textoTabla = document.getElementById('diot-tabla');
  var entradaCsv = document.getElementById('diot-csv');
  var btnEjemplo = document.getElementById('btn-diot-ejemplo');
  var btnPlantilla = document.getElementById('btn-diot-plantilla');
  var resGen = document.getElementById('res-diot-gen');

  var entradaTxt = document.getElementById('diot-txt');
  var zonaTxt = document.getElementById('soltar-diot-txt');
  var resVal = document.getElementById('res-diot-val');
  if (!D || !formGen || !resGen || !resVal) return;

  var MAX_BYTES = 2 * 1024 * 1024;
  var MAX_LISTA = 50;
  var listado69b = null;
  var cargando69b = null;

  function el(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  function hoyIso() {
    return new Date(Date.now() - 6 * 3600000).toISOString().slice(0, 10);
  }

  function leerTexto(f) {
    if (f.text) return f.text();
    return new Promise(function (ok, mal) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = mal;
      r.readAsText(f);
    });
  }

  function cargar69b() {
    if (listado69b) return Promise.resolve(listado69b);
    if (!cargando69b) {
      cargando69b = fetch('/herramientas/lista-69b/listado.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) { listado69b = d; return d; })
        .catch(function () { cargando69b = null; return null; });
    }
    return cargando69b;
  }

  function descargarArchivo(contenido, nombre, tipoMime) {
    var blob = new Blob([contenido], { type: tipoMime });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
  }

  function agregarBotonCopiar(contenedor, textoCopiar) {
    var btn = el('button', 'btn btn-ghost', 'Copiar resumen');
    btn.type = 'button';
    var estado = el('span', 'ayuda', '');
    estado.setAttribute('aria-live', 'polite');
    btn.addEventListener('click', function () {
      var listo = function () { estado.textContent = 'Copiado para pegar en WhatsApp o correo.'; };
      var fallo = function () { estado.textContent = 'No se pudo copiar desde el navegador.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(textoCopiar).then(listo, fallo);
        return;
      }
      try {
        var ta = document.createElement('textarea');
        ta.value = textoCopiar;
        ta.setAttribute('readonly', '');
        ta.className = 'oculto-accesible';
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) listo(); else fallo();
      } catch (_err) { fallo(); }
    });
    contenedor.appendChild(btn);
    contenedor.appendChild(estado);
  }

  function pintarResultado(caja, r, modo) {
    caja.textContent = '';
    if (!r.ok) {
      caja.className = 'res bad';
      caja.appendChild(el('span', 'etq', 'No se pudo procesar'));
      caja.appendChild(el('h3', '', r.errores && r.errores[0] ? r.errores[0].mensaje : 'Revisa el archivo o los datos capturados.'));
      return;
    }

    var hayAlertas = (r.avisos && r.avisos.length) || (r.efos && r.efos.length);
    caja.className = 'res ' + (r.valido ? (hayAlertas ? 'warn' : 'ok') : 'bad');
    caja.appendChild(el('span', 'etq', r.valido ? (hayAlertas ? 'Formato válido con avisos' : 'Listo para el SAT (54 campos)') : 'Con errores por corregir'));
    caja.appendChild(el('h3', '', r.valido
      ? (r.renglones + (r.renglones === 1 ? ' renglón validado' : ' renglones validados') + ' con el layout oficial de 54 campos')
      : (r.errores.length + (r.errores.length === 1 ? ' error encontrado' : ' errores encontrados') + ' en ' + r.renglones + (r.renglones === 1 ? ' renglón' : ' renglones'))));

    var acciones = el('div', 'acciones');
    if (modo === 'generar' && r.valido && r.txt !== null) {
      var btnDesc = el('button', 'btn btn-primary', 'Descargar carga batch DIOT (.txt)');
      btnDesc.type = 'button';
      var estadoDesc = el('span', 'ayuda', '');
      estadoDesc.setAttribute('aria-live', 'polite');
      btnDesc.addEventListener('click', function () {
        descargarArchivo(r.txt, 'DIOT_carga_batch_' + hoyIso() + '.txt', 'text/plain;charset=utf-8');
        estadoDesc.textContent = 'Archivo TXT descargado en UTF-8 sin BOM (54 campos).';
        if (window.TCUso) window.TCUso.registrar('carga-batch-diot', r.renglones, 'descarga_txt');
      });
      acciones.appendChild(btnDesc);
      acciones.appendChild(estadoDesc);
    }
    agregarBotonCopiar(acciones, D.resumenCopiar(r, modo));
    caja.appendChild(acciones);

    if (r.totales) {
      var ulTot = el('ul', 'lista-res');
      var paresTot = [
        ['Renglones leídos', String(r.renglones)],
        ['Valor de actos a tasa 16 % (campo 12)', D.pesosEnteros(BigInt(r.totales.base16))],
        ['IVA acreditable 16 % (campos 22 y 23)', D.pesosEnteros(BigInt(r.totales.ivaAcred16))],
        ['Valor de actos a tasa 8 % (campos 8 y 10)', D.pesosEnteros(BigInt(r.totales.base8))],
        ['Actos a tasa 0 % (campo 51)', D.pesosEnteros(BigInt(r.totales.base0))],
        ['Actos exentos (campo 50)', D.pesosEnteros(BigInt(r.totales.exento))],
        ['IVA retenido por el contribuyente (campo 48)', D.pesosEnteros(BigInt(r.totales.ivaRetenido))],
      ];
      paresTot.forEach(function (p) {
        var li = document.createElement('li');
        li.appendChild(el('span', '', p[0]));
        li.appendChild(el('span', '', p[1]));
        ulTot.appendChild(li);
      });
      caja.appendChild(ulTot);
    }

    if (r.efos && r.efos.length) {
      var boxEfos = el('div', 'aviso');
      boxEfos.appendChild(el('p', '', 'Alerta lista 69-B (EFOS): ' + r.efos.length + (r.efos.length === 1 ? ' proveedor aparece' : ' proveedores aparecen') + ' en el listado público del SAT. Revisa su situación antes de acreditar el IVA:'));
      var ulEfos = el('ul', 'lista-plana');
      r.efos.slice(0, MAX_LISTA).forEach(function (e) {
        ulEfos.appendChild(el('li', '', e.rfc + ' (' + e.situaciones.join(' / ') + ')' + (e.nombre ? ': ' + e.nombre : '')));
      });
      boxEfos.appendChild(ulEfos);
      caja.appendChild(boxEfos);
    }

    if (r.errores && r.errores.length) {
      caja.appendChild(el('h4', '', 'Errores que bloquean la carga en el SAT'));
      var ulErr = el('ul', 'lista-plana');
      r.errores.slice(0, MAX_LISTA).forEach(function (err) {
        var pref = err.linea ? ('Renglón ' + err.linea + (err.campo ? ', campo ' + err.campo : '') + ': ') : '';
        ulErr.appendChild(el('li', '', pref + err.mensaje));
      });
      caja.appendChild(ulErr);
      if (r.errores.length > MAX_LISTA) {
        caja.appendChild(el('p', 'ayuda', 'Se muestran los primeros ' + MAX_LISTA + ' errores de ' + r.errores.length + '.'));
      }
      if (modo === 'generar') {
        caja.appendChild(el('p', 'aviso', 'No se genera el archivo TXT mientras haya errores de formato o campos obligatorios faltantes. Corrige los renglones señalados y vuelve a generar.'));
      }
    }

    if (r.avisos && r.avisos.length) {
      caja.appendChild(el('h4', '', 'Avisos para revisar'));
      var ulAv = el('ul', 'lista-plana');
      r.avisos.slice(0, MAX_LISTA).forEach(function (av) {
        ulAv.appendChild(el('li', '', av));
      });
      caja.appendChild(ulAv);
    }

    if (r.filasResumen && r.filasResumen.length) {
      var wrap = el('div', 'tabla-wrap');
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', 'Vista previa de renglones DIOT');
      var tabla = el('table');
      var thead = el('thead'), trH = el('tr');
      ['Renglón', 'Tercero', 'Operación', 'RFC / ID', 'Base 16 %', 'IVA 16 %', 'Base 0 %', 'Exento', 'Retenido', 'Estado'].forEach(function (t) {
        var th = el('th', '', t);
        th.scope = 'col';
        trH.appendChild(th);
      });
      thead.appendChild(trH);
      tabla.appendChild(thead);
      var tbody = el('tbody');
      var lim = Math.min(r.filasResumen.length, MAX_LISTA);
      for (var i = 0; i < lim; i++) {
        var x = r.filasResumen[i], tr = el('tr');
        [String(x.linea), x.tipoTercero, x.tipoOperacion, x.identificador,
          D.pesosEnteros(BigInt(x.base16)), D.pesosEnteros(BigInt(x.iva16)),
          D.pesosEnteros(BigInt(x.base0)), D.pesosEnteros(BigInt(x.exento)),
          D.pesosEnteros(BigInt(x.ivaRetenido)), x.estado].forEach(function (v) {
          tr.appendChild(el('td', '', v));
        });
        tbody.appendChild(tr);
      }
      tabla.appendChild(tbody);
      wrap.appendChild(tabla);
      caja.appendChild(wrap);
      if (r.filasResumen.length > MAX_LISTA) {
        caja.appendChild(el('p', 'ayuda', 'Se muestran los primeros ' + MAX_LISTA + ' renglones de ' + r.filasResumen.length + '.'));
      }
    }

    var clase = r.valido ? (modo === 'generar' ? 'BATCH_GENERADO' : 'TXT_VALIDO') : 'CON_ERRORES';
    if (window.TCUso) window.TCUso.registrar('carga-batch-diot', r.renglones);
    if (window.TCOpinion) window.TCOpinion.mostrar(caja, 'carga-batch-diot', clase);
    if (window.TCCta) window.TCCta.mostrar(caja, 'carga-batch-diot');
  }

  formGen.addEventListener('submit', function (e) {
    e.preventDefault();
    resGen.className = 'res';
    resGen.textContent = 'Revisando renglones y cotejando lista 69-B…';
    cargar69b().then(function (lst) {
      var r = D.generarDesdeTabla(textoTabla.value, lst);
      pintarResultado(resGen, r, 'generar');
    });
  });

  if (btnEjemplo) {
    btnEjemplo.addEventListener('click', function () {
      textoTabla.value = D.ejemploTabla();
      textoTabla.focus();
    });
  }

  if (btnPlantilla) {
    btnPlantilla.addEventListener('click', function () {
      descargarArchivo('\ufeff' + D.plantillaCsv(), 'plantilla-diot-2026-taxcerteza.csv', 'text/csv;charset=utf-8');
    });
  }

  if (entradaCsv) {
    entradaCsv.addEventListener('change', function () {
      var f = entradaCsv.files && entradaCsv.files[0];
      if (!f) return;
      if (f.size > MAX_BYTES) {
        resGen.className = 'res bad';
        resGen.textContent = 'El archivo CSV pesa más de 2 MB.';
        return;
      }
      leerTexto(f).then(function (t) {
        textoTabla.value = t;
        cargar69b().then(function (lst) {
          var r = D.generarDesdeTabla(t, lst);
          pintarResultado(resGen, r, 'generar');
        });
      }, function () {
        resGen.className = 'res bad';
        resGen.textContent = 'No se pudo leer el archivo CSV en el navegador.';
      });
    });
  }

  function procesarArchivoTxt(f) {
    if (!f) return;
    resVal.className = 'res';
    if (f.size > MAX_BYTES) {
      resVal.className = 'res bad';
      resVal.textContent = 'El archivo TXT pesa más de 2 MB.';
      return;
    }
    resVal.textContent = 'Validando archivo de 54 campos…';
    Promise.all([cargar69b(), leerTexto(f)]).then(function (x) {
      var r = D.validarTxt(x[1], x[0]);
      pintarResultado(resVal, r, 'validar');
    }, function () {
      resVal.className = 'res bad';
      resVal.textContent = 'No se pudo leer el archivo TXT en el navegador.';
    });
  }

  if (entradaTxt) {
    entradaTxt.addEventListener('change', function () {
      var f = entradaTxt.files && entradaTxt.files[0];
      procesarArchivoTxt(f);
    });
  }

  if (zonaTxt) {
    ['dragenter', 'dragover'].forEach(function (ev) {
      zonaTxt.addEventListener(ev, function (e) { e.preventDefault(); zonaTxt.classList.add('encima'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      zonaTxt.addEventListener(ev, function () { zonaTxt.classList.remove('encima'); });
    });
    zonaTxt.addEventListener('drop', function (e) {
      e.preventDefault();
      var fs = e.dataTransfer && e.dataTransfer.files;
      if (fs && fs.length) {
        if (window.TCSelector) window.TCSelector.indicar(entradaTxt, 1);
        procesarArchivoTxt(fs[0]);
      }
    });
  }
})();
