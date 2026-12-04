'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const R = require(path.join(__dirname, '..', '..', 'herramientas', 'calculadora-resico', 'resico.js'));

test('resico: los 5 renglones mensuales 2026 y bordes exactos (LISR art. 113-E)', () => {
  const casos = [
    [25000,    1.0,  250.00],
    [25000.01, 1.1,  275.00],
    [50000,    1.1,  550.00],
    [50000.01, 1.5,  750.00],
    [60000,    1.5,  900.00],
    [83333.33, 1.5, 1250.00],
    [83333.34, 2.0, 1666.67],
    [208333.33, 2.0, 4166.67],
    [208333.34, 2.5, 5208.33],
    [3500000,  2.5, 87500.00],
  ];
  for (const [ing, tasa, isr] of casos) {
    const r = R.calcular({ periodo: 'mensual', anio: 2026, ingresos: ing });
    assert.equal(r.ok, true, `ing=${ing}`);
    assert.equal(r.fueraDeTope, false, `ing=${ing}`);
    assert.equal(r.tasaPct, tasa, `tasa para ${ing}`);
    assert.equal(r.isrCausado, isr, `isr para ${ing}`);
    assert.equal(r.isrAPagar, isr, `a pagar para ${ing}`);
  }
});

test('resico: reforma 2027 (DOF 13-11-2026) sube tope de 3.5M a 5M en mensual y anual', () => {
  const r26 = R.calcular({ periodo: 'mensual', anio: 2026, ingresos: 3500000.01 });
  assert.equal(r26.ok, true);
  assert.equal(r26.fueraDeTope, true);
  assert.equal(r26.clase, 'RESICO_FUERA_DE_TOPE');

  const r27 = R.calcular({ periodo: 'mensual', anio: 2027, ingresos: 4200000 });
  assert.equal(r27.ok, true);
  assert.equal(r27.fueraDeTope, false);
  assert.equal(r27.tasaPct, 2.5);
  assert.equal(r27.isrCausado, 105000);

  const r27Out = R.calcular({ periodo: 'anual', anio: 2027, ingresos: 5000000.01 });
  assert.equal(r27Out.ok, true);
  assert.equal(r27Out.fueraDeTope, true);
});

test('resico: tabla anual 2026 (LISR art. 113-F)', () => {
  const r1 = R.calcular({ periodo: 'anual', anio: 2026, ingresos: 300000 });
  assert.equal(r1.tasaPct, 1.0);
  assert.equal(r1.isrCausado, 3000);

  const r2 = R.calcular({ periodo: 'anual', anio: 2026, ingresos: 1500000 });
  assert.equal(r2.tasaPct, 2.0);
  assert.equal(r2.isrCausado, 30000);
});

test('resico: retencion 1.25% de personas morales (art. 113-J) y saldo a favor cuando tasa < 1.25%', () => {
  // 60,000 a 1.5% = 900; 40,000 a PM -> ret 1.25% = 500 -> a pagar 400
  const r1 = R.calcular({ periodo: 'mensual', anio: 2026, ingresos: '60,000', ingresosPm: '40,000' });
  assert.equal(r1.ok, true);
  assert.equal(r1.isrCausado, 900);
  assert.equal(r1.retencionPm, 500);
  assert.equal(r1.isrAPagar, 400);
  assert.equal(r1.saldoFavor, 0);
  assert.equal(r1.clase, 'RESICO_ISR_A_CARGO');

  // 20,000 a 1.0% = 200; 20,000 a PM -> ret 1.25% = 250 -> a pagar 0, saldo a favor 50
  const r2 = R.calcular({ periodo: 'mensual', anio: 2026, ingresos: 20000, ingresosPm: 20000 });
  assert.equal(r2.ok, true);
  assert.equal(r2.isrCausado, 200);
  assert.equal(r2.retencionPm, 250);
  assert.equal(r2.isrAPagar, 0);
  assert.equal(r2.saldoFavor, 50);
  assert.equal(r2.clase, 'RESICO_SALDO_FAVOR');
});

test('resico: rechaza entradas invalidas y PM mayor que ingresos totales', () => {
  assert.equal(R.calcular({ ingresos: '' }).motivo, 'INGRESOS');
  assert.equal(R.calcular({ ingresos: '0' }).motivo, 'INGRESOS');
  assert.equal(R.calcular({ ingresos: '-100' }).motivo, 'INGRESOS');
  assert.equal(R.calcular({ ingresos: '15000,50' }).motivo, 'INGRESOS');
  assert.equal(R.calcular({ ingresos: '10000', ingresosPm: '15000' }).motivo, 'PM_MAYOR_QUE_TOTAL');
});

test('resico: resumenCopiar incluye tasas, importes y fundamento legal', () => {
  const r = R.calcular({ periodo: 'mensual', anio: 2026, ingresos: 60000, ingresosPm: 40000 });
  const txt = R.resumenCopiar(r);
  assert.ok(txt.includes('$60,000.00') && txt.includes('1.50%') && txt.includes('$400.00') && txt.includes('113-E') && txt.includes('113-J'), txt);
});
