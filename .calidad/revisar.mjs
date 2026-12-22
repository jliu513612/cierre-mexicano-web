// Abre cada pagina publicada en un telefono de 375 px y exige: accesibilidad WCAG 2.2 AA (axe-core), que nada se salga de
// lado, que no falle ningun script propio y que tenga titulo e imagen para compartir. «Mi cuenta» se mira en cada estado.
// Uso: node .calidad/revisar.mjs [filtro]     (CHROME=ruta si el navegador no esta en su sitio habitual)
// Limite: del resto mira la pagina recien cargada, no lo que sale al usar un formulario.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const CHROME = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', '/opt/pw-browsers/chromium'].find(c => c && fs.existsSync(c));
const NO_SON_PAGINAS = /^\/google[0-9a-f]+\.html$/;                    // verificacion de Google
const SIN_COMPARTIR = /^\/(404\.html|cuenta\/|consulta\/|blog\/|ayuda\/(404\.html|search\/))/;
// Deuda del blog al nacer esta revision (2026-12-22). Va en su propio PR: uno que toca blog/ no puede tocar nada mas.
const DEUDA = p => p.startsWith('/blog/') ? new Set(['link-in-text-block', 'color-contrast', 'desborde']) : new Set();
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };

function paginas(dir = RAIZ, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === 'netlify') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) paginas(p, out);
    else if (e.name.endsWith('.html')) out.push('/' + path.relative(RAIZ, p).replace(/\\/g, '/').replace(/index\.html$/, ''));
  }
  return out;
}
const servidor = http.createServer((req, res) => {
  const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (ruta === '/cuenta/datos') { res.writeHead(401); return res.end('{"error":"sin_sesion"}'); }
  const p = path.join(RAIZ, ruta, ruta.endsWith('/') ? 'index.html' : '');
  if (!p.startsWith(RAIZ) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'application/octet-stream' });
  res.end(fs.readFileSync(p));
});

// «Mi cuenta» en cada estado: [contesta /cuenta/datos, vista que toca]. Una respuesta que no se entiende es «fallo», nunca una
// pagina a medias. Datos inventados.
const ORDEN = { orden: 'o1', concepto: 'Profesional anual', estado: 'pagada', creada: '2026-12-01', equipos: 2, usados: 1, codigo_estado: 'vigente',
  suscripcion: { renueva: true, estado: 'active', hasta: '2027-12-01', administrar: true, renovaciones: [] }, factura: { estado: 'emitida', uuid: '00000000-0000-4000-8000-000000000000' },
  licencias: [{ equipo: 'AB12…9F', estado: 'vigente', expira: '2027-12-01' }] };
const CUENTA = {
  'sin sesion': [401, '{"error":"sin_sesion"}', 'acceso'],
  'sin claves': [503, '{"error":"no_disponible"}', 'cerrada'],
  'averia en HTML': [500, '<html>error</html>', 'fallo'],
  'averia sin codigo': [500, '{"message":"x"}', 'fallo'],
  'respuesta vacia': [200, '{}', 'fallo'],
  'sin compras': [200, JSON.stringify({ correo: 'a@example.com', verificado: true, ordenes: [] }), 'cuenta'],
  'con una compra': [200, JSON.stringify({ correo: 'a@example.com', verificado: true, ordenes: [ORDEN] }), 'cuenta'],
};

const lista = paginas().filter(p => !NO_SON_PAGINAS.test(p) && p.includes(process.argv[2] || ''));
if (!lista.length) { console.error('no hay ninguna pagina que revisar'); process.exit(2); }
await new Promise(r => servidor.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${servidor.address().port}`;
const navegador = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const fallos = [];
let deuda = 0, reglas = 0;
const cola = lista.map(p => ({ p }));
if (lista.includes('/cuenta/')) for (const [estado, datos] of Object.entries(CUENTA)) cola.push({ p: '/cuenta/', estado, datos });
await Promise.all(Array.from({ length: 4 }, async () => {
  const pestana = await (await navegador.newContext({ viewport: { width: 375, height: 800 } })).newPage();
  let errores = [];
  pestana.on('pageerror', e => errores.push(e.message));
  await pestana.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  for (let paso; (paso = cola.shift());) {
    const { p, estado, datos } = paso, nombre = estado ? `${p} (${estado})` : p;
    errores = [];
    try {
      if (datos) await pestana.route('**/cuenta/datos', r => r.fulfill({ status: datos[0], body: datos[1] }));
      await pestana.goto(base + p, { waitUntil: 'load', timeout: 30000 });
      if (datos) {
        await pestana.waitForFunction(() => document.getElementById('cargando').hidden, null, { timeout: 5000 });
        await pestana.unroute('**/cuenta/datos');
        const visible = await pestana.evaluate(() => ['cerrada', 'fallo', 'acceso', 'cuenta'].filter(v => !document.getElementById(v).hidden).join());
        if (visible !== datos[2]) fallos.push(`${nombre}  [vista] ensena «${visible}» y toca «${datos[2]}»`);
      }
      await pestana.evaluate(AXE);
      const r = await pestana.evaluate(async () => {
        const a = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
        const meta = n => (document.querySelector(`meta[property="${n}"]`) || {}).content || '';
        return { pasan: a.passes.length, sobra: document.documentElement.scrollWidth - innerWidth, titulo: document.title, imagen: meta('og:image'),
          malas: a.violations.map(v => [v.id, `${v.nodes.length} × ${v.help}: ${v.nodes[0].html.slice(0, 120)}`]) };
      });
      reglas += r.pasan;
      if (r.sobra > 1) r.malas.push(['desborde', `la pagina se sale ${r.sobra} px de lado en el telefono`]);
      if (!r.titulo.trim()) r.malas.push(['titulo', 'sin titulo']);
      if (!SIN_COMPARTIR.test(p) && !fs.existsSync(path.join(RAIZ, r.imagen.replace('https://taxcerteza.mx', '') || '-'))) r.malas.push(['imagen', `og:image falta o no existe: «${r.imagen}»`]);
      for (const e of errores) r.malas.push(['script', e]);
      for (const [regla, que] of r.malas) if (DEUDA(p).has(regla)) deuda++; else fallos.push(`${nombre}  [${regla}] ${que}`);
    } catch (e) { fallos.push(`${nombre}  [no se pudo revisar] ${e.message.split('\n')[0]}`); }
  }
}));
await navegador.close();
servidor.close();
for (const f of fallos.sort()) console.log('ROJO ' + f);
if (reglas < lista.length * 5) { console.log('ROJO la revision no midio nada: axe apenas aplico reglas'); fallos.push('ciega'); }
console.log(`${lista.length} paginas revisadas · ${fallos.length} fallos · ${deuda} pendientes conocidos del blog`);
process.exitCode = fallos.length ? 1 : 0;
