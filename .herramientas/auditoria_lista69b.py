"""Auditoría independiente 3/3 (fail-closed) para PRs automáticos datos/lista-69b-*.

Tres auditores aislados (cada uno corre en su propio job de GitHub Actions) y un
agregador final que solo aprueba con 3/3 votos APPROVE atados al mismo PR y head_sha:

  1. auditor1-sat      Descarga el CSV oficial del SAT por HTTPS de forma independiente,
                       reconstruye listado.json y exige igualdad exacta con el PR.
  2. auditor2-diff     Compara main vs PR: esquema, estado ACTUALIZADO, sin regresión de
                       fecha, variación <= 10 %, bajas de RFC <= 5 %, sin mojibake ni
                       fechas/RFC corruptos.
  3. auditor3-frontera Verifica PR abierto en mismo repo, rama datos/lista-69b-YYYYMMDD
                       hacia main, único archivo modificado herramientas/lista-69b/listado.json,
                       checks de CI en verde sin fallos y Netlify Deploy Preview vivo
                       sirviendo exactamente el mismo sha256 y filas.
  4. decidir           Exige los 3 recibos distintos con el mismo (pr, head_sha) y
                       3/3 APPROVE; ante cualquier fallo, ausencia o discrepancia -> REJECT.
"""
import argparse
import datetime as dt
import hashlib
import json
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lista69b as L  # noqa: E402

ARCHIVO_PERMITIDO = 'herramientas/lista-69b/listado.json'
RE_RAMA = re.compile(r'^datos/lista-69b-\d{8}$')
RE_RFC = re.compile(r'^[A-ZÑ&0-9]{12,13}$')
RE_FECHA_ISO = re.compile(r'^\d{4}-\d{2}-\d{2}$')
COLUMNAS_ESPERADAS = [
    'situacion', 'nombre', 'dof_presunto', 'dof_desvirtuado',
    'dof_definitivo', 'dof_sentencia_favorable',
]
MAX_BAJAS_RFC_PCT = 0.05
CHECKS_REQUERIDOS = ('herramientas', 'ayuda', 'novedades', 'revision-blog')
CHECK_NETLIFY_PREVIEW = 'netlify/taxcerteza/deploy-preview'
AUDITORES_REQUERIDOS = ('auditor1-sat', 'auditor2-diff', 'auditor3-frontera')


def _ahora_utc():
    return dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def _leer_json(ruta):
    return json.loads(Path(ruta).read_text(encoding='utf-8'))


def _escribir_json(ruta, datos):
    p = Path(ruta)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')


def _descargar_sat_con_reintento(descargar_fn=None, intentos=3, pausa_s=5):
    fn = descargar_fn or L.descargar
    ultimo_error = None
    for i in range(max(1, intentos)):
        try:
            return fn()
        except Exception as exc:
            ultimo_error = exc
            if i + 1 < intentos and pausa_s > 0:
                time.sleep(pausa_s)
    raise RuntimeError(f'fallo descarga SAT tras {intentos} intento(s): {ultimo_error}')


