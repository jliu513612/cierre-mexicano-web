---
id: 01_instalacion
title: Instalación
sidebar_position: 1
description: "Instalación: TAX CERTEZA se descarga desde taxcerteza.mx."
---

# Instalación

TAX CERTEZA se descarga desde taxcerteza.mx. Desde la versión 1.0.50 hay un instalador para instalaciones nuevas (por ejemplo, TaxCerteza_Setup_1.0.50.exe). El ZIP de siempre sigue sirviendo: se descomprime y se ejecuta. Requisitos: Windows 10 u 11 de 64 bits.

El instalador es por usuario y no pide permisos de administrador: instala en %LOCALAPPDATA%\Programs\TaxCerteza. Tus datos no viven ahí, sino en %APPDATA%\TaxCerteza o en la carpeta de trabajo que elijas en la aplicación; desinstalar no los borra.

El trabajo en varios equipos (multi-puesto) está en desarrollo: esta versión se usa en un solo equipo.

Si al abrir TAX CERTEZA aparece «DLL load failed while importing pyarmor_runtime: Una directiva de Control de aplicaciones bloqueó este archivo», u otro mensaje de «Control de aplicaciones bloqueó…», ese equipo tiene activado el Control inteligente de aplicaciones de Windows 11. No es el aviso de SmartScreen: aquí no hay opción para ejecutarlo de todos modos, y marcar Desbloquear en las Propiedades del ZIP no lo resuelve. Para confirmarlo, abre Seguridad de Windows → Control de aplicaciones y navegador y mira si en la sección «Control inteligente de aplicaciones» aparece «Activado». Te recomendamos instalar y usar TAX CERTEZA en otro equipo que no lo tenga activado. No lo desactives para abrir el programa: en algunas versiones de Windows 11, volver a activarlo obliga a reinstalar Windows.

## Paso a paso

1. Con el instalador: haz doble clic en el archivo TaxCerteza_Setup y sigue el asistente. Se instala sin permisos de administrador y sin preguntar carpeta. Al terminar queda Tax Certeza en el menú Inicio; el acceso directo en el escritorio es opcional.

2. Con el ZIP: antes de descomprimir, clic derecho sobre el ZIP, Propiedades, marca Desbloquear (si aparece) y Aceptar. Luego Extraer todo en una carpeta de tu equipo y doble clic en TaxCerteza.exe.

3. Al abrir la aplicación verás la ventana principal con la pestaña Tablero activa. Las pestañas de la barra superior siguen el orden de trabajo del mes: Tablero, CFDIs, Banco, Comercio Ext., Nómina, Registros, y después Cierre, SAT vs Libros, Pólizas, Cierre Anual, Flujo de caja y Centro de reportes.
