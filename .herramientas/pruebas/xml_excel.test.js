'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const X = require('../../herramientas/xml-a-excel/xml_excel.js');

const CFDI_EJEMPLO = `<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="A" Folio="102"
  Fecha="2026-11-15T10:30:00" FormaPago="03" SubTotal="1000.00" Descuento="50.00"
  Moneda="MXN" Total="1102.00" TipoDeComprobante="I" MetodoPago="PUE">
  <cfdi:Emisor Rfc="AAA010101AAA" Nombre="PROVEEDOR, S.A. DE C.V." RegimenFiscal="601"/>
  <cfdi:Receptor Rfc="BBB020202BBB" Nombre="CLIENTE &quot;NORTE&quot;" UsoCFDI="G03"/>
  <cfdi:Impuestos TotalImpuestosTrasladados="152.00" TotalImpuestosRetenidos="0.00">
    <cfdi:Traslados>
      <cfdi:Traslado Base="950.00" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="152.00"/>
    </cfdi:Traslados>
  </cfdi:Impuestos>
  <cfdi:Complemento>
    <tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"
      UUID="11111111-2222-3333-4444-555555555555" FechaTimbrado="2026-11-15T10:30:05"/>
  </cfdi:Complemento>
</cfdi:Comprobante>`;

test('xml-a-excel: extrae todos los campos clave de un CFDI 4.0', () => {
  const f = X.leerFila('factura1.xml', CFDI_EJEMPLO);
  assert.equal(f.estado, 'OK');
  assert.equal(f.version, '4.0');
  assert.equal(f.tipo, 'I');
  assert.equal(f.serie, 'A');
  assert.equal(f.folio, '102');
  assert.equal(f.uuid, '11111111-2222-3333-4444-555555555555');
  assert.equal(f.rfcEmisor, 'AAA010101AAA');
  assert.equal(f.nombreEmisor, 'PROVEEDOR, S.A. DE C.V.');
  assert.equal(f.regimenEmisor, '601');
  assert.equal(f.rfcReceptor, 'BBB020202BBB');
  assert.equal(f.nombreReceptor, 'CLIENTE "NORTE"');
  assert.equal(f.usoCfdi, 'G03');
  assert.equal(f.metodoPago, 'PUE');
  assert.equal(f.formaPago, '03');
  assert.equal(f.subtotal, '1000.00');
  assert.equal(f.descuento, '50.00');
  assert.equal(f.ivaTrasladado, '152.00');
  assert.equal(f.totalTrasladados, '152.00');
  assert.equal(f.total, '1102.00');
  assert.equal(f.observacion, '');
});

test('xml-a-excel: distingue XML que no es CFDI y XML mal formado', () => {
  const noCfdi = X.leerFila('otro.xml', '<Documento id="1"/>');
  assert.equal(noCfdi.estado, 'NO_ES_CFDI');
  const roto = X.leerFila('roto.xml', '<cfdi:Comprobante');
  assert.equal(roto.estado, 'ILEGIBLE');
  assert.ok(roto.observacion.length > 0);
});

test('xml-a-excel: genera CSV RFC 4180 escapando comas y comillas', () => {
  const f = X.leerFila('f1.xml', CFDI_EJEMPLO);
  const out = X.csv([f]);
  const lineas = out.split('\r\n');
  assert.equal(lineas.length, 3); // encabezado, fila, final vacio
  assert.ok(lineas[0].startsWith('Archivo,Estado,Versión,Tipo,Fecha,'));
  assert.ok(lineas[0].includes(',IVA trasladado,Total impuestos trasladados,ISR retenido,IVA retenido,IEPS retenido,Total impuestos retenidos,Total,Observación'));
  assert.ok(lineas[1].includes('"PROVEEDOR, S.A. DE C.V."'));
  assert.ok(lineas[1].includes('"CLIENTE ""NORTE"""'));
  assert.ok(lineas[1].includes(',1000.00,50.00,152.00,152.00,,,,0.00,1102.00,'));
});

