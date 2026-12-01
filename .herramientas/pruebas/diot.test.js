'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const D = require(path.join(__dirname, '..', '..', 'herramientas', 'carga-batch-diot', 'diot.js'));

test('diot: redondeo art. 20 decimo parrafo del CFF (.50 baja, .51 sube)', () => {
  assert.equal(D.redondearCff('500.49'), '500');
  assert.equal(D.redondearCff('100.5'), '100');
  assert.equal(D.redondearCff('100.50'), '100');
  assert.equal(D.redondearCff('100.500001'), '101');
  assert.equal(D.redondearCff('100.51'), '101');
  assert.equal(D.redondearCff('$ 1,234.50'), '1234');
  assert.equal(D.redondearCff('$ 1,234.51'), '1235');
  assert.equal(D.redondearCff(''), '0');
  assert.equal(D.redondearCff(null), '0');
  assert.equal(D.redondearCff('15000,50'), null);
  assert.equal(D.redondearCff('-10'), null);
  assert.equal(D.redondearCff('abc'), null);
});

test('diot: genera exactamente 54 campos con campos no aplicables vacios (layout oficial SAT 2025+)', () => {
  const tabla = [
    'RFC\tTipo tercero\tTipo operacion\tBase 16%\tDevoluciones 16%\tIVA acreditable 16%\tImportacion 16%\tIVA importacion 16%\tBase 8%\tIVA acreditable 8%\tBase 0%\tExento\tIVA retenido\tManifiesto\tID fiscal extranjero\tNombre extranjero\tPais\tJurisdiccion',
    'A&B010101AA1\t04\t85\t10000.50\t1000\t1440\t0\t0\t0\t0\t0\t0\t100\t01\t\t\t\t',
    'XAXX010101000\t15\t87\t2000\t0\t320\t0\t0\t0\t0\t0\t0\t0\t01\t\t\t\t',
    '\t05\t07\t0\t0\t0\t10000\t1600\t0\t0\t0\t0\t0\t01\tUS123456\tFOREIGN INC\tUSA\t',
    'DDD040404DD4\t04\t85\t0\t0\t0\t0\t0\t1000\t64\t700\t300\t0\t01\t\t\t\t',
  ].join('\n');

  const r = D.generarDesdeTabla(tabla);
  assert.equal(r.ok, true);
  assert.equal(r.valido, true, JSON.stringify(r.errores));
  assert.equal(r.renglones, 4);
  assert.ok(r.txt && !r.txt.includes('\r\r\n'));

  const lineas = r.txt.split('\r\n');
  assert.equal(lineas.length, 4);
  for (const ln of lineas) assert.equal(ln.split('|').length, 54);

  // Renglon 1: 54 campos exactos con campos numericos no aplicables vacios (||)
  assert.equal(
    lineas[0],
    '04|85|A&B010101AA1|||||||||10000|1000|||||||||1440||||||||||||||||||||||||||100||||||01'
  );
  // Global 15|87|XAXX010101000
  assert.equal(
    lineas[1],
    '15|87|XAXX010101000|||||||||2000||||||||||320||||||||||||||||||||||||||||||||01'
  );
  // Extranjero 05|07 sin RFC generico en campo 3, con campos 4, 5, 6 e importacion en 14/24
  assert.equal(
    lineas[2],
    '05|07||US123456|FOREIGN INC|USA||||||||10000||||||||||1600||||||||||||||||||||||||||||||01'
  );
  // 8% norte (campo 8), acreditable 8% (campo 18), exento (campo 50), 0% (campo 51)
  const c3 = lineas[3].split('|');
  assert.equal(c3[7], '1000');
  assert.equal(c3[17], '64');
  assert.equal(c3[49], '300');
  assert.equal(c3[50], '700');

  // El validador acepta tanto campos vacios (||) como ceros (0)
  const conCeros = '04|85|A&B010101AA1|||||0|0|0|0|10000|1000|0|0|0|0|0|0|0|0|1440|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|0|100|0|0|0|0|0|01';
  assert.equal(D.validarTxt(conCeros).valido, true);
});

