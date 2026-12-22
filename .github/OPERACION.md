# Operación de taxcerteza.mx

Cada merge a `main` se publica solo en Netlify (se sirve la raíz del repositorio; las carpetas que empiezan con punto no se publican).

## Si el sitio falla

1. Mira qué falla: el aviso «Sitio: ALERTA de la vigilancia» en Issues, o a mano: `node .github/salud/salud.mjs`.
2. **Volver a la versión anterior** (segundos): Netlify → Deploys → el último despliegue que iba bien → *Publish deploy*. Con eso Netlify deja de publicar los merges nuevos.
3. Corrige con un PR (o *Revert* del PR que lo causó).
4. **Vuelve a encender la publicación**: Netlify → Deploys → *Start auto publishing*. Si se olvida, `main` avanza y el sitio no.

| Falla | Mira |
|---|---|
| `/descargar` | la versión publicada en `taxcerteza-releases` y los registros de la función `descargar` |
| `/cuenta/` dice que aún no está disponible | falta alguna de las cuatro variables de «Mi cuenta» |
| `/cuenta/` dice que no pudo conectar | Supabase o el servicio de licencias |
| Tipo de cambio | el flujo `tipo-cambio` y la variable de Banxico |

## Variables (Netlify → Environment variables)

Los valores nunca se escriben en el repositorio.

| Variable | Para qué |
|---|---|
| `SUPABASE_URL`, `SUPABASE_LLAVE` | acceso a «Mi cuenta» |
| `LICENCIAS_URL`, `LICENCIAS_LLAVE` | consulta de compras y licencias |
| `BANXICO_TOKEN` | tipo de cambio |
| `GITHUB_DIST_TOKEN`, `DESCARGAS_SAL`, `DESCARGAS_CLAVE_INTERNA` | descargas y su conteo |

En GitHub, el secreto `TAXCERTEZA_BOT_TOKEN` lo usan los dos flujos de la lista 69-B (`lista-69b`, `auditoria-lista-69b`).

## Qué se revisa solo

| Cuándo | Flujo | Qué |
|---|---|---|
| Cada hora | `salud` | páginas, descarga, versión, «Mi cuenta», cabeceras, certificado; abre un aviso y lo cierra al recuperarse |
| Cada PR | `calidad` | todas las páginas en un teléfono: accesibilidad, que nada se salga, errores de script, imagen al compartir |
| Cada PR y cada semana | `codeql` | seguridad del código |
| Cada mes | Dependabot | versiones nuevas de las dependencias |

Una vez al año: renovar `Expires` en `.well-known/security.txt` (la vigilancia avisa 30 días antes).
