/* Calculadora de aguinaldo en Mexico: monto bruto (completo o proporcional, LFT art. 87), parte exenta hasta 30 UMA
   (LISR art. 93, fr. XIV y Decreto constitucional de desindexacion del salario minimo, DOF 27-01-2016) y excedente gravado (fr. XV).
   Logica pura sin DOM para que corra igual en el navegador y en pruebas de Node. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.TCAguinaldo = fabrica();
})(this, function () {
  'use strict';

  var DIAS_MES = 30;
  var UMAS_EXENTAS = 30;
  var DIAS_MINIMO_LEY = 15;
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

  /* Division entera redondeando la mitad hacia arriba (valores no negativos). */
  function divRedondear(num, den) {
    return (num * 2n + den) / (den * 2n);
  }

  function aNumero(centavos) {
    return Number(centavos) / 100;
  }

  function pesos(n) {
    var t = textoNumero(n);
    var cent = t === null ? 0n : divRedondear(aEntero(t, ESCALA), 10000n);
    var s = cent.toString();
    while (s.length < 3) s = '0' + s;
    var entero = s.slice(0, s.length - 2);
    var dec = s.slice(s.length - 2);
    return '$' + entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + dec;
  }

  function calcular(entrada, umaDiaria) {
    entrada = entrada || {};
    var umaTxt = textoNumero(umaDiaria);
    var uma = umaTxt === null ? NaN : Number(umaTxt);
    if (!isFinite(uma) || uma <= 0) return { ok: false, motivo: 'SIN_UMA' };

    var tipo = entrada.tipoSalario === 'diario' ? 'diario' : 'mensual';
    var salTxt = textoNumero(entrada.salario);
    var sal = salTxt === null ? NaN : Number(salTxt);
    if (!isFinite(sal) || sal <= 0 || sal > 100000000) return { ok: false, motivo: 'SALARIO' };

    var diasAgRaw = entrada.diasAguinaldo === undefined || entrada.diasAguinaldo === '' ? DIAS_MINIMO_LEY : entrada.diasAguinaldo;
    var diasAgTxt = textoNumero(diasAgRaw);
    var diasAguinaldo = diasAgTxt === null ? NaN : Number(diasAgTxt);
    if (!isFinite(diasAguinaldo) || diasAguinaldo < 1 || diasAguinaldo > 365) return { ok: false, motivo: 'DIAS_AGUINALDO' };

    var diasAnio = entrada.diasAnio === 366 ? 366 : 365;
    var diasTrabRaw = entrada.diasTrabajados === undefined || entrada.diasTrabajados === '' ? diasAnio : entrada.diasTrabajados;
    var diasTrabTxt = textoNumero(diasTrabRaw);
    var diasTrabajados = diasTrabTxt !== null && /^\d+$/.test(diasTrabTxt) ? Number(diasTrabTxt) : NaN;
    if (!isFinite(diasTrabajados) || diasTrabajados < 1 || diasTrabajados > diasAnio) return { ok: false, motivo: 'DIAS_TRABAJADOS' };

    var sal6 = aEntero(salTxt, ESCALA);
    var diasAg6 = aEntero(diasAgTxt, ESCALA);
    var diasTrabBig = BigInt(diasTrabTxt);
    var uma6 = aEntero(umaTxt, ESCALA);
    var factorMes = tipo === 'mensual' ? BigInt(DIAS_MES) : 1n;

    var salCaptCent = divRedondear(sal6, 10000n);
    var salDiarioCent = divRedondear(sal6, factorMes * 10000n);
    var brutoCent = divRedondear(sal6 * diasAg6 * diasTrabBig, factorMes * BigInt(diasAnio) * 10000000000n);
    var topeExentoCent = divRedondear(BigInt(UMAS_EXENTAS) * uma6, 10000n);
    var exentoCent = brutoCent < topeExentoCent ? brutoCent : topeExentoCent;
    var gravadoCent = brutoCent > topeExentoCent ? brutoCent - topeExentoCent : 0n;
    var umaCent = divRedondear(uma6, 10000n);
    var clase = gravadoCent > 0n ? 'AGUINALDO_GRAVADO' : 'AGUINALDO_EXENTO';

    return {
      ok: true,
      tipoSalario: tipo,
      salarioCapturado: aNumero(salCaptCent),
      salarioDiario: aNumero(salDiarioCent),
      diasAguinaldo: diasAguinaldo,
      diasTrabajados: diasTrabajados,
      diasAnio: diasAnio,
      proporcional: diasTrabajados < diasAnio,
      umaDiaria: aNumero(umaCent),
      topeExento: aNumero(topeExentoCent),
      bruto: aNumero(brutoCent),
      exento: aNumero(exentoCent),
      gravado: aNumero(gravadoCent),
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