def _diagnostico_registros(pr, sat):
    """Sólo huellas y conteos. Nunca incluye RFC, nombres ni valores de las filas."""
    def firma(mapa):
        canonico = json.dumps(mapa, ensure_ascii=True, sort_keys=True, separators=(',', ':'))
        return hashlib.sha256(canonico.encode('ascii')).hexdigest()

    def forma(mapa):
        validos = isinstance(mapa, dict)
        grupos = mapa.values() if validos else ()
        no_listas = filas = filas_invalidas = 0
        for grupo in grupos:
            if not isinstance(grupo, list):
                no_listas += 1
                continue
            filas += len(grupo)
            filas_invalidas += sum(not isinstance(f, list) or len(f) != len(COLUMNAS_ESPERADAS)
                                   for f in grupo)
        return {'es_objeto': validos, 'grupos': len(mapa) if validos else 0,
                'grupos_no_lista': no_listas, 'filas': filas, 'filas_forma_invalida': filas_invalidas}

    out = {'sha256_r_pr': firma(pr), 'sha256_r_sat': firma(sat),
           'forma_pr': forma(pr), 'forma_sat': forma(sat),
           'python': sys.version.split()[0], 'unicode': unicodedata.unidata_version}
    if not isinstance(pr, dict) or not isinstance(sat, dict):
        return out
    campos = dict.fromkeys(COLUMNAS_ESPERADAS, 0)
    out.update({'grupos_solo_pr': len(pr.keys() - sat.keys()),
                'grupos_solo_sat': len(sat.keys() - pr.keys()),
                'grupos_distintos': 0, 'grupos_distinta_longitud': 0,
                'filas_distintas_alineadas': 0, 'campos_distintos_alineados': campos})
    for clave in pr.keys() & sat.keys():
        izq, der = pr[clave], sat[clave]
        if izq == der:
            continue
        out['grupos_distintos'] += 1
        if not isinstance(izq, list) or not isinstance(der, list):
            continue
        out['grupos_distinta_longitud'] += len(izq) != len(der)
        for a, b in zip(izq, der):
            if a == b:
                continue
            out['filas_distintas_alineadas'] += 1
            if not isinstance(a, list) or not isinstance(b, list):
                continue
            for campo, x, y in zip(COLUMNAS_ESPERADAS, a, b):
                campos[campo] += x != y
    return out


def auditar_sat(base_data, pr_data, *, pr_num, head_sha, descargar_fn=None, pausa_s=5):
    """Auditor 1: re-descarga independiente del CSV oficial del SAT y cotejo exacto."""
    errores = []
    detalles = {}
    try:
        if not isinstance(pr_data, dict):
            errores.append('listado.json del PR no es un objeto JSON')
        elif pr_data.get('estado') != 'ACTUALIZADO':
            errores.append(f"estado del PR es {pr_data.get('estado')!r} (solo se auto-fusiona ACTUALIZADO)")
        elif pr_data.get('ultimo_fallo') is not None:
            errores.append(f"ultimo_fallo debe ser null, llego {pr_data.get('ultimo_fallo')!r}")

        if isinstance(pr_data, dict):
            if pr_data.get('fuente') != L.URL:
                errores.append(f"fuente inesperada: {pr_data.get('fuente')!r}")
            if pr_data.get('pagina_sat') != L.PAGINA_SAT:
                errores.append(f"pagina_sat inesperada: {pr_data.get('pagina_sat')!r}")

        contenido = _descargar_sat_con_reintento(descargar_fn=descargar_fn, pausa_s=pausa_s)
        sha_sat = hashlib.sha256(contenido).hexdigest()
        reconstruido = L.construir(contenido, previo=base_data)
        detalles = {
            'sha256_sat': sha_sat,
            'sha256_pr': pr_data.get('sha256') if isinstance(pr_data, dict) else None,
            'fecha_info_sat': reconstruido['fecha_info'],
            'fecha_info_pr': pr_data.get('fecha_info') if isinstance(pr_data, dict) else None,
            'filas_sat': reconstruido['filas'],
            'filas_pr': pr_data.get('filas') if isinstance(pr_data, dict) else None,
            'rfc_distintos_sat': reconstruido['rfc_distintos'],
            'rfc_distintos_pr': pr_data.get('rfc_distintos') if isinstance(pr_data, dict) else None,
        }
        if isinstance(pr_data, dict):
            for campo in ('sha256', 'fecha_info', 'filas', 'rfc_distintos', 'columnas'):
                if pr_data.get(campo) != reconstruido.get(campo):
                    errores.append(
                        f"campo {campo!r} difiere del SAT oficial: PR={pr_data.get(campo)!r} vs SAT={reconstruido.get(campo)!r}"
                    )
            detalles['diagnostico_r'] = _diagnostico_registros(pr_data.get('r'), reconstruido['r'])
            if pr_data.get('r') != reconstruido.get('r'):
                errores.append('el mapa de registros "r" del PR no coincide exactamente con el reconstruido desde el SAT')
    except Exception as exc:
        errores.append(f'{type(exc).__name__}: {exc}')

    verdict = 'APPROVE' if not errores else 'REJECT'
    motivo = (
        f"Coincidencia exacta con CSV oficial del SAT ({detalles.get('fecha_info_sat')}, "
        f"{detalles.get('filas_sat')} filas, sha256 {str(detalles.get('sha256_sat', ''))[:12]}…)"
        if verdict == 'APPROVE'
        else '; '.join(errores)
    )
    return {
        'auditor': 'auditor1-sat',
        'pr': int(pr_num),
        'head_sha': str(head_sha),
        'verdict': verdict,
        'motivo': motivo,
        'errores': errores,
        'detalles': detalles,
        'ts_utc': _ahora_utc(),
    }


