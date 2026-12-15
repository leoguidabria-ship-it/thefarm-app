// C23 de la spec 003: sin violaciones `serious` ni `critical` de axe (incluye `color-contrast`) en
// Inicio, Compras, ticket abierto, Menús, Balances y Ajustes, a 375 × 812 y 1280 × 800, en claro y
// en oscuro. En la fase A se revisan las tres direcciones de estilo.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { seedGroup } from './seed'

test.describe.configure({ mode: 'default' })

const ESTILOS = ['a', 'b', 'c'] as const
const TAMANOS = [
  [375, 812],
  [1280, 800],
] as const
const ESQUEMAS = ['light', 'dark'] as const

let ctx: BrowserContext
let page: Page
let groupUrl = ''

test.beforeAll(async ({ browser }) => {
  test.setTimeout(90_000)
  // axe necesita una página creada desde un contexto propio.
  ctx = await browser.newContext({ viewport: { width: 375, height: 812 } })
  page = await ctx.newPage()
  groupUrl = await seedGroup(page)
})
test.afterAll(async () => {
  await ctx.close()
})

async function revisar(nombre: string): Promise<string[]> {
  await page.evaluate(() => document.fonts.ready)
  const r = await new AxeBuilder({ page }).analyze()
  return r.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${nombre}: ${v.id} (${v.impact}) → ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)
}

for (const estilo of ESTILOS) {
  for (const [width, height] of TAMANOS) {
    for (const esquema of ESQUEMAS) {
      test(`G03 accesibilidad · estilo ${estilo} · ${width} · ${esquema === 'light' ? 'claro' : 'oscuro'}`, async () => {
        await page.setViewportSize({ width, height })
        await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' })
        const q = `?estilo=${estilo}`
        const problemas: string[] = []

        await page.goto(`/${q}`)
        await expect(page.getByRole('heading', { name: 'thefarm' })).toBeVisible()
        problemas.push(...(await revisar('Inicio')))

        await page.goto(`${groupUrl}/compras${q}`)
        await expect(page.getByRole('button', { name: /Coto del 30/ })).toBeVisible()
        problemas.push(...(await revisar('Compras')))

        await page.getByRole('button', { name: /Coto del 30/ }).click()
        await expect(page.getByTestId('ticket-total')).toBeVisible()
        await page.waitForTimeout(500)
        problemas.push(...(await revisar('Ticket abierto')))

        await page.goto(`${groupUrl}/menus${q}`)
        await expect(page.getByRole('button', { name: /Cena · Asado/ })).toBeVisible()
        problemas.push(...(await revisar('Menús')))

        await page.goto(`${groupUrl}${q}`)
        await expect(page.getByTestId('who-pays')).toBeVisible()
        problemas.push(...(await revisar('Balances')))

        await page.goto(`${groupUrl}/ajustes${q}`)
        await expect(page.getByRole('region', { name: 'Papelera' })).toBeVisible()
        problemas.push(...(await revisar('Ajustes')))

        expect(problemas).toEqual([])
      })
    }
  }
}
