/* Calculadora de aguinaldo en Mexico: monto bruto (completo o proporcional, LFT art. 87), parte exenta hasta 30 UMA
   (LISR art. 93, fr. XIV y Ley para Determinar el Valor de la UMA) y excedente gravado (fr. XV).
   Logica pura sin DOM para que corra igual en el navegador y en pruebas de Node. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.TCAguinaldo = fabrica();
})(this, function () {
  'use strict';

  var DIAS_MES = 30;
  var UMAS_EXENTAS = 30;
  var DIAS_MINIMO_LEY = 15;

  function numero(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var s = String(v === null || v === undefined ? '' : v).trim().replace(/[$,\s]/g, '');
    if (!s || !/^\d+(?:\.\d+)?$/.test(s)) return NaN;
    return Number(s);
  }

  function redondear2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function pesos(n) {
    var f = redondear2(n).toFixed(2).split('.');
    return '$' + f[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + f[1];
  }

  function calcular(entrada, umaDiaria) {
    entrada = entrada || {};
    var uma = numero(umaDiaria);
    if (!isFinite(uma) || uma <= 0) return { ok: false, motivo: 'SIN_UMA' };

    var tipo = entrada.tipoSalario === 'diario' ? 'diario' : 'mensual';
    var sal = numero(entrada.salario);
    if (!isFinite(sal) || sal <= 0 || sal > 100000000) return { ok: false, motivo: 'SALARIO' };

    var diasAguinaldo = numero(entrada.diasAguinaldo === undefined || entrada.diasAguinaldo === '' ? DIAS_MINIMO_LEY : entrada.diasAguinaldo);
    if (!isFinite(diasAguinaldo) || diasAguinaldo < 1 || diasAguinaldo > 365) return { ok: false, motivo: 'DIAS_AGUINALDO' };

    var diasAnio = entrada.diasAnio === 366 ? 366 : 365;
    var diasTrabajados = numero(entrada.diasTrabajados === undefined || entrada.diasTrabajados === '' ? diasAnio : entrada.diasTrabajados);
    if (!isFinite(diasTrabajados) || diasTrabajados < 1 || diasTrabajados > diasAnio) return { ok: false, motivo: 'DIAS_TRABAJADOS' };

    var salarioDiario = tipo === 'mensual' ? sal / DIAS_MES : sal;
    var proporcion = diasTrabajados / diasAnio;
    var bruto = redondear2(salarioDiario * diasAguinaldo * proporcion);
    var topeExento = redondear2(UMAS_EXENTAS * uma);
    var exento = redondear2(Math.min(bruto, topeExento));
    var gravado = redondear2(Math.max(0, bruto - topeExento));
    var clase = gravado > 0 ? 'AGUINALDO_GRAVADO' : 'AGUINALDO_EXENTO';

    return {
      ok: true,
      tipoSalario: tipo,
      salarioCapturado: redondear2(sal),
      salarioDiario: redondear2(salarioDiario),
      diasAguinaldo: diasAguinaldo,
      diasTrabajados: diasTrabajados,
      diasAnio: diasAnio,
      proporcional: diasTrabajados < diasAnio,
      umaDiaria: redondear2(uma),
      topeExento: topeExento,
      bruto: bruto,
      exento: exento,
      gravado: gravado,
      clase: clase,
    };
  }

  function resumenCopiar(r, anio) {
    var a = anio || 2026;
    var tramo = r.proporcional ? 'proporcional (' + r.diasTrabajados + '/' + r.diasAnio + ' días)' : 'año completo';
    return 'Aguinaldo ' + a + ' (' + r.diasAguinaldo + ' días, ' + tramo + '): bruto ' + pesos(r.bruto) +
      ', exento ' + pesos(r.exento) + ' (tope 30 UMA: ' + pesos(r.topeExento) + '), gravado para ISR ' +
      pesos(r.gravado) + ' (LFT art. 87, LISR art. 93 fr. XIV). https://taxcerteza.mx/herramientas/aguinaldo/';
  }

  return {
    DIAS_MES: DIAS_MES,
    UMAS_EXENTAS: UMAS_EXENTAS,
    DIAS_MINIMO_LEY: DIAS_MINIMO_LEY,
    calcular: calcular,
    pesos: pesos,
    resumenCopiar: resumenCopiar,
  };
});
