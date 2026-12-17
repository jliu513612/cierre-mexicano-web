"""Pruebas deterministas (sin red) para .herramientas/auditoria_lista69b.py.
Ejecutar: python -X utf8 .herramientas/pruebas/test_auditoria_lista69b.py"""
import copy
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import auditoria_lista69b as A  # noqa: E402
import lista69b as L  # noqa: E402

CAB = (
    'No,RFC,Nombre del Contribuyente,Situación del contribuyente,Número y fecha de oficio global de presunción SAT,'
    'Publicación página SAT presuntos,Número y fecha de oficio global de presunción DOF,Publicación DOF presuntos,'
    'Número y fecha de oficio global de contribuyentes que desvirtuaron SAT,Publicación página SAT desvirtuados,'
    'Número y fecha de oficio global de contribuyentes que desvirtuaron DOF,Publicación DOF desvirtuados,'
    'Número y fecha de oficio global de definitivos SAT,Publicación página SAT definitivos,'
    'Número y fecha de oficio global de definitivos DOF,Publicación DOF definitivos,'
    'Número y fecha de oficio global de sentencia favorable SAT,Publicación página SAT sentencia favorable,'
    'Número y fecha de oficio global de sentencia favorable DOF,Publicación DOF sentencia favorable'
)


def _csv(n=10050, fecha='30 de septiembre de 2026', extra_rfc=None):
    filas = [
        f'"Información actualizada al {fecha}; los listados a que se hace mención, son de carácter público",,,',
        'Listado completo de contribuyentes (Artículo 69-B del CFF),,,',
        CAB,
    ]
    for i in range(n):
        filas.append(f'{i + 1},AAA{100000 + i % 900000:06d}AB{i % 10},EMPRESA {i},Definitivo,,,,02/01/2026,,,,,,,,15/03/2026,,,,')
    if extra_rfc:
        filas.append(f'{n + 1},{extra_rfc},EMPRESA NUEVA,Presunto,,,,01/10/2026,,,,,,,,,,,,')
    return '\n'.join(filas).encode('latin-1')


SHA_HEAD = 'a' * 40
PR_NUM = 147

csv_base = _csv(n=10050, fecha='30 de septiembre de 2026')
base_json = L.construir(csv_base)

csv_nuevo = _csv(n=10050, fecha='31 de octubre de 2026', extra_rfc='BBB200101CD9')
pr_json = L.construir(csv_nuevo, previo=base_json)

# --- Auditor 1: SAT independiente ---
v1_ok = A.auditar_sat(base_json, pr_json, pr_num=PR_NUM, head_sha=SHA_HEAD, descargar_fn=lambda: csv_nuevo, pausa_s=0)
assert v1_ok['verdict'] == 'APPROVE', v1_ok

pr_alterado = copy.deepcopy(pr_json)
pr_alterado['r']['BBB200101CD9'][0][0] = 'D'
v1_bad = A.auditar_sat(base_json, pr_alterado, pr_num=PR_NUM, head_sha=SHA_HEAD, descargar_fn=lambda: csv_nuevo, pausa_s=0)
assert v1_bad['verdict'] == 'REJECT' and 'registros "r"' in v1_bad['motivo'], v1_bad

diag_ok = v1_ok['detalles']['diagnostico_r']
assert diag_ok['sha256_r_pr'] == diag_ok['sha256_r_sat']
assert diag_ok['grupos_distintos'] == 0
diag_bad = v1_bad['detalles']['diagnostico_r']
assert diag_bad['sha256_r_pr'] != diag_bad['sha256_r_sat']
assert diag_bad['grupos_distintos'] == 1
assert diag_bad['filas_distintas_alineadas'] == 1
assert diag_bad['campos_distintos_alineados']['situacion'] == 1
assert not any(x in json.dumps(diag_bad) for x in ('BBB200101CD9', 'EMPRESA NUEVA'))
assert A._diagnostico_registros({'inventado': [[]]}, None)['forma_pr']['filas_forma_invalida'] == 1

