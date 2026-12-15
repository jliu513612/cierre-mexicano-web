'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {preprocessor, parseFrontMatter} = require('../fuente/ejemplos');
const raiz = join(__dirname, '../..');
const destinos = {
  'iva-028': '/ayuda/uso/13_cierre_mensual/',
  'iva-029': '/ayuda/uso/13_cierre_mensual/',
  'iva-031': '/ayuda/uso/14_diot/',
  'iva-044': '/herramientas/carga-batch-diot/',
  'iva-041': '/herramientas/factura-con-retenciones/',
  'nom-049': '/herramientas/valor-uma/',
  'ope-002': '/ayuda/uso/10_comercio_ext/',
  'isr-066': '/ayuda/uso/17_cierre_anual/',
};

for (const [id, destino] of Object.entries(destinos)) {
  test(`${id}: ejemplo, descripción y siguiente paso en el HTML sin ejecutar JavaScript`, async () => {
    const filePath = join(raiz, '.ayuda/fuente/docs/calculos', id + '.md');
    const fileContent = readFileSync(filePath, 'utf8');
    const texto = preprocessor({filePath, fileContent});
    const encabezado = texto.match(/^## (Ejemplos? .+)$/m)[1];
    const {frontMatter} = await parseFrontMatter({
      filePath, fileContent, defaultParseFrontMatter: () => ({frontMatter: {}}),
    });
    const html = readFileSync(join(raiz, 'ayuda/calculos', id, 'index.html'), 'utf8');
    assert.ok(html.includes('>' + encabezado + '<'), encabezado);
    assert.ok(html.includes(`name="description" content="${frontMatter.description}"`));
    assert.ok(html.includes(`tc-ayuda-cta__btn--secundario" href="${destino}"`), destino);
    if (fileContent.includes(':::info En mejora')) assert.match(html, /En mejora/i);
    if (['iva-028', 'iva-029', 'iva-031'].includes(id)) {
      assert.doesNotMatch(html, /href="\/herramientas\/iva-del-mes\//);
      assert.match(html, /revisión manual/i);
    }
  });
}

test('iva-031: cadena del SAT, alcance del ejemplo y revisión antes de exportar', () => {
  const html = readFileSync(join(raiz, 'ayuda/calculos/iva-031/index.html'), 'utf8');
  assert.match(html, /forma de pago <strong>30<\/strong>, apunta al CFDI de ingreso \(I\) por el valor total/);
  assert.match(html, /a su vez, apunta con relación <strong>07<\/strong> al CFDI de ingreso del anticipo/);
  assert.match(html, /tanto el anticipo como el saldo se pagaron en el mismo mes/);
  assert.match(html, /no garantiza que la vista previa procese automáticamente esta cadena/);
  assert.match(html, /No cambies los UUID para forzar el cálculo/);
  assert.doesNotMatch(html, /busca el UUID relacionado en el XML del egreso y localiza la factura del anticipo/);
  assert.doesNotMatch(html, /lo que sobra se reporta como devolución/);
  assert.match(html, /rel="canonical" href="https:\/\/taxcerteza\.mx\/ayuda\/calculos\/iva-031\/"/);
});
