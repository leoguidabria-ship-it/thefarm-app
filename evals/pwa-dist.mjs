// C74 de la spec 006: el manifiesto y los íconos que quedan en dist/. `node evals/pwa-dist.mjs [carpeta]`.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { backgrounds } from '../pwa/theme.mjs'

const dir = process.argv[2] ?? 'dist'
const problems = []
const read = (name) => (existsSync(join(dir, name)) ? readFileSync(join(dir, name)) : null)

/** Las medidas que declara un PNG adentro, o nada si no es un PNG. */
const pngSize = (bytes) => (bytes?.subarray(1, 4).toString() === 'PNG' ? `${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}` : null)

const html = read('index.html')?.toString() ?? ''
// El manifiesto no va como etiqueta escrita: la agrega un script en la página, menos en iPhone y iPad (spec 008). Que
// quede puesta o no en cada equipo lo miran P19 y P21 en un navegador.
if (!/<script>[^<]*isIOS[^<]*rel: 'manifest', href: '\/manifest\.webmanifest'[^<]*<\/script>/.test(html)) problems.push('index.html no declara el manifiesto')
if (/<link[^>]*rel="manifest"/.test(html)) problems.push('index.html declara el manifiesto también en iPhone')
if (!/<link[^>]*rel="apple-touch-icon"[^>]*href="\/apple-touch-icon\.png"/.test(html)) problems.push('index.html no enlaza el ícono de iPhone')
if (pngSize(read('apple-touch-icon.png')) !== '180x180') problems.push(`apple-touch-icon.png mide ${pngSize(read('apple-touch-icon.png'))} y va 180x180`)

let manifest = {}
try {
  manifest = JSON.parse(read('manifest.webmanifest')?.toString() ?? '')
} catch {
  problems.push('falta manifest.webmanifest, o no es JSON')
}
const { light, dark } = backgrounds()
const want = { name: 'La Granja', short_name: 'La Granja', start_url: '/', scope: '/', id: '/', display: 'standalone', theme_color: light, background_color: light }
for (const [key, value] of Object.entries(want)) if (manifest[key] !== value) problems.push(`${key} es «${manifest[key] ?? 'nada'}» y va «${value}»`)
for (const [scheme, color] of [['light', light], ['dark', dark]]) {
  if (!html.includes(`<meta name="theme-color" media="(prefers-color-scheme: ${scheme})" content="${color}">`)) problems.push(`la barra del navegador no lleva el fondo de src/index.css (${scheme})`)
}
for (const [sizes, purpose] of [['192x192', 'any'], ['512x512', 'any'], ['512x512', 'maskable']]) {
  const icon = manifest.icons?.find((i) => i.sizes === sizes && i.purpose === purpose)
  if (!icon) problems.push(`falta el ícono ${sizes} (${purpose})`)
  else if (pngSize(read(icon.src.slice(1))) !== sizes) problems.push(`${icon.src} mide ${pngSize(read(icon.src.slice(1)))} y dice ${sizes}`)
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log('nombre, inicio en /, pantalla completa, colores de src/index.css e íconos de 192, 512, 512 recortable y 180')
