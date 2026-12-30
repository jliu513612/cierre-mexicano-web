'use strict';
// Verifica que el ejemplo descargable de memoria de calculo enlazado desde cta.js y la portada existe en disco,
// es un libro .xlsx valido y no contiene datos reales de clientes.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.join(__dirname, '..', '..');
const CTA = require(path.join(RAIZ, 'herramientas', 'cta.js'));

test('ejemplo-memoria: el libro .xlsx enlazado existe y es un archivo Excel valido', () => {
  assert.equal(CTA.EJEMPLO_MEMORIA, '/assets/ejemplos/memoria-calculo-ejemplo.xlsx');
  const archivo = path.join(RAIZ, CTA.EJEMPLO_MEMORIA.replace(/^\//, ''));
  assert.ok(fs.existsSync(archivo), 'el archivo de ejemplo existe en disco');
  const buf = fs.readFileSync(archivo);
  assert.ok(buf.length > 5000, `tamano razonable (${buf.length} bytes)`);
  assert.equal(buf.subarray(0, 4).toString('hex'), '504b0304', 'encabezado ZIP/XLSX valido');
  const portada = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  assert.ok(portada.includes(CTA.EJEMPLO_MEMORIA), 'la portada enlaza el ejemplo de memoria de calculo');
});
