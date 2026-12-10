---
id: 05_carga_datos
title: Carga de datos
sidebar_position: 5
description: "Hay cuatro vías para alimentar la aplicación: descarga directa del SAT (recomendada), XML sueltos que ya tengas, el estado de cuenta bancario y la…"
---

# Carga de datos

Hay cuatro vías para alimentar la aplicación: descarga directa del SAT (recomendada), XML sueltos que ya tengas, el estado de cuenta bancario y la migración desde CONTPAQi. Los XML en disco son la fuente de verdad: todo cálculo sale de ellos. CONTPAQi es una marca de su titular, sin relación ni afiliación con Tax Certeza.

## Paso a paso

1. Descarga del SAT: ve a CFDIs → SAT ▾ → Actualizar rango Desde→Hasta (SAT, async). Comprueba primero el rango Desde/Hasta de la pestaña. Ahí configuras la e.firma del cliente (.cer, .key y contraseña, guardadas cifradas en tu equipo, nunca se transmiten a terceros) y lanzas la descarga masiva del periodo.

2. El SAT limita las nuevas solicitudes del mismo rango (error 5002 si se agota el cupo). Crear nuevas descargas puede gastar cupo: las inicias manualmente o autorizas la descarga automática opcional. Esto es distinto de la vigencia de CFDIs, la lista 69-B y la recogida de solicitudes ya enviadas: pueden funcionar automáticamente si sus ajustes están encendidos. Una solicitud pendiente ya fue enviada al SAT; no hay consulta periódica en esta pantalla. El tiempo de respuesta depende del SAT. La recogida se intenta al próximo arranque si está habilitada, o puedes usar CFDIs → SAT ▾ → Actualizar rango Desde→Hasta (SAT, async) con el mismo rango mientras la solicitud siga vigente; crear una nueva o volver a pedir una vencida puede gastar cupo. En Completitud, Importar Excel del portal (.xlsx/.xlsm, gratis) lee facturas emitidas/recibidas y notas de crédito; esa entrada no acepta Metadata ZIP/TXT ni HTML. La solicitud de listas al SAT que gasta cupo es otra acción. El inicio sugerido para la descarga automática es opcional: no es un requisito ni una certificación de completitud.

3. XML manual: si ya tienes los XML del cliente (se los pidió al SAT, se los mandó otro despacho), usa el botón Cargar XML/ZIP… de la pestaña CFDIs (ver su capítulo): acepta XML sueltos o un ZIP y acomoda cada comprobante en la carpeta del mes correcto, avisando de repetidos o ilegibles. También puedes copiarlos a mano a %APPDATA%\TaxCerteza\data\RFC-DEL-CLIENTE\AAAA-MM\ (una carpeta por mes); la línea de salud de datos del Tablero te dice cuántos XML tiene cada cliente en disco.

4. Migración desde CONTPAQi: para arrancar con los papeles de trabajo poblados, importa el export de CONTPAQi del cliente (balanzas mensuales + catálogo de cuentas). Selecciona la carpeta del export; la aplicación muestra primero el plan de lo que va a importar y solo aplica lo que confirmes.

5. Balanzas incompletas: una balanza con movimientos de un solo lado (la columna de cargos o la de abonos viene vacía) o que no cuadra entre cargos y abonos se rechaza completa para ese mes, con el motivo a la vista: pide al cliente la balanza completa y correcta. El mes rechazado se ve en el plan pero no se puede marcar para importar: no entra nada parcial ni descuadrado.

6. Estado de cuenta bancario: se sube en la pestaña Banco (ver su capítulo). Ahí mismo se concilia contra los CFDIs del mes.
