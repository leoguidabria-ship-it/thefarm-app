// C25 (spec 003): cada bloque de colores claro de src/index.css tiene su gemelo oscuro, con las
// mismas variables. Los bloques de color son los de selector `:root…`; los oscuros, los mismos
// selectores dentro de `@media (prefers-color-scheme: dark)`. Sale con 1 si algo no coincide.
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Bloques `selector { … }` de primer nivel de un texto CSS (sin anidar más de un nivel). */
function blocks(text) {
  const out = []
  let depth = 0
  let start = 0
  let selector = ''
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '{') {
      if (depth === 0) {
        selector = text.slice(start, i).trim()
        start = i + 1
      }
      depth++
    } else if (ch === '}') {
      depth--
      if (depth === 0) {
        out.push({ selector, body: text.slice(start, i) })
        start = i + 1
      }
    } else if (ch === ';' && depth === 0) {
      start = i + 1
    }
  }
  return out
}

const vars = (body) => new Set([...body.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))

const top = blocks(css)
const light = new Map(top.filter((b) => b.selector.startsWith(':root')).map((b) => [b.selector, vars(b.body)]))
const darkMedia = top.filter((b) => /prefers-color-scheme:\s*dark/.test(b.selector))
const dark = new Map(darkMedia.flatMap((m) => blocks(m.body)).map((b) => [b.selector, vars(b.body)]))

const problems = []
if (light.size === 0) problems.push('no hay bloques claros `:root`')
for (const [sel, lv] of light) {
  const dv = dark.get(sel)
  if (!dv) {
    problems.push(`${sel}: falta su bloque oscuro`)
    continue
  }
  const missing = [...lv].filter((v) => !dv.has(v))
  const extra = [...dv].filter((v) => !lv.has(v))
  if (missing.length) problems.push(`${sel}: al oscuro le faltan ${missing.join(', ')}`)
  if (extra.length) problems.push(`${sel}: el oscuro tiene de más ${extra.join(', ')}`)
}
for (const sel of dark.keys()) if (!light.has(sel)) problems.push(`${sel}: bloque oscuro sin bloque claro`)

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${light.size} bloques, ${[...light.values()][0].size} variables cada uno`)