test('xml-a-excel: desglosa retenciones de ISR (001), IVA (002) e IEPS (003)', () => {
  const xmlRet = `<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0"
  Fecha="2026-12-10T09:15:00" FormaPago="03" SubTotal="10000.00"
  Moneda="MXN" Total="9533.33" TipoDeComprobante="I" MetodoPago="PUE">
  <cfdi:Emisor Rfc="AAA010101AAA" Nombre="CONTADOR DEMO" RegimenFiscal="612"/>
  <cfdi:Receptor Rfc="BBB020202BBB" Nombre="EMPRESA DEMO SA" UsoCFDI="G03"/>
  <cfdi:Impuestos TotalImpuestosTrasladados="1600.00" TotalImpuestosRetenidos="2066.67">
    <cfdi:Retenciones>
      <cfdi:Retencion Impuesto="001" Importe="1000.00"/>
      <cfdi:Retencion Impuesto="002" Importe="1066.67"/>
      <cfdi:Retencion Impuesto="003" Importe="12.50"/>
      <cfdi:Retencion Impuesto="003" Importe="7.50"/>
    </cfdi:Retenciones>
    <cfdi:Traslados>
      <cfdi:Traslado Base="10000.00" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="1600.00"/>
    </cfdi:Traslados>
  </cfdi:Impuestos>
  <cfdi:Complemento>
    <tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"
      UUID="33333333-4444-5555-6666-777777777777" FechaTimbrado="2026-12-10T09:15:05"/>
  </cfdi:Complemento>
</cfdi:Comprobante>`;
  const f = X.leerFila('honorarios.xml', xmlRet);
  assert.equal(f.estado, 'OK');
  assert.equal(f.ivaTrasladado, '1600.00');
  assert.equal(f.isrRetenido, '1000.00');
  assert.equal(f.ivaRetenido, '1066.67');
  assert.equal(f.iepsRetenido, '20.00');
  assert.equal(f.totalRetenidos, '2066.67');

  const csvSel = X.csv([f], ['fecha', 'uuid', 'isrRetenido', 'ivaRetenido', 'total']).split('\r\n');
  assert.equal(csvSel[0], 'Fecha,UUID,ISR retenido,IVA retenido,Total');
  assert.equal(csvSel[1], '2026-12-10T09:15:00,33333333-4444-5555-6666-777777777777,1000.00,1066.67,9533.33');
});

test('xml-a-excel: perfiles predefinidos exportan las columnas exactas', () => {
  const f = X.leerFila('f1.xml', CFDI_EJEMPLO);
  const cCierre = X.csv([f], X.PRESETS.cierre).split('\r\n')[0].split(',');
  assert.equal(cCierre.length, 14);
  assert.ok(cCierre.includes('ISR retenido'));
  assert.ok(cCierre.includes('IVA retenido'));
  const cBasico = X.csv([f], X.PRESETS.basico).split('\r\n')[0].split(',');
  assert.equal(cBasico.length, 8);
  const cFull = X.csv([f]).split('\r\n')[0].split(',');
  assert.equal(cFull.length, 29);
});

test('xml-a-excel: encuentra TimbreFiscalDigital en un segundo nodo Complemento', () => {
  const xmlMultiComp = `<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0"
  Fecha="2026-10-15T12:00:00" SubTotal="0" Moneda="XXX" Total="0" TipoDeComprobante="P">
  <cfdi:Emisor Rfc="AAA010101AAA" Nombre="EMISOR" RegimenFiscal="601"/>
  <cfdi:Receptor Rfc="BBB020202BBB" Nombre="RECEPTOR" UsoCFDI="CP01"/>
  <cfdi:Complemento>
    <pago20:Pagos xmlns:pago20="http://www.sat.gob.mx/Pagos20" Version="2.0"/>
  </cfdi:Complemento>
  <cfdi:Complemento>
    <tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"
      UUID="22222222-3333-4444-5555-666666666666" FechaTimbrado="2026-10-15T12:01:00"/>
  </cfdi:Complemento>
</cfdi:Comprobante>`;
  const f = X.leerFila('rep.xml', xmlMultiComp);
  assert.equal(f.estado, 'OK');
  assert.equal(f.uuid, '22222222-3333-4444-5555-666666666666');
  assert.equal(f.fechaTimbrado, '2026-10-15T12:01:00');
  assert.equal(f.observacion, '');
});

test('xml-a-excel: neutraliza formulas de Excel en celdas de texto del CSV', () => {
  const xmlFormula = `<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="=1+1" Folio="+2+2"
  Fecha="2026-11-15T10:30:00" SubTotal="100.00" Moneda="MXN" Total="116.00" TipoDeComprobante="I">
  <cfdi:Emisor Rfc="AAA010101AAA" Nombre="=HYPERLINK(&quot;https://evil.example&quot;,&quot;Ver&quot;)" RegimenFiscal="601"/>
  <cfdi:Receptor Rfc="BBB020202BBB" Nombre="@SUM(1,2)" UsoCFDI="G03"/>
  <cfdi:Complemento>
    <tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"
      UUID="11111111-2222-3333-4444-555555555555" FechaTimbrado="2026-11-15T10:30:05"/>
  </cfdi:Complemento>
</cfdi:Comprobante>`;
  const f = X.leerFila("=cmd|' /C calc'!A0.xml", xmlFormula);
  const out = X.csv([f]).split('\r\n')[1];
  assert.ok(out.startsWith("'=cmd|' /C calc'!A0.xml,"));
  assert.ok(out.includes(",'=1+1,'+2+2,"));
  assert.ok(out.includes('"\'=HYPERLINK(""https://evil.example"",""Ver"")"'));
  assert.ok(out.includes('"\'@SUM(1,2)"'));
});