pr_fallo = copy.deepcopy(pr_json)
pr_fallo['estado'] = 'NO_SE_PUDO_ACTUALIZAR'
v1_fallo = A.auditar_sat(base_json, pr_fallo, pr_num=PR_NUM, head_sha=SHA_HEAD, descargar_fn=lambda: csv_nuevo, pausa_s=0)
assert v1_fallo['verdict'] == 'REJECT' and 'ACTUALIZADO' in v1_fallo['motivo'], v1_fallo

def _red_caida():
    raise RuntimeError('timeout SAT')

v1_net = A.auditar_sat(base_json, pr_json, pr_num=PR_NUM, head_sha=SHA_HEAD, descargar_fn=_red_caida, pausa_s=0)
assert v1_net['verdict'] == 'REJECT' and 'timeout SAT' in v1_net['motivo'], v1_net

# --- Auditor 2: Diff estructural y estadístico ---
v2_ok = A.auditar_diff(base_json, pr_json, pr_num=PR_NUM, head_sha=SHA_HEAD)
assert v2_ok['verdict'] == 'APPROVE' and v2_ok['stats']['rfc_agregados'] == 1, v2_ok

# Sin cambios -> REJECT
v2_noop = A.auditar_diff(base_json, copy.deepcopy(base_json), pr_num=PR_NUM, head_sha=SHA_HEAD)
assert v2_noop['verdict'] == 'REJECT' and 'sin cambio real' in v2_noop['motivo'], v2_noop

# Mojibake / \ufffd -> REJECT
pr_moji = copy.deepcopy(pr_json)
pr_moji['r']['BBB200101CD9'][0][1] = 'EMPRESA \ufffd ROTA'
v2_moji = A.auditar_diff(base_json, pr_moji, pr_num=PR_NUM, head_sha=SHA_HEAD)
assert v2_moji['verdict'] == 'REJECT' and 'mojibake' in v2_moji['motivo'], v2_moji

# Bajas masivas > 5 % -> REJECT
pr_drop = copy.deepcopy(pr_json)
for k in list(pr_drop['r'].keys())[:600]:
    del pr_drop['r'][k]
pr_drop['rfc_distintos'] = len(pr_drop['r'])
pr_drop['filas'] = sum(len(v) for v in pr_drop['r'].values())
v2_drop = A.auditar_diff(base_json, pr_drop, pr_num=PR_NUM, head_sha=SHA_HEAD)
assert v2_drop['verdict'] == 'REJECT' and 'bajas de RFC' in v2_drop['motivo'], v2_drop

# --- Auditor 3: Frontera, CI y Netlify Preview ---
pr_meta_ok = {
    'state': 'OPEN',
    'isDraft': False,
    'baseRefName': 'main',
    'headRefName': 'datos/lista-69b-20261126',
    'headRefOid': SHA_HEAD,
    'isCrossRepository': False,
}
checks_ok = [
    {'name': 'herramientas', 'status': 'COMPLETED', 'conclusion': 'SUCCESS'},
    {'name': 'ayuda', 'status': 'COMPLETED', 'conclusion': 'SUCCESS'},
    {'name': 'novedades', 'status': 'COMPLETED', 'conclusion': 'SUCCESS'},
    {'name': 'revision-blog', 'status': 'COMPLETED', 'conclusion': 'SUCCESS'},
    {'context': 'netlify/taxcerteza/deploy-preview', 'state': 'SUCCESS',
     'targetUrl': 'https://deploy-preview-147--taxcerteza.netlify.app'},
]


def _preview_ok(url):
    if url.endswith('/herramientas/lista-69b/'):
        return 200, b'<html><title>Lista 69-B SAT</title></html>'
    if url.endswith('/herramientas/lista-69b/listado.json'):
        return 200, json.dumps({'sha256': pr_json['sha256'], 'filas': pr_json['filas']}).encode('utf-8')
    return 404, b''


