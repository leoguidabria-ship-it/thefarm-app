// Flujos K01–K10 de la spec 003 (versión de computadora), en 1280 × 800 salvo que digan otro tamaño.
// Un solo escenario en serie sobre el grupo de muestra de `seed.ts`. Se verifica mirando la pantalla.
import { expect, test, type Page } from '@playwright/test'
import { olvidarGrupo } from './crear'
import { SEED_GROUP, seedGroup } from './seed'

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

/** Luminancia relativa (WCAG) de colores CSS cualesquiera, pasándolos por un canvas. */
async function luminanciasDe(p: Page, colores: string[]) {
  return p.evaluate((lista) => {
    const ctx = document.createElement('canvas').getContext('2d')!
    return lista.map((css) => {
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillStyle = css
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data).map((v) => {
        const c = v / 255
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    })
  }, colores)
}

async function luminancias(p: Page) {
  const body = await p.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.body).color])
  const [fondo, texto] = await luminanciasDe(p, body)
  return { fondo, texto }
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
  const leer = page.getByRole('region', { name: 'Cena · Asado' })
  await expect(leer.getByRole('region', { name: 'Qué hay' })).toContainText('Vacío')
  await leer.getByRole('button', { name: 'Editar', exact: true }).click()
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

test('K06 en Balances, el resumen y la primera deuda se ven sin desplazar', async () => {
  await seccion('Balances').click()
  await expect(page.getByRole('region', { name: 'Resumen' })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByRole('region', { name: 'Resumen' })).toBeInViewport({ ratio: 1 })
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
  for (const [width, height] of [
    [375, 812],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto(groupUrl)
    await expect(page.getByRole('region', { name: 'Resumen' })).toBeVisible()
    const oscuro = await luminancias(page)
    expect(oscuro.fondo, `oscuro ${width}`).toBeLessThan(0.2)
    expect(oscuro.texto, `oscuro ${width}`).toBeGreaterThan(0.5)
    await page.emulateMedia({ colorScheme: 'light' })
    const claro = await luminancias(page)
    expect(claro.fondo, `claro ${width}`).toBeGreaterThan(0.5)
    expect(claro.texto, `claro ${width}`).toBeLessThan(0.2)
  }
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('K09 Inicio muestra el logo que corresponde a cada fondo', async () => {
  for (const [width, height] of [
    [375, 812],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height })
    for (const [esquema, archivo] of [
      ['light', /\/logo-(?!fondo-oscuro)[^/]*\.webp$/],
      ['dark', /\/logo-fondo-oscuro-[^/]*\.webp$/],
    ] as const) {
      await page.emulateMedia({ colorScheme: esquema })
      await olvidarGrupo(page)
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Entrá a tu grupo' })).toBeVisible()
      const logo = page.getByRole('img', { name: 'La Granja' })
      await expect(logo).toBeVisible()
      await expect.poll(() => logo.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0))).toBeGreaterThan(0)
      expect(await logo.evaluate((el: HTMLImageElement) => el.currentSrc), `${esquema} ${width}`).toMatch(archivo)
    }
  }
  await page.emulateMedia({ colorScheme: 'light' })
})

