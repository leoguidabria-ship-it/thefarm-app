// C43 y C44 de la spec 004, C58 de la parte C, C77 de la 006 y C93 de la 007: cómo responde la app servida. Contra lo publicado:
// `node evals/published.mjs https://…`. No necesita cuenta ni escribe nada. `--local` lo usa evals/vercel-local.mjs:
// ese servidor no imita el caché de Vercel, así que el caché solo se mira contra lo publicado.
import { createHash, randomBytes } from 'node:crypto'
import { readWorker } from '../pwa/saved.mjs'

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
    if (!revalidates(headers)) problems.push(`${name}: el navegador puede quedarse con una versión vieja (cache-control «${headers.get('cache-control') ?? ''}»)`)
  }
  return problems
}

/** El navegador pregunta siempre antes de reusarlo. */
const revalidates = (headers) => /no-store|no-cache|max-age=0\b/.test(headers.get('cache-control') ?? '')

async function c77() {
  const problems = []
  const sw = await request(new URL('/sw.js', base))
  const worker = readWorker(await sw.text())
  // Si faltara, el servidor contestaría con la app y 200: se mira el tipo y el contenido.
  if (sw.status !== 200 || !/javascript/.test(sw.headers.get('content-type') ?? '') || !worker) return [`/sw.js no es lo que maneja las versiones (${sw.status}, ${sw.headers.get('content-type')})`]
  if (!local && !revalidates(sw.headers)) problems.push(`/sw.js puede quedar guardado sin preguntar (cache-control «${sw.headers.get('cache-control') ?? ''}»)`)
  const res = await request(new URL('/manifest.webmanifest', base))
  const manifest = await res.json().catch(() => null)
  if (res.status !== 200 || !/json/.test(res.headers.get('content-type') ?? '') || manifest?.name !== 'La Granja') problems.push(`/manifest.webmanifest no es el manifiesto (${res.status}, ${res.headers.get('content-type')})`)
  for (const { src } of manifest?.icons ?? []) {
    const icon = await request(new URL(src, base), 'HEAD')
    if (!icon.headers.get('content-type')?.startsWith('image/')) problems.push(`${src} no es una imagen`)
  }
  if (worker.emergency) {
    note = ' · ESTÁ PUBLICADA LA SALIDA DE EMERGENCIA'
    return problems
  }
  // Si un archivo llega distinto de como se compiló, ningún equipo guardaría esta versión.
  for (const [path, hash] of Object.entries(worker.files)) {
    const file = await request(new URL(path, base))
    if (createHash('sha256').update(new Uint8Array(await file.arrayBuffer())).digest('hex') !== hash) problems.push(`${path} no llega como se compiló`)
  }
  note = ` · versión ${worker.version}`
  return problems
}
let note = ''

async function c58() {
  // Un archivo de código que no existe no puede contestar con la app: con un caché largo, ese HTML quedaría guardado
  // como si fuera el código (decisions.md, «Los archivos publicados se revalidan siempre»).
  const res = await request(new URL('/assets/no-existe.js', base))
  const body = await res.text()
  if (res.status !== 404) return [`/assets/no-existe.js devuelve ${res.status} y va 404`]
  if (body.includes('<div id="root">')) return ['/assets/no-existe.js devuelve el HTML de la app']
  return []
}

async function c93() {
  const problems = []
  const html = await (await request(new URL(pages['un grupo'], base))).text()
  const og = Object.fromEntries([...html.matchAll(/<meta property="(og:[\w:]+)" content="([^"]*)"/g)].map((m) => [m[1], m[2]]))
  if (og['og:title'] !== 'La Granja') problems.push(`og:title es «${og['og:title'] ?? 'nada'}»`)
  if (!og['og:description']) problems.push('falta la frase (og:description)')
  // En esta máquina se compila sin la dirección: la imagen la mira evals/link-preview.mjs.
  if (local) return problems
  if (!URL.canParse(og['og:image'] ?? '')) return [...problems, 'falta og:image con la dirección completa']
  const res = await request(og['og:image'])
  const size = (await res.arrayBuffer()).byteLength
  if (res.status !== 200 || res.headers.get('content-type') !== 'image/png') problems.push(`la imagen no llega (${res.status}, ${res.headers.get('content-type')})`)
  if (size >= 300 * 1024) problems.push(`la imagen pesa ${size} bytes`)
  return problems
}

const checks = [
  ['C43', 'la raíz y un grupo devuelven la app', c43],
  ['C44', `los encabezados están en la raíz y en un grupo${local ? ' (el caché se mira solo contra lo publicado)' : ''}`, c44],
  ['C58', 'un archivo de /assets/ que no existe da 404', c58],
  ['C77', `lo que maneja las versiones, el manifiesto y lo que se guarda llegan bien${local ? ' (el caché se mira solo contra lo publicado)' : ' y se revalidan'}`, c77],
  ['C93', `el enlace tiene título y frase para la vista previa${local ? ' (la imagen se mira solo contra lo publicado)' : ' e imagen'}`, c93],
]
let failed = false
for (const [id, text, check] of checks) {
  const problems = await check().catch((e) => [`no se pudo conectar (${e.cause?.code ?? e.name})`])
  failed ||= problems.length > 0
  console.log(problems.length ? `FAIL ${id} ${text}\n${problems.map((p) => `     | ${p}`).join('\n')}` : `PASS ${id} ${text}${id === 'C77' ? note : ''}`)
}
process.exitCode = failed ? 1 : 0
