'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const A = require(path.join(__dirname, '..', '..', 'herramientas', 'aguinaldo', 'aguinaldo.js'));
const UMA = require(path.join(__dirname, '..', '..', 'herramientas', 'valor-uma', 'uma-datos.js'));

const UMA_2026 = Number(UMA.valores.find(v => v.anio === 2026).diario);

test('aguinaldo: año completo con salario mensual, excedente gravado sobre 30 UMA', () => {
  const r = A.calcular({ tipoSalario: 'mensual', salario: '15,000', diasAguinaldo: 15, diasTrabajados: 365 }, UMA_2026);
  assert.equal(r.ok, true);
  assert.equal(r.salarioDiario, 500);
  assert.equal(r.bruto, 7500);
  assert.equal(r.topeExento, 3519.3);
  assert.equal(r.exento, 3519.3);
  assert.equal(r.gravado, 3980.7);
  assert.equal(r.proporcional, false);
  assert.equal(r.clase, 'AGUINALDO_GRAVADO');
});

test('aguinaldo: monto menor o igual a 30 UMA queda totalmente exento', () => {
  const r = A.calcular({ tipoSalario: 'diario', salario: 200, diasAguinaldo: 15, diasTrabajados: 365 }, UMA_2026);
  assert.equal(r.ok, true);
  assert.equal(r.bruto, 3000);
  assert.equal(r.exento, 3000);
  assert.equal(r.gravado, 0);
  assert.equal(r.clase, 'AGUINALDO_EXENTO');
});

test('aguinaldo: proporcional por días trabajados en el año', () => {
  const r = A.calcular({ tipoSalario: 'diario', salario: 600, diasAguinaldo: 15, diasTrabajados: 180 }, UMA_2026);
  assert.equal(r.ok, true);
  assert.equal(r.proporcional, true);
  // 600 * 15 * 180 / 365 = 4438.356... -> 4438.36
  assert.equal(r.bruto, 4438.36);
  assert.equal(r.exento, 3519.3);
  assert.equal(r.gravado, 919.06);
  assert.equal(r.clase, 'AGUINALDO_GRAVADO');
});

test('aguinaldo: rechaza entradas inválidas sin inventar cifras', () => {
  assert.equal(A.calcular({ salario: '0' }, UMA_2026).motivo, 'SALARIO');
  assert.equal(A.calcular({ salario: '-100' }, UMA_2026).motivo, 'SALARIO');
  assert.equal(A.calcular({ salario: 'abc' }, UMA_2026).motivo, 'SALARIO');
  assert.equal(A.calcular({ salario: '15000,50' }, UMA_2026).motivo, 'SALARIO');
  assert.equal(A.calcular({ salario: '15,00' }, UMA_2026).motivo, 'SALARIO');
  assert.equal(A.calcular({ salario: '$100$200' }, UMA_2026).motivo, 'SALARIO');
  assert.equal(A.calcular({ salario: 500, diasAguinaldo: 0 }, UMA_2026).motivo, 'DIAS_AGUINALDO');
  assert.equal(A.calcular({ salario: 500, diasTrabajados: 400 }, UMA_2026).motivo, 'DIAS_TRABAJADOS');
  assert.equal(A.calcular({ salario: 500, diasTrabajados: '180.5' }, UMA_2026).motivo, 'DIAS_TRABAJADOS');
  assert.equal(A.calcular({ salario: 500 }, 0).motivo, 'SIN_UMA');
});

test('aguinaldo: redondeo exacto en centavos (.xx5) sin error de coma flotante', () => {
  const r1 = A.calcular({ tipoSalario: 'diario', salario: '35.855', diasAguinaldo: 1, diasTrabajados: 365 }, UMA_2026);
  assert.equal(r1.ok, true);
  assert.equal(r1.bruto, 35.86);
  const r2 = A.calcular({ tipoSalario: 'diario', salario: '10,000.005', diasAguinaldo: 1, diasTrabajados: 365 }, UMA_2026);
  assert.equal(r2.ok, true);
  assert.equal(r2.bruto, 10000.01);
  assert.equal(A.pesos(35.855), '$35.86');
});

test('aguinaldo: resumenCopiar incluye bruto, exento, gravado y enlace canónico', () => {
  const r = A.calcular({ tipoSalario: 'mensual', salario: 15000, diasAguinaldo: 15, diasTrabajados: 365 }, UMA_2026);
  const txt = A.resumenCopiar(r, 2026);
  assert.ok(txt.includes('$7,500.00') && txt.includes('$3,519.30') && txt.includes('$3,980.70'));
  assert.ok(txt.includes('https://taxcerteza.mx/herramientas/aguinaldo/'));
});
