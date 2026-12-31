// Einfacher lokaler HTTP-Server ohne Abhängigkeiten: node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), port = Number(process.argv[2]) || 8080;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
createServer(async (req, res) => {
  // Zum Testen eines Unterpfads wie bei GitHub Pages wird /Tower_Defense/ akzeptiert.
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/Tower_Defense(?=\/)/, '');
  if (p.endsWith('/')) p += 'index.html';
  const f = normalize(join(root, p));
  if (!f.startsWith(normalize(root).replace(/[\\/]$/, '') + sep)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(f); res.writeHead(200, { 'content-type': (types[extname(f)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' }).end(b); } catch { res.writeHead(404).end('Nicht gefunden'); }
}).listen(port, () => console.log(`Elemental Defense: http://localhost:${port}/`));
