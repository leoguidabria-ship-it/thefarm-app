// Genera public/og.png (1200 × 630), la imagen de la vista previa del enlace (spec 007): el logo de letras blancas sobre
// el fondo oscuro de src/index.css. Usa el Chromium de Playwright. Se corre: `node scripts/og.mjs`
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'
import { backgrounds } from '../pwa/theme.mjs'

const root = path.resolve(import.meta.dirname, '..')
const svg = readFileSync(path.join(root, 'docs/design/2026-12-19-entrada/logo-A-oscuro.svg'), 'utf8')
const { dark } = backgrounds()

const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.setContent(`<style>html,body{margin:0}div{width:1200px;height:630px;display:grid;place-items:center;background:${dark}}svg{display:block;width:620px;height:auto}</style><div>${svg}</div>`)
  await page.screenshot({ path: path.join(root, 'public/og.png') })
  console.log('public/og.png (1200 × 630)')
} finally {
  await browser.close()
}
