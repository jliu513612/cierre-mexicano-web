import React from 'react';
import Footer from '@theme-original/DocItem/Footer';
import {useDoc} from '@docusaurus/plugin-content-docs/client';

const HERRAMIENTAS = {
  diot: {
    nombre: 'Generador y validador DIOT 2026',
    ruta: '/herramientas/carga-batch-diot/',
  },
  iva: {
    nombre: 'Calculadora de IVA del mes',
    ruta: '/herramientas/iva-del-mes/',
  },
  rep: {
    nombre: 'Fecha límite de complemento de pago (REP)',
    ruta: '/herramientas/complemento-de-pago/',
  },
  retenciones: {
    nombre: 'Calculadora de factura con retenciones',
    ruta: '/herramientas/factura-con-retenciones/',
  },
  aguinaldo: {
    nombre: 'Calculadora de aguinaldo e ISR',
    ruta: '/herramientas/aguinaldo/',
  },
  uma: {
    nombre: 'Valor de la UMA',
    ruta: '/herramientas/valor-uma/',
  },
  dia17: {
    nombre: 'Calendario del día 17',
    ruta: '/herramientas/calendario-dia-17/',
  },
  efos: {
    nombre: 'Consulta de lista 69-B (EFOS)',
    ruta: '/herramientas/lista-69b/',
  },
  tc: {
    nombre: 'Tipo de cambio DOF',
    ruta: '/herramientas/tipo-de-cambio/',
  },
  rfc: {
    nombre: 'Validador de RFC',
    ruta: '/herramientas/validar-rfc/',
  },
  xmlExcel: {
    nombre: 'Convertir XML a Excel',
    ruta: '/herramientas/xml-a-excel/',
  },
  resico: {
    nombre: 'Calculadora RESICO 2026 y 2027',
    ruta: '/herramientas/calculadora-resico/',
  },
  recargos: {
    nombre: 'Actualización y recargos 2026',
    ruta: '/herramientas/actualizacion-y-recargos/',
  },
  diagnostico: {
    nombre: 'Diagnóstico del mes con tus XML',
    ruta: '/herramientas/diagnostico-del-mes/',
  },
  indice: {
    nombre: 'Herramientas gratis en navegador',
    ruta: '/herramientas/',
  },
};

function elegirHerramienta(id, titulo) {
  // Estos documentos requieren comprobantes que la calculadora web no procesa.
  if (id === 'calculos/iva-028' || id === 'calculos/iva-029') {
    return {nombre: 'Revisar el cierre mensual en Windows', ruta: '/ayuda/uso/13_cierre_mensual/'};
  }
  if (id === 'calculos/iva-031') {
    return {nombre: 'Revisar la DIOT en Windows', ruta: '/ayuda/uso/14_diot/'};
  }
  if (id === 'calculos/ope-002') {
    return {nombre: 'Revisar pedimentos en Windows', ruta: '/ayuda/uso/10_comercio_ext/'};
  }
  if (id === 'calculos/isr-066') {
    return {nombre: 'Consultar la guía del cierre anual', ruta: '/ayuda/uso/17_cierre_anual/'};
  }
  if (id === 'calculos/iva-041') return HERRAMIENTAS.retenciones;
  const texto = `${id} ${titulo}`.toLowerCase();
  if (/\bdiot\b/.test(texto)) return HERRAMIENTAS.diot;
  if (/69-?b|\befos\b|lista negra/.test(texto)) return HERRAMIENTAS.efos;
  if (/tipo de cambio|moneda extranjera|d[oó]lar/.test(texto)) return HERRAMIENTAS.tc;
  if (/complemento de pago|\brep\b/.test(texto)) return HERRAMIENTAS.rep;
  if (/aguinaldo/.test(texto)) return HERRAMIENTAS.aguinaldo;
  if (/resico/.test(texto) && /f[ií]sica|1\.25/.test(texto) && !/plataforma/.test(texto)) {
    return HERRAMIENTAS.resico;
  }
  if (/declaraci[oó]n complementaria|pago extempor[aá]neo|actualizaci[oó]n y recargos/.test(texto)) {
    return HERRAMIENTAS.recargos;
  }
  if (/\buma\b/.test(texto)) return HERRAMIENTAS.uma;
  if (/d[ií]a 17|fecha l[ií]mite|vencimiento|plazo/.test(texto)) return HERRAMIENTAS.dia17;
  if (/\brfc\b/.test(texto) && !id.startsWith('calculos/isr-') && !id.startsWith('calculos/iva-')) {
    return HERRAMIENTAS.rfc;
  }
  if (id.startsWith('calculos/iva-')) return HERRAMIENTAS.iva;
  if (id.startsWith('calculos/isr-')) {
    if (/retenci[oó]n/.test(texto)) return HERRAMIENTAS.retenciones;
    return HERRAMIENTAS.diagnostico;
  }
  if (id.startsWith('calculos/nom-')) return HERRAMIENTAS.diagnostico;
  if (id.startsWith('calculos/dec-')) return HERRAMIENTAS.dia17;
  if (id.startsWith('calculos/ope-')) {
    if (/xml|cfdi|descarga masiva|excel/.test(texto)) return HERRAMIENTAS.xmlExcel;
    return HERRAMIENTAS.diagnostico;
  }
  if (id.startsWith('calculos/flu-')) return HERRAMIENTAS.diagnostico;
  return HERRAMIENTAS.indice;
}

