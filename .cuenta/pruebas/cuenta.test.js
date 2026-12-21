'use strict';
// /cuenta/*, con la biblioteca REAL de Supabase y la red simulada: lo que se prueba es lo nuestro (quien ve que, que
// llaves salen y que pasa cuando algo falla), no la biblioteca. Necesita `npm ci`.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const RAIZ = path.join(__dirname, '..', '..');
const imp = rel => import(path.join(RAIZ, rel).replace(/\\/g, '/').replace(/^([A-Za-z]):/, 'file:///$1:'));

const SITIO = 'https://taxcerteza.mx';
const ENV = { SUPABASE_URL: 'https://p.supabase.co/', SUPABASE_LLAVE: 'sb_secret_x', LICENCIAS_URL: 'https://lic.test', LICENCIAS_LLAVE: 'L'.repeat(40) };
const usuario = (extra = {}) => ({ id: '7b1f0c3e-0000-4000-8000-000000000001', email: 'ana@e.test', email_confirmed_at: '2026-12-01T00:00:00Z', identities: [{ provider: 'google' }], ...extra });
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const sesion = user => ({ access_token: `${b64({ alg: 'HS256' })}.${b64({ sub: user.id, exp: 4e9 })}.firma`, refresh_token: 'REFRESCO', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user });

