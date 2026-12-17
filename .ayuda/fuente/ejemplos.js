// Casos ilustrativos para la web. Los títulos, parámetros, avisos y fundamentos
// siguen viniendo de los documentos sellados que genera el producto.
const ejemplos = {
  'iva-031': {
    antesDe: 'Si lo facturado en el mes no alcanza',
    detalle: '¿Qué ocurre si el anticipo es de otro mes?',
    introduccion: 'Una nota de crédito con relación 07 puede documentar la aplicación de un anticipo. Para evitar duplicar el IVA, revisa la relación entre los tres CFDI y confirma cuándo se hicieron los pagos.',
    otroPeriodo: 'Si el anticipo se pagó en otro mes, revisa ambos periodos, los CFDI y la evidencia de pago antes de decidir cómo reflejarlo en la DIOT. El ejemplo de arriba no determina el tratamiento entre periodos.',
    resultado: 'Compara los importes y los CFDI del proveedor con tu conciliación. Si la aplicación no se refleja como esperabas, revisa la cadena de los tres XML antes de exportar.',
    descripcion: 'Tipo de relación 07 en una nota de crédito. Sigue tres CFDI del mismo proveedor y comprueba cómo se aplica el anticipo en la DIOT y cuándo queda en revisión.',
    contenido: `## Ejemplo de una nota de crédito con tipo de relación 07

En el [procedimiento A del Apéndice 6 de la guía del SAT](https://finanzas.tamaulipas.gob.mx/uploads/banner_pdf/Anexo_20_Guia_de_llenado_CFDI%204.0.pdf#page=70), el CFDI de egreso (E), con relación **07** y forma de pago **30**, apunta al CFDI de ingreso (I) por el valor total de la operación. La factura por el valor total, a su vez, apunta con relación **07** al CFDI de ingreso del anticipo.

Supón que los tres CFDI son del mismo proveedor, la tasa es del 16 % y tanto el anticipo como el saldo se pagaron en el mismo mes. La factura final incluye la operación completa. Los signos negativos muestran el efecto en la conciliación; no son importes negativos que se capturen en el XML.

| Movimiento | Base | IVA |
| --- | ---: | ---: |
| Factura del anticipo | $1,000 | $160 |
| Factura final | $5,000 | $800 |
| Aplicación del anticipo (07) | −$1,000 | −$160 |
| **Total del proveedor** | **$5,000** | **$800** |

En esta conciliación, el IVA de la operación suma **$800** ($160 + $800 − $160). El resultado ilustra cómo evitar el doble conteo; no garantiza que la vista previa procese automáticamente esta cadena.

### ¿Por qué queda en revisión?

Si Tax Certeza para Windows deja la nota en revisión manual o no muestra el importe esperado, abre los tres XML y comprueba ambos enlaces por UUID, el proveedor, el estado y los pagos. No cambies los UUID para forzar el cálculo.

Si el anticipo corresponde a otro periodo, revisa ambos meses antes de comparar los importes. La [guía de la DIOT](../uso/14-diot-vista-previa-y-ajustes.md) explica dónde consultar los comprobantes de cada renglón. La calculadora web de IVA del mes no procesa notas de crédito ni CFDI con comprobantes relacionados.`,
  },
  'iva-028': {
    descripcion: 'Revisa una nota de crédito emitida a un cliente, distingue el descuento de la aplicación de un anticipo y ubica el IVA pendiente en el cierre mensual.',
    contenido: `## Ejemplo de un descuento al cliente

Emites una factura a crédito (PPD) por $10,000 más $1,600 de IVA. Antes de recibir el pago, emites una nota por $1,000 más $160 de IVA. Si el cierre todavía no registró IVA cobrado por esa factura, restar $160 en ese momento reduciría el impuesto sin un cobro previo.

En la memoria del cierre busca **IVA causado** y revisa el UUID de la factura, el cobro y la aplicación del descuento. Si la nota figura como **NC sin aplicar**, el programa muestra el importe por separado.

Para una [aplicación de anticipo con relación 07](./iva-031.md), el programa verifica el original. Si falta, consta su cancelación o no corresponde a un anticipo del mismo cliente, la nota queda en revisión. Haz esta comprobación en la versión de Windows. La calculadora web de IVA del mes no procesa notas de crédito.`,
  },
  'iva-029': {
    descripcion: 'Cómo revisar el IVA de una nota de crédito recibida. Localiza la factura y el pago del proveedor y comprueba si quedó IVA pendiente de aplicar.',
    contenido: `## Ejemplo de una nota recibida del proveedor

Recibes una factura por $5,000 más $800 de IVA y una nota por $500 más $80 de IVA. Si la nota aparece como **NC sin aplicar**, el programa deja esos $80 en revisión. La sola recepción del XML no reduce automáticamente el IVA acreditable a $720.

1. Busca la factura original por su UUID y confirma que el proveedor coincide.
2. Revisa en qué mes se pagó y si el IVA de esa factura entró en el cierre.
3. Comprueba cómo se aplicó la nota antes de ajustar el importe.

Si es un anticipo, consulta el [ejemplo de relación 07 por proveedor](./iva-031.md). El programa verifica que la factura relacionada corresponda al anticipo y no conste como cancelada. Usa la memoria del cierre en Windows para revisar el resultado. La calculadora web de IVA del mes no procesa notas de crédito.`,
  },
  'iva-044': {
    antesDe: 'El tipo de tercero de cada proveedor',
    detalle: 'Cómo clasifica el programa y cuándo se detiene la carga',
    descripcion: 'Compara las claves 04, 05 y 15 en la DIOT. Revisa cómo identifica Tax Certeza al proveedor por su RFC y qué comprobar si faltan datos antes de generar el TXT.',
    contenido: `## Ejemplos de tipo de tercero en la DIOT

En la vista previa, localiza la columna **Tipo** y contrasta la clave con la documentación del proveedor. Estas son las clasificaciones iniciales del programa.

| Dato de entrada | Clave | Qué revisar |
| --- | --- | --- |
| RFC mexicano con estructura válida, distinto de los genéricos | **04** Nacional | Que sea el RFC del proveedor. |
| XEXX010101000 | **05** Extranjero | Identificación fiscal, nombre y país. |
| XAXX010101000 | **15** Global | Que la operación corresponda al renglón global. |
| RFC vacío o con formato no reconocido | **05** por defecto | Recupera el dato original y comprueba el país antes de continuar. |

**Un RFC incompleto no demuestra que el proveedor sea extranjero.** Por ejemplo, si al copiar un RFC nacional se perdió un carácter, revisa el XML y corrige la captura antes de completar los campos de extranjero.

El tipo de tercero identifica al proveedor. El tipo de operación describe la transacción. Comprueba ambos datos en la [vista previa de la DIOT](../uso/14-diot-vista-previa-y-ajustes.md).`,
  },
  'isr-066': {
    descripcion: 'Calcula el factor de actualización de la depreciación fiscal con dos INPC. Compara 12 y 9 meses de uso y revisa el resultado en el papel de trabajo.',
    contenido: `## Ejemplo con 12 meses de uso

Una máquina se adquirió en diciembre del año anterior y se usó de enero a diciembre. Para ilustrar el cálculo usamos índices ficticios y una depreciación histórica de $12,000.

| Dato | Valor del ejemplo |
| --- | ---: |
| INPC de diciembre, mes de adquisición | 125.000 |
| INPC de junio, fin de la primera mitad del uso | 130.000 |
| Factor de actualización | 130.000 ÷ 125.000 = **1.0400** |
| Depreciación actualizada | $12,000 × 1.0400 = **$12,480** |

### ¿Qué cambia si hay nueve meses de uso?

Si la misma máquina se empezó a usar el 1 de abril, de abril a diciembre hay nueve meses. El mes central es agosto. El programa toma **julio**, el mes anterior al central, para el numerador. El denominador sigue siendo el INPC de diciembre, cuando se adquirió la máquina.

Comprueba los índices reales en el [INPC del INEGI](https://www.inegi.org.mx/temas/inpc/) y compáralos con las dos columnas de INPC del papel de trabajo antes de revisar el factor.`,
  },
  'nom-049': {
    descripcion: 'Ejemplo de exención por separación con 90 UMA por año. Compara seis y siete meses adicionales de servicio y revisa el importe exento y el gravado del finiquito.',
    contenido: `## Ejemplo de 90 UMA por año de servicio

Supón una nómina de marzo de 2026, una [UMA diaria de $117.31](https://taxcerteza.mx/herramientas/valor-uma/) y $40,000 de pagos por separación. En este ejemplo, 90 × $117.31 da **$10,557.90 por año**.

| Antigüedad | Años para el tope | Exento | Gravado |
| --- | ---: | ---: | ---: |
| 2 años y 6 meses exactos | 2 | $21,115.80 | $18,884.20 |
| 2 años y 7 meses | 3 | $31,673.70 | $8,326.30 |

La diferencia se debe a que la fracción debe **superar** seis meses de calendario. El tope se aplica al conjunto de pagos por separación y el exento nunca excede el importe de ese conjunto. La parte gravada es la base que queda después de la exención, no el ISR a pagar.

Para conciliar el ejemplo, suma los importes exentos de indemnización, 20 días por año y prima de antigüedad. Calcula por separado las demás partidas del finiquito.`,
  },
  'ope-002': {
    antesDe: 'El IVA pagado en el pedimento',
    detalle: 'Condiciones que comprueba el programa',
    descripcion: '¿Por qué aparece pendiente el IVA de un pedimento de importación? Revisa RFC, fecha, certificación bancaria y el importe que llega al cierre mensual.',
    contenido: `## Ejemplo de un pedimento con IVA pendiente

Un pedimento definitivo de importación muestra $16,000 de IVA. El RFC coincide, pero el PDF cargado es un borrador. Aunque el importe sea legible, el programa no suma esos $16,000 al IVA acreditable del cierre a partir del borrador.

1. Abre **Comercio Ext.** y coloca el cursor sobre **Contribución acreditable** para leer el motivo.
2. Compara el RFC y la fecha de pago con el pedimento definitivo. Comprueba que se vea la certificación bancaria y, si hay prevalidación, identifica el IVA de esa cuota por separado.
3. Revisa el desglose y compara el importe aceptado con el renglón de pedimentos del cierre del mes de pago.

Si falta la certificación en la lectura, verifica el documento original antes de concluir que falta el pago. Para una importación temporal, revisa también la forma de pago del IVA.`,
  },
  'iva-041': {
    descripcion: 'Compara la retención de ISR del 10% y del 1.25% con honorarios de $10,000. Revisa el régimen 626 del emisor y la diferencia que señala el programa.',
    contenido: `## Ejemplo de honorarios con y sin RESICO

Una persona física factura servicios profesionales a una persona moral por $10,000 más $1,600 de IVA. En este ejemplo la base para comparar la retención de ISR es **$10,000**, antes del IVA.

| Régimen del emisor | Operación | ISR esperado |
| --- | ---: | ---: |
| Servicios profesionales en régimen general | $10,000 × 10% | **$1,000** |
| RESICO de persona física (626) | $10,000 × 1.25% | **$125** |

Si el XML muestra $125 retenidos y el aviso espera $1,000, revisa el régimen fiscal del **emisor**. Si ese dato falta, Tax Certeza usa el 10% como supuesto y la diferencia de $875 requiere revisión.

Puedes comparar ambos casos en la [calculadora de factura con retenciones](https://taxcerteza.mx/herramientas/factura-con-retenciones/). Selecciona honorarios y cambia el régimen sin modificar la base.`,
  },
};

