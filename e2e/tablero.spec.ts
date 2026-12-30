// Flujos T de la spec 007: el tablero, la letra y las listas, el administrador y la invitación, y un solo grupo. Cada
// prueba usa equipos nuevos. El de sin señal (T19) está en instalar.spec.ts, que es donde la app se guarda.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import { crearGrupo, desplegarSaldos, desplegarSinAsignar, enBalances, llenarCrear, olvidarGrupo } from './crear'
import { ruido } from './dibujos'

const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-lagranja/databases/(default)/documents'
const SIETE = ['Ana', 'Beto', 'Caro', 'Dani', 'Emi', 'Fede', 'Gabi']
const COMPU = { viewport: { width: 1280, height: 800 } }

const abiertos: { close: () => Promise<void> }[] = []
test.afterEach(async () => {
  for (const c of abiertos.splice(0)) await c.close()
})
async function equipo(browser: Browser, options: BrowserContextOptions = {}): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, ...options })
  abiertos.push(ctx)
  return ctx.newPage()
}

const token = (url: string) => url.split('/g/')[1].split('/')[0]
const seccion = (p: Page, name: string) => p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name })
const region = (p: Page, name: string) => p.getByRole('region', { name, exact: true })
const guardar = (p: Page) => p.getByRole('button', { name: 'Guardar', exact: true }).click()
/** Un día contado desde hoy, como lo escribe el campo de fecha. */
const dia = (desdeHoy: number) => {
  const d = new Date(Date.now() + desdeHoy * 24 * 3600 * 1000)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

async function cargar(p: Page, tipo: 'Gasto' | 'Compra de despensa') {
  await seccion(p, 'Compras').click()
  await p.getByRole('button', { name: 'Cargar' }).click()
  // Con su explicación: «Gasto» solo también nombra a un gasto de la lista.
  await p.getByRole('button', { name: tipo === 'Gasto' ? /^Gasto Lo que no va/ : /^Compra de despensa Comida/ }).click()
}

async function gasto(p: Page, titulo: string, monto: string, paga: string, fecha: string) {
  await cargar(p, 'Gasto')
  await p.getByLabel('Título', { exact: true }).fill(titulo)
  await p.getByLabel('Monto').fill(monto)
  await p.getByLabel('Quién pagó').selectOption({ label: paga })
  await p.getByLabel('Fecha').fill(fecha)
  await guardar(p)
  await expect(p.getByRole('button', { name: new RegExp(titulo) })).toBeVisible()
}

/** Un ticket de un ítem (2 unidades): lo que no vaya a un menú queda en «Sin asignar». */
async function compra(p: Page, lugar: string, producto = 'Hielo') {
  await cargar(p, 'Compra de despensa')
  await p.getByLabel('¿Dónde compraste?').fill(lugar)
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  const panel = p.getByRole('dialog', { name: 'Sumar ítem' })
  await panel.getByLabel('Producto').fill(producto)
  await panel.getByRole('button', { name: 'Súper', exact: true }).click()
  await panel.getByRole('group', { name: 'Unidad', exact: true }).getByRole('button', { name: 'u', exact: true }).click()
  await panel.getByLabel('Cantidad', { exact: true }).fill('2')
  await panel.getByRole('button', { name: 'Por unidad', exact: true }).click()
  await panel.getByLabel('Precio por unidad').fill('1500')
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  await expect(panel).toHaveCount(0)
  await guardar(p)
  await expect(p.getByRole('button', { name: new RegExp(lugar) })).toBeVisible()
}

/** Un menú de todos, que se lleva esas unidades de un producto ya comprado. */
async function menu(p: Page, titulo: string, fecha: string, producto = 'Hielo', unidades = '2') {
  await seccion(p, 'Menús').click()
  await p.getByRole('button', { name: 'Armar un menú' }).click()
  await p.getByLabel('Fecha').fill(fecha)
  await p.getByRole('group', { name: 'Tipo de comida' }).getByRole('button', { name: 'Cena' }).click()
  await p.getByLabel('Título (opcional)').fill(titulo)
  await p.getByRole('group', { name: 'Comensales' }).getByRole('button', { name: 'Todos' }).click()
  await p.getByRole('button', { name: 'Agregar ítem' }).click()
  await p.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: new RegExp(producto) }).click()
  await p.getByRole('group', { name: producto }).getByLabel('Cantidad usada').fill(unidades)
  await guardar(p)
  // Lo que ya pasó queda plegado cuando hay otros por venir.
  if (fecha < dia(0)) await p.getByRole('button', { name: /^Ya pasaron/ }).click()
  await expect(p.locator(`[data-date="${fecha}"]`)).toContainText(titulo)
}

async function borrar(p: Page, donde: 'Compras' | 'Menús', nombre: RegExp) {
  await seccion(p, donde).click()
  await p.getByRole('button', { name: nombre }).click()
  if (donde === 'Menús') await p.getByRole('button', { name: 'Editar', exact: true }).click()
  await p.getByRole('button', { name: 'Borrar' }).click()
  await expect(p.getByRole('dialog')).toHaveCount(0)
}

async function balances(p: Page) {
  await seccion(p, 'Balances').click()
  await enBalances(p)
}

/** Siete personas y seis deudas: paga Ana por todos, y por eso las otras seis le deben. */
async function sieteConSeisDeudas(p: Page): Promise<string> {
  const url = await crearGrupo(p, 'Finde de siete', SIETE)
  await compra(p, 'Almacén')
  await gasto(p, 'Alquiler', '70000', 'Ana (vos)', dia(-2))
  await gasto(p, 'Nafta', '7000', 'Beto', dia(-1))
  await gasto(p, 'Leña', '1400', 'Caro', dia(0))
  await menu(p, 'Asado', dia(1))
  await balances(p)
  await expect(region(p, 'Deudas').getByRole('button', { name: /Marcar pagado/ }).first()).toBeVisible()
  return url
}

/** Le saca el administrador a un grupo, como los que ya existían. Espera a que llegue al servidor: si se cambia antes, el grupo llega después con su administrador. */
async function sinAdministrador(url: string) {
  await expect.poll(() => adminEnElServidor(url)).toBeDefined()
  const res = await fetch(`${DOCS}/groups/${token(url)}?updateMask.fieldPaths=adminId`, { method: 'PATCH', headers: { authorization: 'Bearer owner' }, body: JSON.stringify({ fields: {} }) })
  expect(res.ok).toBe(true)
}
const adminEnElServidor = async (url: string): Promise<string | undefined> => {
  const res = await fetch(`${DOCS}/groups/${token(url)}`, { headers: { authorization: 'Bearer owner' } })
  return ((await res.json()) as { fields?: { adminId?: { stringValue: string } } }).fields?.adminId?.stringValue
}

/** El enlace de WhatsApp lleva un solo parámetro, el mensaje de la spec, con un solo enlace: el del grupo. */
async function invitacionCorrecta(href: string | null, grupo: string, url: string) {
  const u = new URL(href ?? '')
  expect(u.origin + u.pathname).toBe('https://wa.me/')
  expect([...u.searchParams.keys()]).toEqual(['text'])
  const texto = u.searchParams.get('text') ?? ''
  expect(texto).toBe(`Te sumo a «${grupo}» en La Granja 🌞\nAcá cargamos las compras y vemos quién le paga a quién. Tocá el enlace y elegí tu nombre:\n${url}`)
  expect(texto.match(/https?:\/\/\S+/g)).toEqual([url])
}

test('T11 la letra de títulos, texto y botones es Figtree, sin estirar y sin pedirla afuera', async ({ browser }) => {
  const p = await equipo(browser)
  const pedidos: string[] = []
  p.on('request', (r) => pedidos.push(r.url()))
  await crearGrupo(p, 'Finde con letra', ['Ana', 'Beto'])
  await gasto(p, 'Nafta', '9000', 'Ana (vos)', dia(0))
  await balances(p)
  const letras = () =>
    p.evaluate(() =>
      Array.from(document.querySelectorAll('h1, h2, h3, p, button, a, strong, input, label'))
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => {
          const s = getComputedStyle(el)
          return `${s.fontFamily.split(',')[0].replaceAll('"', '')} ${s.fontStretch}`
        }),
    )
  for (const ruta of ['', '/ajustes', '/invitar']) {
    if (ruta) await p.goto(`${p.url().replace(/\/(ajustes|invitar)$/, '')}${ruta}`)
    await expect(p.getByRole('heading').first()).toBeVisible()
    const vistas = await letras()
    expect(vistas.length).toBeGreaterThan(5)
    expect([...new Set(vistas)]).toEqual(['Figtree Variable 100%'])
  }
  expect(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px "Figtree Variable"')))).toBe(true)
  // Todo sale de la app o del emulador.
  expect(pedidos.filter((u) => !/^(data:|blob:|https?:\/\/(localhost|127\.0\.0\.1)[:/])/.test(u))).toEqual([])
})

test('T12 con 7 personas las listas son compactas y ninguna tarjeta tiene sombra', async ({ browser }) => {
  test.setTimeout(90_000)
  const p = await equipo(browser)
  const url = await sieteConSeisDeudas(p)
  const altos = async (filas: ReturnType<Page['locator']>) => (await filas.all()).length && Promise.all((await filas.all()).map(async (f) => Math.round((await f.boundingBox())!.height * 10) / 10))
  const sombras = () => p.evaluate(() => Array.from(document.querySelectorAll('body *')).filter((el) => getComputedStyle(el).boxShadow !== 'none').map((el) => el.outerHTML.slice(0, 80)))
  const entre = (vistos: unknown, cuantos: number, hasta: number) => {
    const lista = vistos as number[]
    expect(lista).toHaveLength(cuantos)
    for (const alto of lista) {
      expect(alto).toBeGreaterThanOrEqual(44)
      expect(alto).toBeLessThanOrEqual(hasta)
    }
  }
  for (const [width, height] of [
    [375, 812],
    [1280, 800],
  ]) {
    await p.setViewportSize({ width, height })
    await p.goto(url)
    await enBalances(p)
    if (width === 375) await region(p, 'Deudas').getByRole('button', { name: 'Ver las 6' }).click()
    await desplegarSaldos(p)
    // En la computadora son fichas de dos renglones.
    entre(await altos(region(p, 'Saldos').locator('li')), 7, width === 375 ? 48 : 60)
    entre(await altos(region(p, 'Deudas').locator('li')), 6, 60)
    entre(await altos(region(p, 'Últimas compras').locator('li')), 3, 60)
    expect(await sombras()).toEqual([])
    await p.goto(`${url}/ajustes`)
    await expect(region(p, 'Participantes')).toBeVisible()
    entre(await altos(region(p, 'Participantes').locator('li')), 7, 60)
    expect(await sombras()).toEqual([])
  }
  // Lo que se toca de «Marcar pagado» mide 44 px, aunque el botón se vea chico.
  await p.setViewportSize({ width: 375, height: 812 })
  await p.goto(url)
  const pagado = region(p, 'Deudas').getByRole('button', { name: /^Marcar pagado/ }).first()
  await expect(pagado).toHaveText('Marcar pagado')
  const caja = (await pagado.boundingBox())!
  expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44)
})

