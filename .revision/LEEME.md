# Revision automatica y estandar de fuentes legales

Cada pull request pasa por `ci.py` (workflow `revision-blog`). El script y la base de hechos se toman de `main`, no del PR.

Cambiar algo de esta carpeta o de `.github/` es cambiar el estandar: lo decide la duena del sitio.

## Regla fija de fuentes legales (aplica a blog, herramientas gratuitas y colaboraciones externas)

1. **Fuente primaria oficial obligatoria**: todo hecho fiscal o tecnico debe respaldarse en un documento oficial vigente (`diputados.gob.mx`, `dof.gob.mx`, `sat.gob.mx`, `gob.mx`, `banxico.org.mx`, `inegi.org.mx`), nunca en blogs de terceros, comentarios internos de codigo ni fixtures de prueba.
2. **Prohibido citar normas derogadas o iniciativas superadas**: cada entrada en `hechos.json` exige `estatus_norma` en `{"vigente", "vigente_proximo"}` y `fecha_verificacion` al dia (limite `vigencia_verificacion_dias` en `reglas.json`). Una norma marcada como `derogado`, `abrogado`, `superado` o `iniciativa_en_tramite` falla el CI automaticamente.
3. **Verificacion de ejemplos y sin rutas locales**: antes de publicar, todo ejemplo numerico, fecha/dia de la semana y combinacion de catalogos debe cotejarse contra la regla del texto y contra la fuente oficial; el HTML publicado no puede contener comentarios con rutas locales (`E:/tmp/...`, `C:/Users/...`).

`ci.py` revisa solo lo que ESTE PR cambio: una pagina cuyo contenido es el del merge-base no se revisa aunque difiera de la punta de main (una rama vieja trae el texto y el dictamen viejos y el merge no los publica). Si el merge-base no se puede calcular, lo avisa y revisa todo lo que difiere de main. Prueba: `python -X utf8 .revision/pruebas/test_ci.py`, que el workflow corre antes de la revision.