def _contar_situaciones(registros):
    conteo = {'P': 0, 'D': 0, 'V': 0, 'S': 0}
    for filas in registros.values():
        for fila in filas:
            if isinstance(fila, list) and fila and fila[0] in conteo:
                conteo[fila[0]] += 1
    return conteo


def auditar_diff(base_data, pr_data, *, pr_num, head_sha):
    """Auditor 2: análisis estructural, estadístico y de integridad del diff main vs PR."""
    errores = []
    stats = {}
    try:
        if not isinstance(base_data, dict) or not isinstance(pr_data, dict):
            raise ValueError('base o PR listado.json no es un objeto JSON')

        if pr_data.get('estado') != 'ACTUALIZADO':
            errores.append(f"estado={pr_data.get('estado')!r} (se exige ACTUALIZADO)")
        if pr_data.get('ultimo_fallo') is not None:
            errores.append(f"ultimo_fallo no es null ({pr_data.get('ultimo_fallo')!r})")
        if pr_data.get('columnas') != COLUMNAS_ESPERADAS:
            errores.append(f"columnas inesperadas: {pr_data.get('columnas')!r}")

        fecha_pr = str(pr_data.get('fecha_info') or '')
        fecha_base = str(base_data.get('fecha_info') or '')
        if not RE_FECHA_ISO.fullmatch(fecha_pr):
            errores.append(f'fecha_info invalida: {fecha_pr!r}')
        elif fecha_base and RE_FECHA_ISO.fullmatch(fecha_base) and fecha_pr < fecha_base:
            errores.append(f'regresion de fecha_info: {fecha_pr} < {fecha_base}')

        sha_pr = str(pr_data.get('sha256') or '')
        sha_base = str(base_data.get('sha256') or '')
        if not re.fullmatch(r'[0-9a-f]{64}', sha_pr):
            errores.append(f'sha256 invalido: {sha_pr!r}')

        r_base = base_data.get('r')
        r_pr = pr_data.get('r')
        if not isinstance(r_base, dict) or not isinstance(r_pr, dict):
            raise ValueError('el campo "r" debe ser un diccionario')

        if sha_pr == sha_base and r_pr == r_base:
            errores.append('sin cambio real respecto a main (sha256 y registros identicos)')

        # Validar cada RFC y cada fila en el PR
        total_filas = 0
        rfc_malos = []
        filas_malas = []
        fechas_malas = []
        nombres_corruptos = []
        for rfc, filas in r_pr.items():
            if not isinstance(rfc, str) or not RE_RFC.fullmatch(rfc):
                rfc_malos.append(str(rfc))
            if not isinstance(filas, list) or not filas:
                filas_malas.append(f'{rfc}: lista vacia o no lista')
                continue
            for fila in filas:
                total_filas += 1
                if not isinstance(fila, list) or len(fila) != 6:
                    filas_malas.append(f'{rfc}: longitud != 6')
                    continue
                sit, nom = fila[0], fila[1]
                if sit not in ('P', 'D', 'V', 'S'):
                    filas_malas.append(f'{rfc}: situacion desconocida {sit!r}')
                if not isinstance(nom, str) or not nom.strip() or '\ufffd' in nom or any(ord(c) < 32 for c in nom):
                    nombres_corruptos.append(rfc)
                for f_dof in fila[2:]:
                    if f_dof != '' and (not isinstance(f_dof, str) or not RE_FECHA_ISO.fullmatch(f_dof)):
                        fechas_malas.append(f'{rfc}:{f_dof!r}')

        if rfc_malos:
            errores.append(f'{len(rfc_malos)} RFC(s) con formato invalido (ej. {rfc_malos[:3]})')
        if filas_malas:
            errores.append(f'{len(filas_malas)} fila(s) mal formadas (ej. {filas_malas[:3]})')
        if nombres_corruptos:
            errores.append(f'{len(nombres_corruptos)} nombre(s) vacios o con caracteres corruptos/mojibake (ej. {nombres_corruptos[:3]})')
        if fechas_malas:
            errores.append(f'{len(fechas_malas)} fecha(s) DOF invalidas (ej. {fechas_malas[:3]})')

        if pr_data.get('filas') != total_filas:
            errores.append(f"conteo filas inconsistente: metadato={pr_data.get('filas')} vs real={total_filas}")
        if pr_data.get('rfc_distintos') != len(r_pr):
            errores.append(f"conteo rfc_distintos inconsistente: metadato={pr_data.get('rfc_distintos')} vs real={len(r_pr)}")
        if total_filas < L.MIN_FILAS:
            errores.append(f'filas ({total_filas}) < minimo ({L.MIN_FILAS})')

        base_filas = int(base_data.get('filas') or 0)
        delta_filas = total_filas - base_filas
        delta_filas_pct = abs(delta_filas) / base_filas if base_filas > 0 else 0.0
        if base_filas > 0 and delta_filas_pct > L.MAX_VARIACION:
            errores.append(f'variacion de filas {delta_filas_pct:.2%} excede limite {L.MAX_VARIACION:.0%}')

        keys_base = set(r_base.keys())
        keys_pr = set(r_pr.keys())
        agregados = keys_pr - keys_base
        eliminados = keys_base - keys_pr
        comunes = keys_base & keys_pr
        modificados = {k for k in comunes if r_base[k] != r_pr[k]}
        bajas_pct = len(eliminados) / len(keys_base) if keys_base else 0.0
        if keys_base and bajas_pct > MAX_BAJAS_RFC_PCT:
            errores.append(
                f'bajas de RFC {len(eliminados)} ({bajas_pct:.2%}) exceden limite {MAX_BAJAS_RFC_PCT:.0%}'
            )

        stats = {
            'fecha_base': fecha_base,
            'fecha_pr': fecha_pr,
            'filas_base': base_filas,
            'filas_pr': total_filas,
            'delta_filas': delta_filas,
            'delta_filas_pct': round(delta_filas_pct, 6),
            'rfc_base': len(keys_base),
            'rfc_pr': len(keys_pr),
            'rfc_agregados': len(agregados),
            'rfc_eliminados': len(eliminados),
            'rfc_modificados': len(modificados),
            'bajas_rfc_pct': round(bajas_pct, 6),
            'situaciones_base': _contar_situaciones(r_base),
            'situaciones_pr': _contar_situaciones(r_pr),
        }
    except Exception as exc:
        errores.append(f'{type(exc).__name__}: {exc}')

    verdict = 'APPROVE' if not errores else 'REJECT'
    motivo = (
        f"Diff integro: {stats.get('fecha_base')} -> {stats.get('fecha_pr')}, "
        f"filas {stats.get('filas_base')} -> {stats.get('filas_pr')} ({stats.get('delta_filas'):+d}), "
        f"RFC +{stats.get('rfc_agregados')}/-{stats.get('rfc_eliminados')}/~{stats.get('rfc_modificados')}, "
        f"0 errores de esquema/encoding"
        if verdict == 'APPROVE'
        else '; '.join(errores)
    )
    return {
        'auditor': 'auditor2-diff',
        'pr': int(pr_num),
        'head_sha': str(head_sha),
        'verdict': verdict,
        'motivo': motivo,
        'errores': errores,
        'stats': stats,
        'ts_utc': _ahora_utc(),
    }