test('T13 Balances es la primera sección en las dos barras y la que abre el enlace; a 360 entran las seis', async ({ browser }) => {
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde del orden', ['Ana', 'Beto'])
  const orden = ['Balances', 'Compras', 'Menús', 'Actividad', 'Ajustes', 'Resumen']
  await p.setViewportSize({ width: 360, height: 640 })
  await p.goto(url)
  await enBalances(p)
  await expect(p.getByTestId('bottom-nav').getByRole('link')).toHaveText(orden)
  await expect(p.getByTestId('bottom-nav').getByRole('link', { name: 'Balances' })).toHaveAttribute('aria-current', 'page')
  for (const link of await p.getByTestId('bottom-nav').getByRole('link').all()) await expect(link).toBeInViewport({ ratio: 1 })
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)

  await p.setViewportSize(COMPU.viewport)
  await expect(p.getByTestId('sidebar').getByRole('navigation').getByRole('link')).toHaveText(orden)
  await expect(p.getByTestId('sidebar').getByRole('link', { name: 'Balances' })).toHaveAttribute('aria-current', 'page')
})

test('T14 en la computadora, con 7 personas y 6 deudas, el tablero entra sin desplazar, con «Sin asignar» a la vista', async ({ browser }) => {
  test.setTimeout(90_000)
  const p = await equipo(browser, COMPU)
  await sieteConSeisDeudas(p)
  const sobra = () => p.evaluate(() => document.documentElement.scrollHeight - innerHeight)
  // La segunda medida es la ventana de Leo (2026-12-24): la barra del navegador y la de tareas le sacan alto.
  const entero = async (...ademas: string[]) => {
    for (const viewport of [COMPU.viewport, { width: 1512, height: 680 }]) {
      await p.setViewportSize(viewport)
      await expect.poll(sobra).toBeLessThanOrEqual(0)
      await expect(region(p, 'Quién paga ahora')).toHaveCount(0)
      for (const nombre of ['Resumen', 'Deudas', 'Saldos', 'Últimas compras', 'Qué se come', ...ademas]) await expect(region(p, nombre)).toBeInViewport({ ratio: 1 })
      await expect(region(p, 'Deudas').getByRole('listitem')).toHaveCount(6)
      await expect(region(p, 'Saldos').getByRole('listitem')).toHaveCount(7)
    }
  }
  await entero()
  // Con un producto sin asignar, se ve entero y con sus opciones.
  await compra(p, 'Coto', 'Carbón')
  await balances(p)
  await entero('Sin asignar')
  const sin = region(p, 'Sin asignar')
  await expect(sin.getByRole('button', { name: 'Se lo queda quien lo compró' })).toBeInViewport({ ratio: 1 })
  // Con varios, un renglón cada uno; se abre el que se toca, y de a uno.
  for (const producto of ['Fideos', 'Tomate', 'Queso']) await compra(p, `Super ${producto}`, producto)
  await balances(p)
  await entero('Sin asignar')
  await expect(sin.getByRole('listitem')).toHaveCount(4)
  await expect(sin.getByRole('button', { name: 'Repartir entre…' })).toHaveCount(0)
  await sin.getByRole('button', { name: /^Queso/ }).click()
  await sin.getByRole('button', { name: /^Fideos/ }).click()
  await expect(sin.getByRole('button', { name: 'Repartir entre…' })).toHaveCount(1)
  await expect(sin.getByRole('listitem', { name: 'Fideos' }).getByRole('button', { name: 'Repartir entre…' })).toBeVisible()
  // El recuadro no se corta, y las opciones del último quedan a la vista aunque la lista se deslice.
  // El orden entre compras es el de sus identificadores, al azar: el último puede ser el que ya está abierto.
  const ultimo = sin.getByRole('listitem').last()
  if (!(await ultimo.getByRole('button', { name: 'Repartir entre…' }).count())) await ultimo.getByRole('button').click()
  await expect(ultimo.getByRole('button', { name: 'Repartir entre…' })).toBeVisible()
  await expect(sin).toBeInViewport({ ratio: 1 })
  await expect(sin.getByRole('button', { name: 'Se lo queda quien lo compró' })).toBeInViewport({ ratio: 1 })
  expect(await sobra()).toBeLessThanOrEqual(0)
  // El desglose flota sobre el tablero, entero en la pantalla, y se cierra con Escape o tocando afuera.
  const desglose = region(p, 'Saldos').getByLabel('Desglose del saldo')
  const fichas = region(p, 'Saldos').getByRole('listitem').getByRole('button')
  for (const ficha of [fichas.first(), fichas.last()]) {
    await ficha.click()
    await expect(desglose).toHaveCount(1)
    await expect(desglose).toBeInViewport({ ratio: 1 })
    expect(await sobra()).toBeLessThanOrEqual(0)
  }
  await p.keyboard.press('Escape')
  await expect(desglose).toHaveCount(0)
  await fichas.first().click()
  await region(p, 'Resumen').click()
  await expect(desglose).toHaveCount(0)
})

test('T15 saldos ordenados, últimas compras y lo que se come como lo cargado, sin la Papelera; en el celular, 3 deudas y «Ver las 6»', async ({ browser }) => {
  test.setTimeout(90_000)
  const p = await equipo(browser)
  await sieteConSeisDeudas(p)
  await compra(p, 'Verdulería', 'Tomate')
  await menu(p, 'Ya pasó', dia(-1), 'Tomate', '1')
  await menu(p, 'Tirado', dia(0), 'Tomate', '1')
  await borrar(p, 'Menús', /Tirado/)
  await gasto(p, 'Fiambre', '700', 'Ana (vos)', dia(0))
  await gasto(p, 'Borrado', '700', 'Ana (vos)', dia(0))
  await borrar(p, 'Compras', /Borrado/)
  await balances(p)

  await desplegarSaldos(p)
  const importes = await region(p, 'Saldos').locator('li strong').allInnerTexts()
  const numeros = importes.map((t) => BigInt(t.replace(/[−–]/g, '-').replace(/[^\d-]/g, '') || '0'))
  expect(numeros).toHaveLength(7)
  expect(numeros).toEqual([...numeros].sort((a, b) => (a === b ? 0 : a > b ? -1 : 1)))
  await expect(region(p, 'Saldos').locator('li').first()).toContainText('Ana')

  const ultimas = region(p, 'Últimas compras').getByRole('listitem')
  await expect(ultimas).toHaveCount(3)
  await expect(ultimas).toContainText(['Fiambre', 'Verdulería', 'Leña'])
  await expect(ultimas.nth(2)).toContainText(`Caro · ${dia(0).slice(8)}/${dia(0).slice(5, 7)}`)
  await expect(region(p, 'Qué se come')).toContainText('Mañana cenamos · comen los 7')
  await expect(region(p, 'Qué se come').getByRole('heading')).toHaveText('Asado')
  await expect(p.getByText(/Borrado|Tirado|Ya pasó/)).toHaveCount(0)

  const deudas = region(p, 'Deudas')
  await expect(deudas.getByRole('listitem')).toHaveCount(3)
  await deudas.getByRole('button', { name: 'Ver las 6' }).click()
  await expect(deudas.getByRole('listitem')).toHaveCount(6)
  await deudas.getByRole('button', { name: 'Ver menos' }).click()
  await expect(deudas.getByRole('listitem')).toHaveCount(3)

  await ultimas.first().getByRole('link').click()
  await expect(p.getByRole('heading', { name: 'Compras', exact: true })).toBeVisible()
  await balances(p)
  await region(p, 'Qué se come').getByRole('link').first().click()
  await expect(p.getByRole('dialog', { name: 'Cena · Asado' })).toContainText('Hielo')
  await p.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await expect(p.getByRole('heading', { name: 'Menús', exact: true })).toBeVisible()
  await balances(p)
  // «Cargar» abre la misma elección que en Compras.
  await p.getByRole('button', { name: 'Cargar', exact: true }).click()
  const eleccion = p.getByRole('dialog', { name: '¿Qué querés cargar?' })
  await expect(eleccion.getByRole('button')).toContainText(['Compra de despensa', 'Gasto', 'Transferencia'])
  await expect(eleccion.getByRole('button', { name: /^Ingreso/ })).toHaveCount(0)
  // Cada una dice para qué sirve, también a un lector de pantalla: el renglón es parte del nombre del botón.
  for (const nombre of [/^Compra de despensa .*para los menús/, /^Gasto .*la leña, el hielo o el pan/, /^Transferencia .*saldar lo que debe/])
    await expect(eleccion.getByRole('button', { name: nombre })).toBeVisible()
})

test('T16 quien crea queda administrador y lo invita por WhatsApp con un solo enlace', async ({ browser }) => {
  const p = await equipo(browser)
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await llenarCrear(p, 'Finde & asado', ['Ana', 'Beto'])
  const url = p.url().replace(/\/invitar$/, '')
  await expect(p.getByRole('heading', { name: '¿Quién sos?' })).toHaveCount(0)
  const boton = p.getByRole('link', { name: 'Compartir por WhatsApp' })
  await expect(boton).toHaveAttribute('target', '_blank')
  await invitacionCorrecta(await boton.getAttribute('href'), 'Finde & asado', url)
  await p.getByRole('button', { name: 'Copiar el enlace' }).click()
  await expect(p.getByRole('status').or(p.getByText('Enlace copiado')).first()).toContainText('Enlace copiado')
  expect(await p.evaluate(() => navigator.clipboard.readText())).toBe(url)

  // El mismo mensaje arriba en el celular, en Ajustes y en la barra lateral.
  await p.getByRole('link', { name: 'Ir a Balances' }).click()
  await enBalances(p)
  await invitacionCorrecta(await p.locator('header').getByRole('link', { name: 'Compartir por WhatsApp' }).getAttribute('href'), 'Finde & asado', url)
  // Un grupo recién creado invita a cargar la primera compra, sin tarjetas vacías.
  await expect(region(p, 'Saldos')).toHaveCount(0)
  await p.getByRole('button', { name: 'Cargar la primera compra' }).click()
  await expect(p.getByRole('dialog', { name: '¿Qué querés cargar?' })).toBeVisible()
  await p.goto(`${url}/ajustes`)
  await invitacionCorrecta(await region(p, 'Compartir').getByRole('link', { name: 'Compartir por WhatsApp' }).getAttribute('href'), 'Finde & asado', url)
  await p.setViewportSize(COMPU.viewport)
  await invitacionCorrecta(await p.getByTestId('sidebar').getByRole('link', { name: 'Compartir por WhatsApp' }).getAttribute('href'), 'Finde & asado', url)
})

