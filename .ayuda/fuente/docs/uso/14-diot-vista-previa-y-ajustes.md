---
id: 14_diot
title: DIOT (vista previa y ajustes)
sidebar_position: 14
description: "DIOT (vista previa y ajustes): La DIOT informa al SAT tus operaciones con proveedores."
---

# DIOT (vista previa y ajustes)

La DIOT informa al SAT tus operaciones con proveedores. La aplicación la genera desde los CFDIs recibidos en el formato oficial vigente desde agosto de 2025 (54 campos, importes en pesos enteros) y te deja revisarla y ajustarla antes de exportar. El cálculo nunca se modifica: tus ajustes son una capa aparte que registra quién, cuándo y con qué razón.

## Paso a paso

1. En la pestaña Cierre, abre el menú Declaraciones y elige DIOT. La vista previa muestra un renglón por proveedor con sus operaciones, bases e IVA por tasa (16%, 8%, 0%, exento, retenido, importación).

2. Importaciones: los pedimentos cuyo IVA sí se acreditó agregan renglones por proveedor extranjero (tipo 05), con su tax ID, la base (valor en aduana) y el IVA de importación al 16% en la columna IVA imp. El tax ID se captura en el diálogo de pedimentos de Comercio Exterior; si falta, la aplicación te avisa que el SAT rechazará ese renglón; no lo rellena por su cuenta. El IVA de importación al 8% no tiene campo propio en el layout 2025: se avisa, no se reporta en automático.

3. Doble clic en un renglón muestra su desglose: de qué facturas (UUID por UUID) sale cada cifra de ese proveedor, con la suma cuadrada al centavo contra la vista previa.

4. Con Agregar renglón, Editar renglón y Quitar renglón ajustas la vista previa (por ejemplo, quitar un renglón que no corresponde). El formulario trae los 54 campos del layout oficial; todo ajuste pide una razón y queda registrado con usuario y fecha, y Deshacer ajuste lo revierte.

5. Exportar (.txt + hoja) genera el archivo oficial listo para cargarse al SAT y una hoja de trabajo para tu expediente.