def _http_get(url, timeout=30):
    if not str(url).startswith('https://'):
        raise ValueError(f'URL no HTTPS: {url!r}')
    req = urllib.request.Request(url, headers={'User-Agent': 'taxcerteza-auditoria-69b/1.0'})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.status, resp.read()


def _resumir_checks(checks_raw):
    """Normaliza statusCheckRollup (CheckRun + StatusContext) -> {nombre: (estado, conclusion, url)}."""
    mapa = {}
    for c in checks_raw or []:
        if not isinstance(c, dict):
            continue
        nombre = c.get('name') or c.get('context') or ''
        if not nombre:
            continue
        if 'context' in c and 'state' in c:
            estado = 'COMPLETED' if c['state'] in ('SUCCESS', 'FAILURE', 'ERROR') else 'PENDING'
            conclusion = c['state']
            url = c.get('targetUrl') or ''
        else:
            estado = str(c.get('status') or '').upper()
            conclusion = str(c.get('conclusion') or '').upper()
            url = c.get('detailsUrl') or ''
        mapa[nombre] = {'status': estado, 'conclusion': conclusion, 'url': url}
    return mapa


def auditar_frontera(
    *,
    pr_meta,
    files_changed,
    checks_raw,
    pr_data,
    pr_num,
    head_sha,
    http_get_fn=None,
):
    """Auditor 3: alcance de archivos, rama, CI en verde y salud de Netlify Deploy Preview."""
    errores = []
    detalles = {}
    get_fn = http_get_fn or _http_get
    try:
        if not isinstance(pr_meta, dict):
            raise ValueError('metadatos del PR invalidos')

        state = str(pr_meta.get('state') or '').upper()
        if state != 'OPEN':
            errores.append(f'PR no esta OPEN (estado={state!r})')
        if pr_meta.get('isDraft'):
            errores.append('PR esta en borrador (draft)')

        base_ref = str(pr_meta.get('baseRefName') or '')
        head_ref = str(pr_meta.get('headRefName') or '')
        if base_ref != 'main':
            errores.append(f'rama base invalida: {base_ref!r} (se exige main)')
        if not RE_RAMA.fullmatch(head_ref):
            errores.append(f'rama head fuera de politica: {head_ref!r} (se exige datos/lista-69b-YYYYMMDD)')

        if pr_meta.get('isCrossRepository'):
            errores.append('PR proviene de un fork externo (rechazado)')

        pr_head_oid = str(pr_meta.get('headRefOid') or '')
        if pr_head_oid and pr_head_oid != str(head_sha):
            errores.append(f'head_sha movido en vuelo: esperado={head_sha} actual={pr_head_oid}')

        archivos = sorted(str(f) for f in (files_changed or []))
        if archivos != [ARCHIVO_PERMITIDO]:
            errores.append(f'archivos modificados fuera de frontera: {archivos!r} (solo se permite [{ARCHIVO_PERMITIDO!r}])')

        checks = _resumir_checks(checks_raw)
        detalles['checks'] = {k: f"{v['status']}/{v['conclusion']}" for k, v in sorted(checks.items())}
        for req in CHECKS_REQUERIDOS:
            info = checks.get(req)
            if not info:
                errores.append(f'falta check requerido: {req}')
            elif info['status'] != 'COMPLETED' or info['conclusion'] != 'SUCCESS':
                errores.append(f"check requerido {req} no esta en SUCCESS ({info['status']}/{info['conclusion']})")

        # Ningún check ajeno en fallo/error (excluyendo la propia auditoría en curso)
        for nombre, info in checks.items():
            if 'auditoria-lista-69b' in nombre or 'auditor-' in nombre or 'decidir-y-fusionar' in nombre:
                continue
            if info['conclusion'] in ('FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED'):
                errores.append(f"check {nombre} fallo ({info['conclusion']})")

        preview_info = checks.get(CHECK_NETLIFY_PREVIEW)
        preview_url = ''
        if not preview_info:
            errores.append(f'falta check {CHECK_NETLIFY_PREVIEW}')
        elif preview_info['status'] != 'COMPLETED' or preview_info['conclusion'] != 'SUCCESS':
            errores.append(f"Netlify Deploy Preview no esta en SUCCESS ({preview_info['status']}/{preview_info['conclusion']})")
        else:
            preview_url = str(preview_info.get('url') or '').rstrip('/')
            detalles['preview_url'] = preview_url
            if not preview_url.startswith('https://') or '.netlify.app' not in preview_url:
                errores.append(f'URL de Netlify Deploy Preview inesperada: {preview_url!r}')
            else:
                st_html, body_html = get_fn(f'{preview_url}/herramientas/lista-69b/')
                if st_html != 200 or b'69-B' not in body_html:
                    errores.append(f'pagina preview /herramientas/lista-69b/ invalida (HTTP {st_html})')
                st_json, body_json = get_fn(f'{preview_url}/{ARCHIVO_PERMITIDO}')
                if st_json != 200:
                    errores.append(f'preview listado.json devolvio HTTP {st_json}')
                else:
                    prev_json = json.loads(body_json.decode('utf-8'))
                    detalles['preview_sha256'] = prev_json.get('sha256')
                    detalles['preview_filas'] = prev_json.get('filas')
                    if isinstance(pr_data, dict):
                        if prev_json.get('sha256') != pr_data.get('sha256') or prev_json.get('filas') != pr_data.get('filas'):
                            errores.append(
                                'Netlify Deploy Preview no coincide con listado.json del PR '
                                f"(preview sha={prev_json.get('sha256')}, filas={prev_json.get('filas')})"
                            )
    except Exception as exc:
        errores.append(f'{type(exc).__name__}: {exc}')

    verdict = 'APPROVE' if not errores else 'REJECT'
    motivo = (
        f"Frontera estricta OK (1 archivo: {ARCHIVO_PERMITIDO}), CI en verde y Netlify Preview verificado ({detalles.get('preview_url')})"
        if verdict == 'APPROVE'
        else '; '.join(errores)
    )
    return {
        'auditor': 'auditor3-frontera',
        'pr': int(pr_num),
        'head_sha': str(head_sha),
        'verdict': verdict,
        'motivo': motivo,
        'errores': errores,
        'detalles': detalles,
        'ts_utc': _ahora_utc(),
    }