test('T17 quien no administra no invita ni maneja el grupo, y sí carga, edita y borra una compra', async ({ browser }) => {
  const ana = await equipo(browser)
  const url = await crearGrupo(ana, 'Finde de dos', ['Ana', 'Beto'])
  const beto = await equipo(browser)
  await beto.goto(url)
  await expect(beto.getByRole('heading', { name: '¿Quién sos?' })).toBeVisible()
  await expect(beto.getByText('¿No estás en la lista? Pedile a Ana que te sume')).toBeVisible()
  await expect(beto.getByRole('textbox')).toHaveCount(0)
  await expect(beto.getByRole('button', { name: 'Sumarme' })).toHaveCount(0)
  await beto.getByRole('button', { name: 'Beto' }).click()
  await enBalances(beto)

  const sinInvitar = () => expect(beto.getByRole('link', { name: 'Compartir por WhatsApp' })).toHaveCount(0)
  await sinInvitar()
  await beto.goto(`${url}/invitar`)
  await expect(beto).toHaveURL(url)
  await beto.setViewportSize(COMPU.viewport)
  await enBalances(beto)
  await sinInvitar()
  await beto.setViewportSize({ width: 375, height: 812 })

  await seccion(beto, 'Ajustes').click()
  await expect(region(beto, 'Participantes').getByRole('listitem')).toContainText(['Ana · administra', 'Beto (vos)'])
  await expect(region(beto, 'Administrador')).toContainText('Administra el grupo Ana')
  await sinInvitar()
  await expect(region(beto, 'Compartir')).toHaveCount(0)
  await expect(region(beto, 'Grupo')).toHaveCount(0)
  for (const nombre of [/Copiar el enlace/, /Guardar nombre/, /Sumar participante/, /Renombrar/, /Desactivar/, /Reactivar/, /administraci/i, /Ser administrador/]) {
    await expect(beto.getByRole('button', { name: nombre })).toHaveCount(0)
  }
  await expect(beto.getByLabel('Nombre del grupo')).toHaveCount(0)
  await expect(beto.getByLabel('Sumar un participante')).toHaveCount(0)

  await compra(beto, 'Coto')
  await beto.getByRole('button', { name: /Coto/ }).click()
  await beto.getByLabel('¿Dónde compraste?').fill('Coto del centro')
  await guardar(beto)
  await expect(beto.getByRole('button', { name: /Coto del centro/ })).toBeVisible()
  await borrar(beto, 'Compras', /Coto del centro/)
  await expect(beto.getByRole('button', { name: /Coto del centro/ })).toHaveCount(0)
})

test('T18 un grupo sin administrador funciona como antes, se puede tomar y pasar la administración', async ({ browser }) => {
  const ana = await equipo(browser)
  const url = await crearGrupo(ana, 'Finde de antes', ['Ana', 'Beto'])
  await sinAdministrador(url)
  const beto = await equipo(browser)
  await beto.goto(url)
  await expect(beto.getByLabel('¿No estás en la lista? Sumate con tu nombre')).toBeVisible()
  await beto.getByRole('button', { name: 'Beto' }).click()
  await enBalances(beto)

  await seccion(ana, 'Ajustes').click()
  await expect(region(ana, 'Administrador')).toContainText('Este grupo no tiene administrador')
  for (const equipoDe of [ana, beto]) {
    await seccion(equipoDe, 'Ajustes').click()
    await expect(region(equipoDe, 'Compartir')).toBeVisible()
    await expect(equipoDe.getByLabel('Nombre del grupo')).toBeVisible()
    await expect(equipoDe.getByRole('button', { name: 'Sumar participante' })).toBeVisible()
    await expect(equipoDe.getByRole('button', { name: 'Renombrar a Ana' })).toBeVisible()
  }

  // Pide confirmar: cancelar no cambia nada.
  await ana.getByRole('button', { name: 'Ser administrador' }).click()
  await ana.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  expect(await adminEnElServidor(url)).toBeUndefined()
  await ana.getByRole('button', { name: 'Ser administrador' }).click()
  await ana.getByRole('dialog').getByRole('button', { name: 'Ser administrador' }).click()
  await expect(region(ana, 'Administrador')).toContainText('Administrás este grupo')
  await expect(region(beto, 'Administrador')).toContainText('Administra el grupo Ana')
  await expect(region(beto, 'Compartir')).toHaveCount(0)
  await expect.poll(() => adminEnElServidor(url)).toBeDefined()
  const deAna = await adminEnElServidor(url)

  await ana.getByRole('button', { name: 'Pasar la administración' }).click()
  await ana.getByRole('dialog').getByRole('button', { name: 'Beto' }).click()
  await ana.getByRole('dialog').getByRole('button', { name: 'Pasar', exact: true }).click()
  await expect(region(ana, 'Administrador')).toContainText('Administra el grupo Beto')
  await expect(region(ana, 'Compartir')).toHaveCount(0)
  await expect(region(beto, 'Administrador')).toContainText('Administrás este grupo')
  await expect(region(beto, 'Compartir')).toBeVisible()
  await expect.poll(() => adminEnElServidor(url)).not.toBe(deAna)
  // Las dos líneas llegaron a Actividad: las reglas las aceptaron.
  await seccion(beto, 'Actividad').click()
  await expect(beto.getByText('Ana tomó la administración del grupo')).toBeVisible()
  await expect(beto.getByText('Ana le pasó la administración del grupo a Beto')).toBeVisible()
  await expect(beto.getByText(/no se pudo guardar/i)).toHaveCount(0)
})

test('T20 en un equipo hay un solo grupo: se abre solo, el último gana, y si no existe se puede volver a entrar', async ({ browser }) => {
  const p = await equipo(browser)
  const soloEntrar = async () => {
    await expect(p.getByRole('heading', { name: 'Entrá a tu grupo' })).toBeVisible()
    await expect(p.getByLabel('Enlace del grupo')).toBeVisible()
    await expect(p.getByRole('button', { name: /Crear/ })).toHaveCount(0)
    await expect(p.locator('a[href="/crear"]')).toHaveCount(0)
  }
  const sinInicio = async () => {
    await expect(p.getByText(/Recientes|Crear un grupo/)).toHaveCount(0)
    await expect(p.locator('a[href="/"], a[href="/crear"]')).toHaveCount(0)
  }
  await p.goto('/')
  await soloEntrar()

  const primero = await crearGrupo(p, 'El primero', ['Ana', 'Beto'])
  await p.goto('/')
  await expect(p).toHaveURL(primero)
  await enBalances(p)
  await sinInicio()
  await p.setViewportSize(COMPU.viewport)
  await sinInicio()
  await p.setViewportSize({ width: 375, height: 812 })

  const segundo = await crearGrupo(p, 'El segundo', ['Caro', 'Dani'])
  await p.goto('/')
  await expect(p).toHaveURL(segundo)
  await p.goto(primero)
  await enBalances(p)
  await p.goto('/')
  await expect(p).toHaveURL(primero)

  // El último grupo del equipo ya no existe.
  const falso = 'NoExisteNoExisteNo0000'
  await p.evaluate((t) => {
    const lista = JSON.parse(localStorage.getItem('lagranja/recent') ?? '[]') as unknown[]
    localStorage.setItem('lagranja/recent', JSON.stringify([{ token: t, name: 'Fantasma' }, ...lista]))
  }, falso)
  await p.goto('/')
  await expect(p.getByText('El grupo que tenías en este equipo ya no existe')).toBeVisible()
  await soloEntrar()
  await expect(p).toHaveURL(/\/$/)
  expect(await p.evaluate(() => localStorage.getItem('lagranja/recent'))).not.toContain(falso)

  // Un enlace cortado, que este equipo no tenía, sigue diciendo que no existe.
  await olvidarGrupo(p)
  await p.goto(`/g/${falso}`)
  await expect(p.getByRole('heading', { name: 'Este grupo no existe' })).toBeVisible()
  await p.getByRole('link', { name: 'Ir al inicio' }).click()
  await soloEntrar()
})

/** Un ticket como los del súper: muchos productos, ninguno todavía en un menú. Cada uno, 1 u a $ 1.000. */
async function ticketLargo(p: Page, productos: number) {
  await cargar(p, 'Compra de despensa')
  await p.getByLabel('¿Dónde compraste?').fill('Súper')
  const panel = p.getByRole('dialog', { name: 'Sumar ítem' })
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  for (let i = 1; i <= productos; i++) {
    await panel.getByLabel('Producto').fill(`Producto ${i}`)
    await panel.getByRole('button', { name: 'Súper', exact: true }).click()
    await panel.getByRole('group', { name: 'Unidad', exact: true }).getByRole('button', { name: 'u', exact: true }).click()
    await panel.getByLabel('Cantidad', { exact: true }).fill('1')
    await panel.getByRole('button', { name: 'Por unidad', exact: true }).click()
    await panel.getByLabel('Precio por unidad').fill('1000')
    await panel.getByRole('button', { name: i < productos ? 'Listo y otro' : 'Listo', exact: true }).click()
    if (i < productos) await expect(panel.getByLabel('Producto')).toHaveValue('')
  }
  await expect(panel).toHaveCount(0)
  await guardar(p)
  await expect(p.getByRole('button', { name: /Súper/ }).first()).toBeVisible()
}

test('T22 en el celular «Sin asignar» arranca plegado en un renglón, y desplegado deja resolver sin plegarse', async ({ browser }) => {
  test.setTimeout(90_000)
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde de compras', SIETE)
  await gasto(p, 'Nafta', '7000', 'Ana (vos)', dia(0))
  await ticketLargo(p, 12)

  const sin = region(p, 'Sin asignar')
  const ver = sin.getByRole('button', { name: 'Ver lo que está sin asignar' })
  for (const [width, height] of [
    [360, 640],
    [375, 812],
  ]) {
    await p.setViewportSize({ width, height })
    await p.goto(url)
    await enBalances(p)
    await expect(ver).toHaveAttribute('aria-expanded', 'false')
    await expect(ver).toContainText('Ver')
    await expect(sin).toContainText('12 productos')
    await expect(p.getByTestId('unassigned-total')).toHaveText('$ 12.000')
    await expect(p.getByTestId('unassigned-total')).toBeVisible()
    await expect(sin.getByRole('listitem')).toHaveCount(0)
    expect((await sin.boundingBox())!.height).toBeLessThanOrEqual(72)
    const toque = (await ver.boundingBox())!
    expect(Math.min(toque.width, toque.height)).toBeGreaterThanOrEqual(44)
  }
  // A 375 × 812, sin desplazar: el resumen y dónde empiezan las deudas.
  expect(await p.evaluate(() => window.scrollY)).toBe(0)
  await expect(region(p, 'Quién paga ahora')).toHaveCount(0)
  await expect(region(p, 'Resumen')).toBeInViewport({ ratio: 1 })
  await expect(region(p, 'Deudas').getByRole('heading', { name: 'Quién le paga a quién' })).toBeInViewport({ ratio: 1 })

  await desplegarSinAsignar(p)
  const ocultar = sin.getByRole('button', { name: 'Ocultar lo que está sin asignar' })
  await expect(ocultar).toHaveAttribute('aria-expanded', 'true')
  await expect(sin).toContainText('Mientras no se asigne, lo absorbe quien lo compró')
  await expect(sin.getByRole('listitem')).toHaveCount(12)
  for (const accion of ['Asignar a un menú', 'Repartir entre…', 'Se lo queda quien lo compró']) await expect(sin.getByRole('button', { name: accion })).toHaveCount(12)
  await sin.getByRole('listitem', { name: 'Producto 3', exact: true }).getByRole('button', { name: 'Se lo queda quien lo compró' }).click()
  await expect(sin.getByRole('listitem')).toHaveCount(11)
  await expect(ocultar).toHaveAttribute('aria-expanded', 'true')
  await expect(sin).toContainText('11 productos')
  await expect(p.getByTestId('unassigned-total')).toHaveText('$ 11.000')
  await ocultar.click()
  await expect(sin.getByRole('listitem')).toHaveCount(0)
})