function origenCorto(id) {
  const limpio = String(id || 'ayuda')
    .replace(/^calculos\//, '')
    .replace(/^uso\//, '')
    .replace(/^leyes\//, 'ley-')
    .replace(/[^a-z0-9-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  return `ayuda-${limpio || 'doc'}`;
}

export default function FooterWrapper(props) {
  const {metadata} = useDoc();
  const id = metadata?.id || '';
  const titulo = metadata?.title || '';
  const esCalculo = id.startsWith('calculos/') && id !== 'calculos/index';
  const herr = elegirHerramienta(id, titulo);
  const origen = origenCorto(id);

  return (
    <>
      <aside className="tc-ayuda-cta" aria-label="Probar Tax Certeza y herramientas gratis">
        <p className="tc-ayuda-cta__titulo">
          {esCalculo
            ? '¿Prefieres no hacer este cálculo a mano cada mes?'
            : 'Aplica estas reglas con tus propios XML en tu computadora'}
        </p>
        <p className="tc-ayuda-cta__texto">
          Tax Certeza lee los XML del SAT, concilia banco y genera tus papeles de trabajo e importación a CONTPAQi en
          Windows, sin subir tus archivos ni tu e.firma a la nube. Prueba de 30 días sin registro.
        </p>
        <div className="tc-ayuda-cta__acciones">
          <a
            className="tc-ayuda-cta__btn tc-ayuda-cta__btn--primario"
            href={`/descargar/ir/descargar?from=${origen}`}
          >
            Descargar 30 días gratis
          </a>
          <a
            className="tc-ayuda-cta__btn tc-ayuda-cta__btn--secundario"
            href={herr.ruta}
          >
            {herr.ruta.startsWith('/ayuda/') || herr.ruta === '/herramientas/' ? herr.nombre : `Usar gratis: ${herr.nombre}`}
          </a>
        </div>
        <div className="tc-ayuda-cta__enlaces">
          <a href={`/descargar/ir/video?from=${origen}`}>Ver video de 3 min</a>
          <span aria-hidden="true">·</span>
          <a href="/blog/cierre-fiscal-mensual-sin-dejar-tu-sistema-contable/">
            Sin dejar CONTPAQi ni tu sistema contable
          </a>
          <span aria-hidden="true">·</span>
          <a href="/blog/datos-fiscales-en-tu-computadora/">
            Cómo se guardan tus datos y tu e.firma
          </a>
        </div>
      </aside>
      <Footer {...props} />
    </>
  );
}