v3_ok = A.auditar_frontera(
    pr_meta=pr_meta_ok,
    files_changed=[A.ARCHIVO_PERMITIDO],
    checks_raw=checks_ok,
    pr_data=pr_json,
    pr_num=PR_NUM,
    head_sha=SHA_HEAD,
    http_get_fn=_preview_ok,
)
assert v3_ok['verdict'] == 'APPROVE', v3_ok

# Archivo extra fuera de frontera -> REJECT
v3_extra = A.auditar_frontera(
    pr_meta=pr_meta_ok,
    files_changed=[A.ARCHIVO_PERMITIDO, 'herramientas/lista-69b/lista69b.js'],
    checks_raw=checks_ok,
    pr_data=pr_json,
    pr_num=PR_NUM,
    head_sha=SHA_HEAD,
    http_get_fn=_preview_ok,
)
assert v3_extra['verdict'] == 'REJECT' and 'fuera de frontera' in v3_extra['motivo'], v3_extra

# Rama prueba/lista-69b-* -> REJECT
meta_prueba = dict(pr_meta_ok, headRefName='prueba/lista-69b-20261126-120000')
v3_prueba = A.auditar_frontera(
    pr_meta=meta_prueba,
    files_changed=[A.ARCHIVO_PERMITIDO],
    checks_raw=checks_ok,
    pr_data=pr_json,
    pr_num=PR_NUM,
    head_sha=SHA_HEAD,
    http_get_fn=_preview_ok,
)
assert v3_prueba['verdict'] == 'REJECT' and 'rama head fuera de politica' in v3_prueba['motivo'], v3_prueba

# Preview con sha256 desfasado -> REJECT
def _preview_viejo(url):
    if url.endswith('/herramientas/lista-69b/'):
        return 200, b'<html>69-B</html>'
    return 200, json.dumps({'sha256': '0' * 64, 'filas': pr_json['filas']}).encode('utf-8')

v3_prev = A.auditar_frontera(
    pr_meta=pr_meta_ok,
    files_changed=[A.ARCHIVO_PERMITIDO],
    checks_raw=checks_ok,
    pr_data=pr_json,
    pr_num=PR_NUM,
    head_sha=SHA_HEAD,
    http_get_fn=_preview_viejo,
)
assert v3_prev['verdict'] == 'REJECT' and 'Deploy Preview no coincide' in v3_prev['motivo'], v3_prev

# --- Quórum 3/3 fail-closed ---
q_ok = A.decidir_quorum([v1_ok, v2_ok, v3_ok], pr_num=PR_NUM, head_sha=SHA_HEAD)
assert q_ok['verdict'] == 'APPROVE' and q_ok['votes'] == '3/3', q_ok

# 2/3 (un rechazo) -> REJECT
q_split = A.decidir_quorum([v1_ok, v2_bad := v2_moji, v3_ok], pr_num=PR_NUM, head_sha=SHA_HEAD)
assert q_split['verdict'] == 'REJECT' and q_split['votes'] == '2/3', q_split

# Falta 1 recibo -> REJECT
q_missing = A.decidir_quorum([v1_ok, v2_ok], pr_num=PR_NUM, head_sha=SHA_HEAD)
assert q_missing['verdict'] == 'REJECT' and 'auditor3-frontera' in ' '.join(q_missing['errores']), q_missing

# head_sha distinto en un recibo -> REJECT
v3_stale = dict(v3_ok, head_sha='b' * 40)
q_stale = A.decidir_quorum([v1_ok, v2_ok, v3_stale], pr_num=PR_NUM, head_sha=SHA_HEAD)
assert q_stale['verdict'] == 'REJECT' and 'head_sha no coincide' in ' '.join(q_stale['errores']), q_stale

print('auditoria_lista69b.py: 15 comprobaciones, 0 fallos')