test('T23 primero los menús y después las compras: un menú se guarda sin ítems y se le asignan desde Balances o abriéndolo', async ({ browser }) => {
  test.setTimeout(90_000)
  const p = await equipo(browser)
  await crearGrupo(p, 'Finde planeado', ['Ana', 'Beto'])
  await seccion(p, 'Menús').click()
  await expect(p.getByText('Podés armarlos ahora y asignarles las compras después')).toBeVisible()
  for (const [titulo, fecha] of [['Asado', dia(1)], ['Pastas', dia(2)]]) {
    await p.getByRole('button', { name: 'Armar un menú' }).click()
    await p.getByLabel('Fecha').fill(fecha)
    await p.getByLabel('Título (opcional)').fill(titulo)
    await expect(p.getByText('Podés guardarlo sin ítems')).toBeVisible()
    await guardar(p)
    const tarjeta = p.locator(`[data-date="${fecha}"]`)
    await expect(tarjeta).toContainText(titulo)
    await expect(tarjeta).toContainText('Sin compras asignadas')
    await expect(tarjeta).not.toContainText('$')
  }
  // Sin compras no mueve la plata, y Balances ya anuncia el próximo.
  await balances(p)
  await expect(region(p, 'Qué se come')).toContainText('Mañana almorzamos')
  await expect(region(p, 'Qué se come').getByRole('heading')).toHaveText('Asado')
  await expect(region(p, 'Deudas')).toContainText('No hay deudas pendientes')
  await seccion(p, 'Actividad').click()
  await expect(p.getByText(/Ana cargó el menú «Almuerzo · Asado»/)).not.toContainText('$')

  // Una compra, desde «Sin asignar» (2 unidades a $ 1.500).
  await compra(p, 'Coto', 'Carbón')
  await balances(p)
  await desplegarSinAsignar(p)
  await region(p, 'Sin asignar').getByRole('button', { name: 'Asignar a un menú' }).click()
  await p.getByRole('dialog', { name: 'Asignar a un menú' }).getByRole('button', { name: /Asado/ }).click()
  await expect(region(p, 'Sin asignar')).toHaveCount(0)
  await expect(region(p, 'Deudas')).toContainText('$ 1.500')
  // Otra, abriendo el menú.
  await compra(p, 'Almacén', 'Fideos')
  await seccion(p, 'Menús').click()
  await p.getByRole('button', { name: /Pastas/ }).click()
  await p.getByRole('button', { name: 'Editar', exact: true }).click()
  await p.getByRole('button', { name: 'Agregar ítem' }).click()
  await p.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: /Fideos/ }).click()
  await guardar(p)
  await expect(p.locator(`[data-date="${dia(1)}"]`)).toContainText('Carbón 2 u')
  await expect(p.locator(`[data-date="${dia(2)}"]`)).toContainText('Fideos 2 u')
  await expect(p.getByText('Sin compras asignadas')).toHaveCount(0)

  // Sin comensales sigue sin guardarse.
  await p.getByRole('button', { name: 'Armar un menú' }).click()
  await p.getByRole('group', { name: 'Comensales' }).getByRole('button', { name: 'Ninguno' }).click()
  await p.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(p.getByRole('alert')).toContainText('Elegí quiénes comen')
})

/** Menús sin compras, como los arma quien planea el finde. */
async function planear(p: Page, menus: [titulo: string, comida: 'Almuerzo' | 'Cena', fecha: string][]) {
  await seccion(p, 'Menús').click()
  for (const [titulo, comida, fecha] of menus) {
    await p.getByRole('button', { name: 'Armar un menú' }).click()
    await p.getByLabel('Fecha').fill(fecha)
    await p.getByRole('group', { name: 'Tipo de comida' }).getByRole('button', { name: comida }).click()
    await p.getByLabel('Título (opcional)').fill(titulo)
    await guardar(p)
    await expect(p.locator(`[data-date="${fecha}"]`)).toContainText(titulo)
  }
}
/** Pone el reloj del equipo a esa hora, como si se volviera a la app. */
async function alas(p: Page, fecha: string, hora: string) {
  await p.clock.setFixedTime(new Date(`${fecha}T${hora}:00`))
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
}

test('T24 arriba de Balances va lo que se come: el almuerzo hasta las 15 y después la cena, con su foto, y cambia con la app abierta', async ({ browser }) => {
  test.setTimeout(90_000)
  const p = await equipo(browser)
  await crearGrupo(p, 'Finde planeado', ['Ana', 'Beto'])
  await expect(region(p, 'Qué se come')).toHaveCount(0)
  await planear(p, [['Pizzas a la parrilla', 'Almuerzo', dia(1)], ['Pollo al horno', 'Cena', dia(1)], ['Sorrentinos', 'Almuerzo', dia(2)]])
  await balances(p)
  const comida = region(p, 'Qué se come')
  const foto = comida.getByTestId('menu-photo')
  const muestra = async (cuando: string, titulo: string, sigue: string | null) => {
    await expect(comida).toContainText(`${cuando} · comen los 2`)
    await expect(comida.getByRole('heading')).toHaveText(titulo)
    if (sigue) await expect(comida).toContainText(sigue)
    else await expect(comida.getByRole('link')).toHaveCount(1)
  }
  await muestra('Mañana almorzamos', 'Pizzas a la parrilla', 'Mañana a la noche: Pollo al horno')
  await alas(p, dia(1), '00:10')
  await muestra('Hoy almorzamos', 'Pizzas a la parrilla', 'A la noche: Pollo al horno')
  await expect.poll(() => foto.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(900)
  await alas(p, dia(1), '14:59')
  await muestra('Hoy almorzamos', 'Pizzas a la parrilla', 'A la noche: Pollo al horno')
  await alas(p, dia(1), '15:00')
  // La app no tiene una foto para ese plato: queda el fondo azul, con lo mismo escrito.
  await muestra('Esta noche cenamos', 'Pollo al horno', 'Mañana al mediodía: Sorrentinos')
  await expect(foto).toHaveCount(0)
  await alas(p, dia(2), '09:00')
  await muestra('Hoy almorzamos', 'Sorrentinos', null)
  await expect(foto).toBeVisible()
  await alas(p, dia(2), '15:00')
  await expect(comida).toHaveCount(0)

  // En el celular la foto pasa por debajo de la cabecera, que recupera su fondo al bajar.
  await alas(p, dia(1), '12:00')
  const cabecera = p.getByRole('banner')
  await expect(cabecera).toHaveAttribute('data-over-photo', '')
  expect((await comida.boundingBox())!.y).toBe(0)
  await p.setViewportSize({ width: 375, height: 420 })
  await p.mouse.move(180, 300)
  await p.mouse.wheel(0, 2_000)
  await expect(cabecera).not.toHaveAttribute('data-over-photo')
})

test('T25 Menús empieza por hoy, pliega lo que ya pasó y abre cada menú para leer', async ({ browser }) => {
  test.setTimeout(90_000)
  const p = await equipo(browser)
  await crearGrupo(p, 'Finde planeado', ['Ana', 'Beto'])
  await planear(p, [['Asado', 'Almuerzo', dia(0)], ['Pastas', 'Cena', dia(1)], ['Picada', 'Cena', dia(2)]])
  const encabezados = p.getByTestId('group-main').getByRole('heading', { level: 3 })
  await expect(encabezados).toHaveText([/^Hoy, /, /^Mañana, /, /^(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo) \d\d\/\d\d$/])
  await expect(p.getByRole('button', { name: /Ya pasaron/ })).toHaveCount(0)
  await alas(p, dia(2), '10:00')
  await expect(encabezados).toHaveText([/^Hoy, /])
  const pasaron = p.getByRole('button', { name: 'Ya pasaron · 2 menús' })
  await expect(p.getByRole('button', { name: /Pastas/ })).toHaveCount(0)
  await pasaron.click()
  await expect(encabezados).toHaveText([/^Hoy, /, /^(?!Ayer)/, /^Ayer, /])

  await p.getByRole('button', { name: /Pastas/ }).click()
  const leer = p.getByRole('dialog', { name: 'Cena · Pastas' })
  await expect(leer).toContainText('Todavía no tiene compras asignadas')
  await expect(region(p, 'Quiénes comen')).toContainText('Comen 2')
  await expect(region(p, 'Quiénes comen').getByRole('listitem')).toHaveText([/Ana/, /Beto/])
  await expect(leer.getByRole('textbox')).toHaveCount(0)
  await leer.getByRole('button', { name: 'Editar', exact: true }).click()
  await expect(p.getByLabel('Título (opcional)')).toHaveValue('Pastas')
  await p.getByRole('button', { name: 'Cancelar', exact: true }).click()
  // Cuando pasaron todos no hay nada que desplegar: se ven.
  await alas(p, dia(9), '10:00')
  await expect(pasaron).toHaveCount(0)
  await expect(encabezados).toHaveCount(3)
})

test('T26 un menú puede llevar la foto del grupo: se achica entera, la ven todos, sobrevive a una edición y se puede quitar', async ({ browser }) => {
  test.setTimeout(90_000)
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde planeado', ['Ana', 'Beto'])
  await planear(p, [['Milanesas', 'Cena', dia(1)]])
  const abrir = async () => {
    await p.getByRole('button', { name: /Milanesas/ }).click()
    await expect(p.getByRole('dialog', { name: 'Cena · Milanesas' })).toBeVisible()
  }
  const editar = () => p.getByRole('button', { name: 'Editar', exact: true }).click()
  // El crédito de la foto de la app no va en el menú: está en Ajustes.
  await abrir()
  await expect(p.getByRole('dialog').getByTestId('menu-photo')).toHaveAttribute('src', /milanesa/)
  await expect(p.getByText(/Gobierno de la Ciudad|CC BY/)).toHaveCount(0)
  await editar()
  const campo = region(p, 'Foto del menú')
  const elegir = async (name: string, mimeType: string, buffer: Buffer) => {
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), campo.getByRole('button', { name: 'Cambiar foto' }).click()])
    await chooser.setFiles({ name, mimeType, buffer })
  }
  await elegir('nota.txt', 'text/plain', Buffer.from('esto no es una imagen'))
  await expect(campo).toContainText('No se pudo abrir ese archivo como imagen')
  await elegir('plato.png', 'image/png', await ruido(p, 1600))
  await expect(campo).toContainText('Es la que eligieron ustedes')
  await guardar(p)

  // Otro equipo ve esa foto, y no la de la app.
  const beto = await equipo(browser)
  await beto.goto(url)
  await beto.getByRole('button', { name: 'Beto', exact: true }).click()
  const vista = region(beto, 'Qué se come').getByTestId('menu-photo')
  await expect(vista).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  const medida = await vista.evaluate(async (img: HTMLImageElement) => (await img.decode(), [img.naturalWidth, img.naturalHeight, img.src.length]))
  expect(medida.slice(0, 2)).toEqual([1000, 1000])
  expect(medida[2]).toBeLessThan(120_000)

  await abrir()
  await editar()
  await p.getByRole('group', { name: 'Tipo de comida' }).getByRole('button', { name: 'Almuerzo' }).click()
  await guardar(p)
  await expect(region(beto, 'Qué se come')).toContainText('Mañana almorzamos')
  await expect(vista).toHaveAttribute('src', /^data:image\/jpeg/)
  await p.getByRole('button', { name: /Milanesas/ }).click()
  await editar()
  await campo.getByRole('button', { name: 'Quitar la nuestra' }).click()
  await expect(campo).toContainText('La puso la app por el título')
  await guardar(p)
  await expect(vista).toHaveAttribute('src', /milanesa/)
  await p.goto(`${url}/ajustes`)
  await expect(p.getByText(/Foto de la milanesa: Gobierno de la Ciudad Autónoma de Buenos Aires/)).toBeVisible()
  await expect(p.getByRole('link', { name: 'CC BY 2.5 AR' })).toHaveAttribute('href', /creativecommons\.org\/licenses\/by\/2\.5\/ar/)
})