def decidir_quorum(recibos, *, pr_num, head_sha):
    """Fail-closed: requiere 3/3 auditores distintos, mismo (pr, head_sha) y APPROVE."""
    errores = []
    vistos = {}
    for rec in recibos or []:
        if not isinstance(rec, dict):
            errores.append('recibo no es un objeto JSON')
            continue
        aud = rec.get('auditor')
        if aud not in AUDITORES_REQUERIDOS:
            errores.append(f'auditor desconocido: {aud!r}')
            continue
        if aud in vistos:
            errores.append(f'recibo duplicado de {aud}')
            continue
        if int(rec.get('pr', -1)) != int(pr_num):
            errores.append(f"{aud}: PR no coincide ({rec.get('pr')} != {pr_num})")
        if str(rec.get('head_sha') or '') != str(head_sha):
            errores.append(f"{aud}: head_sha no coincide ({rec.get('head_sha')} != {head_sha})")
        vistos[aud] = rec

    for req in AUDITORES_REQUERIDOS:
        if req not in vistos:
            errores.append(f'falta recibo obligatorio de {req}')
        elif vistos[req].get('verdict') != 'APPROVE':
            errores.append(f"{req} voto {vistos[req].get('verdict')!r}: {vistos[req].get('motivo')}")

    aprobados = sum(
        1 for req in AUDITORES_REQUERIDOS
        if req in vistos
        and vistos[req].get('verdict') == 'APPROVE'
        and int(vistos[req].get('pr', -1)) == int(pr_num)
        and str(vistos[req].get('head_sha') or '') == str(head_sha)
    )
    verdict = 'APPROVE' if (not errores and aprobados == len(AUDITORES_REQUERIDOS)) else 'REJECT'

    filas_md = [
        f"## Auditoría automática 3/3 — Lista 69-B (PR #{pr_num})",
        "",
        f"- **Veredicto final:** **{verdict}** (`{aprobados}/3`)",
        f"- **Commit auditado (`head_sha`):** `{head_sha}`",
        "",
        "| Auditor independiente | Voto | Detalle |",
        "|---|---|---|",
    ]
    for req in AUDITORES_REQUERIDOS:
        rec = vistos.get(req)
        if rec:
            filas_md.append(f"| `{req}` | **{rec.get('verdict', 'MISSING')}** | {rec.get('motivo', '')} |")
        else:
            filas_md.append(f"| `{req}` | **MISSING** | No produjo recibo (fail-closed) |")
    if errores:
        filas_md += ["", "**Motivos de bloqueo:**"] + [f"- {e}" for e in errores]

    return {
        'pr': int(pr_num),
        'head_sha': str(head_sha),
        'verdict': verdict,
        'votes': f'{aprobados}/3',
        'errores': errores,
        'summary_markdown': '\n'.join(filas_md) + '\n',
        'ts_utc': _ahora_utc(),
    }


