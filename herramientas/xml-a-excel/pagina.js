/* Pinta la vista previa, selector de columnas y descarga el CSV para Excel. La logica esta en xml_excel.js; nada sale del navegador. */
(function () {
  'use strict';
  var X = window.TCXmlExcel;
  var entrada = document.getElementById('xml-excel');
  var zona = document.getElementById('soltar-excel');
  var res = document.getElementById('res-xml-excel');
  if (!X || !entrada || !res) return;
  var MAX_ARCHIVOS = 500, MAX_BYTES = 2 * 1024 * 1024, MAX_VISTA = 50;
  var STORAGE_KEY = 'tc_xml_excel_cols_v1';

  function el(etiqueta, clase, texto) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (texto !== undefined) n.textContent = texto;
    return n;
  }

  function hoyIso() {
    var h = new Date();
    var m = h.getMonth() + 1, d = h.getDate();
    return h.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
  }

  function cargarColumnas() {
    var validas = {};
    X.COLUMNAS.forEach(function (c) { validas[c.clave] = true; });
    try {
      var raw = window.localStorage && window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          var filtradas = arr.filter(function (k) { return validas[k]; });
          if (filtradas.length) return filtradas;
        }
      }
    } catch (_e) { /* almacenamiento local opcional */ }
    return X.PRESETS.completo.slice();
  }

  function guardarColumnas(claves) {
    try {
      if (window.localStorage) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(claves));
    } catch (_e) { /* almacenamiento local opcional */ }
  }

  var seleccionadas = cargarColumnas();

  function leerTexto(f) {
    if (f.text) return f.text();
    return new Promise(function (ok, mal) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = mal;
      r.readAsText(f);
    });
  }

  function descargarCsv(filas, cols) {
    var blob = new Blob(['\ufeff' + X.csv(filas, cols)], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cfdi-xml-a-excel_' + hoyIso() + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
    if (window.TCUso) window.TCUso.registrar('xml-a-excel', filas.length, 'descarga_csv');
  }

  function construirSelectorColumnas(alCambiar) {
    var caja = el('details', 'xml-cols');
    var resumen = el('summary', 'xml-cols-resumen');
    caja.appendChild(resumen);

    var cuerpo = el('div', 'xml-cols-cuerpo');
    var barra = el('div', 'xml-cols-presets');
    var aviso = el('p', 'xml-cols-aviso');
    aviso.setAttribute('aria-live', 'polite');

    var listaCheck = [];

    function actualizarResumen() {
      resumen.textContent = 'Elegir columnas para Excel (' + seleccionadas.length + ' de ' + X.COLUMNAS.length + ')';
      if (alCambiar) alCambiar(seleccionadas);
    }

    function aplicarClaves(claves) {
      var mapa = {};
      claves.forEach(function (k) { mapa[k] = true; });
      seleccionadas = X.COLUMNAS.filter(function (c) { return mapa[c.clave]; }).map(function (c) { return c.clave; });
      if (!seleccionadas.length) seleccionadas = X.PRESETS.completo.slice();
      listaCheck.forEach(function (item) { item.input.checked = !!mapa[item.clave]; });
      aviso.textContent = '';
      guardarColumnas(seleccionadas);
      actualizarResumen();
    }

    [
      ['Todas (' + X.PRESETS.completo.length + ')', X.PRESETS.completo, 'completo'],
      ['Cierre IVA e ISR (' + X.PRESETS.cierre.length + ')', X.PRESETS.cierre, 'cierre'],
      ['Resumen básico (' + X.PRESETS.basico.length + ')', X.PRESETS.basico, 'basico'],
    ].forEach(function (p) {
      var btn = el('button', 'btn btn-ghost xml-cols-preset', p[0]);
      btn.type = 'button';
      btn.setAttribute('data-preset', p[2]);
      btn.addEventListener('click', function () { aplicarClaves(p[1]); });
      barra.appendChild(btn);
    });
    cuerpo.appendChild(barra);

    var rejilla = el('div', 'xml-cols-grid');
    var mapaInicial = {};
    seleccionadas.forEach(function (k) { mapaInicial[k] = true; });

    X.COLUMNAS.forEach(function (col) {
      var lbl = el('label', 'xml-cols-item');
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = col.clave;
      cb.checked = !!mapaInicial[col.clave];
      cb.addEventListener('change', function () {
        var actuales = listaCheck.filter(function (it) { return it.input.checked; }).map(function (it) { return it.clave; });
        if (!actuales.length) {
          cb.checked = true;
          aviso.textContent = 'Deja al menos una columna marcada para descargar el archivo.';
          return;
        }
        aviso.textContent = '';
        seleccionadas = actuales;
        guardarColumnas(seleccionadas);
        actualizarResumen();
      });
      lbl.appendChild(cb);
      lbl.appendChild(document.createTextNode(' ' + col.etiqueta));
      rejilla.appendChild(lbl);
      listaCheck.push({ clave: col.clave, input: cb });
    });

    cuerpo.appendChild(rejilla);
    cuerpo.appendChild(aviso);
    caja.appendChild(cuerpo);
    actualizarResumen();
    return caja;
  }

  function procesar(lista) {
    var archivos = Array.prototype.slice.call(lista || []);
    res.className = 'res';
    res.textContent = '';
    if (!archivos.length) return;
    var omitidos = archivos.length > MAX_ARCHIVOS ? archivos.length - MAX_ARCHIVOS : 0;
    archivos = archivos.slice(0, MAX_ARCHIVOS);
    Promise.all(archivos.map(function (f) {
      if (f.size > MAX_BYTES) {
        var grande = X.leerFila(f.name, '');
        grande.observacion = 'Archivo de más de 2 MB';
        return Promise.resolve(grande);
      }
      return leerTexto(f).then(
        function (t) { return X.leerFila(f.name, t); },
        function () { var err = X.leerFila(f.name, ''); err.observacion = 'No se pudo abrir'; return err; }
      );
    })).then(function (filas) { pintar(filas, omitidos); });
  }

  function pintar(filas, omitidos) {
    var ok = 0, otros = 0;
    filas.forEach(function (f) { if (f.estado === 'OK') ok++; else otros++; });
    res.className = 'res ' + (otros === 0 ? 'ok' : (ok > 0 ? 'warn' : 'bad'));
    res.appendChild(el('span', 'etq', otros === 0 ? 'Listo para Excel' : (ok > 0 ? 'Revisar' : 'Sin CFDI válidos')));
    res.appendChild(el('h3', '', filas.length + (filas.length === 1 ? ' archivo leído' : ' archivos leídos') + ': ' +
      ok + (ok === 1 ? ' CFDI listo' : ' CFDI listos') +
      (otros ? ', ' + otros + (otros === 1 ? ' que no es CFDI o no se pudo leer' : ' que no son CFDI o no se pudieron leer') : '')));
    if (omitidos) res.appendChild(el('p', '', 'Se leyeron los primeros ' + MAX_ARCHIVOS + ' archivos; ' + omitidos + ' quedaron fuera.'));

    res.appendChild(construirSelectorColumnas());

    var boton = el('button', 'btn btn-primary op-enviar', 'Descargar archivo para Excel (.csv)');
    boton.type = 'button';
    var estadoDescarga = el('p', 'op-estado');
    estadoDescarga.setAttribute('role', 'status');
    boton.addEventListener('click', function () {
      descargarCsv(filas, seleccionadas);
      estadoDescarga.textContent = 'Archivo descargado (' + filas.length + (filas.length === 1 ? ' fila' : ' filas') +
        ', ' + seleccionadas.length + (seleccionadas.length === 1 ? ' columna' : ' columnas') + '). Ábrelo en Excel.';
    });
    res.appendChild(boton);
    res.appendChild(estadoDescarga);

    var wrap = el('div', 'tabla-wrap');
    wrap.tabIndex = 0;
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', 'Vista previa de CFDI leídos');
    var tabla = el('table');
    var thead = el('thead'), trHead = el('tr');
    ['Archivo', 'Tipo', 'Fecha', 'RFC emisor', 'RFC receptor', 'Subtotal', 'IVA', 'Ret. ISR', 'Ret. IVA', 'Total', 'Estado'].forEach(function (c) {
      var th = el('th', '', c);
      th.scope = 'col';
      trHead.appendChild(th);
    });
    thead.appendChild(trHead);
    tabla.appendChild(thead);
    var tbody = el('tbody');
    var limite = Math.min(filas.length, MAX_VISTA);
    for (var i = 0; i < limite; i++) {
      var f = filas[i], tr = el('tr');
      [f.archivo, f.tipo || '-', f.fecha ? f.fecha.slice(0, 10) : '-', f.rfcEmisor || '-', f.rfcReceptor || '-',
        f.subtotal || '-', f.ivaTrasladado || '-', f.isrRetenido || '-', f.ivaRetenido || '-',
        f.total || '-', f.estado === 'OK' ? 'OK' : f.estado].forEach(function (v) {
        tr.appendChild(el('td', '', v));
      });
      tbody.appendChild(tr);
    }
    tabla.appendChild(tbody);
    wrap.appendChild(tabla);
    res.appendChild(wrap);
    if (filas.length > MAX_VISTA) {
      res.appendChild(el('p', 'ayuda', 'Se muestran las primeras ' + MAX_VISTA + ' filas; el archivo descargado incluye las ' + filas.length + ' filas.'));
    }

    var ppd = 0, conRet = 0;
    filas.forEach(function (f) {
      if (f.estado !== 'OK') return;
      if (f.metodoPago === 'PPD') ppd++;
      if (f.totalRetenidos && Number(f.totalRetenidos) > 0) conRet++;
    });
    var detalleCta = '';
    if (ok > 0) {
      var partes = [];
      if (ppd > 0) partes.push(ppd + (ppd === 1 ? ' factura PPD' : ' facturas PPD'));
      if (conRet > 0) partes.push(conRet + ' con retenciones');
      detalleCta = 'Con estos ' + ok + ' CFDI ya tienes la tabla' +
        (partes.length ? ', incluyendo ' + partes.join(' y ') : ' en Excel') +
        '. Falta cruzar complementos de pago, conciliar tu banco en PDF y revisar la lista 69-B.';
    }

    if (window.TCUso) window.TCUso.registrar('xml-a-excel', filas.length);
    if (window.TCOpinion) window.TCOpinion.mostrar(res, 'xml-a-excel', otros === 0 ? 'LOTE_COMPLETO' : (ok > 0 ? 'LOTE_CON_AVISOS' : 'SIN_CFDI'));
    if (window.TCCta) window.TCCta.mostrar(res, 'xml-a-excel', detalleCta);
  }

  entrada.addEventListener('change', function () { procesar(entrada.files); });
  if (zona) {
    ['dragenter', 'dragover'].forEach(function (t) {
      zona.addEventListener(t, function (e) { e.preventDefault(); zona.classList.add('encima'); });
    });
    ['dragleave', 'drop'].forEach(function (t) {
      zona.addEventListener(t, function (e) { e.preventDefault(); zona.classList.remove('encima'); });
    });
    zona.addEventListener('drop', function (e) {
      if (!e.dataTransfer) return;
      if (window.TCSelector) window.TCSelector.indicar(entrada, e.dataTransfer.files.length);
      procesar(e.dataTransfer.files);
    });
  }
})();
