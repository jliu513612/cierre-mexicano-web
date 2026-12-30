/* Llamada a la accion de las herramientas de taxcerteza.mx: un bloque corto que aparece DESPUES del resultado (al final
   de la tarjeta del resultado, debajo de la opinion), nunca antes ni encima. Conecta lo que la persona acaba de hacer
   con lo que el programa hace en el cierre mensual, y lleva al video y a la descarga por las rutas que cuentan el clic
   (/descargar/ir/<destino>).
   VARA de cada frase: solo lo que el programa YA hace en 1.0.56, segun funciones.json del blog y las funciones vigentes
   del programa. Nada en desarrollo presentado como hecho; sin precio ni factura.
   Una herramienta sin frase honesta NO lleva bloque (no esta en TEXTOS).
   Pruebas: .herramientas/pruebas/cta.test.js y .herramientas/prueba_navegador.mjs. */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.TCCta = fabrica();
})(this, function () {
  'use strict';

  // herramienta -> [lo que acaba de hacer, lo que hace el programa]  (fuente: la entrada de funciones.json entre corchetes)
  var TEXTOS = {
    'validar-rfc': ['Aquí revisaste un RFC.',
      'El programa toma los RFC de los CFDI que descargas del SAT y revisa a los proveedores de cada cliente contra la lista 69-B.'],   // [descarga-sat, efos]
    'valor-uma': ['Aquí convertiste veces UMA a pesos.',
      'El programa trae la UMA, el salario mínimo, las tarifas y el subsidio con su fuente en el DOF y su vigencia.'],   // [parametros]
    'complemento-de-pago': ['Aquí revisaste un complemento de pago.',
      'El programa cruza tus facturas PPD, sus REP y tus cobros en el estado de cuenta PDF para marcar qué falta antes del cierre.'],   // [pagado-rep, salud-sin-rep, banco]
    'verificar-factura': ['Aquí revisaste estas facturas una por una.',
      'El programa consulta en el SAT la vigencia de las facturas de cada cliente y la muestra junto a cada una.'],   // [vigencia]
    'lista-69b': ['Aquí consultaste la lista 69-B.',
      'El programa revisa cada mes todos los RFC de tus CFDI contra la lista 69-B y excluye a los definitivos del cálculo de IVA e ISR.'],   // [efos, cierre-mensual]
    'factura-con-retenciones': ['Aquí calculaste las retenciones de una factura.',
      'El programa lleva las retenciones de IVA e ISR del mes de cada cliente al prellenado de su declaración mensual.'],   // [prellenado]
    'calendario-dia-17': ['Aquí viste hasta cuándo puedes declarar.',
      'El programa deja calculados el IVA y el ISR provisional del mes de cada cliente, con su memoria de cálculo en Excel.'],   // [cierre-mensual]
    'iva-del-mes': ['Aquí estimaste el IVA de un mes.',
      'El programa concilia facturas y REP contra tu estado de cuenta PDF, calcula IVA e ISR y exporta la memoria y pólizas en Excel.'],   // [cierre-mensual, iva-flujo, banco, polizas-excel]
    'tipo-de-cambio': ['Aquí consultaste el tipo de cambio de una fecha.',
      'El programa coteja en el cierre el tipo de cambio de las facturas en dólares de cada cliente contra el FIX del DOF.'],   // [tc-facturas-dolares] solo dolares
    'diagnostico-del-mes': ['Aquí revisaste un mes con tus XML.',
      'El programa baja los CFDI del SAT, concilia tu banco en PDF, coteja el prellenado contra tus libros y arma la DIOT.'],   // [descarga-sat, banco, sat-vs-libros, diot]
    'xml-a-excel': ['Aquí pasaste tus XML a una tabla de Excel.',
      'El programa baja tus CFDI del SAT, concilia estados de cuenta PDF, calcula IVA e ISR y exporta pólizas en Excel por UUID.'],   // [descarga-sat, banco, cierre-mensual, polizas-excel]
    'aguinaldo': ['Aquí calculaste el aguinaldo y su parte exenta.',
      'El programa incluye la UMA, el salario mínimo, las tarifas y el subsidio con su fuente en el DOF y su vigencia.'],   // [parametros]
    'carga-batch-diot': ['Aquí preparaste o revisaste una carga batch DIOT.',
      'El programa baja tus CFDI del SAT, arma la DIOT de 54 campos por proveedor y la cuadra con tu cierre de IVA y tu banco.'],   // [descarga-sat, diot, banco]
    'calculadora-resico': ['Aquí calculaste el ISR de RESICO persona física.',
      'El programa baja los CFDI cobrados del SAT, concilia cobros en PDF, aplica la tabla vigente y exporta la memoria de cálculo.'],   // [descarga-sat, banco, cierre-mensual]
    'actualizacion-y-recargos': ['Aquí calculaste actualización y recargos de un pago extemporáneo.',
      'El programa trae la serie del INPC con fechas del DOF y calcula actualización y recargos desde Declaraciones.'],   // [recargos]
  };

  // Condiciones de la prueba integrada de 1.0.48, MEDIDAS en el programa (license_gate.PRUEBA_DIAS = 30; entra sola al
  // primer arranque sin licencia, sin servidor ni datos personales; al terminar, los datos siguen en el equipo). Solo
  // lo que es verdad, nada que la prueba no sea (lo vigila normas.test.js). Va al sitio vivo el dia del lanzamiento de
  // 1.0.49, la primera version publicada con la prueba: antes seria falso, 1.0.47 no tiene prueba.
  var CONDICIONES_PRUEBA = 'Pruébalo 30 días gratis, sin registro. Tus datos se quedan en tu equipo.';
  var ENLACE_MOVIL_WA = 'https://wa.me/?text=Tax%20Certeza%20para%20Windows%20(30%20d%C3%ADas%20gratis)%3A%20https%3A%2F%2Ftaxcerteza.mx%2F%23descargar';
  var EJEMPLO_MEMORIA = '/assets/ejemplos/memoria-calculo-ejemplo.xlsx';

  function el(etiqueta, clase, t) {
    var n = document.createElement(etiqueta);
    if (clase) n.className = clase;
    if (t !== undefined) n.textContent = t;
    return n;
  }

  /* Pone el bloque al final de `caja` (la tarjeta del resultado). Si ya habia uno, lo reemplaza. Devuelve el bloque o
     null si la herramienta no tiene frase. `detalle` es un resumen local opcional (nunca sale del navegador). */
  function mostrar(caja, herramienta, detalle) {
    if (!caja || !Object.prototype.hasOwnProperty.call(TEXTOS, herramienta)) return null;
    var viejo = caja.querySelector('.cta');
    if (viejo) viejo.parentNode.removeChild(viejo);
    var t = TEXTOS[herramienta], b = el('div', 'cta');
    if (typeof detalle === 'string' && detalle.trim()) b.appendChild(el('p', 'cta-contexto', detalle.trim()));
    b.appendChild(el('p', 'cta-texto', t[0] + ' ' + t[1]));
    var acciones = el('p', 'cta-acciones');
    var waMovil = el('a', 'btn btn-primary cta-wa-movil', 'Enviarme el enlace por WhatsApp para mi PC');
    waMovil.href = ENLACE_MOVIL_WA;
    waMovil.target = '_blank';
    waMovil.rel = 'noopener';
    var video = el('a', 'cta-video', 'Ver el video de 3 minutos');
    video.href = '/descargar/ir/video';
    video.rel = 'nofollow';
    var boton = el('a', 'btn btn-primary cta-boton', 'Descargar y probar');
    boton.href = '/descargar/ir/descargar';
    boton.rel = 'nofollow';
    acciones.appendChild(waMovil);
    acciones.appendChild(boton);
    acciones.appendChild(video);
    b.appendChild(acciones);
    if (CONDICIONES_PRUEBA) b.appendChild(el('p', 'cta-condiciones', CONDICIONES_PRUEBA));
    var nota = el('p', 'cta-nota');
    nota.appendChild(el('span', 'cta-nota-pc', 'Para Windows 10 y 11. Empieza con tus XML locales, sin configurar tu e.firma primero.'));
    var notaMovil = el('span', 'cta-nota-movil', 'Tax Certeza se instala en Windows 10 y 11. Envíate el enlace para abrirlo desde tu PC.');
    nota.appendChild(notaMovil);
    b.appendChild(nota);
    var enlaces = el('p', 'cta-enlaces');
    var e1 = el('a', '', 'Sin dejar tu sistema contable');
    e1.href = '/blog/cierre-fiscal-mensual-sin-dejar-tu-sistema-contable/';
    var e2 = el('a', '', 'Cómo se guardan tus datos y tu e.firma');
    e2.href = '/blog/datos-fiscales-en-tu-computadora/';
    var e3 = el('a', '', 'Ejemplo de memoria de cálculo en Excel');
    e3.href = EJEMPLO_MEMORIA;
    e3.setAttribute('download', 'memoria-calculo-ejemplo-taxcerteza.xlsx');
    enlaces.appendChild(e1);
    enlaces.appendChild(document.createTextNode(' · '));
    enlaces.appendChild(e2);
    enlaces.appendChild(document.createTextNode(' · '));
    enlaces.appendChild(e3);
    b.appendChild(enlaces);
    caja.appendChild(b);
    return b;
  }

  return { TEXTOS: TEXTOS, CONDICIONES_PRUEBA: CONDICIONES_PRUEBA, ENLACE_MOVIL_WA: ENLACE_MOVIL_WA, EJEMPLO_MEMORIA: EJEMPLO_MEMORIA, mostrar: mostrar };
});
