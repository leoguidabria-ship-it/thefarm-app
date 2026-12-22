// Genera los íconos de la app instalada en public/ a partir de public/icon.svg, el sol con la hoja (spec 006, punto 6).
// Usa el Chromium de Playwright. El fondo es `--background` de src/index.css. Se corre: `node scripts/icons.mjs`
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { backgrounds } from '../pwa/theme.mjs'

const root = path.resolve(import.meta.dirname, '..')
const svg = readFileSync(path.join(root, 'public/icon.svg'), 'utf8')
const { light } = backgrounds()
// `scale`: cuánto ocupa el dibujo. El recortable tiene que entrar en el círculo del 80 % que Android no corta.
const ICONS = [
  { file: 'icon-192.png', size: 192, scale: 0.78, round: true },
  { file: 'icon-512.png', size: 512, scale: 0.78, round: true },
  { file: 'icon-512-maskable.png', size: 512, scale: 0.68, round: false },
  // iPhone redondea solo y pinta de negro lo transparente: fondo entero.
  { file: 'apple-touch-icon.png', size: 180, scale: 0.74, round: false },
]

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ colorScheme: 'light' })
  for (const { file, size, scale, round } of ICONS) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}div{width:${size}px;height:${size}px;display:grid;place-items:center;background:${light};border-radius:${round ? '22%' : '0'}}svg{width:${scale * 100}%}</style><div>${svg}</div>`,
    )
    await page.screenshot({ path: path.join(root, 'public', file), omitBackground: true })
    console.log(`public/${file} (${size} × ${size})`)
  }
} finally {
  await browser.close()
}
