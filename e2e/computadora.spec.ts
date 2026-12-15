// Flujos K01–K08 de la spec 003 (versión de computadora), en 1280 × 800 salvo que digan otro tamaño.
// Un solo escenario en serie sobre el grupo de muestra de `seed.ts`. Se verifica mirando la pantalla.
import { expect, test, type Page } from '@playwright/test'
import { seedGroup } from './seed'

test.describe.configure({ mode: 'serial' })

let page: Page
let groupUrl = ''

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: { width: 375, height: 812 } })
  groupUrl = await seedGroup(page)
  await page.setViewportSize({ width: 1280, height: 800 })
})
test.afterAll(async () => {
  await page.close()
})

const seccion = (name: 'Menús' | 'Compras' | 'Balances' | 'Ajustes') => page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name })
const ticket = (titulo: string) => page.getByRole('button', { name: new RegExp(titulo) })

/** Luminancia relativa (WCAG) de un color CSS cualquiera, pasándolo por un canvas. */
async function luminancias(p: Page) {
  return p.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d')!
    const lum = (css: string) => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = css
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data).map((v) => {
        const c = v / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const body = getComputedStyle(document.body)
    return { fondo: lum(body.backgroundColor), texto: lum(body.color) }
  })
}

test('K01 a 1280 hay barra lateral y no barra inferior; a 375, al revés', async () => {
  await page.goto(groupUrl)
  const lateral = page.getByTestId('sidebar')
  await expect(lateral).toBeVisible()
  for (const n of ['Menús', 'Compras', 'Balances', 'Ajustes']) await expect(lateral.getByRole('link', { name: n })).toBeVisible()
  await expect(page.getByTestId('bottom-nav')).toBeHidden()

  await page.setViewportSize({ width: 375, height: 812 })
  await expect(page.getByTestId('bottom-nav')).toBeVisible()
  await expect(lateral).toBeHidden()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(lateral).toBeVisible()
})

test('K02 el ticket se abre a la derecha y la lista sigue a la izquierda, marcada', async () => {
  await seccion('Compras').click()
  await expect(page.getByText('Elegí un ticket o cargá uno nuevo')).toBeVisible()
  await ticket('Coto del 30').click()
  const detalle = page.getByRole('region', { name: 'Editar compra' })
  await expect(detalle).toBeVisible()
  await expect(detalle.getByRole('list', { name: 'Ítems cargados' }).getByRole('listitem')).toHaveCount(4)
  await expect(ticket('Coto del 30')).toBeVisible()
  await expect(ticket('Coto del 30')).toHaveAttribute('aria-current', 'true')
  await expect(ticket('Verdulería')).toBeVisible()
  const lista = await ticket('Coto del 30').boundingBox()
  const caja = await detalle.boundingBox()
  expect((lista?.x ?? 0) + (lista?.width ?? 0)).toBeLessThan(caja?.x ?? 0)
})

test('K03 el ítem se carga en una ventana centrada y el total nuevo se ve en la lista', async () => {
  const detalle = page.getByRole('region', { name: 'Editar compra' })
  await detalle.getByRole('button', { name: 'Sumar ítem' }).click()
  const ventana = page.getByRole('dialog', { name: 'Sumar ítem' })
  await expect(ventana).toBeVisible()
  const caja = await ventana.boundingBox()
  expect(Math.abs((caja?.x ?? 0) + (caja?.width ?? 0) / 2 - 640)).toBeLessThanOrEqual(2)
  expect(Math.abs((caja?.y ?? 0) + (caja?.height ?? 0) / 2 - 400)).toBeLessThanOrEqual(2)
  await expect(ventana.getByLabel('Producto')).toBeFocused()

  await ventana.getByLabel('Producto').fill('Sal')
  await ventana.getByRole('button', { name: 'Súper', exact: true }).click()
  await ventana.getByLabel('Cantidad', { exact: true }).fill('1')
  await ventana.getByLabel('Precio por unidad').fill('1000')
  await ventana.getByRole('button', { name: 'Listo', exact: true }).click()
  await expect(ventana).toHaveCount(0)

  await expect(detalle.getByRole('list', { name: 'Ítems cargados' }).getByRole('listitem').filter({ hasText: 'Sal' })).toContainText('$ 1.000')
  await expect(page.getByTestId('ticket-total')).toHaveText('$ 59.000')
  await detalle.getByRole('button', { name: 'Guardar' }).click()
  await expect(ticket('Coto del 30')).toContainText('$ 59.000')
})

test('K04 Esc cierra la ventana del ítem sin sumarlo y el ticket sigue abierto', async () => {
  await ticket('Coto del 30').click()
  const detalle = page.getByRole('region', { name: 'Editar compra' })
  await expect(detalle.getByRole('list', { name: 'Ítems cargados' }).getByRole('listitem')).toHaveCount(5)
  await detalle.getByRole('button', { name: 'Sumar ítem' }).click()
  const ventana = page.getByRole('dialog', { name: 'Sumar ítem' })
  await ventana.getByLabel('Producto').fill('Queso')
  await page.keyboard.press('Escape')
  await expect(ventana).toHaveCount(0)
  await expect(detalle).toBeVisible()
  await expect(detalle.getByRole('list', { name: 'Ítems cargados' }).getByRole('listitem')).toHaveCount(5)
  await expect(detalle).not.toContainText('Queso')
  await expect(page.getByTestId('ticket-total')).toHaveText('$ 59.000')
})