test('diot: catalogo bidimensional bloquea cruces invalidos (04|07, 05|08, 15|85)', () => {
  const base54 = (tt, op, rfc, ext) => {
    const c = new Array(54).fill('0');
    c[0] = tt; c[1] = op; c[2] = rfc;
    c[3] = ext ? ext[0] : ''; c[4] = ext ? ext[1] : ''; c[5] = ext ? ext[2] : ''; c[6] = ext ? ext[3] : '';
    c[53] = '01';
    return c.join('|');
  };

  assert.equal(D.validarTxt(base54('04', '08', 'AAA010101AA1')).valido, true);
  assert.equal(D.validarTxt(base54('05', '07', '', ['ID1', 'EXT', 'USA', ''])).valido, true);
  assert.equal(D.validarTxt(base54('15', '87', 'XAXX010101000')).valido, true);

  assert.equal(D.validarTxt(base54('04', '07', 'AAA010101AA1')).valido, false);
  assert.equal(D.validarTxt(base54('05', '08', '', ['ID1', 'EXT', 'USA', ''])).valido, false);
  assert.equal(D.validarTxt(base54('15', '85', 'XAXX010101000')).valido, false);
});

test('diot: reglas estrictas de extranjero (XEXX, pais 3 letras, ZZZ campo 7)', () => {
  const ext = (rfc, id, nom, pais, jur) => {
    const c = new Array(54).fill('0');
    c[0] = '05'; c[1] = '07'; c[2] = rfc; c[3] = id; c[4] = nom; c[5] = pais; c[6] = jur; c[53] = '01';
    return c.join('|');
  };
  // XEXX010101000 rechazado en campo 3
  assert.equal(D.validarTxt(ext('XEXX010101000', 'ID1', 'EXT', 'USA', '')).valido, false);
  // Pais de 2 letras rechazado
  assert.equal(D.validarTxt(ext('', 'ID1', 'EXT', 'US', '')).valido, false);
  // ZZZ sin campo 7 rechazado; ZZZ con campo 7 valido; USA con campo 7 rechazado
  assert.equal(D.validarTxt(ext('', 'ID1', 'EXT', 'ZZZ', '')).valido, false);
  assert.equal(D.validarTxt(ext('', 'ID1', 'EXT', 'ZZZ', 'OTRA JURISDICCION')).valido, true);
  assert.equal(D.validarTxt(ext('', 'ID1', 'EXT', 'USA', 'TEXAS')).valido, false);
});

test('diot: rechaza formato viejo (23 campos), decimales, devolucion mayor a valor y campo 54 invalido', () => {
  const viejo23 = new Array(23).fill('0').join('|');
  const rv = D.validarTxt(viejo23);
  assert.equal(rv.valido, false);
  assert.ok(rv.errores[0].mensaje.includes('23 campos') && rv.errores[0].mensaje.includes('54 campos'));

  const cDec = new Array(54).fill('0');
  cDec[0] = '04'; cDec[1] = '85'; cDec[2] = 'AAA010101AA1'; cDec[3] = ''; cDec[4] = ''; cDec[5] = ''; cDec[6] = '';
  cDec[11] = '1000.50'; cDec[53] = '01';
  assert.equal(D.validarTxt(cDec.join('|')).valido, false);

  const cDev = cDec.slice();
  cDev[11] = '500'; cDev[12] = '600'; // devolucion 16% > base 16%
  assert.equal(D.validarTxt(cDev.join('|')).valido, false);

  const cManif = cDec.slice();
  cManif[11] = '500'; cManif[53] = '03';
  assert.equal(D.validarTxt(cManif.join('|')).valido, false);

  // Falla cerrado al generar tabla con errores: txt === null
  const rMal = D.generarDesdeTabla('RFC,Base 16%,Devoluciones 16%\nAAA010101AA1,500,900');
  assert.equal(rMal.valido, false);
  assert.equal(rMal.txt, null);
});

test('diot: cruza proveedores contra listado 69-B y avisa duplicados', () => {
  const listado = { r: { AAA010101AA1: [['D', 'PROVEEDOR EFOS SA', '', '', '2025-05-01', '']] } };
  const tabla = [
    'RFC,Base 16%,IVA acreditable 16%',
    'AAA010101AA1,1000,160',
    'AAA010101AA1,2000,320',
  ].join('\n');
  const r = D.generarDesdeTabla(tabla, listado);
  assert.equal(r.valido, true);
  assert.equal(r.efos.length, 1);
  assert.equal(r.efos[0].rfc, 'AAA010101AA1');
  assert.equal(r.efos[0].situaciones[0], 'Definitivo');
  assert.ok(r.avisos.some(a => a.includes('repite')));
  const txt = D.resumenCopiar(r, 'generar');
  assert.ok(txt.includes('alerta 69-B en 1 RFC') && txt.includes('https://taxcerteza.mx/herramientas/carga-batch-diot/'));
});
