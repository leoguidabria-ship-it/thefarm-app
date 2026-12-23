// C34 (spec 003): lo que se toca se distingue del fondo, en claro y en oscuro. Lee los colores de
// src/index.css y calcula el contraste WCAG. Suma el foco del teclado (D7): `--ring` sobre la app y
// `--sidebar-ring` sobre la barra lateral. Sale con 1 si algún par no llega.
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const bodies = [...css.matchAll(/:root \{([^}]*)\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/gi)].map((v) => [v[1], v[2]])))
if (bodies.length !== 2) {
  console.error(`se esperaban 2 bloques :root (claro y oscuro) y hay ${bodies.length}`)
  process.exit(1)
}

const PAIRS = [
  ...['--primary-border', '--selected', '--ring'].flatMap((v) => [[v, '--background', 3], [v, '--card', 3]]),
  ['--primary-text', '--background', 4.5],
  ['--primary-text', '--card', 4.5],
  ['--sidebar-ring', '--sidebar', 3],
  // Spec 007: el borde de lo que se toca, el botón de WhatsApp y el globo del mensaje.
  ['--input', '--background', 3],
  ['--input', '--card', 3],
  ['--whatsapp', '--background', 3],
  ['--whatsapp', '--card', 3],
  ['--whatsapp-foreground', '--whatsapp', 4.5],
  ['--bubble-foreground', '--bubble', 4.5],
  // Spec 009: los colores de las iniciales que no están arriba.
  ['--primary-foreground', '--primary', 4.5],
  ['--secondary-foreground', '--secondary', 4.5],
  ['--sidebar-foreground', '--sidebar', 4.5],
  ['--background', '--foreground', 4.5],
]

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

const problems = []
let min = Infinity
for (const [i, vars] of bodies.entries()) {
  const scheme = i === 0 ? 'claro' : 'oscuro'
  for (const [fg, bg, need] of PAIRS) {
    if (!vars[fg] || !vars[bg]) {
      problems.push(`${scheme}: falta ${vars[fg] ? bg : fg}`)
      continue
    }
    const r = ratio(vars[fg], vars[bg])
    min = Math.min(min, r)
    if (r < need) problems.push(`${scheme}: ${fg} sobre ${bg} da ${r.toFixed(2)}:1 y pide ${need}:1`)
  }
}
if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${PAIRS.length * 2} pares, el más bajo ${min.toFixed(1)}:1`)
