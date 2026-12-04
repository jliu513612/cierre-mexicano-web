/* Calculadora de ISR para RESICO Persona Fisica en Mexico (regimen 626 PF):
   - Tabla mensual (LISR art. 113-E) y tabla anual (LISR art. 113-F) vigentes hasta 2026 (tope $3,500,000)
     y reformadas para 2027 (Decreto DOF 13-11-2026, tope $5,000,000).
   - Retencion del 1.25% cuando se factura a personas morales (LISR art. 113-J).
   Logica pura sin DOM para correr igual en navegador y pruebas de Node con aritmetica exacta en centavos (BigInt). */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.TCResico = fabrica();
})(this, function () {
  'use strict';

  // tasas en puntos base (100 = 1.00%, 110 = 1.10%, 125 = 1.25%, 150 = 1.50%, 200 = 2.00%, 250 = 2.50%)
  var TASA_RET_PM_PB = 125n;
  var ESCALA = 6;

  // Renglones verificados contra LISR arts. 113-E y 113-F y Decreto DOF 13-11-2026 (mismas tablas que el programa).
  // Cada renglon: { hastaCent: BigInt, tasaPb: BigInt, tasaTxt: string }
  var TABLAS = {
    'mensual-2026': {
      periodo: 'mensual', anio: 2026, tope: 3500000,
      renglones: [
        { hastaCent: 2500000n,    tasaPb: 100n, tasaTxt: '1.00%' },
        { hastaCent: 5000000n,    tasaPb: 110n, tasaTxt: '1.10%' },
        { hastaCent: 8333333n,    tasaPb: 150n, tasaTxt: '1.50%' },
        { hastaCent: 20833333n,   tasaPb: 200n, tasaTxt: '2.00%' },
        { hastaCent: 350000000n,  tasaPb: 250n, tasaTxt: '2.50%' },
      ],
    },
    'anual-2026': {
      periodo: 'anual', anio: 2026, tope: 3500000,
      renglones: [
        { hastaCent: 30000000n,   tasaPb: 100n, tasaTxt: '1.00%' },
        { hastaCent: 60000000n,   tasaPb: 110n, tasaTxt: '1.10%' },
        { hastaCent: 100000000n,  tasaPb: 150n, tasaTxt: '1.50%' },
        { hastaCent: 250000000n,  tasaPb: 200n, tasaTxt: '2.00%' },
        { hastaCent: 350000000n,  tasaPb: 250n, tasaTxt: '2.50%' },
      ],
    },
    'mensual-2027': {
      periodo: 'mensual', anio: 2027, tope: 5000000,
      renglones: [
        { hastaCent: 2500000n,    tasaPb: 100n, tasaTxt: '1.00%' },
        { hastaCent: 5000000n,    tasaPb: 110n, tasaTxt: '1.10%' },
        { hastaCent: 8333333n,    tasaPb: 150n, tasaTxt: '1.50%' },
        { hastaCent: 20833333n,   tasaPb: 200n, tasaTxt: '2.00%' },
        { hastaCent: 500000000n,  tasaPb: 250n, tasaTxt: '2.50%' },
      ],
    },
    'anual-2027': {
      periodo: 'anual', anio: 2027, tope: 5000000,
      renglones: [
        { hastaCent: 30000000n,   tasaPb: 100n, tasaTxt: '1.00%' },
        { hastaCent: 60000000n,   tasaPb: 110n, tasaTxt: '1.10%' },
        { hastaCent: 100000000n,  tasaPb: 150n, tasaTxt: '1.50%' },
        { hastaCent: 250000000n,  tasaPb: 200n, tasaTxt: '2.00%' },
        { hastaCent: 500000000n,  tasaPb: 250n, tasaTxt: '2.50%' },
      ],
    },
  };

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

  function buscarRenglon(tabla, ingresoCent) {
    for (var i = 0; i < tabla.renglones.length; i++) {
      if (ingresoCent <= tabla.renglones[i].hastaCent) return tabla.renglones[i];
    }
    return null;
  }

  function calcular(entrada) {
    entrada = entrada || {};
    var periodo = entrada.periodo === 'anual' ? 'anual' : 'mensual';
    var anio = Number(entrada.anio) === 2027 ? 2027 : 2026;
    var clave = periodo + '-' + anio;
    var tabla = TABLAS[clave];
    if (!tabla) return { ok: false, motivo: 'PERIODO' };

    var ingTxt = textoNumero(entrada.ingresos);
    if (ingTxt === null) return { ok: false, motivo: 'INGRESOS' };
    var ingCent = divRedondear(aEntero(ingTxt, ESCALA), 10000n);
    if (ingCent <= 0n || ingCent > 100000000000n) return { ok: false, motivo: 'INGRESOS' };

    var pmRaw = entrada.ingresosPm === undefined || entrada.ingresosPm === null || String(entrada.ingresosPm).trim() === ''
      ? '0' : entrada.ingresosPm;
    var pmTxt = textoNumero(pmRaw);
    if (pmTxt === null) return { ok: false, motivo: 'INGRESOS_PM' };
    var pmCent = divRedondear(aEntero(pmTxt, ESCALA), 10000n);
    if (pmCent > ingCent) return { ok: false, motivo: 'PM_MAYOR_QUE_TOTAL' };

    var renglon = buscarRenglon(tabla, ingCent);
    if (!renglon) {
      return {
        ok: true,
        fueraDeTope: true,
        periodo: periodo,
        anio: anio,
        tope: tabla.tope,
        ingresos: aNumero(ingCent),
        ingresosPm: aNumero(pmCent),
        clase: 'RESICO_FUERA_DE_TOPE',
      };
    }

    // ISR causado = ingresos cobrados sin IVA * tasa aplicable (sin deducciones, art. 113-E / 113-F)
    var isrCausadoCent = divRedondear(ingCent * renglon.tasaPb, 10000n);
    // Retencion 1.25% sobre ingresos cobrados a personas morales (art. 113-J)
    var retPmCent = divRedondear(pmCent * TASA_RET_PM_PB, 10000n);
    var isrAPagarCent = isrCausadoCent > retPmCent ? isrCausadoCent - retPmCent : 0n;
    var saldoFavorCent = retPmCent > isrCausadoCent ? retPmCent - isrCausadoCent : 0n;
    var clase = saldoFavorCent > 0n ? 'RESICO_SALDO_FAVOR' : 'RESICO_ISR_A_CARGO';

    return {
      ok: true,
      fueraDeTope: false,
      periodo: periodo,
      anio: anio,
      tope: tabla.tope,
      ingresos: aNumero(ingCent),
      ingresosPm: aNumero(pmCent),
      tasaPct: Number(renglon.tasaPb) / 100,
      tasaTxt: renglon.tasaTxt,
      limiteSuperiorRenglon: aNumero(renglon.hastaCent),
      isrCausado: aNumero(isrCausadoCent),
      retencionPm: aNumero(retPmCent),
      isrAPagar: aNumero(isrAPagarCent),
      saldoFavor: aNumero(saldoFavorCent),
      clase: clase,
    };
  }

  function resumenCopiar(r) {
    if (r.fueraDeTope) {
      return 'RESICO PF ' + r.anio + ' (' + r.periodo + '): ingresos cobrados ' + pesos(r.ingresos) +
        ' superan el tope legal de ' + pesos(r.tope) + ' (LISR art. 113-E). https://taxcerteza.mx/herramientas/calculadora-resico/';
    }
    var base = 'RESICO PF ' + r.anio + ' (' + r.periodo + '): ingresos cobrados ' + pesos(r.ingresos) +
      ', tasa ' + r.tasaTxt + ', ISR causado ' + pesos(r.isrCausado);
    if (r.ingresosPm > 0) {
      base += ', retención PM 1.25% ' + pesos(r.retencionPm) +
        (r.saldoFavor > 0 ? ', saldo a favor estimado ' + pesos(r.saldoFavor) : ', ISR a pagar ' + pesos(r.isrAPagar));
    }
    var art = r.periodo === 'anual' ? 'LISR art. 113-F' : 'LISR art. 113-E';
    return base + ' (' + art + (r.ingresosPm > 0 ? ' y 113-J' : '') + '). https://taxcerteza.mx/herramientas/calculadora-resico/';
  }

  return {
    TABLAS: TABLAS,
    calcular: calcular,
    pesos: pesos,
    resumenCopiar: resumenCopiar,
  };
});
