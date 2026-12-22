// Acceso y «Mi cuenta» de taxcerteza.mx. Lo usa netlify/functions/cuenta.mjs. Quien hace que:
//   @supabase/ssr (biblioteca oficial)   TODO el acceso: Google con PKCE, codigo por correo, sesion y su renovacion.
//   tax-certeza-licencias   guarda ordenes, licencias y a que cuenta pertenecen (rutas /v1/cuentas/*).
//   este fichero      solo une las dos cosas, DESDE EL SERVIDOR. La sesion va en una cookie HttpOnly y la identidad la
//                     confirma Supabase en cada peticion: nadie puede pedir la cuenta de otra persona con un parametro.
// Variables de Netlify (las crea la duena del sitio; NUNCA van en este repo, que es publico). Si falta alguna, el acceso
// queda cerrado y la pagina lo dice:
//   SUPABASE_URL      https://<proyecto>.supabase.co
//   SUPABASE_LLAVE    llave SECRETA (sb_secret_...): con ella Supabase cuenta los intentos por la IP de cada persona
//   LICENCIAS_URL     https del servicio de licencias
//   LICENCIAS_LLAVE   la misma que EMISION_API_CUENTAS_LLAVE en ese servicio (32 caracteres o mas)
import { createServerClient, parseCookieHeader, serializeCookieHeader } from '@supabase/ssr';

export const COOKIE = '__Host-tc-cuenta';
const VALIDA = {
  SUPABASE_URL: url, SUPABASE_LLAVE: v => v.startsWith('sb_secret_'), LICENCIAS_URL: url, LICENCIAS_LLAVE: v => v.length >= 32,
};
function url(u) { return /^https:\/\/[^/\s]+$/.test(u) || /^http:\/\/127\.0\.0\.1:\d+$/.test(u); }     // http solo en local

/** La configuracion, o null y el nombre de lo que falta (nunca un valor). */
export function configuracion(env) {
  const cfg = Object.fromEntries(Object.keys(VALIDA).map(k => [k, String(env(k) || '').trim().replace(/\/+$/, '')]));
  const mal = Object.keys(VALIDA).filter(k => !VALIDA[k](cfg[k]));
  return { cfg: mal.length ? null : cfg, mal };
}

/** ¿El correo de esta persona sirve para encontrar compras? Solo si TODAS sus formas de entrar lo comprueban.
    Lista cerrada a proposito. Microsoft no esta: si su token no trae `xms_edov`, Supabase da el correo por verificado
    (supabase/auth, internal/api/provider/oidc.go) y cualquiera con un directorio propio puede poner ahi el de un cliente.
    Quien tiene correo de Microsoft entra con el codigo por correo. */
export function correoVerificado(user) {
  const ids = user.identities || [];
  return !!user.email && !!user.email_confirmed_at && ids.length > 0 && ids.every(i => ['google', 'email'].includes(i.provider));
}