def main(argv=None):
    ap = argparse.ArgumentParser(description='Auditoria independiente 3/3 para PRs datos/lista-69b-*')
    sub = ap.add_subparsers(dest='cmd', required=True)

    p1 = sub.add_parser('auditor1-sat')
    p1.add_argument('--base-json', required=True)
    p1.add_argument('--pr-json', required=True)
    p1.add_argument('--pr', required=True, type=int)
    p1.add_argument('--head-sha', required=True)
    p1.add_argument('--out', required=True)

    p2 = sub.add_parser('auditor2-diff')
    p2.add_argument('--base-json', required=True)
    p2.add_argument('--pr-json', required=True)
    p2.add_argument('--pr', required=True, type=int)
    p2.add_argument('--head-sha', required=True)
    p2.add_argument('--out', required=True)

    p3 = sub.add_parser('auditor3-frontera')
    p3.add_argument('--pr-meta-json', required=True)
    p3.add_argument('--files-json', required=True)
    p3.add_argument('--checks-json', required=True)
    p3.add_argument('--pr-json', required=True)
    p3.add_argument('--pr', required=True, type=int)
    p3.add_argument('--head-sha', required=True)
    p3.add_argument('--out', required=True)

    pd = sub.add_parser('decidir')
    pd.add_argument('--recibos', nargs='*', default=[])
    pd.add_argument('--pr', required=True, type=int)
    pd.add_argument('--head-sha', required=True)
    pd.add_argument('--out', required=True)
    pd.add_argument('--md-out', default='')

    args = ap.parse_args(argv)
    if args.cmd == 'auditor1-sat':
        base_bytes = Path(args.base_json).read_bytes()
        pr_bytes = Path(args.pr_json).read_bytes()
        res = auditar_sat(
            json.loads(base_bytes.decode('utf-8')), json.loads(pr_bytes.decode('utf-8')),
            pr_num=args.pr, head_sha=args.head_sha,
        )
        res['detalles']['sha256_archivo_base'] = hashlib.sha256(base_bytes).hexdigest()
        res['detalles']['sha256_archivo_pr'] = hashlib.sha256(pr_bytes).hexdigest()
        diagnostico = res['detalles'].get('diagnostico_r')
        if diagnostico is not None:
            print('auditor1-sat diagnostico agregado: ' + json.dumps({
                **diagnostico,
                **{k: res['detalles'][k] for k in ('sha256_archivo_base', 'sha256_archivo_pr', 'sha256_sat')},
            }, sort_keys=True))
    elif args.cmd == 'auditor2-diff':
        res = auditar_diff(
            _leer_json(args.base_json), _leer_json(args.pr_json),
            pr_num=args.pr, head_sha=args.head_sha,
        )
    elif args.cmd == 'auditor3-frontera':
        res = auditar_frontera(
            pr_meta=_leer_json(args.pr_meta_json),
            files_changed=_leer_json(args.files_json),
            checks_raw=_leer_json(args.checks_json),
            pr_data=_leer_json(args.pr_json),
            pr_num=args.pr,
            head_sha=args.head_sha,
        )
    elif args.cmd == 'decidir':
        recibos = []
        for ruta in args.recibos:
            p = Path(ruta)
            if p.is_file():
                try:
                    recibos.append(_leer_json(p))
                except Exception:
                    recibos.append({'auditor': 'ilegible'})
        res = decidir_quorum(recibos, pr_num=args.pr, head_sha=args.head_sha)
        if args.md_out:
            Path(args.md_out).write_text(res['summary_markdown'], encoding='utf-8', newline='\n')
    else:
        return 2

    _escribir_json(args.out, res)
    print(f"{res.get('auditor', 'quorum')}: {res['verdict']} — {res.get('motivo') or res.get('votes')}")
    return 0 if res['verdict'] == 'APPROVE' else 1


if __name__ == '__main__':
    sys.exit(main())
