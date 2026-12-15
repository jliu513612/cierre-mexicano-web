// La CSP de taxcerteza.mx permite scripts del propio sitio. Conserva el orden
// del arranque del tema y deja los datos JSON-LD dentro de la página.
import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

const destino = 'build';
const scripts = new Map();
for (const ruta of readdirSync(destino, {recursive: true})) {
  if (!ruta.endsWith('.html')) continue;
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
  if (ruta === '404.html' || ruta === join('search', 'index.html')) {
    html = html.replace(/<meta [^>]*property="og:url"[^>]*>|<link [^>]*rel="(?:canonical|alternate)"[^>]*>/g, '')
      .replace('</head>', '<meta name="robots" content="noindex"></head>');
  }
  writeFileSync(archivo, html);
}
