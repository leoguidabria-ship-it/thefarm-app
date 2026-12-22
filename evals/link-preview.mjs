// C93 de la spec 007: la vista previa del enlace, sobre lo que queda compilado. Compila dos veces en node_modules/.tmp/:
// con la variable de Vercel (con un nombre inventado) y sin ella. Además, la imagen es liviana y el repositorio no nombra
// la dirección publicada.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

const OUT = 'node_modules/.tmp/vista-previa'
const HOST = 'direccion-inventada.test'
const problems = []

/** Las etiquetas `og:` de la página compilada. */
function build(host) {
  rmSync(OUT, { recursive: true, force: true })
  const env = { ...process.env }
  delete env.VERCEL_PROJECT_PRODUCTION_URL
  delete env.VERCEL
  if (host) env.VERCEL_PROJECT_PRODUCTION_URL = host
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', OUT], { env, stdio: 'pipe' })
  const html = readFileSync(join(OUT, 'index.html'), 'utf8')
  return Object.fromEntries([...html.matchAll(/<meta property="(og:[\w:]+)" content="([^"]*)"/g)].map((m) => [m[1], m[2]]))
}

for (const host of [HOST, null]) {
  const caso = host ? 'con la variable' : 'sin la variable'
  const og = build(host)
  if (og['og:title'] !== 'La Granja') problems.push(`${caso}: og:title es «${og['og:title'] ?? 'nada'}»`)
  if (!og['og:description']) problems.push(`${caso}: falta la frase (og:description)`)
  if (host) {
    if (og['og:image'] !== `https://${HOST}/og.png`) problems.push(`${caso}: og:image es «${og['og:image'] ?? 'nada'}»`)
    if (!existsSync(join(OUT, 'og.png'))) problems.push('dist/ no tiene og.png')
  } else if ('og:image' in og) problems.push(`${caso}: hay og:image («${og['og:image']}»)`)
}

const size = existsSync(join(OUT, 'og.png')) ? statSync(join(OUT, 'og.png')).size : Infinity
if (size >= 300 * 1024) problems.push(`og.png pesa ${size} bytes y tiene que pesar menos de 300 KB`)
rmSync(OUT, { recursive: true, force: true })

const named = spawnSync('git', ['grep', '--untracked', '-nE', '[A-Za-z0-9-]+\\.vercel\\.app', '--', '.', ':!package-lock.json'], { encoding: 'utf8' })
if (named.status === 0) problems.push(`el repositorio nombra una dirección de Vercel: ${named.stdout.split('\n').filter(Boolean).map((l) => l.split(':').slice(0, 2).join(':')).join(', ')}`)

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`título, frase e imagen con la dirección completa; sin la variable, sin imagen; og.png pesa ${Math.round(size / 1024)} KB`)
