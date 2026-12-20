// C43 y C44 de la spec 004: cómo responde la app servida. Se usa igual contra Cloudflare y contra el servidor
// local: `node evals/published.mjs https://…`. No necesita cuenta ni escribe nada.
import { randomBytes } from 'node:crypto'

const base = process.argv[2]
if (!base || !URL.canParse(base)) {
  console.error('Uso: node evals/published.mjs <dirección de la app>')
  process.exit(2)
}

const HEADERS = {
  'x-robots-tag': 'noindex',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "frame-ancestors 'none'",
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
}
// Cloudflare rechaza algunos clientes automáticos que no dicen quiénes son (Browser Integrity Check).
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
    const cache = headers.get('cache-control') ?? ''
    if (!/no-store|no-cache|max-age=0\b/.test(cache)) problems.push(`${name}: el navegador puede quedarse con una versión vieja (cache-control «${cache}»)`)
  }
  return problems
}

let failed = false
for (const [id, text, check] of [['C43', 'la raíz y un grupo devuelven la app', c43], ['C44', 'los encabezados están en la raíz y en un grupo', c44]]) {
  const problems = await check().catch((e) => [`no se pudo conectar (${e.cause?.code ?? e.name})`])
  failed ||= problems.length > 0
  console.log(problems.length ? `FAIL ${id} ${text}\n${problems.map((p) => `     | ${p}`).join('\n')}` : `PASS ${id} ${text}`)
}
process.exitCode = failed ? 1 : 0