/** Lo que quedó a medias se ve en «¿Qué querés cargar?». */
const abrirCarga = async (p: Page) => {
  await p.getByRole('button', { name: /^Cargar/ }).first().click()
  const elegir = p.getByRole('heading', { name: '¿Qué querés cargar?' })
  await expect(elegir).toBeVisible()
}
const opcionCompra = (p: Page) => p.getByRole('button', { name: /^Compra de despensa Comida/ })

test('T27 una compra a medio cargar no se pierde al tocar afuera, volver atrás o recargar; al guardarla no queda nada a medias', async ({ browser }) => {
  const p = await equipo(browser)
  await crearGrupo(p, 'Finde a medias', ['Ana', 'Beto'])
  await seccion(p, 'Compras').click()
  await abrirCarga(p)
  await expect(p.getByText(/sin terminar/i)).toHaveCount(0)
  await opcionCompra(p).click()
  await expect(p.getByText('Seguís donde habías quedado.')).toHaveCount(0)
  await p.getByLabel('¿Dónde compraste?').fill('Coto del 30')
  await p.getByLabel('Quién pagó').selectOption({ label: 'Beto' })
  const panel = p.getByRole('dialog', { name: 'Sumar ítem' })
  for (const producto of ['Vacío', 'Chorizo']) {
    await p.getByRole('button', { name: 'Sumar ítem' }).click()
    await panel.getByLabel('Producto').fill(producto)
    await panel.getByRole('button', { name: 'Comida', exact: true }).click()
    await panel.getByLabel('Cantidad', { exact: true }).fill('2')
    await panel.getByLabel('Precio por unidad').fill('5000')
    await panel.getByRole('button', { name: 'Listo', exact: true }).click()
    await expect(panel).toHaveCount(0)
  }
  // Un ítem escrito a medias también queda.
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  await panel.getByLabel('Producto').fill('Pan')
  await p.waitForTimeout(600)
  await p.mouse.click(187, 20)
  await expect(panel).toHaveCount(0)
  await p.waitForTimeout(600)
  await p.mouse.click(187, 20)
  const ticket = p.getByRole('dialog', { name: 'Compra de despensa' })
  await expect(ticket).toHaveCount(0)

  const sigue = async () => {
    await abrirCarga(p)
    await expect(opcionCompra(p)).toContainText('Sin terminar: Coto del 30 · 2 ítems')
    await opcionCompra(p).click()
    await expect(ticket.getByRole('status')).toContainText('Seguís donde habías quedado.')
    await expect(p.getByLabel('¿Dónde compraste?')).toHaveValue('Coto del 30')
    await expect(p.getByLabel('Quién pagó').locator('option:checked')).toHaveText('Beto')
    await expect(p.getByTestId('ticket-total')).toHaveText('$ 20.000')
  }
  await sigue()
  await p.goBack()
  await expect(ticket).toHaveCount(0)
  await seccion(p, 'Compras').click()
  await sigue()
  await p.reload()
  await sigue()

  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  await expect(panel.getByLabel('Producto')).toHaveValue('Pan')
  await panel.getByRole('button', { name: 'Empezar de cero' }).click()
  await expect(panel.getByLabel('Producto')).toHaveValue('')
  await p.waitForTimeout(600)
  await p.mouse.click(187, 20)
  await expect(panel).toHaveCount(0)
  await guardar(p)
  await expect(p.getByRole('button', { name: /Coto del 30/ })).toHaveCount(1)
  await expect(p.getByRole('button', { name: /Coto del 30/ })).toContainText('$ 20.000')
  await abrirCarga(p)
  await expect(p.getByText(/sin terminar/i)).toHaveCount(0)
  await opcionCompra(p).click()
  await expect(p.getByLabel('¿Dónde compraste?')).toHaveValue('')
})

test('T28 «Empezar de cero» y «Cancelar» descartan lo que quedó a medias, en el gasto y en el menú', async ({ browser }) => {
  const p = await equipo(browser, COMPU)
  await crearGrupo(p, 'Finde de cero', ['Ana', 'Beto'])
  await cargar(p, 'Gasto')
  await p.getByLabel('Título', { exact: true }).fill('Hielo')
  await p.keyboard.press('Escape')
  await expect(p.getByLabel('Título', { exact: true })).toHaveCount(0)
  await cargar(p, 'Gasto')
  await expect(p.getByLabel('Título', { exact: true })).toHaveValue('Hielo')
  await p.getByRole('button', { name: 'Empezar de cero' }).click()
  await expect(p.getByLabel('Título', { exact: true })).toHaveValue('')
  await expect(p.getByText('Seguís donde habías quedado.')).toHaveCount(0)
  await p.getByLabel('Título', { exact: true }).fill('Leña')
  await p.getByRole('button', { name: 'Cancelar' }).click()
  await cargar(p, 'Gasto')
  await expect(p.getByLabel('Título', { exact: true })).toHaveValue('')
  await p.getByRole('button', { name: 'Cancelar' }).click()

  // En la computadora, cambiar de sección cierra el formulario.
  await seccion(p, 'Menús').click()
  await p.getByRole('button', { name: 'Armar un menú' }).click()
  await p.getByLabel('Título (opcional)').fill('Asado')
  await seccion(p, 'Compras').click()
  await seccion(p, 'Menús').click()
  await p.getByRole('button', { name: 'Seguir con el menú sin terminar' }).click()
  await expect(p.getByLabel('Título (opcional)')).toHaveValue('Asado')
  await guardar(p)
  await expect(p.getByRole('button', { name: /Asado/ })).toHaveCount(1)
  await expect(p.getByRole('button', { name: 'Armar un menú' })).toBeVisible()
})

test('T29 los cambios sin guardar de una compra siguen ahí, se pueden descartar y no pisan lo que cambió otra persona', async ({ browser }) => {
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde con cambios', ['Ana', 'Beto'])
  await compra(p, 'Coto')
  const abrir = (q: Page) => q.getByRole('button', { name: /Compra · 1 ítem/ }).click()
  const afuera = async () => {
    await p.waitForTimeout(600)
    await p.mouse.click(187, 20)
    await expect(p.getByRole('dialog')).toHaveCount(0)
  }
  // Abrirla y cerrarla sin tocar nada no deja nada a medias.
  await abrir(p)
  await afuera()
  await abrir(p)
  await expect(p.getByText('Tenés cambios sin guardar.')).toHaveCount(0)
  await p.getByLabel('¿Dónde compraste?').fill('Día')
  await afuera()
  await abrir(p)
  await expect(p.getByText('Tenés cambios sin guardar.')).toBeVisible()
  await expect(p.getByLabel('¿Dónde compraste?')).toHaveValue('Día')
  await p.getByRole('button', { name: 'Descartarlos' }).click()
  await expect(p.getByLabel('¿Dónde compraste?')).toHaveValue('Coto')
  await p.getByLabel('¿Dónde compraste?').fill('Lo de Ana')
  await afuera()

  const otro = await equipo(browser)
  await otro.goto(`${url}/compras`)
  await otro.getByRole('button', { name: 'Beto' }).click()
  await abrir(otro)
  await otro.getByLabel('¿Dónde compraste?').fill('Lo de Beto')
  await guardar(otro)
  await expect(p.getByRole('button', { name: /Lo de Beto/ })).toBeVisible()
  await abrir(p)
  await expect(p.getByLabel('¿Dónde compraste?')).toHaveValue('Lo de Ana')
  await guardar(p)
  await expect(p.getByText('Coto cambió mientras lo editabas').first()).toBeVisible()
  await p.getByRole('button', { name: 'Ver lo nuevo' }).click()
  await expect(p.getByLabel('¿Dónde compraste?')).toHaveValue('Lo de Beto')
  await expect(p.getByText('Tenés cambios sin guardar.')).toHaveCount(0)
})

test('T30 «Marcar pagado» avisa y se puede deshacer; un doble toque marca una sola deuda', async ({ browser }) => {
  const p = await equipo(browser)
  await crearGrupo(p, 'Finde que se paga', ['Ana', 'Beto', 'Caro'])
  await gasto(p, 'Nafta', '9000', 'Ana (vos)', dia(0))
  await seccion(p, 'Balances').click()
  const deudas = region(p, 'Deudas')
  await expect(deudas.getByRole('listitem')).toHaveCount(2)
  for (const width of [360, 320]) {
    await p.setViewportSize({ width, height: 740 })
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const boton = deudas.getByRole('button', { name: /^Marcar pagado/ }).first()
    expect((await boton.boundingBox())!.x + (await boton.boundingBox())!.width).toBeLessThanOrEqual(width - 16)
  }
  await p.setViewportSize({ width: 375, height: 812 })

  const segunda = deudas.getByRole('listitem', { name: 'Caro le paga a Ana' })
  await segunda.getByRole('button', { name: /^Marcar pagado/ }).dblclick()
  const aviso = deudas.getByRole('status')
  await expect(aviso).toContainText('Caro le pagó $ 3.000 a Ana')
  await expect(deudas.getByRole('listitem')).toHaveCount(1)
  await expect(deudas.getByRole('listitem', { name: 'Beto le paga a Ana' })).toBeVisible()
  // Con el teclado, «Deshacer» queda a un paso.
  await p.waitForTimeout(700)
  await p.keyboard.press('Tab')
  await expect(aviso.getByRole('button', { name: 'Deshacer' })).toBeFocused()
  await p.keyboard.press('Enter')
  await expect(segunda).toBeVisible()
  await expect(aviso).toBeEmpty()
  await expect(deudas.getByRole('listitem')).toHaveCount(2)
  await seccion(p, 'Compras').click()
  await expect(p.getByRole('button', { name: /Caro → Ana/ })).toHaveCount(0)

  // Queda guardado al irse, y ahí el aviso ya no está.
  await seccion(p, 'Balances').click()
  await segunda.getByRole('button', { name: /^Marcar pagado/ }).click()
  await expect(aviso).toContainText('Caro le pagó')
  await seccion(p, 'Compras').click()
  await expect(p.getByRole('button', { name: /Caro → Ana/ })).toContainText('$ 3.000')
  await seccion(p, 'Balances').click()
  await expect(deudas.getByRole('listitem')).toHaveCount(1)
  await expect(aviso).toBeEmpty()
})

