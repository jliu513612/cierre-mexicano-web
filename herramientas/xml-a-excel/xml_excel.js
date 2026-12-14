/* Convertir XML (CFDI 3.3 / 4.0) a CSV para Excel en el navegador. Toda la logica vive aqui; pagina.js solo pinta.
   Reutiliza el lector XML sin dependencias de verificar-factura/cfdi.js (TCCfdi.leerXml). Nada sale del equipo.
   Pruebas: .herramientas/pruebas/xml_excel.test.js. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('../verificar-factura/cfdi.js'));
  else raiz.TCXmlExcel = fabrica(raiz.TCCfdi);
})(this, function (Cfdi) {
  'use strict';

  var COLUMNAS = [
    { clave: 'archivo', etiqueta: 'Archivo' },
    { clave: 'estado', etiqueta: 'Estado' },
    { clave: 'version', etiqueta: 'Versión' },
    { clave: 'tipo', etiqueta: 'Tipo' },
    { clave: 'fecha', etiqueta: 'Fecha' },
    { clave: 'fechaTimbrado', etiqueta: 'Fecha de timbrado' },
    { clave: 'uuid', etiqueta: 'UUID' },
    { clave: 'serie', etiqueta: 'Serie' },
    { clave: 'folio', etiqueta: 'Folio' },
    { clave: 'rfcEmisor', etiqueta: 'RFC emisor' },
    { clave: 'nombreEmisor', etiqueta: 'Nombre emisor' },
    { clave: 'regimenEmisor', etiqueta: 'Régimen emisor' },
    { clave: 'rfcReceptor', etiqueta: 'RFC receptor' },
    { clave: 'nombreReceptor', etiqueta: 'Nombre receptor' },
    { clave: 'usoCfdi', etiqueta: 'Uso CFDI' },
    { clave: 'metodoPago', etiqueta: 'Método de pago' },
    { clave: 'formaPago', etiqueta: 'Forma de pago' },
    { clave: 'moneda', etiqueta: 'Moneda' },
    { clave: 'tipoCambio', etiqueta: 'Tipo de cambio' },
    { clave: 'subtotal', etiqueta: 'Subtotal' },
    { clave: 'descuento', etiqueta: 'Descuento' },
    { clave: 'ivaTrasladado', etiqueta: 'IVA trasladado' },
    { clave: 'totalTrasladados', etiqueta: 'Total impuestos trasladados' },
    { clave: 'isrRetenido', etiqueta: 'ISR retenido' },
    { clave: 'ivaRetenido', etiqueta: 'IVA retenido' },
    { clave: 'iepsRetenido', etiqueta: 'IEPS retenido' },
    { clave: 'totalRetenidos', etiqueta: 'Total impuestos retenidos' },
    { clave: 'total', etiqueta: 'Total' },
    { clave: 'observacion', etiqueta: 'Observación' },
  ];

  var ENCABEZADOS = COLUMNAS.map(function (c) { return c.etiqueta; });

  var PRESETS = {
    completo: COLUMNAS.map(function (c) { return c.clave; }),
    cierre: [
      'fecha', 'tipo', 'uuid', 'rfcEmisor', 'nombreEmisor', 'rfcReceptor',
      'metodoPago', 'formaPago', 'subtotal', 'ivaTrasladado',
      'isrRetenido', 'ivaRetenido', 'totalRetenidos', 'total',
    ],
    basico: [
      'fecha', 'uuid', 'rfcEmisor', 'nombreEmisor',
      'subtotal', 'ivaTrasladado', 'totalRetenidos', 'total',
    ],
  };

  function hijo(el, local) {
    for (var k = 0; k < el.hijos.length; k++) if (el.hijos[k].local === local) return el.hijos[k];
    return null;
  }

  function hijos(el, local) {
    var out = [];
    for (var k = 0; k < el.hijos.length; k++) if (el.hijos[k].local === local) out.push(el.hijos[k]);
    return out;
  }

  function sumarImpuesto(contenedor, etiquetaHijo, codigo) {
    if (!contenedor) return '';
    var lista = hijos(contenedor, etiquetaHijo);
    var sumaCent = 0, hay = false;
    for (var i = 0; i < lista.length; i++) {
      var a = lista[i].attrs;
      if (a.Impuesto === codigo && a.Importe !== undefined && a.Importe !== '') {
        var v = Number(a.Importe);
        if (!isNaN(v)) { sumaCent += Math.round(v * 100); hay = true; }
      }
    }
    return hay ? (sumaCent / 100).toFixed(2) : '';
  }

  function impuestosNivelComprobante(el) {
    var imp = hijo(el, 'Impuestos');
    if (!imp) {
      return {
        ivaTrasladado: '', totalTrasladados: '',
        isrRetenido: '', ivaRetenido: '', iepsRetenido: '', totalRetenidos: '',
      };
    }
    var totalTras = imp.attrs.TotalImpuestosTrasladados || '';
    var totalRet = imp.attrs.TotalImpuestosRetenidos || '';
    var trasCont = hijo(imp, 'Traslados');
    var retCont = hijo(imp, 'Retenciones');
    return {
      ivaTrasladado: sumarImpuesto(trasCont, 'Traslado', '002'),
      totalTrasladados: totalTras,
      isrRetenido: sumarImpuesto(retCont, 'Retencion', '001'),
      ivaRetenido: sumarImpuesto(retCont, 'Retencion', '002'),
      iepsRetenido: sumarImpuesto(retCont, 'Retencion', '003'),
      totalRetenidos: totalRet,
    };
  }

  /* Extrae una fila plana de un archivo XML CFDI 3.3 o 4.0. */
  function leerFila(nombreArchivo, texto) {
    var base = {
      archivo: String(nombreArchivo || ''), estado: 'ILEGIBLE', version: '', tipo: '',
      fecha: '', fechaTimbrado: '', uuid: '', serie: '', folio: '',
      rfcEmisor: '', nombreEmisor: '', regimenEmisor: '',
      rfcReceptor: '', nombreReceptor: '', usoCfdi: '',
      metodoPago: '', formaPago: '', moneda: '', tipoCambio: '',
      subtotal: '', descuento: '', ivaTrasladado: '',
      totalTrasladados: '', isrRetenido: '', ivaRetenido: '', iepsRetenido: '',
      totalRetenidos: '', total: '', observacion: '',
    };
    var el;
    try { el = Cfdi.leerXml(texto); } catch (e) { base.observacion = e && e.message ? e.message : 'XML mal formado'; return base; }
    if (el.local !== 'Comprobante') {
      base.estado = 'NO_ES_CFDI';
      base.observacion = 'Elemento raíz: ' + el.local;
      return base;
    }
    var at = el.attrs;
    var em = hijo(el, 'Emisor'), rec = hijo(el, 'Receptor');
    var comps = hijos(el, 'Complemento'), tfd = null;
    for (var ci = 0; ci < comps.length && !tfd; ci++) tfd = hijo(comps[ci], 'TimbreFiscalDigital');
    var imp = impuestosNivelComprobante(el);
    base.estado = 'OK';
    base.version = at.Version || '';
    base.tipo = at.TipoDeComprobante || '';
    base.fecha = at.Fecha || '';
    base.fechaTimbrado = tfd ? (tfd.attrs.FechaTimbrado || '') : '';
    base.uuid = tfd ? (tfd.attrs.UUID || '') : '';
    base.serie = at.Serie || '';
    base.folio = at.Folio || '';
    base.rfcEmisor = em ? (em.attrs.Rfc || '') : '';
    base.nombreEmisor = em ? (em.attrs.Nombre || '') : '';
    base.regimenEmisor = em ? (em.attrs.RegimenFiscal || '') : '';
    base.rfcReceptor = rec ? (rec.attrs.Rfc || '') : '';
    base.nombreReceptor = rec ? (rec.attrs.Nombre || '') : '';
    base.usoCfdi = rec ? (rec.attrs.UsoCFDI || '') : '';
    base.metodoPago = at.MetodoPago || '';
    base.formaPago = at.FormaPago || '';
    base.moneda = at.Moneda || '';
    base.tipoCambio = at.TipoCambio || '';
    base.subtotal = at.SubTotal || '';
    base.descuento = at.Descuento || '';
    base.ivaTrasladado = imp.ivaTrasladado;
    base.totalTrasladados = imp.totalTrasladados;
    base.isrRetenido = imp.isrRetenido;
    base.ivaRetenido = imp.ivaRetenido;
    base.iepsRetenido = imp.iepsRetenido;
    base.totalRetenidos = imp.totalRetenidos;
    base.total = at.Total || '';
    if (!base.uuid) base.observacion = 'Sin timbre fiscal digital (UUID)';
    return base;
  }

  function resolverColumnas(clavesSeleccionadas) {
    if (!Array.isArray(clavesSeleccionadas) || !clavesSeleccionadas.length) return COLUMNAS;
    var elegidas = {};
    for (var i = 0; i < clavesSeleccionadas.length; i++) elegidas[clavesSeleccionadas[i]] = true;
    var out = [];
    for (var j = 0; j < COLUMNAS.length; j++) {
      if (elegidas[COLUMNAS[j].clave]) out.push(COLUMNAS[j]);
    }
    return out.length ? out : COLUMNAS;
  }

  function celda(v) {
    var s = String(v === null || v === undefined ? '' : v);
    if (/^[\t\r]*[=+\-@]/.test(s) && !/^-\d+(?:\.\d+)?$/.test(s)) s = "'" + s;
    if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  /* Genera CSV RFC 4180 con CRLF. El llamador antepone BOM UTF-8 (\ufeff) al crear el Blob para Excel. */
  function csv(filas, clavesSeleccionadas) {
    var cols = resolverColumnas(clavesSeleccionadas);
    var lineas = [cols.map(function (c) { return celda(c.etiqueta); }).join(',')];
    for (var i = 0; i < filas.length; i++) {
      var f = filas[i];
      var valores = [];
      for (var j = 0; j < cols.length; j++) valores.push(celda(f[cols[j].clave]));
      lineas.push(valores.join(','));
    }
    return lineas.join('\r\n') + '\r\n';
  }

  return {
    COLUMNAS: COLUMNAS,
    ENCABEZADOS: ENCABEZADOS,
    PRESETS: PRESETS,
    leerFila: leerFila,
    csv: csv,
  };
});
