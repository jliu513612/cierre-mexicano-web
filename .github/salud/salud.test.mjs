import test from 'node:test';
import assert from 'node:assert/strict';
import { revisar } from './salud.mjs';

const AHORA = Date.parse('2026-12-22T00:00:00Z');
const cabeceras = { 'content-security-policy': 'x', 'strict-transport-security': 'x', 'x-content-type-options': 'nosniff' };
const json = (estado, cuerpo) => new Response(JSON.stringify(cuerpo), { status: estado });
const SANO = {
  '/version.json': () => json(200, { version: '1.0.55.2' }),
  '/': () => new Response('Tax Certeza 1.0.55.2', { headers: cabeceras }),
  '/descargar': () => new Response(null, { status: 302, headers: { location: 'https://github.com/x/y.exe' } }),
  'https://github.com/x/y.exe': () => new Response('M', { status: 206 }),
  '/cuenta/datos': () => json(401, { error: 'sin_sesion' }),
  '/.well-known/security.txt': () => new Response('Contact: mailto:a@b.mx\nExpires: 2027-12-15T00:00:00.000Z\n'),
};
const correr = (cambios = {}, vence = '2027-03-01') => {
  const rutas = { ...SANO, ...cambios };
  const traer = async u => { const r = rutas[u.replace('https://sitio', '')]; return r ? r() : new Response('Tax Certeza'); };
  return revisar('https://sitio', { traer, cert: async () => new Date(vence), ahora: AHORA, espera: 0 });
};

test('todo bien, con la cuenta abierta o todavia sin claves', async () => {
  assert.deepEqual(await correr(), []);
  assert.deepEqual(await correr({ '/cuenta/datos': () => json(503, { error: 'no_disponible' }) }), []);
});

const AVERIAS = {
  'pagina caida': [{ '/ayuda/': () => new Response('', { status: 500 }) }, /^\/ayuda\/: HTTP 500/],
  'pagina vacia': [{ '/blog/': () => new Response('') }, /^\/blog\//],
  'portada sin cabeceras de seguridad': [{ '/': () => new Response('Tax Certeza 1.0.55.2') }, /content-security-policy/],
  'portada con otra version': [{ '/': () => new Response('Tax Certeza 1.0.54', { headers: cabeceras }) }, /1\.0\.55\.2/],
  'version.json ilegible': [{ '/version.json': () => new Response('<html>') }, /version\.json/],
  'descarga que no redirige': [{ '/descargar': () => new Response('', { status: 500 }) }, /descargar: HTTP 500/],
  'descarga hacia otro sitio': [{ '/descargar': () => new Response(null, { status: 302, headers: { location: 'https://github.com.otro.mx/x' } }) }, /descargar/],
  'archivo borrado': [{ 'https://github.com/x/y.exe': () => new Response('', { status: 404 }) }, /HTTP 404/],
  'cuenta averiada': [{ '/cuenta/datos': () => json(502, { error: 'sin_servicio' }) }, /cuenta\/datos: HTTP 502/],
  'security.txt por caducar': [{ '/.well-known/security.txt': () => new Response('Expires: 2027-01-10T00:00:00.000Z') }, /30 dias/],
  'certificado por caducar': [{}, /certificado: caduca en 9 dias/, '2026-12-31'],
};
for (const [nombre, [cambio, dice, vence]] of Object.entries(AVERIAS)) {
  test('avisa: ' + nombre, async () => {
    const fallos = await correr(cambio, vence);
    assert.equal(fallos.length, 1, JSON.stringify(fallos));
    assert.match(fallos[0], dice);
  });
}

test('un tropiezo de red que se recupera no avisa', async () => {
  let n = 0;
  assert.deepEqual(await correr({ '/ayuda/': () => { if (++n < 3) throw new Error('red'); return new Response('Tax Certeza'); } }), []);
  assert.equal(n, 3);
});
