// C57 de la spec 004, parte C: vercel.json dice lo que tiene que decir. Lee el archivo, sin cuenta ni red.
// `node evals/vercel-config.mjs`. También le presta a evals/vercel-local.mjs cómo se lee un `source`.
import { readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SCHEMA = 'https://openapi.vercel.sh/vercel.json'
export const HEADERS = {
  'X-Robots-Tag': 'noindex',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
}

/** `source` de vercel.json a expresión regular. Solo dos formas: una ruta fija o `/(<expresión>)`. */
export function sourceToRegExp(source) {
  const group = source.match(/^\/\((.*)\)$/)
  if (group) return new RegExp(`^/(${group[1]})$`)
  if (/^\/[\w./-]*$/.test(source)) return new RegExp(`^${source.replace(/[.]/g, '\\.')}$`)
  throw new Error(`no se entiende el source «${source}» de vercel.json`)
}

/**
 * Si Vercel publicaría una rama, según `git.deploymentEnabled`: las reglas son patrones de minimatch, una rama que no
 * coincide con ninguna publica, y si coincide con varias alcanza con que una diga true. `path.matchesGlob` es el
 * minimatch que trae Node.
 */
export function branchDeploys(config, branch) {
  const rule = config.git?.deploymentEnabled
  if (rule === undefined) return true
  if (typeof rule === 'boolean') return rule
  const hits = Object.entries(rule).filter(([pattern]) => posix.matchesGlob(branch, pattern))
  return hits.length === 0 || hits.some(([, on]) => on === true)
}

function check(config) {
  const problems = []
  if (config.$schema !== SCHEMA) problems.push(`$schema no es ${SCHEMA}`)

  const rewrites = (config.rewrites ?? []).map((r) => ({ ...r, match: sourceToRegExp(r.source) }))
  const appRoutes = ['/', '/g/AbCdEfGhIjKlMnOpQrStUv', '/g/a-b_c', '/compras', '/una/ruta/cualquiera']
  for (const path of appRoutes) {
    const hit = rewrites.find((r) => r.match.test(path))
    if (hit?.destination !== '/index.html') problems.push(`${path} no lleva a /index.html`)
  }
  for (const path of ['/assets/no-existe.js', '/assets/index-abc123.css']) {
    if (rewrites.some((r) => r.match.test(path))) problems.push(`${path} lleva a otra cosa: si no existe tiene que dar 404 (C58)`)
  }

  const rules = (config.headers ?? []).map((h) => ({ ...h, match: sourceToRegExp(h.source) }))
  for (const path of [...appRoutes, '/index.html', '/assets/index-abc123.js', '/icon.svg']) {
    const got = Object.fromEntries(rules.filter((r) => r.match.test(path)).flatMap((r) => r.headers.map((h) => [h.key.toLowerCase(), h.value])))
    for (const [key, value] of Object.entries(HEADERS)) {
      if (got[key.toLowerCase()] !== value) problems.push(`${path}: ${key} es «${got[key.toLowerCase()] ?? 'nada'}» y va «${value}»`)
    }
  }

  if (!branchDeploys(config, 'main')) problems.push('main no se publica')
  for (const branch of ['spec-004c-vercel', 'feature/x', 'claude/una-rama', 'dependabot/npm_and_yarn/vite-8.5.0', 'master', 'Main']) {
    if (branchDeploys(config, branch)) problems.push(`la rama ${branch} se publicaría`)
  }
  return problems
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let problems
  try {
    problems = check(JSON.parse(readFileSync(process.argv[2] ?? 'vercel.json', 'utf8')))
  } catch (e) {
    problems = [e.message]
  }
  if (problems.length) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log('rutas, encabezados y ramas en orden')
}
