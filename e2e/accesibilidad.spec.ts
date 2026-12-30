// C23 de la spec 003: sin violaciones `serious` ni `critical` de axe (incluye `color-contrast`) en
// «Entrá a tu grupo» (lo que era Inicio), Compras, ticket abierto, Menús, Balances y Ajustes, a 375 × 812 y 1280 × 800, en claro y
// en oscuro.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { desplegarSinAsignar, enBalances, llenarCrear, olvidarGrupo } from './crear'
import { seedGroup } from './seed'

test.describe.configure({ mode: 'default' })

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

for (const [width, height] of TAMANOS) {
  for (const esquema of ESQUEMAS) {
    test(`G03 accesibilidad · ${width} · ${esquema === 'light' ? 'claro' : 'oscuro'}`, async () => {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' })
      const problemas: string[] = []

      await page.goto(`${groupUrl}/compras`)
      await olvidarGrupo(page)
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Entrá a tu grupo' })).toBeVisible()
      problemas.push(...(await revisar('Entrá a tu grupo')))

      await page.goto(`${groupUrl}/compras`)
      await expect(page.getByRole('button', { name: /Coto del 30/ })).toBeVisible()
      problemas.push(...(await revisar('Compras')))

      await page.getByRole('button', { name: /Coto del 30/ }).click()
      await expect(page.getByTestId('ticket-total')).toBeVisible()
      await page.waitForTimeout(500)
      problemas.push(...(await revisar('Ticket abierto')))

      await page.goto(`${groupUrl}/menus`)
      await expect(page.getByRole('button', { name: /Cena · Asado/ })).toBeVisible()
      problemas.push(...(await revisar('Menús')))

      await page.goto(groupUrl)
      await expect(page.getByRole('region', { name: 'Resumen' })).toBeVisible()
      problemas.push(...(await revisar('Balances')))

      await page.goto(`${groupUrl}/ajustes`)
      await expect(page.getByRole('region', { name: 'Papelera' })).toBeVisible()
      problemas.push(...(await revisar('Ajustes')))

      await page.goto(`${groupUrl}/resumen`)
      await page.getByRole('button', { name: /^Beto/ }).click()
      await expect(page.getByRole('region', { name: /miércoles 30\/12|Miércoles 30\/12/ })).toBeVisible()
      problemas.push(...(await revisar('Resumen')))

      expect(problemas).toEqual([])
    })
  }
}

// Extra: las pantallas, formularios y paneles que C23 no nombra.
for (const [width, height] of TAMANOS) {
  for (const esquema of ESQUEMAS) {
    test(`G06 accesibilidad de paneles · ${width} · ${esquema === 'light' ? 'claro' : 'oscuro'}`, async () => {
      test.setTimeout(90_000)
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' })
      const problemas: string[] = []
      const boton = (name: string | RegExp) => page.getByRole('button', { name })
      const ver = async (nombre: string) => {
        await page.waitForTimeout(500)
        problemas.push(...(await revisar(nombre)))
      }

      await page.goto('/crear')
      await page.getByRole('button', { name: 'Crear grupo' }).click()
      await ver('Crear un grupo con error')

      await page.goto(`${groupUrl}/compras`)
      await boton('Cargar').click()
      await ver('Qué querés cargar')
      await boton('Transferencia').click()
      await ver('Transferencia')
      await boton('Cancelar').click()
      await boton(/Nafta/).click()
      await boton('Exacto').click()
      await ver('Gasto en edición, reparto exacto')
      await boton('Cancelar').click()

      await boton(/Coto del 30/).click()
      await boton('Sumar ítem').click()
      await page.getByRole('dialog', { name: 'Sumar ítem' }).getByRole('button', { name: 'Listo', exact: true }).click()
      await ver('Ítem con error')
      await page.keyboard.press('Escape')
      await boton('Editar Vacío').click()
      await ver('Ítem en edición')

      await page.goto(`${groupUrl}/menus`)
      await boton(/Cena · Asado/).click()
      await ver('Menú para leer')
      await page.getByRole('button', { name: 'Editar', exact: true }).click()
      await ver('Menú en edición')
      await boton('Agregar ítem').click()
      await ver('Menú, elegir ítem')

      await page.goto(groupUrl)
      await page.getByRole('region', { name: 'Saldos' }).getByRole('button', { name: /^Beto/ }).click()
      await ver('Balances con desglose')
      await page.keyboard.press('Escape') // en la computadora flota encima de «Sin asignar»
      await desplegarSinAsignar(page)
      await boton('Repartir entre…').first().click()
      await ver('Repartir sobrante')
      await boton('Cancelar').click()
      await boton('Asignar a un menú').first().click()
      await ver('Asignar a un menú')

      await page.goto(`${groupUrl}/ajustes`)
      await boton('Cambiar quién sos').click()
      await ver('Cambiar quién sos')
      await page.keyboard.press('Escape')
      await boton('Renombrar a Beto').click()
      await ver('Renombrar participante')

      expect(problemas).toEqual([])
    })
  }
}

test('G07 accesibilidad de «¿Quién sos?» y de la papelera con cosas', async () => {
  test.setTimeout(90_000)
  const problemas: string[] = []
  // Papelera: un gasto y un menú borrados.
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${groupUrl}/compras`)
  await page.getByRole('button', { name: /Nafta/ }).click()
  await page.getByRole('button', { name: 'Borrar' }).click()
  await page.goto(`${groupUrl}/menus`)
  await page.getByRole('button', { name: /Cena · Asado/ }).click()
  await page.getByRole('button', { name: 'Editar', exact: true }).click()
  await page.getByRole('button', { name: 'Borrar' }).click()
  // «¿Quién sos?» sale en un equipo que no dijo quién es: al que creó el grupo se le saca lo elegido.
  await llenarCrear(page, 'Otro finde', ['Ana', 'Beto'])
  await page.getByRole('link', { name: 'Ir a Balances' }).click()
  await enBalances(page)
  const otro = page.url()
  await page.evaluate((t) => localStorage.removeItem(`lagranja/me/${t}`), otro.split('/g/')[1])

  for (const [width, height] of TAMANOS) {
    for (const esquema of ESQUEMAS) {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme: esquema, reducedMotion: 'reduce' })
      await page.goto(otro)
      await expect(page.getByRole('heading', { name: '¿Quién sos?' })).toBeVisible()
      problemas.push(...(await revisar(`Quién sos ${width} ${esquema}`)))
      await page.goto(`${groupUrl}/ajustes`)
      await expect(page.getByRole('region', { name: 'Papelera' })).toContainText('Nafta')
      await page.getByRole('region', { name: 'Papelera' }).scrollIntoViewIfNeeded()
      problemas.push(...(await revisar(`Papelera ${width} ${esquema}`)))
    }
  }
  expect(problemas).toEqual([])
})
