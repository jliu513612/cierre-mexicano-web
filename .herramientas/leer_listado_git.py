"""Materializa sólo el listado del commit fijado, usando la API Git de GitHub."""
import argparse
import base64
import binascii
import hashlib
import json
import re
import subprocess
from pathlib import Path

RUTA = ('herramientas', 'lista-69b', 'listado.json')
SHA = re.compile(r'[0-9a-f]{40}')
REPO = re.compile(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+')


def _sha(valor):
    if not isinstance(valor, str) or not SHA.fullmatch(valor):
        raise ValueError('SHA Git inválido')
    return valor


def leer_blob(get, commit_sha):
    commit_sha = _sha(commit_sha)
    commit = get(f'commits/{commit_sha}')
    if commit.get('sha') != commit_sha:
        raise ValueError('La API no devolvió el commit fijado')
    oid = _sha(commit['tree']['sha'])
    for indice, segmento in enumerate(RUTA):
        arbol = get(f'trees/{oid}')
        if arbol.get('sha') != oid or arbol.get('truncated') is not False:
            raise ValueError('Árbol Git incorrecto o incompleto')
        items = [e for e in arbol['tree'] if e.get('path') == segmento]
        if len(items) != 1:
            raise ValueError('Ruta del listado ausente o ambigua')
        item = items[0]
        final = indice == len(RUTA) - 1
        if (item.get('type'), item.get('mode')) != (
            ('blob', '100644') if final else ('tree', '040000')
        ):
            raise ValueError('La ruta no termina en un archivo regular del listado')
        oid = _sha(item.get('sha'))
    blob = get(f'blobs/{oid}')
    if blob.get('sha') != oid or blob.get('encoding') != 'base64':
        raise ValueError('Objeto Git incorrecto o no codificado en Base64')
    try:
        datos = base64.b64decode(blob['content'].replace('\n', '').replace('\r', ''), validate=True)
    except (KeyError, AttributeError, binascii.Error) as exc:
        raise ValueError('Base64 del objeto Git inválido') from exc
    if type(blob.get('size')) is not int or blob['size'] != len(datos):
        raise ValueError('Tamaño del objeto Git incorrecto')
    huella = hashlib.sha1(f'blob {len(datos)}\0'.encode('ascii') + datos).hexdigest()
    if huella != oid:
        raise ValueError('La huella Git de los bytes no coincide con el árbol fijado')
    return datos, huella


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('repo')
    parser.add_argument('head')
    parser.add_argument('salida', type=Path)
    args = parser.parse_args()
    if not REPO.fullmatch(args.repo):
        parser.error('Repositorio GitHub inválido')

    def get(objeto):
        return json.loads(subprocess.check_output(
            ['gh', 'api', '-H', 'Accept: application/vnd.github+json',
             f'repos/{args.repo}/git/{objeto}'],
        ))

    try:
        datos, oid = leer_blob(get, args.head)
    except (KeyError, TypeError, AttributeError, ValueError, subprocess.SubprocessError) as exc:
        parser.exit(1, f'No se pudo autenticar el listado Git ({type(exc).__name__}).\n')
    args.salida.write_bytes(datos)
    print(f'Listado Git autenticado: blob={oid} bytes={len(datos)} sha256={hashlib.sha256(datos).hexdigest()}')


if __name__ == '__main__':
    main()
