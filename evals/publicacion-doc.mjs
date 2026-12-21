// C62 de la spec 004, parte C: docs/publicacion.md es la guía de Vercel. `node evals/publicacion-doc.mjs`.
// - Cloudflare se nombra solo en la sección que lo limpia.
// - No está la dirección: lo único que termina en .vercel.app es `<nombre>.vercel.app`.
// - Cada paso numerado cita una página de la documentación de Vercel, salvo en las secciones que no son de Vercel.
import { readFileSync } from 'node:fs'

const FILE = process.argv[2] ?? 'docs/publicacion.md'
const CLEANUP = '## Limpiar lo de Cloudflare'
const NOT_VERCEL = [CLEANUP, '### Las reglas de Firebase']

const lines = readFileSync(FILE, 'utf8').split(/\r?\n/)
const refs = Object.fromEntries(lines.map((l) => l.match(/^\[([^\]]+)\]:\s*(\S+)/)).filter(Boolean).map((m) => [m[1], m[2]]))
const isVercelDoc = (url) => url?.startsWith('https://vercel.com/docs/')
const problems = []
let section = ''
let steps = 0

lines.forEach((line, i) => {
  const at = `${FILE}:${i + 1}`
  if (/^#{2,3} /.test(line)) section = line.trim()
  if (/cloudflare/i.test(line) && section !== CLEANUP && !line.startsWith(CLEANUP)) problems.push(`${at} nombra Cloudflare fuera de «${CLEANUP.slice(3)}»`)
  if (/[\w-]\.vercel\.app/i.test(line)) problems.push(`${at} tiene una dirección .vercel.app`)
  for (const [, ref] of line.matchAll(/\]\[([^\]]+)\]/g)) if (!refs[ref]) problems.push(`${at} cita [${ref}], que no está definido`)
  if (/^\s*\d+\.\s/.test(line) && !NOT_VERCEL.includes(section)) {
    steps++
    // Un paso puede seguir en la línea de abajo, con sangría.
    let text = line
    for (let j = i + 1; j < lines.length && /^\s{2,}\S/.test(lines[j]) && !/^\s*\d+\.\s/.test(lines[j]); j++) text += ` ${lines[j]}`
    const cites = [...text.matchAll(/\]\[([^\]]+)\]/g)].some(([, ref]) => isVercelDoc(refs[ref])) || /\]\(https:\/\/vercel\.com\/docs\//.test(text)
    if (!cites) problems.push(`${at} es un paso sin su página de Vercel`)
  }
})

if (!lines.some((l) => /^## Limpiar lo de Cloudflare/.test(l))) problems.push(`falta la sección «${CLEANUP.slice(3)}»`)
for (const must of ['npm run build:vercel', '`dist`', 'VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID', 'deployment_status', 'node evals/published.mjs']) {
  if (!lines.some((l) => l.includes(must))) problems.push(`no nombra ${must}`)
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${steps} pasos con su página de Vercel, sin dirección y sin Cloudflare fuera de su limpieza`)
