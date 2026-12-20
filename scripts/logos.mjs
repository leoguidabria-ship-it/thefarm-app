// Genera src/assets/logo.webp y logo-fondo-oscuro.webp (996 × 728, con transparencia, sin pérdida) a partir de
// los SVG de docs/design/2026-12-19-entrada/. Necesita Chromium de Playwright y ffmpeg en el PATH.
// Se corre: `node scripts/logos.mjs`
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium } from '@playwright/test'

const root = path.resolve(import.meta.dirname, '..')
const SALIDAS = [
  ['logo-A-claro.svg', 'logo.webp'],
  ['logo-A-oscuro.svg', 'logo-fondo-oscuro.webp'],
]

const tmp = mkdtempSync(path.join(tmpdir(), 'logos-'))
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 996, height: 728 } })
  for (const [svg, webp] of SALIDAS) {
    const markup = readFileSync(path.join(root, 'docs/design/2026-12-19-entrada', svg), 'utf8')
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${markup}`)
    const png = path.join(tmp, `${webp}.png`)
    await page.screenshot({ path: png, omitBackground: true, clip: { x: 0, y: 0, width: 996, height: 728 } })
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-c:v', 'libwebp', '-lossless', '1', path.join(root, 'src/assets', webp)])
    console.log(`${svg} -> src/assets/${webp}`)
  }
} finally {
  await browser.close()
  rmSync(tmp, { recursive: true, force: true })
}
