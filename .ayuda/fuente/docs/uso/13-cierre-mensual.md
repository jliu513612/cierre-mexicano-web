---
id: 13_cierre_mensual
title: Cierre mensual
sidebar_position: 13
description: "El cierre del mes calcula IVA e ISR provisional a partir de los XML en disco y audita el resultado: si encuentra un problema grave…"
---

# Cierre mensual

El cierre del mes calcula IVA e ISR provisional a partir de los XML en disco y audita el resultado: si encuentra un problema grave (por ejemplo un proveedor EFOS definitivo), lo detiene y te dice por qué. Cada cifra tiene su memoria de cálculo.

## Paso a paso

1. Con el cliente y el periodo elegidos arriba, haz clic en Cerrar formalmente. Las tarjetas muestran el resultado: IVA del mes, ISR provisional y total a pagar. La tabla anual de la izquierda resume los 12 meses; los botones Ver y Declaraciones dan acceso a DIOT, balanza, pólizas CONTPAQi y demás salidas.

2. En el menú Ver, la opción Ver detalles... abre la auditoría del cierre (ventana Hallazgos del auditor): cada hallazgo trae severidad (crítico, alto, medio), el monto involucrado y su porqué, ordenados por importancia. Un hallazgo crítico (proveedor en lista 69-B definitiva, comprobante alterado) marca el cierre como RECHAZADO hasta que lo corrijas.

3. Doble clic en un mes de la tabla anual abre la memoria de cálculo: IVA renglón por renglón e ISR con su coeficiente, cada cifra con su origen. Desde ahí puedes exportarla a Excel para el expediente del cliente.

4. Las filas marcadas con la lupa se pueden desglosar: doble clic abre la lista de facturas (UUID por UUID) que componen esa cifra, con el monto que aporta cada una y el cuadre al centavo contra el cierre. Con eso puedes sustentar cualquier cifra del mes documento por documento.

5. Al exportar la memoria a Excel se incluyen dos hojas de defensa: Fundamentos del cálculo (cada parámetro legal que el cálculo usó, con su valor, vigencia y norma) y Soporte del cálculo (el desglose por documento de cada cifra del periodo). Es el expediente que respalda el número ante una revisión.