function caso(filePath) {
  const id = /[/\\]docs[/\\]calculos[/\\]([a-z]+-\d+)\.md$/.exec(filePath)?.[1];
  return ejemplos[id];
}

// Ajuste editorial del sitio, sin modificar los Markdown generados y sellados.
const correcciones69b = require('./correcciones-69b.json');

function correcciones(filePath) {
  return correcciones69b[/(isr-070|iva-020)\.md$/.exec(filePath)?.[1]] || [];
}

function preprocessor({filePath, fileContent}) {
  for (const [anterior, vigente] of correcciones(filePath)) {
    if (!fileContent.includes(anterior)) throw new Error(`Revisar la corrección 69-B en ${filePath}`);
    fileContent = fileContent.replace(anterior, vigente);
  }
  const ejemplo = caso(filePath);
  if (!ejemplo) return fileContent;
  const inicio = fileContent.search(/^## (Parámetros que usa|Dónde se ve en el programa)\r?$/m);
  if (inicio < 0) throw new Error(`Revisar la ubicación del ejemplo en ${filePath}`);
  // La explicación del registro daba por suficiente nombrar un UUID.
  // Acotar solo esa redacción hasta que se regenere el registro de fórmulas.
  const entrada = fileContent.slice(0, inicio)
    .replace('que nombra su comprobante original sí resta',
      'que el programa vincula con una factura de anticipo válida de la misma contraparte resta')
    .replace('Un egreso 07 que no relaciona ningún folio fiscal se trata como una nota de crédito común.',
      'Si el egreso 07 no identifica el folio original, pasa a revisión manual.');
  if (ejemplo.antesDe) {
    const corte = entrada.indexOf(ejemplo.antesDe, entrada.indexOf('\n# '));
    if (corte < 0) throw new Error(`Revisar el texto de ${filePath} antes de insertar el ejemplo`);
    if (!ejemplo.introduccion) {
      return [
        entrada.slice(0, corte).trimEnd(), ejemplo.contenido, '## ' + ejemplo.detalle,
        entrada.slice(corte).trimEnd(), fileContent.slice(inicio),
      ].join('\n\n');
    }
    const seccion = fileContent.slice(inicio);
    const resultadoOriginal = 'El anticipo aplicado no sale como devolución: se ve en que el renglón del proveedor no suma dos veces anticipo y factura.';
    const inicioResumen = entrada.lastIndexOf('\n\n', corte);
    if (inicioResumen < 0 || !seccion.includes(resultadoOriginal)) {
      throw new Error(`Revisar el alcance de la explicación en ${filePath}`);
    }
    return [
      entrada.slice(0, inicioResumen).trimEnd(), ejemplo.introduccion, ejemplo.contenido,
      '## ' + ejemplo.detalle, ejemplo.otroPeriodo, seccion.replace(resultadoOriginal, ejemplo.resultado),
    ].join('\n\n');
  }
  return entrada + ejemplo.contenido + '\n\n' + fileContent.slice(inicio);
}

async function parseFrontMatter(params) {
  const resultado = await params.defaultParseFrontMatter(params);
  const descripcion69b = correcciones(params.filePath).find(([anterior]) => anterior.startsWith('description: '));
  if (descripcion69b) resultado.frontMatter.description = JSON.parse(descripcion69b[1].slice('description: '.length));
  const ejemplo = caso(params.filePath);
  if (ejemplo) resultado.frontMatter.description = ejemplo.descripcion;
  return resultado;
}

module.exports = {preprocessor, parseFrontMatter};
