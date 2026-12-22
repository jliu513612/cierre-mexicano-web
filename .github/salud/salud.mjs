// Vigila desde fuera que taxcerteza.mx funciona: paginas, descarga, version publicada, «Mi cuenta», cabeceras y caducidades.
// Uso: node .github/salud/salud.mjs [https://taxcerteza.mx]     Sale con 1 y una linea ALERTA por cada fallo.
// No usa secretos. La descarga se pide con HEAD: /descargar la registra como bot y no cuenta como descarga real.
import tls from 'node:tls';
import { pathToFileURL } from 'node:url';

const DIA = 86400000;
const PAGINAS = ['/', '/herramientas/', '/herramientas/lista-69b/', '/blog/', '/ayuda/', '/novedades/', '/cuenta/'];
const CABECERAS = ['content-security-policy', 'strict-transport-security', 'x-content-type-options'];

function certificado(host) {
  return new Promise((ok, mal) => {
    const s = tls.connect({ host, port: 443, servername: host, timeout: 15000 }, () => { ok(new Date(s.getPeerCertificate().valid_to)); s.end(); });
    s.on('error', mal); s.on('timeout', () => s.destroy(new Error('sin respuesta')));
  });
}

/** [fallo, ...]. `traer`, `cert` y `ahora` se inyectan en las pruebas; `espera` es la pausa entre intentos. */
export async function revisar(sitio, { traer = fetch, cert = certificado, ahora = Date.now(), espera = 20000 } = {}) {
  const fallos = [];
  // Un tropiezo de red no es una caida: cada comprobacion se intenta tres veces.
  async function comprobar(nombre, f) {
    for (let i = 1; ; i++) {
      try { return await f(); } catch (e) {
        if (i === 3) { fallos.push(`${nombre}: ${e.message}`); return; }
        await new Promise(r => setTimeout(r, espera));
      }
    }
  }
  const pedir = (ruta, o = {}) => traer(sitio + ruta, { redirect: 'manual', signal: AbortSignal.timeout(20000), ...o });
  const exige = (bien, motivo) => { if (!bien) throw new Error(motivo); };

  let version = '';
  await comprobar('/version.json', async () => {
    const r = await pedir('/version.json');
    exige(r.status === 200, `HTTP ${r.status}`);
    version = (await r.json()).version || '';
    exige(/^\d+(\.\d+){2,3}$/.test(version), 'sin version');
  });
  await Promise.all([
    ...PAGINAS.map(p => comprobar(p, async () => {
      const r = await pedir(p);
      exige(r.status === 200, `HTTP ${r.status}`);
      const html = await r.text();
      exige(html.includes('Tax Certeza'), 'no trae el contenido esperado');
      if (p !== '/') return;
      for (const c of CABECERAS) exige(r.headers.get(c), `falta la cabecera ${c}`);
      exige(!version || html.includes(version), `no nombra la version publicada (${version})`);
    })),
    comprobar('/descargar', async () => {
      const r = await pedir('/descargar', { method: 'HEAD' });
      const destino = r.headers.get('location') || '';
      exige(r.status === 302 && /^https:\/\/([\w-]+\.)*(github\.com|githubusercontent\.com)\//.test(destino), `HTTP ${r.status}, sin enlace al archivo`);
      const archivo = await traer(destino, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(20000) });
      if (archivo.body) await archivo.body.cancel();
      exige(archivo.status === 200 || archivo.status === 206, `el archivo contesta HTTP ${archivo.status}`);
    }),
    // 401 = abierta y sin sesion; 503 no_disponible = aun sin claves. Lo demas es una averia.
    comprobar('/cuenta/datos', async () => {
      const r = await pedir('/cuenta/datos');
      const codigo = (await r.json().catch(() => ({}))).error;
      exige((r.status === 401 && codigo === 'sin_sesion') || (r.status === 503 && codigo === 'no_disponible'), `HTTP ${r.status} ${codigo || ''}`);
    }),
    comprobar('/.well-known/security.txt', async () => {
      const r = await pedir('/.well-known/security.txt');
      exige(r.status === 200, `HTTP ${r.status}`);
      const vence = Date.parse((/^Expires: (.+)$/m.exec(await r.text()) || [])[1]);
      exige(vence - ahora > 30 * DIA, 'caduca en menos de 30 dias: renueva la fecha Expires');
    }),
    comprobar('certificado', async () => {
      const dias = Math.floor((await cert(new URL(sitio).hostname) - ahora) / DIA);
      exige(dias >= 14, `caduca en ${dias} dias y no se ha renovado`);
    }),
  ]);
  return fallos;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const sitio = (process.argv[2] || 'https://taxcerteza.mx').replace(/\/$/, '');
  const fallos = await revisar(sitio);
  for (const f of fallos) console.log('ALERTA ' + f);
  if (!fallos.length) console.log(`LATIDO ${new Date().toISOString()} ${sitio}: todo responde`);
  process.exitCode = fallos.length ? 1 : 0;
}
