// La CSP de taxcerteza.mx permite scripts del propio sitio. Conserva el orden
// del arranque del tema, deja los datos JSON-LD dentro de la página y aplica
// indexación selectiva a /ayuda/calculos/* según calculos-indexados.json.
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const destino = process.argv[2] || 'build';
const listaCalculos = JSON.parse(readFileSync(new URL('./calculos-indexados.json', import.meta.url), 'utf8'));
const calculosIndexados = new Set(Object.keys(listaCalculos.indexados || {}));

const scripts = new Map();
for (const ruta of readdirSync(destino, {recursive: true})) {
  const norm = ruta.replace(/\\/g, '/');
  if (!norm.endsWith('.html')) continue;
  const archivo = join(destino, ruta);
  let html = readFileSync(archivo, 'utf8').replace(/<script>([\s\S]*?)<\/script>/g, (_, js) => {
    if (!scripts.has(js)) {
      const huella = createHash('sha256').update(js).digest('hex').slice(0, 12);
      const src = `assets/js/en-linea.${huella}.js`;
      writeFileSync(join(destino, src), js);
      scripts.set(js, src);
    }
    return `<script src="/ayuda/${scripts.get(js)}"></script>`;
  });
  if (norm === '404.html' || norm === 'search/index.html') {
    html = html.replace(/<meta [^>]*property="og:url"[^>]*>|<link [^>]*rel="(?:canonical|alternate)"[^>]*>/g, '');
    if (!/<meta\s+name="robots"\s+content="noindex"/i.test(html)) {
      html = html.replace('</head>', '<meta name="robots" content="noindex"></head>');
    }
  } else {
    const m = /^calculos\/([a-z]{3}-\d{3})\/index\.html$/.exec(norm);
    if (m) {
      html = html.replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/gi, '');
      if (!calculosIndexados.has(m[1])) {
        html = html.replace('</head>', '<meta name="robots" content="noindex, follow"></head>');
      }
    }
  }
  writeFileSync(archivo, html);
}

const sitemapPath = join(destino, 'sitemap.xml');
if (existsSync(sitemapPath)) {
  const xml = readFileSync(sitemapPath, 'utf8').replace(
    /<url><loc>https:\/\/taxcerteza\.mx\/ayuda\/calculos\/([a-z]{3}-\d{3})\/<\/loc>[\s\S]*?<\/url>/g,
    (bloque, id) => (calculosIndexados.has(id) ? bloque : ''),
  );
  writeFileSync(sitemapPath, xml);
}
