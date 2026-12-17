"""Pruebas sin red del materializador de objetos Git del auditor 69-B."""
import base64
import copy
import hashlib
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from leer_listado_git import leer_blob


class ListadoGitTest(unittest.TestCase):
    def setUp(self):
        self.commit = '1' * 40
        self.datos = '{"r":{"ejemplo":[]}}\n'.encode()
        self.oid = hashlib.sha1(f'blob {len(self.datos)}\0'.encode() + self.datos).hexdigest()
        trees = [str(i) * 40 for i in (2, 3, 4)]
        self.objetos = {f'commits/{self.commit}': {'sha': self.commit, 'tree': {'sha': trees[0]}}}
        for i, nombre in enumerate(('herramientas', 'lista-69b', 'listado.json')):
            final = i == 2
            self.objetos[f'trees/{trees[i]}'] = {
                'sha': trees[i], 'truncated': False, 'tree': [
                    {'path': nombre, 'type': 'blob' if final else 'tree',
                     'mode': '100644' if final else '040000',
                     'sha': self.oid if final else trees[i + 1]}]}
        self.blob = f'blobs/{self.oid}'
        self.objetos[self.blob] = {'sha': self.oid, 'encoding': 'base64',
                                 'size': len(self.datos),
                                 'content': base64.encodebytes(self.datos).decode()}

    def test_bytes_exactos(self):
        self.assertEqual(leer_blob(self.objetos.__getitem__, self.commit), (self.datos, self.oid))

    def test_rechaza_metadatos_y_bytes_incorrectos(self):
        inicial = copy.deepcopy(self.objetos)
        casos = [
            (f'commits/{self.commit}', 'sha', '0' * 40),
            ('trees/' + '2' * 40, 'truncated', True),
            ('trees/' + '3' * 40, 'tree', []),
            ('trees/' + '4' * 40, 'tree', [{'path': 'listado.json', 'mode': '120000',
                                             'type': 'blob', 'sha': self.oid}]),
            (self.blob, 'sha', '0' * 40),
            (self.blob, 'content', '!!!'),
            (self.blob, 'size', len(self.datos) + 1),
            (self.blob, 'content', base64.b64encode(b'x' * len(self.datos)).decode()),
        ]
        for ruta, campo, valor in casos:
            with self.subTest(ruta=ruta, campo=campo):
                objetos = copy.deepcopy(inicial)
                objetos[ruta][campo] = valor
                with self.assertRaises(ValueError):
                    leer_blob(objetos.__getitem__, self.commit)


if __name__ == '__main__':
    unittest.main()