test('K10 la barra lateral muestra el logo blanco, el grupo en un renglón y las secciones, sin desplazar', async () => {
  for (const [width, height] of [
    [1024, 768],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto(groupUrl)
    const lateral = page.getByTestId('sidebar')
    const logo = lateral.getByRole('img', { name: 'La Granja' })
    await expect(logo).toBeInViewport({ ratio: 1 })
    expect(await logo.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(/\/logo-fondo-oscuro-[^/]*\.webp$/)
    await expect.poll(() => logo.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth : 0))).toBeGreaterThan(0)
    await page.evaluate(() => document.fonts.ready)
    const nombre = lateral.getByRole('heading', { name: SEED_GROUP })
    const renglones = await nombre.evaluate((el) => {
      const r = document.createRange()
      r.selectNodeContents(el)
      return new Set(Array.from(r.getClientRects()).map((c) => Math.round(c.top))).size
    })
    expect(renglones, `${width}`).toBe(1)
    for (const n of ['Menús', 'Compras', 'Balances', 'Ajustes']) await expect(lateral.getByRole('link', { name: n })).toBeInViewport({ ratio: 1 })
    expect(await lateral.evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(true)
  }
})

test('G04 el foco del teclado se ve en la barra lateral', async () => {
  for (const esquema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: esquema })
    await page.goto(groupUrl)
    const compras = seccion('Compras')
    for (let i = 0; i < 5 && !(await compras.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab')
    await expect(compras).toBeFocused()
    const r = await compras.evaluate((el) => {
      const s = getComputedStyle(el)
      return { estilo: s.outlineStyle, ancho: parseFloat(s.outlineWidth), foco: s.outlineColor, fondo: getComputedStyle(el.closest('aside')!).backgroundColor }
    })
    expect(r.estilo).toBe('solid')
    expect(r.ancho).toBeGreaterThanOrEqual(2)
    const [foco, fondo] = await luminanciasDe(page, [r.foco, r.fondo])
    expect((Math.max(foco, fondo) + 0.05) / (Math.min(foco, fondo) + 0.05), esquema).toBeGreaterThanOrEqual(3)
  }
  await page.emulateMedia({ colorScheme: 'light' })
})

test('G05 un nombre de grupo muy largo no rompe la barra lateral', async () => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto(`${groupUrl}/ajustes`)
  for (const largo of ['Vacaciones de invierno en la cabaña de los primos de Bariloche', 'Supercalifragilisticoespialidosoenlachacra']) {
    await page.getByLabel('Nombre del grupo').fill(largo)
    await page.getByRole('button', { name: 'Guardar nombre' }).click()
    const lateral = page.getByTestId('sidebar')
    const caja = await lateral.getByRole('heading', { name: largo }).boundingBox()
    expect(caja!.x + caja!.width).toBeLessThanOrEqual(240)
    expect(caja!.height).toBeLessThanOrEqual(52)
    await expect(lateral.getByRole('link', { name: 'Compartir por WhatsApp' })).toBeInViewport({ ratio: 1 })
    expect(await lateral.evaluate((el) => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(true)
  }
  await page.getByLabel('Nombre del grupo').fill(SEED_GROUP)
  await page.getByRole('button', { name: 'Guardar nombre' }).click()
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('G08 ningún rótulo de opción se sale de su botón en los anchos más angostos', async () => {
  for (const [width, height] of [
    [360, 740],
    [1024, 768],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height })
    for (const [ruta, abrir, grupo] of [
      ['compras', /Nafta/, 'Modo de reparto'],
      ['menus', /Cena · Asado/, 'Tipo de comida'],
    ] as const) {
      await page.goto(`${groupUrl}/${ruta}`)
      await page.getByRole('button', { name: abrir }).click()
      if (ruta === 'menus') await page.getByRole('button', { name: 'Editar', exact: true }).click()
      const opciones = page.getByRole('group', { name: grupo })
      await expect(opciones).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const libres = await opciones.getByRole('button').evaluateAll((bs) =>
        bs.map((b) => {
          const r = document.createRange()
          r.selectNodeContents(b)
          return b.clientWidth - r.getBoundingClientRect().width
        }),
      )
      for (const libre of libres) expect(libre, `${grupo} a ${width}`).toBeGreaterThanOrEqual(0)
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('G09 los botones del detalle y los montos de la lista entran enteros a 1024', async () => {
  await page.setViewportSize({ width: 1024, height: 768 })
  for (const [ruta, abrir] of [
    ['compras', /Coto del 30/],
    ['menus', /Cena · Asado/],
  ] as const) {
    await page.goto(`${groupUrl}/${ruta}`)
    const tarjeta = page.getByRole('button', { name: abrir })
    await tarjeta.click()
    expect(await tarjeta.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    // Un menú se abre para leer: los tres botones están al editarlo.
    if (ruta === 'menus') await page.getByRole('button', { name: 'Editar', exact: true }).click()
    const panel = page.getByTestId('detail-panel')
    const caja = (await panel.boundingBox())!
    for (const n of ['Borrar', 'Cancelar', 'Guardar']) {
      const b = (await panel.getByRole('button', { name: n, exact: true }).boundingBox())!
      expect(b.x, `${n} en ${ruta}`).toBeGreaterThanOrEqual(caja.x)
      expect(b.x + b.width, `${n} en ${ruta}`).toBeLessThanOrEqual(caja.x + caja.width)
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('G10 en el celular, Esc apenas se abre el ítem no cierra el ticket', async () => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(`${groupUrl}/compras`)
  await page.getByRole('button', { name: /Coto del 30/ }).click()
  await expect(page.getByRole('dialog', { name: 'Editar compra' })).toBeVisible()
  // El toque y el Esc van en la misma tarea: es el caso más apretado posible.
  await page.getByRole('button', { name: 'Sumar ítem' }).evaluate((el: HTMLButtonElement) => {
    el.click()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  })
  await page.waitForTimeout(700)
  await expect(page.getByRole('dialog', { name: 'Editar compra' })).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('G11 lo que se escribe apenas se toca un signo de la calculadora cae al final', async () => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(`${groupUrl}/compras`)
  await page.getByRole('button', { name: 'Cargar' }).click()
  await page.getByRole('button', { name: 'Gasto' }).click()
  const monto = page.getByLabel('Monto', { exact: true })
  await monto.fill('1500')
  // Se mira en la misma tarea del toque: el cursor ya tiene que estar al final, sin esperar otro cuadro.
  const cursor = await page.getByRole('button', { name: 'Sumar (+)' }).evaluate((el: HTMLButtonElement) => {
    el.focus()
    el.click()
    const a = document.activeElement as HTMLInputElement
    return { campo: a.tagName, valor: a.value, desde: a.selectionStart, hasta: a.selectionEnd }
  })
  expect(cursor).toEqual({ campo: 'INPUT', valor: '1500+', desde: 5, hasta: 5 })
  await page.keyboard.type('2500')
  await expect(monto).toHaveValue('1500+2500')
  await page.setViewportSize({ width: 1280, height: 800 })
})

test('G02 toda petición del navegador va a la app o al emulador', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const p = await ctx.newPage()
  const afuera: string[] = []
  p.on('request', (r) => {
    // La app, el emulador de datos y el de sesiones. Nada más (C26).
    if (!['http://localhost:4173', 'http://127.0.0.1:8080', 'http://127.0.0.1:9099'].includes(new URL(r.url()).origin)) afuera.push(r.url())
  })
  const url = await seedGroup(p)
  await p.setViewportSize({ width: 1280, height: 800 })
  await p.goto(`${url}/compras`)
  await p.getByRole('button', { name: /Coto del 30/ }).click()
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  await p.keyboard.press('Escape')
  await p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Balances' }).click()
  await expect(p.getByRole('region', { name: 'Resumen' })).toBeVisible()
  await p.evaluate(() => document.fonts.ready)
  expect(afuera).toEqual([])
  await ctx.close()
})

test('G17 el logo lleva la frase: proporción 996 × 728 y texto alternativo «La Granja, new year weekend»', async () => {
  const frase = (p: Page) => p.getByRole('img', { name: 'La Granja, new year weekend', exact: true })
  const proporcion = (logo: ReturnType<typeof frase>) =>
    logo.evaluate((el: HTMLImageElement) => (el.complete ? el.naturalWidth / el.naturalHeight : 0))
  for (const [width, height] of [
    [375, 812],
    [1280, 800],
  ]) {
    await page.setViewportSize({ width, height })
    for (const esquema of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: esquema })
      await olvidarGrupo(page)
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Entrá a tu grupo' })).toBeVisible()
      const logo = frase(page)
      await expect(logo).toBeVisible()
      await expect.poll(() => proporcion(logo)).toBeGreaterThan(0)
      expect(Math.abs((await proporcion(logo)) / (996 / 728) - 1), `${esquema} ${width}`).toBeLessThanOrEqual(0.01)
    }
  }
  await page.emulateMedia({ colorScheme: 'light' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(groupUrl)
  await expect(page.getByTestId('sidebar').getByRole('img', { name: 'La Granja, new year weekend', exact: true })).toBeVisible()
  await expect.poll(() => proporcion(page.getByTestId('sidebar').getByRole('img'))).toBeGreaterThan(0)
  expect(Math.abs((await proporcion(page.getByTestId('sidebar').getByRole('img'))) / (996 / 728) - 1)).toBeLessThanOrEqual(0.01)
})

test('G20 la fecha abre el calendario tocando cualquier parte del campo, en el menú, la compra y el gasto', async () => {
  const abierto = () => page.getByLabel('Fecha').evaluate((el) => el.matches(':open'))
  const enTodoElCampo = async () => {
    const caja = (await page.getByLabel('Fecha').boundingBox())!
    for (const parte of [0.05, 0.3, 0.6, 0.93, 0.99]) {
      await page.mouse.click(caja.x + caja.width * parte, caja.y + caja.height / 2)
      await expect.poll(abierto, { message: `al ${parte * 100} % del ancho` }).toBe(true)
      await page.keyboard.press('Escape')
      await expect.poll(abierto).toBe(false)
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${groupUrl}/menus`)
  await page.getByRole('button', { name: 'Armar un menú' }).click()
  await enTodoElCampo()
  // Cerrar el calendario con Esc no cierra el formulario, y la fecha se sigue pudiendo escribir.
  await page.getByLabel('Fecha').fill('2026-12-31')
  await expect(page.getByTestId('date-display')).toHaveText('31/12/2026')
  for (const tipo of [/^Compra de despensa/, /^Gasto Lo que no va/]) {
    await page.goto(`${groupUrl}/compras`)
    await page.getByRole('button', { name: 'Cargar', exact: true }).click()
    await page.getByRole('button', { name: tipo }).click()
    await enTodoElCampo()
  }
})
