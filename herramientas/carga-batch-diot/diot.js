/* Carga batch DIOT 2026 (layout oficial de 54 campos del SAT, vigente desde 2025).
   Logica pura sin DOM para que corra igual en el navegador y en pruebas de Node.
   Alinea catalogo bidimensional, campos de tercero extranjero, redondeo del art. 20 CFF (decimo parrafo,
   mitad hacia abajo en .50) y validacion de devoluciones con el generador oficial del programa. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.TCDiot = fabrica();
})(this, function () {
  'use strict';

  var N_CAMPOS = 54;
  var MAX_RENGLONES = 5000;
  var RFC_RE = /^[A-ZÑ&]{3,4}[0-9]{6}[A-Z0-9]{3}$/;
  var PAIS_RE = /^[A-Z]{3}$/;
  var RFC_GENERICO_EXTRANJERO = 'XEXX010101000';
  var RFC_GLOBAL = 'XAXX010101000';
  var PAIS_OTRO = 'ZZZ';
  var MANIFIESTO_VALIDOS = ['01', '02'];

  /* Catalogo oficial de tipo de operacion por tipo de tercero (Instructivo SAT enero 2025, par. 3.1). */
  var OPS_VALIDAS = {
    '04': ['02', '03', '06', '08', '85'],
    '05': ['02', '03', '07'],
    '15': ['87'],
  };
  var OP_DEFAULT = { '04': '85', '05': '07', '15': '87' };

  var TOPES = {
    importePosiciones: 14,
    numIdFiscal: 40,
    nombreExtranjero: 300,
    campo7: 300,
    pais: 3,
  };

  var PARES_DEVOLUCION = [
    [8, 9, 'región fronteriza norte'],
    [10, 11, 'región fronteriza sur'],
    [12, 13, 'tasa 16 %'],
    [14, 15, 'importación en aduana 16 %'],
    [16, 17, 'importación de intangibles'],
  ];

  var SIT_69B = {
    D: 'Definitivo',
    P: 'Presunto',
    V: 'Desvirtuado',
    S: 'Sentencia favorable',
  };

  /* Redondeo a pesos enteros conforme al art. 20, decimo parrafo del CFF:
     de 1 a 50 centavos baja a la unidad anterior; de 51 a 99 sube a la siguiente.
     Acepta enteros, decimales con punto y miles con coma bien formados. Devuelve cadena o null si es ilegible. */
  function redondearCff(valor) {
    if (valor === null || valor === undefined) return '0';
    var s = String(valor).trim();
    if (!s) return '0';
    s = s.replace(/^\$\s*/, '');
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    if (!/^\d+(?:\.\d+)?$/.test(s)) return null;
    var partes = s.split('.');
    var entero = BigInt(partes[0]);
    if (partes.length === 1) return entero.toString();
    var dec = partes[1].replace(/0+$/, '');
    if (!dec) return entero.toString();
    var frac = BigInt(dec);
    var mitad = 5n * (10n ** BigInt(dec.length - 1));
    return (frac > mitad ? entero + 1n : entero).toString();
  }

  function detectarTipoTercero(rfc) {
    var limpio = String(rfc === null || rfc === undefined ? '' : rfc).trim().toUpperCase().replace(/\s+/g, '');
    if (!limpio || limpio === 'EXTRANJERO' || limpio === RFC_GENERICO_EXTRANJERO) return '05';
    if (limpio === RFC_GLOBAL) return '15';
    if (RFC_RE.test(limpio)) return '04';
    return '05';
  }

  function normalizarCodigo(v) {
    var s = String(v === null || v === undefined ? '' : v).trim().toUpperCase();
    if (!s) return '';
    var m = /^(\d{1,2})\b/.exec(s);
    if (m) return m[1].length === 1 ? '0' + m[1] : m[1];
    return s;
  }

  function buscar69b(rfc, listado69b) {
    if (!listado69b || !listado69b.r || !rfc) return null;
    if (!Object.prototype.hasOwnProperty.call(listado69b.r, rfc)) return null;
    var filas = listado69b.r[rfc];
    if (!filas || !filas.length) return null;
    var sits = [];
    for (var i = 0; i < filas.length; i++) {
      var sit = SIT_69B[filas[i][0]] || filas[i][0];
      if (sits.indexOf(sit) < 0) sits.push(sit);
    }
    return { rfc: rfc, situaciones: sits, nombre: filas[0][1] || '' };
  }

  function pesosEnteros(nBig) {
    return '$' + nBig.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* Valida un archivo TXT de carga batch DIOT contra el layout oficial de 54 campos (SAT 2025/2026). */
  function validarTxt(texto, listado69b) {
    var crudo = String(texto === null || texto === undefined ? '' : texto);
    var errores = [];
    var avisos = [];
    var efos = [];
    var efosVistos = {};
    var filasResumen = [];
    var vistosClave = {};

    if (!crudo.trim()) {
      return {
        ok: false,
        valido: false,
        motivo: 'VACIO',
        renglones: 0,
        errores: [{ linea: 0, campo: 0, mensaje: 'El archivo está vacío.' }],
        avisos: [],
        efos: [],
        totales: null,
        filasResumen: [],
      };
    }

    if (crudo.charCodeAt(0) === 0xfeff) {
      avisos.push('El archivo trae marca UTF-8 (BOM) al inicio; conviene guardarlo en UTF-8 sin BOM antes de subirlo al SAT.');
      crudo = crudo.slice(1);
    }
    if (crudo.indexOf('\r\r\n') >= 0) {
      avisos.push('El archivo contiene saltos de línea duplicados (\\r\\r\\n); el portal del SAT rechaza renglones en blanco.');
    }

    var lineasCrudas = crudo.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    while (lineasCrudas.length && lineasCrudas[lineasCrudas.length - 1] === '') lineasCrudas.pop();

    if (lineasCrudas.length > MAX_RENGLONES) {
      return {
        ok: false,
        valido: false,
        motivo: 'DEMASIADOS',
        maximo: MAX_RENGLONES,
        renglones: lineasCrudas.length,
        errores: [{ linea: 0, campo: 0, mensaje: 'El archivo tiene ' + lineasCrudas.length + ' renglones y el límite en navegador es ' + MAX_RENGLONES + '.' }],
        avisos: avisos,
        efos: [],
        totales: null,
        filasResumen: [],
      };
    }

    var totales = {
      base16: 0n,
      devol16: 0n,
      ivaAcred16: 0n,
      base8: 0n,
      ivaAcred8: 0n,
      baseImp16: 0n,
      ivaImp16: 0n,
      base0: 0n,
      exento: 0n,
      ivaRetenido: 0n,
      noObjeto: 0n,
    };

    for (var idx = 0; idx < lineasCrudas.length; idx++) {
      var numLinea = idx + 1;
      var ln = lineasCrudas[idx];
      if (!ln.trim()) {
        errores.push({ linea: numLinea, campo: 0, mensaje: 'Renglón en blanco intermedio (el SAT rechaza líneas vacías en la carga batch).' });
        continue;
      }

      var c = ln.split('|');
      if (c.length !== N_CAMPOS) {
        var extra = (c.length === 22 || c.length === 23 || c.length === 15)
          ? ' (parece el formato antiguo anterior a 2025).'
          : '.';
        errores.push({
          linea: numLinea,
          campo: 0,
          mensaje: 'Trae ' + c.length + ' campos y el layout oficial de la nueva plataforma exige exactamente 54 campos separados por "|"' + extra,
        });
        continue;
      }

      var tt = c[0].trim();
      var op = c[1].trim();
      var rfc = c[2].trim().toUpperCase();
      var idFiscal = c[3].trim();
      var nomExt = c[4].trim();
      var pais = c[5].trim().toUpperCase();
      var juris = c[6].trim();
      var manif = c[53].trim();
      var errLinea = false;

      if (!Object.prototype.hasOwnProperty.call(OPS_VALIDAS, tt)) {
        errores.push({ linea: numLinea, campo: 1, mensaje: 'Tipo de tercero "' + tt + '" no válido; solo se admiten 04 (nacional), 05 (extranjero) o 15 (global).' });
        errLinea = true;
      } else if (OPS_VALIDAS[tt].indexOf(op) < 0) {
        var otros = [];
        ['04', '05', '15'].forEach(function (k) { if (OPS_VALIDAS[k].indexOf(op) >= 0) otros.push(k); });
        var pista = otros.length ? ' (el código ' + op + ' corresponde al tipo de tercero ' + otros.join(', ') + ')' : '';
        errores.push({
          linea: numLinea,
          campo: 2,
          mensaje: 'Tipo de operación "' + op + '" no corresponde al tipo de tercero ' + tt + pista + '. Válidos para ' + tt + ': ' + OPS_VALIDAS[tt].join(', ') + '.',
        });
        errLinea = true;
      }

      if (tt === '04') {
        if (!rfc || !RFC_RE.test(rfc)) {
          errores.push({ linea: numLinea, campo: 3, mensaje: 'Proveedor nacional (04) requiere un RFC mexicano válido en el campo 3 (recibido: "' + (rfc || 'vacío') + '").' });
          errLinea = true;
        } else if (rfc === RFC_GLOBAL || rfc === RFC_GENERICO_EXTRANJERO) {
          errores.push({ linea: numLinea, campo: 3, mensaje: 'El RFC genérico "' + rfc + '" no corresponde al tipo de tercero 04 (usa 15 para global o 05 para extranjero).' });
          errLinea = true;
        }
        if (idFiscal || nomExt || pais || juris) {
          errores.push({ linea: numLinea, campo: 4, mensaje: 'Proveedor nacional (04) no lleva datos de tercero extranjero en los campos 4 a 7.' });
          errLinea = true;
        }
      } else if (tt === '15') {
        if (rfc !== RFC_GLOBAL) {
          errores.push({ linea: numLinea, campo: 3, mensaje: 'Proveedor global (15) exige el RFC fijo ' + RFC_GLOBAL + ' en el campo 3.' });
          errLinea = true;
        }
        if (idFiscal || nomExt || pais || juris) {
          errores.push({ linea: numLinea, campo: 4, mensaje: 'Proveedor global (15) no lleva datos de extranjero en los campos 4 a 7.' });
          errLinea = true;
        }
      } else if (tt === '05') {
        if (rfc === RFC_GENERICO_EXTRANJERO) {
          errores.push({ linea: numLinea, campo: 3, mensaje: 'Para proveedor extranjero (05) el campo 3 va vacío o con RFC mexicano real; no se escribe el genérico ' + RFC_GENERICO_EXTRANJERO + '.' });
          errLinea = true;
        } else if (rfc && !RFC_RE.test(rfc)) {
          errores.push({ linea: numLinea, campo: 3, mensaje: 'Campo 3 del extranjero trae "' + rfc + '" que no tiene forma de RFC válido (si no tiene RFC mexicano, déjalo vacío).' });
          errLinea = true;
        }
        if (!idFiscal) {
          errores.push({ linea: numLinea, campo: 4, mensaje: 'Proveedor extranjero (05) exige número de identificación fiscal en el campo 4.' });
          errLinea = true;
        } else if (idFiscal.length > TOPES.numIdFiscal) {
          errores.push({ linea: numLinea, campo: 4, mensaje: 'Campo 4 excede el máximo de ' + TOPES.numIdFiscal + ' caracteres.' });
          errLinea = true;
        }
        if (!nomExt) {
          errores.push({ linea: numLinea, campo: 5, mensaje: 'Proveedor extranjero (05) exige nombre del extranjero en el campo 5.' });
          errLinea = true;
        } else if (nomExt.length > TOPES.nombreExtranjero) {
          errores.push({ linea: numLinea, campo: 5, mensaje: 'Campo 5 excede el máximo de ' + TOPES.nombreExtranjero + ' caracteres.' });
          errLinea = true;
        }
        if (!pais || !PAIS_RE.test(pais)) {
          errores.push({ linea: numLinea, campo: 6, mensaje: 'Proveedor extranjero (05) exige clave de país de exactamente 3 letras en el campo 6 (ej. USA, DEU, ZZZ; recibido: "' + (pais || 'vacío') + '").' });
          errLinea = true;
        }
        if (pais === PAIS_OTRO && !juris) {
          errores.push({ linea: numLinea, campo: 7, mensaje: 'El país ZZZ (Otro) exige especificar el lugar o jurisdicción fiscal en el campo 7.' });
          errLinea = true;
        } else if (pais !== PAIS_OTRO && juris) {
          errores.push({ linea: numLinea, campo: 7, mensaje: 'El campo 7 solo se llena cuando el país del campo 6 es ZZZ.' });
          errLinea = true;
        } else if (juris.length > TOPES.campo7) {
          errores.push({ linea: numLinea, campo: 7, mensaje: 'Campo 7 excede el máximo de ' + TOPES.campo7 + ' caracteres.' });
          errLinea = true;
        }
      }

      /* Campos 8 a 53 (indices 7 a 52): importes enteros positivos sin decimales, maximo 14 digitos. */
      var nums = {};
      for (var pos = 7; pos <= 52; pos++) {
        var campoNum = pos + 1;
        var raw = c[pos].trim();
        if (!raw) {
          nums[campoNum] = 0n;
          continue;
        }
        if (raw.indexOf('.') >= 0 || raw.indexOf(',') >= 0) {
          errores.push({ linea: numLinea, campo: campoNum, mensaje: 'Campo ' + campoNum + ' ("' + raw + '") lleva decimales o comas; el layout del SAT exige pesos enteros sin centavos (esta herramienta redondea con el art. 20 del CFF).' });
          errLinea = true;
          nums[campoNum] = 0n;
        } else if (!/^\d+$/.test(raw)) {
          errores.push({ linea: numLinea, campo: campoNum, mensaje: 'Campo ' + campoNum + ' ("' + raw + '") no es un número entero no negativo válido.' });
          errLinea = true;
          nums[campoNum] = 0n;
        } else if (raw.length > TOPES.importePosiciones) {
          errores.push({ linea: numLinea, campo: campoNum, mensaje: 'Campo ' + campoNum + ' excede el máximo de ' + TOPES.importePosiciones + ' posiciones.' });
          errLinea = true;
          nums[campoNum] = 0n;
        } else {
          nums[campoNum] = BigInt(raw);
        }
      }

      /* Coherencia devolucion <= valor en los cinco pares oficiales. */
      for (var p = 0; p < PARES_DEVOLUCION.length; p++) {
        var par = PARES_DEVOLUCION[p];
        if (nums[par[1]] > nums[par[0]]) {
          errores.push({
            linea: numLinea,
            campo: par[1],
            mensaje: 'La devolución de ' + par[2] + ' (campo ' + par[1] + ': ' + nums[par[1]].toString() + ') rebasa el valor pagado (campo ' + par[0] + ': ' + nums[par[0]].toString() + ').',
          });
          errLinea = true;
        }
      }

      if (MANIFIESTO_VALIDOS.indexOf(manif) < 0) {
        errores.push({ linea: numLinea, campo: 54, mensaje: 'Campo 54 (manifiesto de efectos fiscales) trae "' + (manif || 'vacío') + '"; solo se admiten 01 (Sí) o 02 (No).' });
        errLinea = true;
      }

      var idClave = tt === '05' ? (idFiscal + '/' + pais) : rfc;
      var claveDup = tt + '|' + op + '|' + idClave;
      if (idClave && Object.prototype.hasOwnProperty.call(vistosClave, claveDup)) {
        avisos.push('Renglón ' + numLinea + ' repite tipo de tercero (' + tt + '), operación (' + op + ') e identificador (' + idClave + ') del renglón ' + vistosClave[claveDup] + '. Confirma si corresponde agruparlos.');
      } else if (idClave) {
        vistosClave[claveDup] = numLinea;
      }

      if (tt === '04' && rfc && !efosVistos[rfc]) {
        var hallado = buscar69b(rfc, listado69b);
        if (hallado) {
          efosVistos[rfc] = true;
          efos.push(hallado);
        }
      }

      totales.base16 += nums[12];
      totales.devol16 += nums[13];
      totales.ivaAcred16 += nums[22] + nums[23];
      totales.base8 += nums[8] + nums[10];
      totales.ivaAcred8 += nums[18] + nums[19] + nums[20] + nums[21];
      totales.baseImp16 += nums[14];
      totales.ivaImp16 += nums[24] + nums[25];
      totales.base0 += nums[51];
      totales.exento += nums[50];
      totales.ivaRetenido += nums[48];
      totales.noObjeto += nums[52] + nums[53];

      filasResumen.push({
        linea: numLinea,
        tipoTercero: tt,
        tipoOperacion: op,
        identificador: tt === '05' ? (idFiscal || nomExt || '-') : (rfc || '-'),
        base16: nums[12].toString(),
        iva16: (nums[22] + nums[23]).toString(),
        base8: (nums[8] + nums[10]).toString(),
        base0: nums[51].toString(),
        exento: nums[50].toString(),
        ivaRetenido: nums[48].toString(),
        estado: errLinea ? 'ERROR' : 'OK',
      });
    }

    return {
      ok: true,
      valido: errores.length === 0,
      renglones: lineasCrudas.length,
      errores: errores,
      avisos: avisos,
      efos: efos,
      totales: {
        base16: totales.base16.toString(),
        devol16: totales.devol16.toString(),
        ivaAcred16: totales.ivaAcred16.toString(),
        base8: totales.base8.toString(),
        ivaAcred8: totales.ivaAcred8.toString(),
        baseImp16: totales.baseImp16.toString(),
        ivaImp16: totales.ivaImp16.toString(),
        base0: totales.base0.toString(),
        exento: totales.exento.toString(),
        ivaRetenido: totales.ivaRetenido.toString(),
        noObjeto: totales.noObjeto.toString(),
      },
      filasResumen: filasResumen,
    };
  }

  /* Lector RFC 4180 ligero para texto pegado de Excel (tabuladores) o CSV (comas / punto y coma). */
  function detectarDelimitador(primeraLinea) {
    if (primeraLinea.indexOf('\t') >= 0) return '\t';
    var comas = (primeraLinea.match(/,/g) || []).length;
    var puntosComa = (primeraLinea.match(/;/g) || []).length;
    return puntosComa > comas ? ';' : ',';
  }

  function parsearTabla(texto) {
    var s = String(texto === null || texto === undefined ? '' : texto);
    if (s.charCodeAt(0) === 0xfeff) s = s.slice(1);
    s = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    var primera = s.split('\n')[0] || '';
    var delim = detectarDelimitador(primera);
    var filas = [];
    var fila = [];
    var celda = '';
    var enComillas = false;
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (enComillas) {
        if (ch === '"' && s.charAt(i + 1) === '"') { celda += '"'; i++; }
        else if (ch === '"') enComillas = false;
        else celda += ch;
      } else {
        if (ch === '"') enComillas = true;
        else if (ch === delim) { fila.push(celda.trim()); celda = ''; }
        else if (ch === '\n') { fila.push(celda.trim()); filas.push(fila); fila = []; celda = ''; }
        else celda += ch;
      }
    }
    if (celda.length || fila.length) { fila.push(celda.trim()); filas.push(fila); }
    return filas.filter(function (f) { return f.some(function (x) { return x !== ''; }); });
  }

  function normalizarCabecera(h) {
    return String(h || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  }

  var ALIAS_COL = {
    rfc: 'rfc',
    rfc_proveedor: 'rfc',
    tipo_tercero: 'tipo_tercero',
    tercero: 'tipo_tercero',
    tipo_operacion: 'tipo_operacion',
    operacion: 'tipo_operacion',
    base_16: 'base_16',
    valor_16: 'base_16',
    actos_16: 'base_16',
    devol_16: 'devol_16',
    devoluciones_16: 'devol_16',
    iva_16: 'iva_16',
    iva_acreditable_16: 'iva_16',
    iva_acred_16: 'iva_16',
    base_8: 'base_8',
    base_8_rf_norte: 'base_8',
    base_8_norte: 'base_8',
    devol_8: 'devol_8',
    iva_8: 'iva_8',
    iva_acreditable_8: 'iva_8',
    base_8_sur: 'base_8_sur',
    iva_8_sur: 'iva_8_sur',
    base_imp_16: 'base_imp_16',
    importacion_16: 'base_imp_16',
    iva_imp_16: 'iva_imp_16',
    iva_importacion_16: 'iva_imp_16',
    base_0: 'base_0',
    tasa_0: 'base_0',
    exento: 'exento',
    exentos: 'exento',
    iva_retenido: 'iva_retenido',
    retenido: 'iva_retenido',
    no_objeto: 'no_objeto',
    manifiesto: 'manifiesto',
    manifiesto_01_02: 'manifiesto',
    num_id_fiscal: 'num_id_fiscal',
    id_fiscal: 'num_id_fiscal',
    id_fiscal_extranjero: 'num_id_fiscal',
    nombre_extranjero: 'nombre_extranjero',
    nombre: 'nombre_extranjero',
    pais: 'pais',
    pais_3_letras: 'pais',
    jurisdiccion: 'jurisdiccion',
    jurisdiccion_si_zzz: 'jurisdiccion',
    lugar_jurisdiccion: 'jurisdiccion',
  };

  var ORDEN_POSICIONAL = [
    'rfc', 'tipo_tercero', 'tipo_operacion', 'base_16', 'devol_16', 'iva_16',
    'base_8', 'iva_8', 'base_0', 'exento', 'iva_retenido', 'manifiesto',
    'num_id_fiscal', 'nombre_extranjero', 'pais', 'jurisdiccion',
  ];

  function leerMonto(val, linea, campoEtq, erroresPrevios) {
    var ent = redondearCff(val);
    if (ent === null) {
      erroresPrevios.push({
        linea: linea,
        campo: 0,
        mensaje: 'Importe ilegible en columna "' + campoEtq + '" ("' + val + '"). Usa solo números no negativos con punto decimal.',
      });
      return '0';
    }
    return ent;
  }

  /* Convierte una tabla pegada desde Excel (TSV) o archivo CSV a carga batch oficial de 54 campos (\r\n, sin BOM).
     Falla cerrado: si hay cualquier error de formato o de validacion SAT, devuelve txt: null. */
  function generarDesdeTabla(textoTabla, listado69b) {
    var filas = parsearTabla(textoTabla);
    if (!filas.length) {
      return {
        ok: false,
        valido: false,
        motivo: 'VACIO',
        txt: null,
        renglones: 0,
        errores: [{ linea: 0, campo: 0, mensaje: 'Pega al menos un renglón de proveedores o sube un archivo CSV.' }],
        avisos: [],
        efos: [],
        totales: null,
        filasResumen: [],
      };
    }

    var primera = filas[0].map(normalizarCabecera);
    var conEncabezado = primera.some(function (h) { return Object.prototype.hasOwnProperty.call(ALIAS_COL, h); });
    var mapa = {};
    if (conEncabezado) {
      for (var c = 0; c < primera.length; c++) {
        var k = ALIAS_COL[primera[c]];
        if (k && mapa[k] === undefined) mapa[k] = c;
      }
      filas = filas.slice(1);
    } else {
      for (var p = 0; p < ORDEN_POSICIONAL.length; p++) mapa[ORDEN_POSICIONAL[p]] = p;
    }

    if (!filas.length) {
      return {
        ok: false,
        valido: false,
        motivo: 'SOLO_ENCABEZADO',
        txt: null,
        renglones: 0,
        errores: [{ linea: 0, campo: 0, mensaje: 'Solo se encontraron encabezados sin renglones de datos.' }],
        avisos: [],
        efos: [],
        totales: null,
        filasResumen: [],
      };
    }

    if (filas.length > MAX_RENGLONES) {
      return {
        ok: false,
        valido: false,
        motivo: 'DEMASIADOS',
        maximo: MAX_RENGLONES,
        txt: null,
        renglones: filas.length,
        errores: [{ linea: 0, campo: 0, mensaje: 'La tabla tiene ' + filas.length + ' renglones y el límite en navegador es ' + MAX_RENGLONES + '.' }],
        avisos: [],
        efos: [],
        totales: null,
        filasResumen: [],
      };
    }

    function obtener(f, clave) {
      var idx = mapa[clave];
      return idx !== undefined && idx < f.length ? f[idx] : '';
    }

    var erroresPrevios = [];
    var lineasTxt = [];

    for (var i = 0; i < filas.length; i++) {
      var numLinea = i + 1;
      var f = filas[i];
      var rfcCrudo = obtener(f, 'rfc').toUpperCase().replace(/\s+/g, '');
      var ttCrudo = normalizarCodigo(obtener(f, 'tipo_tercero'));
      var tt = ttCrudo || detectarTipoTercero(rfcCrudo);
      var opCrudo = normalizarCodigo(obtener(f, 'tipo_operacion'));
      var op = opCrudo || (OP_DEFAULT[tt] || '85');
      var idFiscal = obtener(f, 'num_id_fiscal').replace(/\|/g, ' ').trim();
      var nomExt = obtener(f, 'nombre_extranjero').replace(/\|/g, ' ').trim();
      var pais = obtener(f, 'pais').toUpperCase().replace(/\|/g, '').trim();
      var juris = obtener(f, 'jurisdiccion').replace(/\|/g, ' ').trim();
      var manifCrudo = normalizarCodigo(obtener(f, 'manifiesto'));
      var manif = manifCrudo || '01';

      var campo3 = tt === '05'
        ? (rfcCrudo === RFC_GENERICO_EXTRANJERO || !RFC_RE.test(rfcCrudo) ? '' : rfcCrudo)
        : (tt === '15' && !rfcCrudo ? RFC_GLOBAL : rfcCrudo);

      var b16 = leerMonto(obtener(f, 'base_16'), numLinea, 'Base 16%', erroresPrevios);
      var d16 = leerMonto(obtener(f, 'devol_16'), numLinea, 'Devoluciones 16%', erroresPrevios);
      var i16 = leerMonto(obtener(f, 'iva_16'), numLinea, 'IVA acreditable 16%', erroresPrevios);
      var b8 = leerMonto(obtener(f, 'base_8'), numLinea, 'Base 8%', erroresPrevios);
      var d8 = leerMonto(obtener(f, 'devol_8'), numLinea, 'Devoluciones 8%', erroresPrevios);
      var i8 = leerMonto(obtener(f, 'iva_8'), numLinea, 'IVA acreditable 8%', erroresPrevios);
      var b8s = leerMonto(obtener(f, 'base_8_sur'), numLinea, 'Base 8% RF Sur', erroresPrevios);
      var i8s = leerMonto(obtener(f, 'iva_8_sur'), numLinea, 'IVA acreditable 8% Sur', erroresPrevios);
      var bImp = leerMonto(obtener(f, 'base_imp_16'), numLinea, 'Importación 16%', erroresPrevios);
      var iImp = leerMonto(obtener(f, 'iva_imp_16'), numLinea, 'IVA importación 16%', erroresPrevios);
      var b0 = leerMonto(obtener(f, 'base_0'), numLinea, 'Base 0%', erroresPrevios);
      var ex = leerMonto(obtener(f, 'exento'), numLinea, 'Exento', erroresPrevios);
      var ret = leerMonto(obtener(f, 'iva_retenido'), numLinea, 'IVA retenido', erroresPrevios);
      var noObj = leerMonto(obtener(f, 'no_objeto'), numLinea, 'No objeto', erroresPrevios);

      /* Orden exacto de los 54 campos (Instructivo SAT enero 2025).
         Campos numericos opcionales/condicionados sin monto quedan vacios (||) para alinear con §§3.2-3.5. */
      function opt(v) { return (!v || v === '0') ? '' : v; }
      var campos = [
        tt, op, campo3,
        tt === '05' ? idFiscal : '',
        tt === '05' ? nomExt : '',
        tt === '05' ? pais : '',
        (tt === '05' && pais === PAIS_OTRO) ? juris : '',
        /* 8-17: valor de actos o actividades */
        opt(b8), opt(d8), opt(b8s), '', opt(b16), opt(d16), opt(bImp), '', '', '',
        /* 18-27: IVA acreditable */
        opt(i8), '', opt(i8s), '', opt(i16), '', opt(iImp), '', '', '',
        /* 28-47: IVA no acreditable (20 campos) */
        '', '', '', '', '', '', '', '', '', '',
        '', '', '', '', '', '', '', '', '', '',
        /* 48-54: retenido, importacion exenta, exentos, tasa 0%, no objeto, manifiesto */
        opt(ret), '', opt(ex), opt(b0), opt(noObj), '', manif,
      ];
      lineasTxt.push(campos.join('|'));
    }

    var txtGenerado = lineasTxt.join('\r\n');
    var validacion = validarTxt(txtGenerado, listado69b);
    var todosErrores = erroresPrevios.concat(validacion.errores);
    var valido = todosErrores.length === 0;

    return {
      ok: true,
      valido: valido,
      txt: valido ? txtGenerado : null,
      renglones: validacion.renglones,
      errores: todosErrores,
      avisos: validacion.avisos,
      efos: validacion.efos,
      totales: validacion.totales,
      filasResumen: validacion.filasResumen,
    };
  }

  function plantillaCsv() {
    var encabezado = 'RFC,Tipo tercero,Tipo operacion,Base 16%,Devoluciones 16%,IVA acreditable 16%,Importacion 16%,IVA importacion 16%,Base 8%,IVA acreditable 8%,Base 0%,Exento,IVA retenido,Manifiesto,ID fiscal extranjero,Nombre extranjero,Pais,Jurisdiccion';
    var ejemplos = [
      'A&B010101AA1,04,85,10000,1000,1440,0,0,0,0,0,0,100,01,,,,',
      'XAXX010101000,15,87,2000,0,320,0,0,0,0,0,0,0,01,,,,',
      ',05,07,0,0,0,10000,1600,0,0,0,0,0,01,US123456,FOREIGN INC,USA,',
    ];
    return [encabezado].concat(ejemplos).join('\r\n') + '\r\n';
  }

  function ejemploTabla() {
    return [
      'RFC\tTipo tercero\tTipo operacion\tBase 16%\tDevoluciones 16%\tIVA acreditable 16%\tImportacion 16%\tIVA importacion 16%\tBase 8%\tIVA acreditable 8%\tBase 0%\tExento\tIVA retenido\tManifiesto\tID fiscal extranjero\tNombre extranjero\tPais\tJurisdiccion',
      'A&B010101AA1\t04\t85\t10000.50\t1000\t1440\t0\t0\t0\t0\t0\t0\t100\t01\t\t\t\t',
      'XAXX010101000\t15\t87\t2000\t0\t320\t0\t0\t0\t0\t0\t0\t0\t01\t\t\t\t',
      '\t05\t07\t0\t0\t0\t10000\t1600\t0\t0\t0\t0\t0\t01\tUS123456\tFOREIGN INC\tUSA\t',
    ].join('\n');
  }

  function resumenCopiar(res, modo) {
    var accion = modo === 'generar' ? 'Carga batch DIOT generada' : 'Validación carga batch DIOT';
    var estado = res.valido ? 'sin errores de formato (54 campos)' : (res.errores.length + ' error(es) por corregir');
    var t = res.totales || {};
    var extraEfos = res.efos && res.efos.length ? '; alerta 69-B en ' + res.efos.length + ' RFC' : '';
    return accion + ': ' + res.renglones + ' renglones, ' + estado +
      ', base 16 % ' + pesosEnteros(BigInt(t.base16 || '0')) +
      ', IVA acreditable 16 % ' + pesosEnteros(BigInt(t.ivaAcred16 || '0')) +
      ', IVA retenido ' + pesosEnteros(BigInt(t.ivaRetenido || '0')) +
      extraEfos + ' (layout SAT 54 campos, redondeo art. 20 CFF). https://taxcerteza.mx/herramientas/carga-batch-diot/';
  }

  return {
    N_CAMPOS: N_CAMPOS,
    MAX_RENGLONES: MAX_RENGLONES,
    OPS_VALIDAS: OPS_VALIDAS,
    OP_DEFAULT: OP_DEFAULT,
    RFC_GENERICO_EXTRANJERO: RFC_GENERICO_EXTRANJERO,
    RFC_GLOBAL: RFC_GLOBAL,
    redondearCff: redondearCff,
    detectarTipoTercero: detectarTipoTercero,
    validarTxt: validarTxt,
    generarDesdeTabla: generarDesdeTabla,
    plantillaCsv: plantillaCsv,
    ejemploTabla: ejemploTabla,
    pesosEnteros: pesosEnteros,
    resumenCopiar: resumenCopiar,
  };
});