/** Atiende una peticion a /cuenta/*. `traer` se inyecta en las pruebas. */
export async function atender(req, { env, ip = '', traer = fetch, avisar = console.error }) {
  const u = new URL(req.url);
  const ruta = req.method + ' ' + u.pathname.replace(/^\/cuenta/, '').replace(/\/+$/, '');
  const cookies = [];
  function responder(estado, cuerpo, extra = {}) {
    const h = new Headers({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Content-Type': 'application/json; charset=utf-8', ...extra });
    for (const c of cookies) h.append('Set-Cookie', c);
    return new Response(JSON.stringify(cuerpo), { status: estado, headers: h });
  }
  const error = (estado, codigo) => responder(estado, { error: codigo });
  const ir = destino => responder(302, {}, { Location: destino });

  const { cfg, mal } = configuracion(env);
  if (!cfg) {
    avisar('cuenta: acceso cerrado, falta o no sirve: ' + mal.join(', '));
    return error(503, 'no_disponible');
  }
  const conTope = (r, o) => traer(r, { ...o, signal: AbortSignal.timeout(8000) });
  const { auth } = createServerClient(cfg.SUPABASE_URL, cfg.SUPABASE_LLAVE, {
    cookieOptions: { name: COOKIE, path: '/', httpOnly: true, secure: true, sameSite: 'lax', maxAge: 30 * 24 * 3600 },
    cookies: {
      getAll: () => parseCookieHeader(req.headers.get('cookie') || ''),
      setAll: lista => lista.forEach(c => cookies.push(serializeCookieHeader(c.name, c.value, c.options))),
    },
    global: { fetch: conTope, headers: ip ? { 'Sb-Forwarded-For': ip } : {} },
  });
  async function licencias(metodo, camino, cuerpo) {
    const r = await conTope(cfg.LICENCIAS_URL + '/v1/cuentas' + camino, {
      method: metodo, redirect: 'error', body: cuerpo && JSON.stringify(cuerpo),
      headers: { Authorization: 'Bearer ' + cfg.LICENCIAS_LLAVE, 'Content-Type': 'application/json' },
    });
    if (r.status !== 200 && !(['/reclamar', '/portal'].includes(camino) && [400, 404].includes(r.status))) throw new Error(`licencias${camino.slice(0, 9)} HTTP ${r.status}`);
    return r.status === 200 ? r.json() : null;
  }
  const deSupabase = (e, codigo) => e.status === 429 ? error(429, 'demasiados_intentos')
    : !e.status || e.status >= 500 ? error(502, 'sin_servicio') : error(400, codigo);

  try {
    if (ruta === 'GET /entrar/google') {
      const { data, error: e } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: u.origin + '/cuenta/volver', skipBrowserRedirect: true } });
      return ir(e ? '/cuenta/?aviso=acceso' : data.url);
    }
    if (ruta === 'GET /volver') {
      const codigo = u.searchParams.get('code');
      const { error: e } = codigo ? await auth.exchangeCodeForSession(codigo) : { error: true };
      return ir(e ? '/cuenta/?aviso=acceso' : '/cuenta/');
    }

    // Lo demas lo pide la pagina con fetch: solo desde este mismo sitio.
    let cuerpo = {};
    if (req.method === 'POST') {
      if (req.headers.get('origin') !== u.origin) return error(403, 'origen_no_permitido');
      try { cuerpo = (await req.json()) || {}; } catch { return error(400, 'solicitud_invalida'); }
    }
    const correo = String(cuerpo.correo || '').trim();
    if (ruta === 'POST /correo') {
      const { error: e } = await auth.signInWithOtp({ email: correo });
      return e ? deSupabase(e, 'correo_no_enviado') : responder(200, { ok: true });
    }
    if (ruta === 'POST /codigo') {
      const { error: e } = await auth.verifyOtp({ type: 'email', email: correo, token: String(cuerpo.codigo || '').replace(/\s/g, '') });
      return e ? deSupabase(e, 'codigo_incorrecto') : responder(200, { ok: true });
    }
    if (ruta === 'POST /salir') {
      const { error: e } = await auth.signOut({ scope: 'local' });
      return e ? error(502, 'sin_servicio') : responder(200, { ok: true });
    }

    if (['GET /datos', 'POST /reclamar', 'POST /portal'].includes(ruta)) {
      const { data: { user }, error: e } = await auth.getUser();
      if (!user) return e && (!e.status || e.status >= 500 || e.status === 429) ? error(502, 'sin_servicio') : error(401, 'sin_sesion');
      const verificado = correoVerificado(user);
      // En cada visita: asi aparecen tambien las compras hechas despues de entrar.
      const { cuenta } = await licencias('POST', '/vincular', { emisor: 'supabase', sujeto: user.id, email: user.email || '', email_verificado: verificado });
      if (ruta === 'POST /reclamar') {
        const r = await licencias('POST', '/reclamar', { cuenta, codigo: String(cuerpo.codigo || '').trim().slice(0, 64) });
        return r ? responder(200, { ok: true, ya_estaba: r.ya_estaba === true }) : error(400, 'codigo_no_valido');
      }
      if (ruta === 'POST /portal') {
        // La pagina donde se apaga la renovacion o se cambia la tarjeta es de Stripe; el servicio comprueba que la compra es suya.
        const r = await licencias('POST', '/portal', { cuenta, orden: String(cuerpo.orden || '').slice(0, 64) });
        if (!r) return error(400, 'sin_suscripcion');
        if (!/^https:\/\//.test(r.url)) throw new Error('portal sin enlace');
        return responder(200, { url: r.url });
      }
      const { ordenes } = await licencias('GET', `/${encodeURIComponent(cuenta)}/resumen`);
      if (!Array.isArray(ordenes)) throw new Error('resumen sin ordenes');
      return responder(200, { correo: user.email || '', verificado, ordenes });
    }
    return error(404, 'no_encontrado');
  } catch (e) {
    avisar('cuenta: ' + ruta + ': ' + (e && e.message));         // sin correo, codigo ni llaves
    return error(502, 'sin_servicio');
  }
}