/** `resp`: respuesta por trozo de URL, [estado, cuerpo]; estado 0 = sin red. Las cookies se guardan como un navegador. */
async function montar(resp = {}, env = ENV) {
  const { atender } = await imp('netlify/lib/cuenta.mjs');
  const m = { llamadas: [], avisos: [], tarro: {}, puestas: [], resp: {
    '/otp': [200, {}], '/verify': [200, sesion(usuario())], '/token?grant_type=pkce': [200, sesion(usuario())], '/user': [200, usuario()], '/logout': [204, null],
    '/v1/cuentas/vincular': [200, { cuenta: 'c-1' }], '/v1/cuentas/reclamar': [200, { ya_estaba: false }], '/v1/cuentas/portal': [200, { url: 'https://billing.stripe.com/p/x' }], '/resumen': [200, { ordenes: [{ plan: 'anual' }] }], ...resp } };
  const traer = async (u, o) => {
    m.llamadas.push({ u: String(u), h: new Headers(o.headers), body: o.body && JSON.parse(o.body) });
    const k = Object.keys(m.resp).find(x => String(u).includes(x));
    if (!k) throw new Error('llamada no prevista ' + u);
    const [s, d] = m.resp[k];
    if (s === 0) throw new TypeError('sin red');
    return new Response(d && JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json' } });
  };
  m.pedir = async (metodo, ruta, { cuerpo, origen = SITIO } = {}) => {
    const cookie = Object.entries(m.tarro).map(c => c.join('=')).join('; ');
    const r = await atender(new Request(SITIO + '/cuenta' + ruta, {
      method: metodo, headers: { cookie, ...(metodo === 'POST' && origen ? { origin: origen } : {}) },
      body: metodo === 'POST' ? JSON.stringify(cuerpo || {}) : undefined,
    }), { env: k => env[k], ip: '203.0.113.9', traer, avisar: x => m.avisos.push(x) });
    for (const c of r.headers.getSetCookie()) {
      m.puestas.push(c);
      const [n, v] = c.split(';')[0].split(/=(.*)/s);
      if (/Max-Age=0/i.test(c) || !v) delete m.tarro[n]; else m.tarro[n] = v;
    }
    const t = await r.text();
    return { estado: r.status, d: JSON.parse(t), t, ir: r.headers.get('location'), cache: r.headers.get('cache-control') };
  };
  m.entrar = async () => { assert.equal((await m.pedir('POST', '/codigo', { cuerpo: { correo: 'ana@e.test', codigo: '123 456' } })).estado, 200); m.llamadas.length = 0; };
  m.a = trozo => m.llamadas.find(l => l.u.includes(trozo));
  return m;
}

test('sin configuracion completa el acceso esta cerrado y no sale ninguna llamada', async () => {
  const malos = { SUPABASE_URL: 'http://inseguro.test', SUPABASE_LLAVE: 'sb_publishable_x', LICENCIAS_URL: 'http://inseguro.test', LICENCIAS_LLAVE: 'corta' };
  for (const k of Object.keys(ENV)) for (const malo of [undefined, malos[k]]) {
    const m = await montar({}, { ...ENV, [k]: malo });
    const r = await m.pedir('GET', '/datos');
    assert.deepEqual([r.estado, r.d.error, m.llamadas.length], [503, 'no_disponible', 0], k);
    assert.ok(m.avisos[0].includes(k) && !/LLLL|sb_/.test(m.avisos[0]));
  }
});

test('Google: ida con PKCE, vuelta con sesion en cookies HttpOnly', async () => {
  const m = await montar();
  let r = await m.pedir('GET', '/entrar/google');
  const u = new URL(r.ir);
  assert.equal(u.origin + u.pathname, 'https://p.supabase.co/auth/v1/authorize');
  assert.equal(new URL(u.searchParams.get('redirect_to')).origin, SITIO);
  assert.ok(u.searchParams.get('code_challenge') && !u.href.includes('sb_secret'));
  const vuelta = new URL(u.searchParams.get('redirect_to'));
  r = await m.pedir('GET', '/volver?code=abc&' + vuelta.searchParams);
  assert.equal(r.ir, '/cuenta/');
  assert.ok(m.a('grant_type=pkce').body.code_verifier);
  assert.equal((await m.pedir('GET', '/datos')).estado, 200);
  assert.ok(m.puestas.length);
  for (const c of m.puestas) { assert.match(c, /^__Host-/); assert.match(c, /Path=\//); assert.match(c, /HttpOnly/); assert.match(c, /Secure/); assert.match(c, /SameSite=Lax/i); }
});

test('Google: sin su cookie, cancelado o rechazado, no hay sesion y se dice', async () => {
  for (const [resp, previa, ruta] of [[{}, false, '/volver?code=abc'], [{}, true, '/volver?error=access_denied'],
    [{ 'grant_type=pkce': [400, { error_code: 'bad_code_verifier' }] }, true, '/volver?code=abc'], [{ 'grant_type=pkce': [0] }, true, '/volver?code=abc']]) {
    const m = await montar();
    m.resp = { ...resp, ...m.resp, ...resp };
    if (previa) await m.pedir('GET', '/entrar/google');
    assert.equal((await m.pedir('GET', ruta)).ir, '/cuenta/?aviso=acceso');
    assert.equal((await m.pedir('GET', '/datos')).estado, 401);
  }
});

test('un correo solo encuentra compras si TODAS las formas de entrar lo comprueban', async () => {
  const p = (...x) => x.map(provider => ({ provider }));
  for (const [extra, espera] of [[{}, true], [{ identities: p('email') }, true], [{ identities: p('google', 'email') }, true], [{ identities: p('azure') }, false],
    [{ identities: p('google', 'azure') }, false], [{ identities: [] }, false], [{ identities: undefined }, false], [{ email_confirmed_at: null }, false], [{ email: '' }, false]]) {
    const m = await montar({ '/user': [200, usuario(extra)] });
    await m.entrar();
    assert.equal((await m.pedir('GET', '/datos')).d.verificado, espera, JSON.stringify(extra));
    assert.equal(m.a('/vincular').body.email_verificado, espera);
  }
});

test('codigo por correo de punta a punta, sin que la pagina reciba llaves ni tokens', async () => {
  const m = await montar();
  assert.equal((await m.pedir('POST', '/correo', { cuerpo: { correo: ' ana@e.test ' } })).estado, 200);
  assert.equal(m.a('/otp').body.email, 'ana@e.test');
  assert.equal(m.a('/otp').h.get('sb-forwarded-for'), '203.0.113.9');
  await m.entrar();
  const r = await m.pedir('GET', '/datos');
  assert.deepEqual(r.d, { correo: 'ana@e.test', verificado: true, ordenes: [{ plan: 'anual' }] });
  assert.equal(r.cache, 'no-store');
  assert.deepEqual(m.a('/vincular').body, { emisor: 'supabase', sujeto: usuario().id, email: 'ana@e.test', email_verificado: true });
  assert.equal(m.a('/vincular').h.get('authorization'), 'Bearer ' + ENV.LICENCIAS_LLAVE);
  assert.doesNotMatch(r.t + JSON.stringify(m.tarro), /sb_secret|LLLL/);
  assert.doesNotMatch(r.t, /REFRESCO|c-1/);
});

test('un codigo malo o Supabase caido no abre sesion, y se distingue', async () => {
  for (const [resp, estado, error] of [[[403, { error_code: 'otp_expired', msg: 'x' }], 400, 'codigo_incorrecto'], [[429, { msg: 'x' }], 429, 'demasiados_intentos'],
    [[500, { msg: 'x' }], 502, 'sin_servicio'], [[0], 502, 'sin_servicio']]) {
    const m = await montar({ '/verify': resp });
    const r = await m.pedir('POST', '/codigo', { cuerpo: { correo: 'ana@e.test', codigo: '1' } });
    assert.deepEqual([r.estado, r.d.error, Object.keys(m.tarro).length], [estado, error, 0]);
  }
});

test('la identidad la confirma Supabase: sin sesion o con una falsa no se llama a licencias', async () => {
  const m = await montar();
  for (const [met, ruta] of [['GET', '/datos'], ['POST', '/reclamar'], ['POST', '/portal']]) assert.equal((await m.pedir(met, ruta)).estado, 401);
  m.tarro['__Host-tc-cuenta'] = 'base64-' + b64(sesion(usuario({ id: 'otra' })));
  m.resp['/user'] = [403, { error_code: 'bad_jwt', msg: 'x' }];
  assert.equal((await m.pedir('GET', '/datos')).estado, 401);
  assert.equal(m.a('/v1/cuentas'), undefined);
  // y con Supabase caido se dice que no hay servicio, no que haya que entrar otra vez
  const n = await montar({ '/user': [0] });
  await n.entrar();
  assert.equal((await n.pedir('GET', '/datos')).estado, 502);
});

test('un POST desde otro sitio, o sin origen, se rechaza', async () => {
  const m = await montar();
  for (const origen of ['https://malo.test', '', 'null']) for (const ruta of ['/correo', '/codigo', '/reclamar', '/portal', '/salir'])
    assert.equal((await m.pedir('POST', ruta, { origen, cuerpo: { correo: 'ana@e.test', codigo: '1' } })).estado, 403);
  assert.equal(m.llamadas.length, 0);
});

test('anadir una compra usa la cuenta de la SESION, nunca una que mande el navegador', async () => {
  const m = await montar();
  await m.entrar();
  assert.deepEqual((await m.pedir('POST', '/reclamar', { cuerpo: { codigo: 'TC-1', cuenta: 'c-AJENA', sujeto: 'u-9' } })).d, { ok: true, ya_estaba: false });
  assert.deepEqual(m.a('/v1/cuentas/reclamar').body, { cuenta: 'c-1', codigo: 'TC-1' });
  for (const s of [400, 404]) { m.resp['/v1/cuentas/reclamar'] = [s, {}]; assert.equal((await m.pedir('POST', '/reclamar', { cuerpo: { codigo: 'x' } })).d.error, 'codigo_no_valido'); }
});

test('el portal de pago se abre con la cuenta de la SESION, y si no se puede se dice', async () => {
  const m = await montar();
  await m.entrar();
  const abrir = () => m.pedir('POST', '/portal', { cuerpo: { orden: 'o-1', cuenta: 'c-AJENA', cliente: 'cus_ajeno' } });
  assert.deepEqual((await abrir()).d, { url: 'https://billing.stripe.com/p/x' });
  assert.deepEqual(m.a('/v1/cuentas/portal').body, { cuenta: 'c-1', orden: 'o-1' });
  for (const [resp, estado, error] of [[[404, {}], 400, 'sin_suscripcion'], [[503, {}], 502, 'sin_servicio'], [[0], 502, 'sin_servicio'],
    [[200, {}], 502, 'sin_servicio'], [[200, { url: 'javascript:alert(1)' }], 502, 'sin_servicio']]) {
    m.resp['/v1/cuentas/portal'] = resp;
    const r = await abrir();
    assert.deepEqual([r.estado, r.d], [estado, { error }]);
  }
});

test('si licencias falla se dice; nunca se ensena una lista vacia', async () => {
  for (const resp of [{ '/v1/cuentas/vincular': [401, {}] }, { '/v1/cuentas/vincular': [0] }, { '/resumen': [500, {}] }, { '/resumen': [404, {}] }, { '/resumen': [200, {}] }]) {
    const m = await montar(resp);
    await m.entrar();
    const r = await m.pedir('GET', '/datos');
    assert.deepEqual([r.estado, r.d], [502, { error: 'sin_servicio' }]);
    assert.ok(m.avisos.length && !m.avisos.join().includes('ana@'));
  }
});

test('salir borra la sesion, y lo que no existe es 404', async () => {
  const m = await montar();
  await m.entrar();
  assert.equal((await m.pedir('POST', '/salir')).estado, 200);
  assert.deepEqual(m.tarro, {});
  for (const [met, r] of [['GET', '/entrar/azure'], ['GET', '/salir'], ['POST', '/datos'], ['GET', '/x']]) assert.equal((await m.pedir(met, r)).estado, 404);
});

test('la funcion publica las rutas que atiende, con limite por IP; la pagina no se indexa ni habla con otro sitio', async () => {
  const { config } = await imp('netlify/functions/cuenta.mjs');
  const m = await montar();
  for (const p of config.path) assert.ok((await Promise.all(['GET', 'POST'].map(x => m.pedir(x, p.replace('/cuenta', ''))))).some(r => r.estado !== 404), p);
  assert.deepEqual(config.rateLimit.aggregateBy, ['ip', 'domain']);
  const leer = f => fs.readFileSync(path.join(RAIZ, f), 'utf8');
  assert.match(leer('cuenta/index.html'), /<meta name="robots" content="noindex/);
  assert.match(leer('_headers'), /\n\/cuenta\/\*\n  X-Robots-Tag: noindex/);
  assert.doesNotMatch(leer('cuenta/cuenta.js'), /localStorage|sessionStorage|supabase|innerHTML|https?:/i);
});
