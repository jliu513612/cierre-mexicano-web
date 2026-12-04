/* Calculadora de actualizacion (CFF art. 17-A) y recargos por mora (CFF art. 21 + LIF 2018-2027).
   Logica pura sin DOM para correr igual en navegador y pruebas de Node con aritmetica exacta (BigInt). */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica(require('./inpc-datos.js'));
  else raiz.TCRecargos = fabrica(raiz.TCInpcDatos);
})(this, function (DATOS_DEFECTO) {
  'use strict';

  var ESCALA = 6;

  function textoNumero(v) {
    if (typeof v === 'number') {
      if (!isFinite(v) || v < 0) return null;
      return v.toFixed(ESCALA).replace(/\.?0+$/, '') || '0';
    }
    var s = String(v === null || v === undefined ? '' : v).trim().replace(/^\$\s*/, '');
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    if (!s || !/^\d+(?:\.\d{1,6})?$/.test(s)) return null;
    return s;
  }

  function aEntero(texto, escala) {
    var p = texto.split('.');
    var dec = (p[1] || '').slice(0, escala);
    while (dec.length < escala) dec += '0';
    return BigInt(p[0] + dec);
  }

  function divRedondear(num, den) {
    return (num * 2n + den) / (den * 2n);
  }

  function aPesosEnterosCff20(centavos) {
    // CFF art. 20 decimo parrafo: de 1 a 50 centavos baja al peso inmediato anterior; de 51 a 99 sube.
    var entero = centavos / 100n;
    var resto = centavos % 100n;
    return Number(resto > 50n ? entero + 1n : entero);
  }

  function aNumero(centavos) {
    return Number(centavos) / 100;
  }

  function pesos(n) {
    var neg = Number(n) < 0;
    var t = textoNumero(Math.abs(Number(n) || 0));
    var cent = t === null ? 0n : divRedondear(aEntero(t, ESCALA), 10000n);
    var s = cent.toString();
    while (s.length < 3) s = '0' + s;
    var entero = s.slice(0, s.length - 2);
    var dec = s.slice(s.length - 2);
    return (neg ? '-' : '') + '$' + entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + dec;
  }

  function pesosEnteros(n) {
    var v = Math.round(Number(n) || 0);
    return '$' + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatoFactor(diezmilesimos) {
    var s = diezmilesimos.toString();
    while (s.length < 5) s = '0' + s;
    return s.slice(0, s.length - 4) + '.' + s.slice(s.length - 4);
  }

  function formatoTasaPb(pb) {
    var s = pb.toString();
    while (s.length < 3) s = '0' + s;
    return s.slice(0, s.length - 2) + '.' + s.slice(s.length - 2) + '%';
  }

  function diasDelMes(anio, mes) {
    return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  }

  function parsearFecha(iso) {
    var s = String(iso || '').trim();
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return null;
    var a = Number(m[1]), mes = Number(m[2]), d = Number(m[3]);
    if (mes < 1 || mes > 12 || d < 1 || d > diasDelMes(a, mes)) return null;
    return { a: a, m: mes, d: d, iso: s };
  }

  function compararFechas(f1, f2) {
    if (f1.a !== f2.a) return f1.a - f2.a;
    if (f1.m !== f2.m) return f1.m - f2.m;
    return f1.d - f2.d;
  }

  function masMeses(f, n) {
    var totalMes = (f.m - 1) + n;
    var a = f.a + Math.floor(totalMes / 12);
    var m = ((totalMes % 12) + 12) % 12 + 1;
    var d = Math.min(f.d, diasDelMes(a, m));
    return {
      a: a, m: m, d: d,
      iso: String(a).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0')
    };
  }

  function mesesOFraccion(fDebio, fPago) {
    if (compararFechas(fPago, fDebio) <= 0) return 0;
    var k = 0;
    while (compararFechas(masMeses(fDebio, k + 1), fPago) <= 0) k += 1;
    return compararFechas(masMeses(fDebio, k), fPago) === 0 ? k : k + 1;
  }

  function mesAnterior(aaaaMm) {
    var a = Number(aaaaMm.slice(0, 4)), m = Number(aaaaMm.slice(5, 7)) - 1;
    if (m < 1) { a -= 1; m = 12; }
    return String(a).padStart(4, '0') + '-' + String(m).padStart(2, '0');
  }

  function mesSiguiente(aaaaMm) {
    var a = Number(aaaaMm.slice(0, 4)), m = Number(aaaaMm.slice(5, 7)) + 1;
    if (m > 12) { a += 1; m = 1; }
    return String(a).padStart(4, '0') + '-' + String(m).padStart(2, '0');
  }

  function resolverInpcDestino(mesPedido, fechaPagoIso, datos) {
    var inpc = datos.inpc || {};
    var pub = datos.publicacion_dof || {};
    var fechaPubPedida = pub[mesPedido] || (mesSiguiente(mesPedido) + '-10');

    if (Object.prototype.hasOwnProperty.call(inpc, mesPedido) && fechaPagoIso >= fechaPubPedida) {
      return {
        ok: true,
        mesPedido: mesPedido,
        mesUsado: mesPedido,
        valor: inpc[mesPedido],
        publicacion: fechaPubPedida,
        sustituido: false
      };
    }

    // CFF art. 17-A segundo parrafo: si el INPC del mes anterior al pago aun no se publica,
    // se utiliza el ultimo indice mensual publicado (rezago maximo de 1 mes para no usar serie atrasada).
    var previo = mesAnterior(mesPedido);
    var puedeSustituir =
      Object.prototype.hasOwnProperty.call(inpc, previo) &&
      (
        (Object.prototype.hasOwnProperty.call(inpc, mesPedido) && fechaPagoIso < fechaPubPedida) ||
        (!Object.prototype.hasOwnProperty.call(inpc, mesPedido) && mesPedido === mesSiguiente(datos.ultimo_mes))
      );

    if (puedeSustituir) {
      return {
        ok: true,
        mesPedido: mesPedido,
        mesUsado: previo,
        valor: inpc[previo],
        publicacion: pub[previo] || (mesSiguiente(previo) + '-10'),
        sustituido: true
      };
    }

    return {
      ok: false,
      motivo: 'SIN_INPC_DESTINO',
      mesFaltante: mesPedido,
      ultimoDisponible: datos.ultimo_mes || ''
    };
  }

  function calcular(entrada, datosOpc) {
    entrada = entrada || {};
    var datos = datosOpc || DATOS_DEFECTO;
    if (!datos || !datos.inpc || !datos.tasas_mora_pb) {
      return { ok: false, motivo: 'SIN_DATOS' };
    }

    var montoTxt = textoNumero(entrada.monto);
    if (montoTxt === null) return { ok: false, motivo: 'MONTO' };
    var montoCent = divRedondear(aEntero(montoTxt, ESCALA), 10000n);
    if (montoCent <= 0n || montoCent > 1000000000000n) return { ok: false, motivo: 'MONTO' };

    var fDebio = parsearFecha(entrada.fechaDebio);
    if (!fDebio) return { ok: false, motivo: 'FECHA_DEBIO' };
    var fPago = parsearFecha(entrada.fechaPago);
    if (!fPago) return { ok: false, motivo: 'FECHA_PAGO' };

    if (compararFechas(fPago, fDebio) <= 0) {
      return {
        ok: true,
        sinAtraso: true,
        monto: aNumero(montoCent),
        fechaDebio: fDebio.iso,
        fechaPago: fPago.iso,
        factor: '1.0000',
        actualizacion: 0,
        montoActualizado: aNumero(montoCent),
        mesesMora: 0,
        tasaAcumuladaPct: 0,
        tasaAcumuladaTxt: '0.00%',
        recargos: 0,
        total: aNumero(montoCent),
        actualizacionEntero: 0,
        recargosEntero: 0,
        totalEntero: aPesosEnterosCff20(montoCent),
        desgloseAnios: [],
        clase: 'RECARGOS_SIN_ATRASO'
      };
    }

    var mesDebio = fDebio.iso.slice(0, 7);
    var mesPago = fPago.iso.slice(0, 7);
    var mesesMora = mesesOFraccion(fDebio, fPago);

    // 1. Tasas por ejercicio (CFF art. 21: suma de tasas aplicables en cada ano por cada mes o fraccion).
    var porAnioMapa = {};
    var aniosOrden = [];
    var tasaTotalPb = 0n;
    for (var i = 0; i < mesesMora; i++) {
      var ini = masMeses(fDebio, i);
      var kAnio = String(ini.a);
      if (!Object.prototype.hasOwnProperty.call(datos.tasas_mora_pb, kAnio)) {
        return { ok: false, motivo: 'SIN_TASA_ANIO', anioFaltante: ini.a };
      }
      var tasaPb = BigInt(datos.tasas_mora_pb[kAnio]);
      tasaTotalPb += tasaPb;
      if (!porAnioMapa[kAnio]) {
        porAnioMapa[kAnio] = { anio: ini.a, meses: 0, tasaPb: tasaPb, tasaTxt: formatoTasaPb(tasaPb) };
        aniosOrden.push(kAnio);
      }
      porAnioMapa[kAnio].meses += 1;
    }
    var desgloseAnios = aniosOrden.map(function (k) {
      var d = porAnioMapa[k];
      return {
        anio: d.anio,
        meses: d.meses,
        tasaMensualTxt: d.tasaTxt,
        subtotalTxt: formatoTasaPb(d.tasaPb * BigInt(d.meses))
      };
    });

    // 2. Actualizacion (CFF art. 17-A): no se actualiza por fracciones de mes (mismo mes -> factor 1.0000).
    var factorDiez = 10000n;
    var pisoUno = false;
    var mismoMes = mesPago <= mesDebio;
    var detalleInpc = null;

    if (!mismoMes) {
      var mesOrigen = mesAnterior(mesDebio);
      if (!Object.prototype.hasOwnProperty.call(datos.inpc, mesOrigen)) {
        return { ok: false, motivo: 'SIN_INPC_ORIGEN', mesFaltante: mesOrigen };
      }
      var dest = resolverInpcDestino(mesAnterior(mesPago), fPago.iso, datos);
      if (!dest.ok) return dest;

      var valOrig = aEntero(datos.inpc[mesOrigen], ESCALA);
      var valDest = aEntero(dest.valor, ESCALA);
      // CFF art. 17-A: el factor se calcula hasta el diezmilesimo (truncado).
      var rawFactor = (valDest * 10000n) / valOrig;
      if (rawFactor < 10000n) {
        factorDiez = 10000n;
        pisoUno = true;
      } else {
        factorDiez = rawFactor;
      }
      detalleInpc = {
        mesOrigen: mesOrigen,
        inpcOrigen: datos.inpc[mesOrigen],
        mesDestinoPedido: dest.mesPedido,
        mesDestinoUsado: dest.mesUsado,
        inpcDestino: dest.valor,
        publicacionDestino: dest.publicacion,
        sustituido: dest.sustituido
      };
    }

    var montoActCent = divRedondear(montoCent * factorDiez, 10000n);
    var actCent = montoActCent - montoCent;
    var recCent = divRedondear(montoActCent * tasaTotalPb, 10000n);
    var totalCent = montoActCent + recCent;

    return {
      ok: true,
      sinAtraso: false,
      mismoMes: mismoMes,
      pisoUno: pisoUno,
      superaCincoAnios: mesesMora > 60,
      monto: aNumero(montoCent),
      fechaDebio: fDebio.iso,
      fechaPago: fPago.iso,
      factor: formatoFactor(factorDiez),
      inpc: detalleInpc,
      actualizacion: aNumero(actCent),
      montoActualizado: aNumero(montoActCent),
      mesesMora: mesesMora,
      tasaAcumuladaPct: Number(tasaTotalPb) / 100,
      tasaAcumuladaTxt: formatoTasaPb(tasaTotalPb),
      desgloseAnios: desgloseAnios,
      recargos: aNumero(recCent),
      total: aNumero(totalCent),
      actualizacionEntero: aPesosEnterosCff20(actCent),
      recargosEntero: aPesosEnterosCff20(recCent),
      totalEntero: aPesosEnterosCff20(montoCent) + aPesosEnterosCff20(actCent) + aPesosEnterosCff20(recCent),
      clase: detalleInpc && detalleInpc.sustituido ? 'RECARGOS_CON_SUSTITUCION_INPC' : 'RECARGOS_CALCULADOS'
    };
  }

  function resumenCopiar(r) {
    if (r.sinAtraso) {
      return 'Pago en tiempo (' + r.fechaPago + ' <= ' + r.fechaDebio + '): monto ' + pesos(r.monto) +
        ', actualización $0.00, recargos $0.00, total ' + pesos(r.total) +
        '. https://taxcerteza.mx/herramientas/actualizacion-y-recargos/';
    }
    var base = 'Actualización y recargos SAT (' + r.fechaDebio + ' a ' + r.fechaPago + '): ' +
      'contribución ' + pesos(r.monto) + ', factor ' + r.factor + ', actualización ' + pesos(r.actualizacion) +
      ', monto actualizado ' + pesos(r.montoActualizado) + ', ' + r.mesesMora + ' mes(es) o fracción (' +
      r.tasaAcumuladaTxt + '), recargos ' + pesos(r.recargos) + ', total ' + pesos(r.total) +
      ' (CFF arts. 17-A y 21). https://taxcerteza.mx/herramientas/actualizacion-y-recargos/';
    return base;
  }

  return {
    calcular: calcular,
    mesesOFraccion: mesesOFraccion,
    pesos: pesos,
    pesosEnteros: pesosEnteros,
    resumenCopiar: resumenCopiar
  };
});