test('T31 al guardar se avisa qué se guardó, sin tapar ni mover nada, y el aviso se va solo', async ({ browser }) => {
  const p = await equipo(browser)
  await crearGrupo(p, 'Finde con avisos', ['Ana', 'Beto'])
  const aviso = p.getByTestId('saved-notice')
  await expect(aviso).toBeEmpty()

  await compra(p, 'Coto')
  await expect(aviso).toHaveText('Compra guardada')
  await expect(aviso.locator('p')).toBeInViewport({ ratio: 1 })
  // Flota encima de la barra de abajo, y lo que queda debajo se puede tocar.
  const caja = (await aviso.locator('p').boundingBox())!
  expect(caja.y + caja.height).toBeLessThanOrEqual((await p.getByTestId('bottom-nav').boundingBox())!.y)
  expect(await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-testid="saved-notice"]') === null, [caja.x + caja.width / 2, caja.y + caja.height / 2])).toBe(true)
  await expect(aviso).toBeEmpty({ timeout: 6000 })

  // También al guardar una edición, y sigue a la vista al cambiar de sección.
  await p.getByRole('button', { name: /Coto/ }).click()
  await p.getByLabel('¿Dónde compraste?').fill('Coto del centro')
  await guardar(p)
  await expect(aviso).toHaveText('Compra guardada')
  await seccion(p, 'Balances').click()
  await expect(aviso).toHaveText('Compra guardada')
  await gasto(p, 'Nafta', '9000', 'Ana (vos)', dia(0))
  await expect(aviso).toHaveText('Gasto guardado')
  await menu(p, 'Asado', dia(1))
  await expect(aviso).toHaveText('Menú guardado')
  await expect(aviso).toBeEmpty({ timeout: 6000 })

  // Lo que no se guardó no avisa: ni con un error, ni al cancelar.
  await cargar(p, 'Gasto')
  await guardar(p)
  await expect(p.getByRole('alert')).toBeVisible()
  await expect(aviso).toBeEmpty()
  await p.getByRole('button', { name: 'Cancelar' }).click()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await expect(aviso).toBeEmpty()

  // Sin señal dice que quedó acá.
  await p.context().setOffline(true)
  await expect(p.getByText('Sin conexión.')).toBeAttached()
  await gasto(p, 'Leña', '1000', 'Ana (vos)', dia(0))
  await expect(aviso).toHaveText('Gasto guardado en este equipo')
  await p.context().setOffline(false)

  // En la computadora va centrado en lo que no es la barra lateral.
  await p.setViewportSize(COMPU.viewport)
  await gasto(p, 'Hielo', '2000', 'Ana (vos)', dia(0))
  await expect(aviso.locator('p')).toBeInViewport({ ratio: 1 })
  expect((await aviso.locator('p').boundingBox())!.x).toBeGreaterThan(240)
})

test('T32 cada persona ve primero sus propias deudas, aunque no sean de las tres primeras', async ({ browser }) => {
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde de cinco', ['Ana', 'Beto', 'Caro', 'Dani', 'Emi'])
  await gasto(p, 'Alquiler', '50000', 'Ana (vos)', dia(0))
  await balances(p)
  const filas = (q: Page) => region(q, 'Deudas').getByRole('listitem')
  await region(p, 'Deudas').getByRole('button', { name: 'Ver las 4' }).click()
  await expect(filas(p)).toHaveCount(4)
  // El orden entre deudas iguales es al azar: se entra como quien quedó último.
  const ultima = (await filas(p).last().getAttribute('aria-label'))!
  const otro = await equipo(browser)
  await otro.goto(url)
  await otro.getByRole('button', { name: ultima.split(' le paga a ')[0] }).click()
  await enBalances(otro)
  await expect(filas(otro)).toHaveCount(3)
  await expect(filas(otro).first()).toHaveAccessibleName(ultima)
})

test('T33 lo que está todo el día (budín, salame, pan) se carga con lo que lleva, dura varios días y es para todos', async ({ browser }) => {
  test.setTimeout(60_000)
  const p = await equipo(browser)
  await crearGrupo(p, 'Finde con budín')
  await compra(p, 'Almacén', 'Harina')
  await compra(p, 'Fiambrería', 'Salame')
  await seccion(p, 'Menús').click()
  await p.getByRole('button', { name: 'Sumar algo para todo el día' }).click()
  const formulario = p.getByRole('dialog', { name: 'Para todo el día' })
  await expect(formulario).toContainText('el costo se reparte entre 3')
  await expect(formulario.getByRole('group', { name: 'Tipo de comida' })).toHaveCount(0)
  await expect(formulario.getByRole('group', { name: 'Comensales' })).toHaveCount(0)
  await p.getByLabel('Desde').fill(dia(0))
  await p.getByLabel('Hasta').fill(dia(-1))
  await guardar(p)
  await expect(formulario.getByRole('alert')).toContainText('«Hasta» no puede ser antes que «Desde»')
  await p.getByLabel('Hasta').fill(dia(3))
  await guardar(p)
  await expect(formulario.getByRole('alert')).toContainText('Poné qué es')
  await p.getByLabel('¿Qué es?').fill('Budín de limón')
  await p.getByLabel('¿Cuánto salió? (opcional)').fill('2 budines')
  // Si se cierra sin guardar, sigue donde quedó.
  await p.reload()
  await p.getByRole('button', { name: 'Seguir con lo de todo el día' }).click()
  await expect(p.getByLabel('¿Qué es?')).toHaveValue('Budín de limón')
  await expect(p.getByLabel('¿Cuánto salió? (opcional)')).toHaveValue('2 budines')
  await expect(p.getByLabel('Hasta')).toHaveValue(dia(3))
  await p.getByRole('button', { name: 'Agregar ingrediente o producto' }).click()
  await p.getByRole('group', { name: 'Elegir producto' }).getByRole('button', { name: /Harina/ }).click()
  await expect(p.getByTestId('menu-total')).toHaveText('$ 3.000')
  await guardar(p)
  await expect(p.getByTestId('saved-notice')).toHaveText('Guardado para todo el día')
  const lista = region(p, 'Para todo el día')
  const corto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
  const budin = lista.getByRole('button', { name: /Budín de limón/ })
  await expect(budin).toContainText(`2 budines · Del ${corto(dia(0))} al ${corto(dia(3))}`)
  await expect(budin).not.toContainText('por persona')

  // Un salame suelto pasa de «Sin asignar» sin escribirle el nombre.
  await balances(p)
  const come = region(p, 'Qué se come')
  await expect(come).toContainText('Hoy, todo el día · para todos')
  await expect(come.getByRole('heading')).toHaveText('Budín de limón')
  await desplegarSinAsignar(p)
  await p.getByRole('button', { name: 'Asignar a un menú' }).click()
  await p.getByRole('button', { name: 'Dejarlo para todo el día' }).click()
  await p.getByLabel('Desde').fill(dia(0))
  await p.getByLabel('Hasta').fill(dia(2))
  await guardar(p)
  await expect(come.getByRole('link', { name: 'También: Salame' })).toBeVisible()
  await expect(region(p, 'Sin asignar')).toHaveCount(0)

  // Con un menú mañana, los dos lo acompañan.
  await seccion(p, 'Menús').click()
  await expect(lista.getByRole('button')).toHaveCount(2)
  await p.getByRole('button', { name: 'Armar un menú' }).click()
  await p.getByLabel('Fecha').fill(dia(1))
  await p.getByLabel('Título (opcional)').fill('Asado')
  await guardar(p)
  await balances(p)
  await expect(come.getByRole('heading')).toHaveText('Asado')
  await expect(come.getByRole('link', { name: 'Todo el día: Budín de limón, Salame' })).toBeVisible()

  // Lo comparte también quien se sumó después, desde que se lo vuelve a guardar.
  await seccion(p, 'Ajustes').click()
  await p.getByLabel('Sumar un participante').fill('Dani')
  await p.getByRole('button', { name: 'Sumar participante' }).click()
  await expect(p.getByRole('button', { name: 'Desactivar a Dani' })).toBeVisible()
  await seccion(p, 'Menús').click()
  await budin.click()
  await expect(region(p, 'Qué lleva')).toContainText('Harina')
  await expect(p.getByRole('dialog').getByTestId('menu-photo')).toHaveAttribute('src', /budin/)
  await p.getByRole('button', { name: 'Editar', exact: true }).click()
  await expect(p.getByRole('dialog', { name: 'Editar lo de todo el día' })).toContainText('se reparte entre 4')
  await guardar(p)
  await budin.click()
  await expect(region(p, 'Quiénes comen')).toContainText('Dani')
  // Lo que costó se ve entero, no por persona.
  await expect(p.getByRole('dialog')).toContainText('Total $ 3.000')
  await expect(p.getByRole('dialog')).not.toContainText('Por persona')
  await expect(p.getByRole('dialog')).toContainText('2 budines')
  await p.getByRole('button', { name: 'Cerrar', exact: true }).click()

  await lista.getByRole('button', { name: /Salame/ }).click()
  await p.getByRole('button', { name: 'Editar', exact: true }).click()
  await p.getByRole('button', { name: 'Borrar' }).click()
  await seccion(p, 'Actividad').click()
  await expect(p.getByText(/Ana cargó «Budín de limón», para todo el día/)).toBeVisible()
  await expect(p.getByText(/Ana borró «Salame», para todo el día/)).toBeVisible()
  await seccion(p, 'Ajustes').click()
  await expect(p.getByText('Todo el día · Salame')).toBeVisible()
})

