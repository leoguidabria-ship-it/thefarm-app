// C43 y C44 de la spec 004 y C58 de la parte C: cómo responde la app servida. Contra lo publicado:
// `node evals/published.mjs https://…`. No necesita cuenta ni escribe nada. `--local` lo usa evals/vercel-local.mjs:
// ese servidor no imita el caché de Vercel, así que el caché solo se mira contra lo publicado.
import { randomBytes } from 'node:crypto'

const local = process.argv.includes('--local')
const base = process.argv.slice(2).find((a) => a !== '--local')
if (!base || !URL.canParse(base)) {
  console.error('Uso: node evals/published.mjs <dirección de la app> [--local]')
  process.exit(2)
}

const HEADERS = {
  'x-robots-tag': 'noindex',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "frame-ancestors 'none'",
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
}
// Un cliente automático que dice quién es: algunos servicios rechazan a los que no lo hacen.
const request = (url, method = 'GET') => fetch(url, { method, redirect: 'manual', signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'la-granja-evals/1.0' } })
const pages = { 'la raíz': '/', 'un grupo': `/g/${randomBytes(16).toString('base64url')}` }

async function c43() {
  const problems = []
  for (const [name, path] of Object.entries(pages)) {
    const res = await request(new URL(path, base))
    const html = await res.text()
    if (res.status !== 200) problems.push(`${name} devuelve ${res.status}`)
    else if (!res.headers.get('content-type')?.startsWith('text/html') || !html.includes('<div id="root">') || !html.includes('<title>La Granja</title>')) problems.push(`${name} no devuelve el HTML de la app`)
    else {
      // Una ruta inexistente también contesta 200 con el HTML: el código se mira por su tipo.
      const src = html.match(/<script[^>]+src="([^"]+)"/)?.[1]
      const js = src && (await request(new URL(src, base)))
      if (!js || js.status !== 200 || !/javascript/.test(js.headers.get('content-type') ?? '')) problems.push(`${name} no encuentra el código de la app`)
      else if ((await js.text()).includes('127.0.0.1')) problems.push(`${name} sirve la versión de pruebas`)
    }
  }
  return problems
}

async function c44() {
  const problems = []
  for (const [name, path] of Object.entries(pages)) {
    const { headers } = await request(new URL(path, base), 'HEAD')
    for (const [key, value] of Object.entries(HEADERS)) {
      if (headers.get(key) !== value) problems.push(`${name}: ${key} es «${headers.get(key) ?? 'nada'}» y va «${value}»`)
    }
    // Quien vuelve a entrar no puede quedarse con un index.html viejo.
    if (local) continue
    const cache = headers.get('cache-control') ?? ''
    if (!/no-store|no-cache|max-age=0\b/.test(cache)) problems.push(`${name}: el navegador puede quedarse con una versión vieja (cache-control «${cache}»)`)
  }
  return problems
}

async function c58() {
  // Un archivo de código que no existe no puede contestar con la app: con un caché largo, ese HTML quedaría guardado
  // como si fuera el código (decisions.md, «Los archivos publicados se revalidan siempre»).
  const res = await request(new URL('/assets/no-existe.js', base))
  const body = await res.text()
  if (res.status !== 404) return [`/assets/no-existe.js devuelve ${res.status} y va 404`]
  if (body.includes('<div id="root">')) return ['/assets/no-existe.js devuelve el HTML de la app']
  return []
}

const checks = [
  ['C43', 'la raíz y un grupo devuelven la app', c43],
  ['C44', `los encabezados están en la raíz y en un grupo${local ? ' (el caché se mira solo contra lo publicado)' : ''}`, c44],
  ['C58', 'un archivo de /assets/ que no existe da 404', c58],
]
let failed = false
for (const [id, text, check] of checks) {
  const problems = await check().catch((e) => [`no se pudo conectar (${e.cause?.code ?? e.name})`])
  failed ||= problems.length > 0
  console.log(problems.length ? `FAIL ${id} ${text}\n${problems.map((p) => `     | ${p}`).join('\n')}` : `PASS ${id} ${text}`)
}
process.exitCode = failed ? 1 : 0
