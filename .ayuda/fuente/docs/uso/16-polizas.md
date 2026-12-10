---
id: 16_polizas
title: Pólizas
sidebar_position: 16
description: "La pestaña Pólizas muestra los asientos de cargo y abono generados desde los CFDIs del periodo, con las mismas reglas que las pólizas para CONTPAQi."
---

# Pólizas

La pestaña Pólizas muestra los asientos de cargo y abono generados desde los CFDIs del periodo, con las mismas reglas que las pólizas para CONTPAQi. Es la vista previa contable antes de exportar.

## Paso a paso

1. Genera o refresca las pólizas con el primer botón. Cada renglón es un movimiento con su cuenta, cargo, abono y referencia (UUID del CFDI de origen). Con Nueva póliza (manual) agregas asientos sin CFDI (depreciaciones, ajustes); Saldos de apertura carga el arranque del ejercicio; Diario / Mayor abre el libro; Exportar CSV saca el periodo completo.

2. Las cuentas sugeridas salen del catálogo del cliente y de las reglas emisor a cuenta que tú fijas (doble clic en la columna Cuenta de la pestaña CFDIs). Importa el catálogo real desde el menú Más, opción Catálogo de cuentas, para que las pólizas usen las cuentas de tu CONTPAQi.

3. Exportar CONTPAQi TXT (menú Más) genera un archivo para Pólizas, Cargar Pólizas (F5) de CONTPAQi Contabilidad. Todavía no está probado en CONTPAQi 18.4.1: pruébalo primero en una empresa de prueba, nunca en la empresa del cliente. Antes de escribir, el programa rehúsa el archivo entero si una póliza no cuadra, si una cuenta no existe en el catálogo destino o es de mayor, si falta el mapeo de alguna cuenta o si un CFDI se repite, y dice cuál.

4. Prueba en CONTPAQi 18.4.1, paso 1: crea una empresa de prueba nueva y da de alta el catálogo, con cada cuenta de detalle bajo su cuenta de mayor. Saca de esa empresa su cuentas.txt y envíanoslo. En Tax Certeza importa ese catálogo (menú Más, Catálogo de cuentas) y completa el mapeo rol a cuenta.

5. Paso 2: elige el mes y usa Exportar CONTPAQi TXT con ese cuentas.txt. Anota cuántas pólizas dice que exportó. Un mes con más de 99 pólizas de un mismo tipo no se exporta todavía: el formato con fuente solo admite folios de dos dígitos.

6. Paso 3: en la empresa de prueba, sin pólizas en ese mes, abre Pólizas, Cargar Pólizas (F5), elige el TXT, deja Cargar con error desactivado y procesa.

7. Paso 3 bis: importa también, igual que el anterior, el archivo de prueba PRUEBA_FORMATO_folio9 que te enviamos, hecho con tu cuentas.txt. No sale del botón del programa: son tres pólizas de diario con folios 100, 101 y 102 para probar el formato del folio. Dinos si entra y con qué folios, o qué error da (captura).

8. Paso 4, qué revisar: que el número de pólizas cargadas sea el que dijo Tax Certeza; que ninguna póliza quede descuadrada; que las cuentas sean las del catálogo, sin ninguna sustituida; que los folios del 10 en adelante conserven su número completo (si el 10 queda como 1, por ejemplo, dinos qué folio quedó en cada uno: es una medición del formato); y que el CFDI quede asociado a su póliza.

9. Si algo falla, envía: captura del mensaje de CONTPAQi y de su Bitácora (líneas leídas y erróneas, con el número de línea), el TXT tal cual (sin abrirlo ni guardarlo con otro editor), el cuentas.txt usado, la versión de CONTPAQi y la versión de Tax Certeza.