for (const esquema of ['light', 'dark'] as const) {
  for (const [width, height] of [
    [375, 812],
    [1280, 800],
  ]) {
    test(`T21 accesibilidad · ${width} · ${esquema === 'light' ? 'claro' : 'oscuro'}`, async ({ browser }) => {
      test.setTimeout(90_000)
      const opciones = { viewport: { width, height }, colorScheme: esquema, reducedMotion: 'reduce' as const }
      const p = await equipo(browser, opciones)
      const problemas: string[] = []
      const revisar = async (nombre: string, q: Page = p) => {
        await q.evaluate(() => document.fonts.ready)
        await q.waitForTimeout(300)
        const r = await new AxeBuilder({ page: q }).analyze()
        for (const v of r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')) problemas.push(`${nombre}: ${v.id} → ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)
      }
      await p.goto('/')
      await expect(p.getByRole('heading', { name: 'Entrá a tu grupo' })).toBeVisible()
      await revisar('Entrá a tu grupo')
      await p.goto('/crear')
      await expect(p.getByRole('button', { name: 'Crear grupo' })).toBeVisible()
      await revisar('/crear')
      await llenarCrear(p, 'Finde accesible', ['Ana', 'Beto', 'Caro'])
      const url = p.url().replace(/\/invitar$/, '')
      await revisar('Invitación')
      await p.getByRole('link', { name: 'Ir a Balances' }).click()
      await enBalances(p)
      await revisar('Balances sin nada')
      await gasto(p, 'Nafta', '9000', 'Ana (vos)', dia(0))
      await expect(p.getByTestId('saved-notice')).toHaveText('Gasto guardado')
      await revisar('Compras con el aviso de guardado')
      await compra(p, 'Coto')
      await menu(p, 'Asado', dia(1), 'Hielo', '1')
      await balances(p)
      await expect(p.getByRole('region', { name: 'Resumen' })).toBeVisible()
      await revisar('Balances')
      await region(p, 'Qué se come').getByRole('link').first().click()
      await expect(p.getByRole('button', { name: 'Editar', exact: true })).toBeVisible()
      await p.waitForTimeout(500)
      await revisar('Menú para leer')
      await p.getByRole('button', { name: 'Cerrar', exact: true }).click()
      await balances(p)
      await desplegarSinAsignar(p)
      await revisar('Balances con «Sin asignar» a la vista')
      await region(p, 'Deudas').getByRole('button', { name: /^Marcar pagado/ }).first().click()
      await expect(region(p, 'Deudas').getByRole('button', { name: 'Deshacer' })).toBeVisible()
      await revisar('Balances con un pago recién marcado')
      await seccion(p, 'Menús').click()
      await p.getByRole('button', { name: 'Armar un menú' }).click()
      await p.getByLabel('Título (opcional)').fill('Pizzas')
      await p.reload()
      await p.getByRole('button', { name: 'Seguir con el menú sin terminar' }).click()
      await expect(p.getByText('Seguís donde habías quedado.')).toBeVisible()
      await p.waitForTimeout(500)
      await revisar('Un formulario que quedó a medias')
      await p.getByRole('button', { name: 'Cancelar' }).click()
      await p.getByRole('button', { name: 'Sumar algo para todo el día' }).click()
      await p.getByLabel('¿Qué es?').fill('Budín de limón')
      await p.getByLabel('Desde').fill(dia(0))
      await p.getByLabel('Hasta').fill(dia(3))
      await p.waitForTimeout(500)
      await revisar('Algo nuevo para todo el día')
      await guardar(p)
      await expect(p.getByRole('button', { name: /Budín de limón/ })).toBeVisible()
      await revisar('Menús con algo para todo el día')
      await balances(p)
      await expect(region(p, 'Qué se come')).toContainText('Budín de limón')
      await revisar('Balances con algo para todo el día')
      await seccion(p, 'Ajustes').click()
      await expect(region(p, 'Administrador')).toBeVisible()
      await revisar('Ajustes del administrador')
      const otro = await equipo(browser, opciones)
      await otro.goto(url)
      await otro.getByRole('button', { name: 'Beto' }).click()
      await seccion(otro, 'Ajustes').click()
      await expect(region(otro, 'Administrador')).toContainText('Administra el grupo Ana')
      await revisar('Ajustes de quien no administra', otro)
      expect(problemas).toEqual([])
    })
  }
}

/**
 * El servidor cuenta uno más de lo que este equipo tiene en `coleccion`, como cuando lo guardado quedó a medias: el
 * emulador siempre manda todo de nuevo y no deja repetir la falla de verdad. Vale hasta que se rehace la copia.
 */
async function dejarAMedias(p: Page, coleccion: string) {
  await p.context().route('**/*:runAggregationQuery*', async (route) => {
    const res = await route.fetch()
    const rehecha = await p.evaluate(() => localStorage.getItem('lagranja/copia')?.includes('"ok":true')).catch(() => false)
    const cuerpo = await res.text()
    const falta = !rehecha && (route.request().postData() ?? '').includes(`"${coleccion}"`)
    await route.fulfill({ response: res, body: falta ? cuerpo.replace(/("integerValue": *")(\d+)/, (_, a: string, n: string) => a + (Number(n) + 1)) : cuerpo })
  })
}
const copia = (p: Page) => p.evaluate(() => localStorage.getItem('lagranja/copia')).catch(() => null)

test('T34 si a lo guardado en el equipo le falta el grupo, lo rehace antes de decir que no existe', async ({ browser }) => {
  const p = await equipo(browser)
  await dejarAMedias(p, 'participants')
  const vistos: string[] = []
  await p.exposeFunction('anotar', (t: string) => void vistos.push(t))
  await p.addInitScript(() => {
    const anotar = () => (window as unknown as { anotar: (t: string) => void }).anotar(`${localStorage.getItem('lagranja/copia') ? 'después' : 'antes'}: ${document.querySelector('h1')?.textContent ?? ''}`)
    new MutationObserver(anotar).observe(document, { childList: true, subtree: true })
  })
  await p.goto('/g/FaltaElGrupoAcaaaa0000')
  await expect(p.getByRole('heading', { name: 'Este grupo no existe' })).toBeVisible({ timeout: 15_000 })
  expect(await copia(p)).toContain('"ok":true')
  expect(vistos.filter((t) => /^antes: .*no existe/.test(t))).toEqual([])
  expect(vistos.some((t) => /^después: .*no existe/.test(t))).toBe(true)
})

test('T35 si faltan compras rehace lo guardado, con otra pestaña abierta y sin perder lo que estaba a medio cargar', async ({ browser }) => {
  test.setTimeout(60_000)
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde sin compras')
  await compra(p, 'Almacén', 'Harina')
  const otra = await p.context().newPage()
  const segundo = await crearGrupo(otra, 'El otro grupo')
  await cargar(p, 'Gasto')
  await p.getByLabel('Título', { exact: true }).fill('Leña')
  await dejarAMedias(p, 'purchases')
  await p.goto(url)
  await expect.poll(() => copia(p), { timeout: 15_000 }).toContain('"ok":true')
  await enBalances(p)
  await seccion(p, 'Compras').click()
  await expect(p.getByRole('button', { name: /Almacén/ })).toBeVisible()
  await p.getByRole('button', { name: 'Cargar' }).click()
  await p.getByRole('button', { name: /gasto/i }).first().click()
  await expect(p.getByLabel('Título', { exact: true })).toHaveValue('Leña')
  // La otra pestaña sigue en lo suyo y guarda.
  await expect(otra).toHaveURL(segundo)
  await gasto(otra, 'Hielo', '500', 'Ana (vos)', dia(0))
  await otra.reload()
  await expect(otra.getByRole('button', { name: /Hielo/ })).toBeVisible()
})

test('T36 si no se pudo rehacer lo guardado, dice que el grupo existe y deja volver a probar', async ({ browser }) => {
  const p = await equipo(browser)
  await dejarAMedias(p, 'participants')
  await p.goto('/')
  await p.evaluate(() => localStorage.setItem('lagranja/copia', JSON.stringify({ at: Date.now(), ok: false })))
  await p.goto('/g/FaltaElGrupoAcaaaa0000')
  await expect(p.getByRole('heading', { name: 'No pudimos abrir el grupo en este equipo' })).toBeVisible({ timeout: 15_000 })
  await expect(p.getByText('El grupo existe.')).toBeVisible()
  for (const colorScheme of ['light', 'dark'] as const) {
    await p.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const r = await new AxeBuilder({ page: p }).analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
  }
  await p.getByRole('button', { name: 'Volver a probar' }).click()
  await expect.poll(() => copia(p), { timeout: 15_000 }).toContain('"ok":true')
})

test('T37 si hay cambios sin subir, lo guardado en el equipo no se toca', async ({ browser }) => {
  test.setTimeout(60_000)
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde sin subir')
  // Lee bien, pero nada de lo que se guarda llega al servidor.
  let cortadas = 0
  await p.context().route(/Firestore\/Write\//, (route) => {
    cortadas++
    return route.abort()
  })
  await p.reload()
  await gasto(p, 'Leña', '700', 'Ana (vos)', dia(0))
  await dejarAMedias(p, 'purchases')
  const cuenta = p.waitForResponse(/runAggregationQuery/)
  await p.goto(url)
  await cuenta
  // Lo que espera a que suba (10 s), y un poco más.
  await p.waitForTimeout(15_000)
  expect(cortadas).toBeGreaterThan(0)
  expect(await copia(p)).toBeNull()
  await seccion(p, 'Compras').click()
  await expect(p.getByRole('button', { name: /Leña/ })).toBeVisible()
  // Y se puede seguir cargando.
  await gasto(p, 'Carbón', '300', 'Ana (vos)', dia(0))
})

test('T38 eliminar a quien está desactivado: sale de los menús, su parte pasa a los demás y no se ve más', async ({ browser }) => {
  test.setTimeout(60_000)
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde con uno menos')
  await compra(p, 'Almacén', 'Harina')
  await menu(p, 'Guiso', dia(1), 'Harina', '2')
  const otro = await equipo(browser)
  await otro.goto(url)
  await otro.getByRole('button', { name: /^Beto/ }).click()
  await enBalances(otro)
  await expect(region(otro, 'Saldos')).toContainText('Caro')
  await expect(region(otro, 'Saldos')).toContainText('-$ 1.000')

  await seccion(p, 'Ajustes').click()
  await expect(p.getByRole('button', { name: /^Eliminar a/ })).toHaveCount(0)
  await p.getByRole('button', { name: 'Desactivar a Caro' }).click()
  await p.getByRole('button', { name: 'Eliminar a Caro' }).click()
  const panel = p.getByRole('dialog', { name: 'Eliminar a Caro' })
  await expect(panel).toContainText('No se puede deshacer')
  await expect(panel.getByRole('listitem')).toHaveText(['Cena · Guiso'])
  for (const colorScheme of ['light', 'dark'] as const) {
    await p.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const r = await new AxeBuilder({ page: p }).analyze()
    expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
  }
  await panel.getByRole('button', { name: 'Cancelar' }).click()
  await expect(p.getByRole('listitem', { name: 'Caro' })).toBeVisible()
  await p.getByRole('button', { name: 'Eliminar a Caro' }).click()
  await panel.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(p.getByRole('listitem', { name: 'Caro' })).toHaveCount(0)

  // En el otro equipo desaparece sin recargar, y los $ 3.000 son entre dos.
  await expect(region(otro, 'Saldos')).not.toContainText('Caro')
  await expect(region(otro, 'Saldos')).toContainText('-$ 1.500')
  await seccion(p, 'Actividad').click()
  await expect(p.getByText(/Ana eliminó a Caro del grupo/)).toBeVisible()
  await p.goto(url)
  await expect(region(p, 'Saldos')).toContainText('+$ 1.500')
  await expect(p.locator('body')).not.toContainText('Caro')

  // Quien puso plata no se puede eliminar.
  await gasto(p, 'Nafta', '900', 'Beto', dia(0))
  await seccion(p, 'Ajustes').click()
  await p.getByRole('button', { name: 'Desactivar a Beto' }).click()
  await p.getByRole('button', { name: 'Eliminar a Beto' }).click()
  await expect(p.getByRole('dialog', { name: 'No se puede eliminar a Beto' })).toContainText('las cuentas no cerrarían')
  await p.getByRole('button', { name: 'Entendido' }).click()
  await expect(p.getByRole('listitem', { name: 'Beto' })).toContainText('desactivado')
})

test('T39 la cabecera es transparente apenas se elige el nombre, y recupera su fondo antes de encimarse con el plato', async ({ browser }) => {
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde con foto', SIETE)
  await compra(p, 'Almacén')
  await menu(p, 'Asado', dia(1))
  const otro = await equipo(browser, { viewport: { width: 375, height: 640 } })
  await otro.goto(url)
  await otro.getByRole('button', { name: /^Beto/ }).click()
  await enBalances(otro)
  const cabecera = otro.getByRole('banner')
  const fondo = () => cabecera.evaluate((el) => getComputedStyle(el).backgroundColor)
  await expect(cabecera).toHaveAttribute('data-over-photo', '')
  expect(await fondo()).toBe('rgba(0, 0, 0, 0)')
  // Con poco que se baje ya tiene fondo: el nombre del grupo nunca queda encima del plato.
  await otro.evaluate(() => window.scrollTo(0, 40))
  await expect(cabecera).not.toHaveAttribute('data-over-photo')
  expect(await fondo()).not.toBe('rgba(0, 0, 0, 0)')
  const plato = (await region(otro, 'Qué se come').getByRole('heading').boundingBox())!
  expect(plato.y).toBeGreaterThan((await cabecera.boundingBox())!.height)
  await otro.evaluate(() => window.scrollTo(0, 0))
  await expect(cabecera).toHaveAttribute('data-over-photo', '')
})

test('T40 en el celular los saldos arrancan con el propio y «Ver los 7»; los rótulos se leen y el error de la compra usa las palabras del campo', async ({ browser }) => {
  test.setTimeout(60_000)
  const p = await equipo(browser)
  const url = await sieteConSeisDeudas(p)
  const saldos = region(p, 'Saldos')
  await expect(saldos.getByRole('listitem')).toHaveCount(1)
  await expect(saldos.getByRole('listitem')).toContainText('Ana (vos)')
  await saldos.getByRole('button', { name: /^Ana/ }).click()
  await expect(saldos.getByLabel('Desglose del saldo')).toBeVisible()
  await saldos.getByRole('button', { name: 'Ver los 7' }).click()
  await expect(saldos.getByRole('listitem')).toHaveCount(7)
  await saldos.getByRole('button', { name: 'Ver menos' }).click()
  await expect(saldos.getByRole('listitem')).toHaveCount(1)

  // Los rótulos del resumen: 12 px o más, en un renglón, también en un celular angosto.
  for (const width of [360, 375]) {
    await p.setViewportSize({ width, height: 740 })
    for (const rotulo of await region(p, 'Resumen').locator('p:first-child').all()) {
      const { letra, renglones } = await rotulo.evaluate((el) => ({ letra: parseFloat(getComputedStyle(el).fontSize), renglones: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)) }))
      expect(letra).toBeGreaterThanOrEqual(12)
      expect(renglones).toBe(1)
    }
  }
  // Ningún título de sección es más chico que el texto.
  for (const ruta of ['', '/compras', '/menus', '/actividad', '/ajustes', '/resumen']) {
    await p.goto(`${url}${ruta}`)
    await expect(p.getByRole('heading', { level: 2 }).first()).toBeAttached()
    for (const letra of await p.locator('h3').evaluateAll((hs) => hs.map((h) => parseFloat(getComputedStyle(h).fontSize)))) expect(letra).toBeGreaterThanOrEqual(16)
  }

  await cargar(p, 'Compra de despensa')
  await expect(p.getByLabel('¿Dónde compraste?')).toBeVisible()
  await guardar(p)
  await expect(p.getByRole('alert')).toContainText('Poné dónde compraste')
})

for (const [donde, opciones] of [['celular', {}], ['computadora', COMPU]] as const) {
  test(`T41 en Menús lo de todo el día acompaña: va después de las comidas, en menos lugar y con letra más liviana · ${donde}`, async ({ browser }) => {
    const p = await equipo(browser, opciones)
    await crearGrupo(p, 'Finde con budín')
    await compra(p, 'Almacén')
    await menu(p, 'Asado', dia(1))
    // Sin nada cargado, se puede sumar igual.
    await expect(region(p, 'Para todo el día')).toHaveCount(0)
    await p.getByRole('button', { name: 'Sumar algo para todo el día' }).click()
    const nombre = 'Budín húmedo de limón y vainilla, con nueces tostadas y semillas de amapola'
    await p.getByLabel('¿Qué es?').fill(nombre)
    await p.getByLabel('Desde').fill(dia(0))
    await p.getByLabel('Hasta').fill(dia(3))
    await guardar(p)
    const budin = region(p, 'Para todo el día').getByRole('button', { name: new RegExp(nombre) })
    await expect(budin).toBeVisible()
    const comida = p.locator(`[data-date="${dia(1)}"]`).getByRole('button', { name: /Asado/ })
    const mide = async (l: typeof budin) => ({ caja: (await l.boundingBox())!, peso: await l.locator('span').filter({ hasText: /Budín|Asado/ }).last().evaluate((el) => Number(getComputedStyle(el).fontWeight)) })
    const [uno, otra] = [await mide(budin), await mide(comida)]
    expect(uno.caja.y).toBeGreaterThan(otra.caja.y + otra.caja.height)
    // Un nombre largo no lo agranda, y se sigue pudiendo tocar.
    expect(uno.caja.height).toBeLessThan(otra.caja.height)
    expect(uno.caja.height).toBeGreaterThanOrEqual(44)
    expect(uno.peso).toBeLessThan(otra.peso)
    // El nombre entero se lee al abrirlo.
    await budin.click()
    await expect(p.getByRole('heading', { name: nombre })).toBeVisible()
  })
}

for (const [donde, opciones] of [['celular', {}], ['computadora', COMPU]] as const) {
  test(`T42 «Resumen» muestra lo que le toca a cada uno por día, y su total es «Tu gasto» · ${donde}`, async ({ browser }) => {
    const p = await equipo(browser, opciones)
    await crearGrupo(p, 'Finde por día')
    await seccion(p, 'Resumen').click()
    await expect(p.getByText('Todavía no hay comidas')).toBeVisible()

    await compra(p, 'Almacén')
    await menu(p, 'Asado', dia(1))
    await gasto(p, 'Leña', '6000', 'Beto', dia(0))
    await compra(p, 'Kiosco', 'Fernet')
    // Una comida sin Caro y todavía sin compras.
    await seccion(p, 'Menús').click()
    await p.getByRole('button', { name: 'Armar un menú' }).click()
    await p.getByLabel('Fecha').fill(dia(2))
    await p.getByRole('group', { name: 'Tipo de comida' }).getByRole('button', { name: 'Almuerzo' }).click()
    await p.getByRole('group', { name: 'Comensales' }).getByRole('button', { name: 'Todos' }).click()
    await p.getByRole('group', { name: 'Comensales' }).getByRole('button', { name: /Caro/ }).click()
    await guardar(p)
    await expect(p.locator(`[data-date="${dia(2)}"]`)).toContainText('Sin compras asignadas')

    // De cada uno: $ 1.000 del asado y $ 2.000 de la leña. Lo sin asignar se avisa y no suma.
    await seccion(p, 'Balances').click()
    await expect(region(p, 'Resumen')).toContainText('$ 3.000')
    await seccion(p, 'Resumen').click()
    await expect(p.getByText(/Quedan \$\s3\.000 sin asignar/)).toBeVisible()
    const abrir = (n: string) => p.getByRole('button', { name: new RegExp(`^${n}`) })
    if (donde === 'computadora') {
      const fila = (n: string) => p.getByRole('row', { name: new RegExp(`^${n}`) }).getByRole('cell')
      await expect(fila('Ana')).toHaveText([/\$\s1\.000.*Cena/, 'Sin compras', /\$\s2\.000/, /\$\s3\.000/])
      await expect(fila('Caro')).toHaveText([/\$\s1\.000.*Cena/, 'No come', /\$\s2\.000/, /\$\s3\.000/])
      await expect(fila('Entre todos')).toHaveText([/\$\s3\.000/, /\$\s0/, /\$\s6\.000/, /\$\s9\.000/])
    } else {
      // Arranca abierto lo propio, y los renglones dicen el total de cada uno.
      await expect(abrir('Ana')).toHaveAttribute('aria-expanded', 'true')
      for (const n of ['Ana', 'Beto', 'Caro']) await expect(abrir(n)).toContainText('3.000')
    }
    await abrir('Caro').click()
    await expect(p.getByRole('region', { name: /^Mañana/ })).toContainText('Cena · Asado')
    await expect(region(p, 'Gastos y sobrantes')).toContainText('2.000')
    await expect(p.getByText('Almuerzo', { exact: true })).toHaveCount(0)
    await abrir('Beto').click()
    await expect(p.getByText('Almuerzo', { exact: true })).toBeVisible()
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

// Un iPhone con la pantalla redondeada (393 × 852): 34 px abajo son de la raya de inicio y de la curva de las esquinas.
const FRANJA = 34
test('T43 en un iPhone la barra, el final de la pantalla y los paneles dejan libre la franja de abajo', async ({ browser }) => {
  const p = await equipo(browser, { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true })
  const url = await crearGrupo(p, 'Finde redondeado', SIETE)
  await gasto(p, 'Leña', '6000', 'Beto', dia(0))
  // Sin `viewport-fit=cover` el iPhone informa cero, y la franja de esta prueba no existiría en el teléfono.
  await expect(p.locator('meta[name="viewport"]')).toHaveAttribute('content', /viewport-fit=cover/)
  const cdp = await p.context().newCDPSession(p)
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: FRANJA, bottomMax: FRANJA } })
  await p.goto(url)

  const barra = p.getByTestId('bottom-nav')
  await expect.poll(async () => (await barra.boundingBox())!.height).toBeGreaterThanOrEqual(56 + FRANJA)
  const caja = (await barra.boundingBox())!
  // La barra llega hasta el borde, para que no se vea lo que pasa por detrás; sus rótulos, no.
  expect(Math.round(caja.y + caja.height)).toBe(852)
  for (const link of await barra.getByRole('link').all()) {
    const c = (await link.boundingBox())!
    expect(c.y + c.height).toBeLessThanOrEqual(852 - FRANJA)
  }
  // Al final de cada sección, lo último queda arriba de la barra.
  for (const nombre of ['Balances', 'Compras', 'Ajustes', 'Resumen']) {
    await seccion(p, nombre).click()
    await expect(seccion(p, nombre)).toHaveAttribute('aria-current', 'page')
    const finDeLoUltimo = () =>
      p.getByTestId('group-main').evaluate((el) => {
        scrollTo(0, document.documentElement.scrollHeight)
        return el.getBoundingClientRect().bottom - parseFloat(getComputedStyle(el).paddingBottom)
      })
    await expect.poll(finDeLoUltimo).toBeLessThanOrEqual(caja.y)
  }
  // Un panel sin botones al pie («¿Qué querés cargar?») y uno con ellos.
  await seccion(p, 'Compras').click()
  await p.getByRole('button', { name: 'Cargar' }).click()
  const panel = p.getByRole('dialog')
  const abajo = async (nombre: RegExp) => {
    const c = (await panel.getByRole('button', { name: nombre }).last().boundingBox())!
    return c.y + c.height
  }
  await expect.poll(() => abajo(/./)).toBeLessThanOrEqual(852 - FRANJA)
  await panel.getByRole('button', { name: /^Gasto Lo que no va/ }).click()
  await expect.poll(() => abajo(/^Guardar$/)).toBeLessThanOrEqual(852 - FRANJA)
})
