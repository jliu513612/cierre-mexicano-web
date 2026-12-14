const test = require('node:test');
const assert = require('node:assert/strict');
const calc = require('../../herramientas/actualizacion-y-recargos/recargos.js');

test('actualizacion y recargos 2026: factor truncado a 4 decimales y tasa 2.07% por mes o fraccion', () => {
  // 17-mar-2026 a 15-ago-2026: INPC julio 2026 (145.169) / febrero 2026 (144.307) = 1.005973... -> truncado 1.0059
  // Meses de mora: 17-mar->17-abr (1), 17-may (2), 17-jun (3), 17-jul (4), + fraccion al 15-ago (5 meses) -> 5 * 2.07% = 10.35%
  const r = calc.calcular({ monto: 40000, fechaDebio: '2026-03-17', fechaPago: '2026-08-15' });
  assert.equal(r.ok, true);
  assert.equal(r.sinAtraso, false);
  assert.equal(r.factor, '1.0059');
  assert.equal(r.inpc.mesOrigen, '2026-02');
  assert.equal(r.inpc.mesDestinoUsado, '2026-07');
  assert.equal(r.inpc.sustituido, false);
  assert.equal(r.montoActualizado, 40236);
  assert.equal(r.actualizacion, 236);
  assert.equal(r.mesesMora, 5);
  assert.equal(r.tasaAcumuladaTxt, '10.35%');
  assert.equal(r.recargos, 4164.43);
  assert.equal(r.total, 44400.43);
});

test('un dia tarde en el mismo mes: factor 1.0000 sin actualizacion y 1 mes de recargos', () => {
  const r = calc.calcular({ monto: 10000, fechaDebio: '2026-03-17', fechaPago: '2026-03-18' });
  assert.equal(r.ok, true);
  assert.equal(r.mismoMes, true);
  assert.equal(r.factor, '1.0000');
  assert.equal(r.actualizacion, 0);
  assert.equal(r.mesesMora, 1);
  assert.equal(r.tasaAcumuladaTxt, '2.07%');
  assert.equal(r.recargos, 207);
  assert.equal(r.total, 10207);
});

test('adeudo que cruza de 2025 a 2026 suma 1.47% de 2025 y 2.07% de 2026 (CFF art. 21)', () => {
  // 2025-11-17 -> 2026-02-10: unidades inician 2025-11-17 (2025), 2025-12-17 (2025), 2026-01-17 (2026) -> 2*1.47 + 1*2.07 = 5.01%
  const r = calc.calcular({ monto: 50000, fechaDebio: '2025-11-17', fechaPago: '2026-02-10' });
  assert.equal(r.ok, true);
  assert.equal(r.mesesMora, 3);
  assert.equal(r.tasaAcumuladaTxt, '5.01%');
  assert.equal(r.desgloseAnios.length, 2);
  assert.equal(r.desgloseAnios[0].anio, 2025);
  assert.equal(r.desgloseAnios[0].meses, 2);
  assert.equal(r.desgloseAnios[1].anio, 2026);
  assert.equal(r.desgloseAnios[1].meses, 1);
});

test('CFF art. 17-A segundo parrafo: pago antes de publicacion DOF usa ultimo INPC publicado', () => {
  // Pago 2026-12-04: pide INPC 2026-11 (no publicado aun) -> usa 2026-10 (147.026) con marca sustituido=true
  const r = calc.calcular({ monto: 20000, fechaDebio: '2026-09-17', fechaPago: '2026-12-04' });
  assert.equal(r.ok, true);
  assert.equal(r.inpc.mesDestinoPedido, '2026-11');
  assert.equal(r.inpc.mesDestinoUsado, '2026-10');
  assert.equal(r.inpc.inpcDestino, '147.026');
  assert.equal(r.inpc.sustituido, true);
  assert.equal(r.clase, 'RECARGOS_CON_SUSTITUCION_INPC');
});

test('INPC noviembre 2026: cambia en la publicación del 10 de diciembre, no en la firma del 9', () => {
  const calcular = fechaPago => calc.calcular({ monto: 10000, fechaDebio: '2026-11-17', fechaPago });
  const antes = calcular('2026-12-09');
  assert.equal(antes.ok, true);
  assert.deepEqual([antes.inpc.mesDestinoUsado, antes.inpc.inpcDestino, antes.inpc.sustituido, antes.factor, antes.total],
    ['2026-10', '147.026', true, '1.0000', 10207]);
  for (const fecha of ['2026-12-10', '2026-12-14']) {
    const r = calcular(fecha);
    assert.equal(r.ok, true);
    assert.deepEqual([r.inpc.mesDestinoUsado, r.inpc.inpcDestino, r.inpc.sustituido, r.factor, r.total],
      ['2026-11', '148.176', false, '1.0078', 10286.61]);
  }
  const enero = calcular('2027-01-04');
  assert.equal(enero.ok, true);
  assert.deepEqual([enero.inpc.mesDestinoPedido, enero.inpc.mesDestinoUsado, enero.inpc.sustituido],
    ['2026-12', '2026-11', true]);
});

test('deflacion: factor menor a 1 se fija en 1.0000 (CFF art. 17-A)', () => {
  // 2020-04 (105.755) < 2020-03 (106.838): debio 2020-04-17 (origen 2020-03), pago 2020-05-20 (destino 2020-04)
  const r = calc.calcular({ monto: 10000, fechaDebio: '2020-04-17', fechaPago: '2020-05-20' });
  assert.equal(r.ok, true);
  assert.equal(r.pisoUno, true);
  assert.equal(r.factor, '1.0000');
  assert.equal(r.actualizacion, 0);
  assert.equal(r.mesesMora, 2);
  assert.equal(r.tasaAcumuladaTxt, '2.94%');
});

test('pago en tiempo y fallo cerrado cuando falta INPC futuro o tasa de ejercicio', () => {
  const enTiempo = calc.calcular({ monto: 5000, fechaDebio: '2026-05-18', fechaPago: '2026-05-18' });
  assert.equal(enTiempo.ok, true);
  assert.equal(enTiempo.sinAtraso, true);
  assert.equal(enTiempo.recargos, 0);

  const futuro = calc.calcular({ monto: 5000, fechaDebio: '2026-05-18', fechaPago: '2027-03-15' });
  assert.equal(futuro.ok, false);
  assert.equal(futuro.motivo, 'SIN_INPC_DESTINO');

  const malo = calc.calcular({ monto: -100, fechaDebio: '2026-03-17', fechaPago: '2026-04-20' });
  assert.equal(malo.ok, false);
  assert.equal(malo.motivo, 'MONTO');
});