test('K05 el menú se abre a la derecha y «Armar un menú» pone uno nuevo vacío en su lugar', async () => {
  await seccion('Menús').click()
  await expect(page.getByText('Elegí un menú o armá uno nuevo')).toBeVisible()
  await page.getByRole('button', { name: /Cena · Asado/ }).click()
  const editar = page.getByRole('region', { name: 'Editar menú' })
  await expect(editar).toBeVisible()
  await expect(editar.getByRole('group', { name: 'Vacío' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Cena · Asado/ })).toHaveAttribute('aria-current', 'true')

  await page.getByRole('button', { name: 'Armar un menú' }).click()
  const nuevo = page.getByRole('region', { name: 'Menú nuevo' })
  await expect(nuevo).toBeVisible()
  await expect(editar).toHaveCount(0)
  await expect(page.getByTestId('menu-total')).toHaveText('$ 0')
  await expect(nuevo.getByRole('group', { name: 'Vacío' })).toHaveCount(0)
  await nuevo.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByText('Elegí un menú o armá uno nuevo')).toBeVisible()
})

test('K06 en Balances, «Quién paga ahora» y la primera deuda se ven sin desplazar', async () => {
  await seccion('Balances').click()
  await expect(page.getByTestId('who-pays')).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByRole('region', { name: 'Quién paga ahora' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('region', { name: 'Deudas' }).getByRole('listitem').first()).toBeInViewport({ ratio: 1 })
})

test('K07 sin desplazamiento de costado en 1024, 1280 y 1920; a 1920 el contenido tiene un ancho máximo', async () => {
  for (const [width, height] of [
    [1024, 768],
    [1280, 800],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    for (const s of ['Menús', 'Compras', 'Balances', 'Ajustes'] as const) {
      await seccion(s).click()
      await expect(page.getByTestId('group-main')).toBeVisible()
      const r = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, ancho: window.innerWidth, main: document.querySelector('[data-testid="group-main"]')!.getBoundingClientRect().width }))
      expect(r.scroll, `${s} a ${width}`).toBeLessThanOrEqual(r.ancho)
      if (width === 1920) expect(r.main, `${s} a 1920`).toBeLessThanOrEqual(1280)
    }
    if (width === 1024) {
      // La lista de Compras muestra el título y el monto de cada ticket sin cortar.
      await seccion('Compras').click()
      for (const t of ['Coto del 30', 'Verdulería', 'Nafta']) {
        const fila = ticket(t)
        const cortes = await fila.evaluate((el) => Array.from(el.querySelectorAll('span')).filter((s) => s.scrollWidth > s.clientWidth + 1).length)
        expect(cortes, t).toBe(0)
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('K08 con el sistema en oscuro el fondo es oscuro y el texto claro; en claro, al revés', async () => {
  for (const estilo of ['a', 'b', 'c']) {
    for (const [width, height] of [
      [375, 812],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ colorScheme: 'dark' })
      await page.goto(`${groupUrl}?estilo=${estilo}`)
      await expect(page.getByTestId('who-pays')).toBeVisible()
      const oscuro = await luminancias(page)
      expect(oscuro.fondo, `oscuro ${estilo} ${width}`).toBeLessThan(0.2)
      expect(oscuro.texto, `oscuro ${estilo} ${width}`).toBeGreaterThan(0.5)
      await page.emulateMedia({ colorScheme: 'light' })
      const claro = await luminancias(page)
      expect(claro.fondo, `claro ${estilo} ${width}`).toBeGreaterThan(0.5)
      expect(claro.texto, `claro ${estilo} ${width}`).toBeLessThan(0.2)
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('G02 toda petición del navegador va a localhost:4173', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const p = await ctx.newPage()
  const afuera: string[] = []
  p.on('request', (r) => {
    if (!r.url().startsWith('http://localhost:4173/')) afuera.push(r.url())
  })
  const url = await seedGroup(p)
  await p.setViewportSize({ width: 1280, height: 800 })
  for (const estilo of ['a', 'b', 'c']) {
    await p.goto(`${url}/compras?estilo=${estilo}`)
    await p.getByRole('button', { name: /Coto del 30/ }).click()
    await p.getByRole('button', { name: 'Sumar ítem' }).click()
    await p.keyboard.press('Escape')
    await p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Balances' }).click()
    await expect(p.getByTestId('who-pays')).toBeVisible()
    await p.evaluate(() => document.fonts.ready)
  }
  expect(afuera).toEqual([])
  await ctx.close()
})
