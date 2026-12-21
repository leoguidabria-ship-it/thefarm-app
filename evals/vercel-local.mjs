// Sirve dist/ aplicando vercel.json, en esta máquina y sin cuenta, y corre evals/published.mjs contra eso (C43, C44
// sin caché y C58). Es Node puro: Windows no lo bloquea. Imita solo lo que usa vercel.json y en el orden que dice la
// documentación de Vercel: primero los archivos que existen, después las redirecciones; los encabezados se eligen por
// la ruta pedida. Si vercel.json usa algo que este servidor no entiende, falla en lugar de adivinar.
// Lo que la documentación no dice (si los encabezados llegan a lo redirigido, el caché) se mira contra lo publicado.
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { sourceToRegExp } from './vercel-config.mjs'

const DIR = 'dist'
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
}

if (!existsSync(join(DIR, 'index.html'))) {
  console.error('Falta dist/: correr antes npm run build')
  process.exit(2)
}

const config = JSON.parse(readFileSync('vercel.json', 'utf8'))
const rewrites = (config.rewrites ?? []).map((r) => {
  if (r.has || r.missing || typeof r.destination !== 'string') throw new Error('el servidor local no entiende una redirección con condiciones')
  return { match: sourceToRegExp(r.source), destination: r.destination }
})
const headerRules = (config.headers ?? []).map((h) => {
  if (h.has || h.missing) throw new Error('el servidor local no entiende encabezados con condiciones')
  return { match: sourceToRegExp(h.source), headers: h.headers }
})
if (config.cleanUrls || config.trailingSlash !== undefined || config.redirects || config.routes) {
  throw new Error('vercel.json usa cleanUrls, trailingSlash, redirects o routes: el servidor local no los imita')
}

/** El archivo de dist/ para una ruta, o nada. «/» es index.html. */
function fileFor(path) {
  const rel = path === '/' ? 'index.html' : decodeURIComponent(path.slice(1))
  const full = normalize(join(DIR, rel))
  if (!full.startsWith(normalize(DIR) + sep)) return null
  return existsSync(full) && statSync(full).isFile() ? full : null
}

const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://local').pathname
  for (const rule of headerRules) {
    if (rule.match.test(path)) for (const { key, value } of rule.headers) res.setHeader(key, value)
  }
  let file = fileFor(path)
  if (!file) {
    const rewrite = rewrites.find((r) => r.match.test(path))
    if (rewrite) file = fileFor(rewrite.destination)
  }
  if (!file) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    return res.end(req.method === 'HEAD' ? undefined : 'No existe')
  }
  const body = readFileSync(file)
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': body.length })
  res.end(req.method === 'HEAD' ? undefined : body)
})

// Un puerto libre que elige el sistema: no choca con 4173, 8080 ni 9099.
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`
const child = spawn(process.execPath, ['evals/published.mjs', base, '--local'], { stdio: 'inherit' })
const code = await new Promise((resolve) => child.on('exit', (c) => resolve(c ?? 2)))
server.close()
process.exit(code)
