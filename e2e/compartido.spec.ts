// Flujos S01–S09 de la spec 004: Ana y Beto en dos navegadores separados, sobre el mismo grupo y en
// orden. «Aparece» = sin recargar y en menos de 5 segundos (el límite por defecto de `expect`).
// Al final, los extra G12–G16: lo que los S no miran.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { crearGrupo, desplegarSinAsignar, enBalances, olvidarGrupo } from './crear'

test.describe.configure({ mode: 'serial' })

const CELULAR = { viewport: { width: 375, height: 812 } }
let ana: Page
let beto: Page
let equipoAna: BrowserContext
let equipoBeto: BrowserContext
let groupUrl = ''

test.beforeAll(async ({ browser }) => {
  equipoAna = await browser.newContext(CELULAR)
  equipoBeto = await browser.newContext(CELULAR)
  ana = await equipoAna.newPage()
  beto = await equipoBeto.newPage()
})
test.afterAll(async () => {
  await equipoAna.close()
  await equipoBeto.close()
})

const ir = (p: Page, name: 'Menús' | 'Compras' | 'Balances' | 'Ajustes') => p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name }).click()
const tarjeta = (p: Page, name: string | RegExp) => p.getByRole('button', { name })
const guardar = (p: Page) => p.getByRole('button', { name: 'Guardar', exact: true }).click()
const choque = (p: Page, titulo: string) => p.getByRole('dialog', { name: `${titulo} cambió mientras lo editabas` })

async function llenarTicket(p: Page, titulo: string, it: { producto: string; categoria: 'Comida' | 'Súper'; unidad: 'u' | 'kg'; qty: string; precio: string }) {
  await ir(p, 'Compras')
  await p.getByRole('button', { name: 'Cargar' }).click()
  await p.getByRole('button', { name: 'Compra de despensa' }).click()
  await p.getByLabel('¿Dónde compraste?').fill(titulo)
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  const panel = p.getByRole('dialog', { name: 'Sumar ítem' })
  await panel.getByLabel('Producto').fill(it.producto)
  await panel.getByRole('button', { name: it.categoria, exact: true }).click()
  await panel.getByRole('group', { name: 'Unidad', exact: true }).getByRole('button', { name: it.unidad, exact: true }).click()
  await panel.getByLabel('Cantidad', { exact: true }).fill(it.qty)
  await panel.getByRole('button', { name: 'Por unidad', exact: true }).click()
  await panel.getByLabel('Precio por unidad').fill(it.precio)
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  await expect(panel).toHaveCount(0)
}

async function cargarGasto(p: Page, titulo: string, monto: string) {
  await ir(p, 'Compras')
  await p.getByRole('button', { name: 'Cargar' }).click()
  await p.getByRole('button', { name: 'Gasto' }).click()
  await p.getByLabel('Título', { exact: true }).fill(titulo)
  await p.getByLabel('Monto').fill(monto)
  await guardar(p)
}

async function cambiarPrecioDelVacio(p: Page, precio: string) {
  await tarjeta(p, /^Coto/).click()
  await p.getByRole('button', { name: /Editar Vacío/ }).click()
  const panel = p.getByRole('dialog', { name: 'Editar ítem' })
  await panel.getByLabel('Precio por unidad').fill(precio)
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  await guardar(p)
  await expect(p.getByRole('dialog')).toHaveCount(0)
}

/** Lo que muestra la lista aunque haya un formulario abierto encima: así se sabe que el cambio ya llegó. */
const enLaLista = (p: Page, texto: string | RegExp) => p.locator('[data-testid="group-main"] li').filter({ hasText: texto })

test('S01 Beto abre el enlace de Ana, dice quién es y entra', async () => {
  groupUrl = await crearGrupo(ana, 'Finde compartido', ['Ana', 'Beto', 'Caro'])
  await beto.goto(groupUrl)
  await expect(beto.getByRole('heading', { name: '¿Quién sos?' })).toBeVisible()
  // Desde la spec 009 cada renglón lleva además la inicial y, en quien ya entró, «en uso».
  await expect(beto.getByRole('listitem')).toHaveCount(3)
  await expect(beto.getByRole('listitem')).toContainText(['Ana', 'Beto', 'Caro'])
  await beto.getByRole('button', { name: 'Beto' }).click()
  await enBalances(beto)
  await beto.goto('/')
  await expect(beto).toHaveURL(groupUrl)
  await enBalances(beto)
})

test('S02 lo que carga Ana le aparece a Beto', async () => {
  await ir(beto, 'Compras')
  await llenarTicket(ana, 'Coto', { producto: 'Vacío', categoria: 'Comida', unidad: 'kg', qty: '2', precio: '10000' })
  await guardar(ana)
  await expect(tarjeta(beto, /^Coto/)).toContainText('$ 20.000')
})

test('S03 los dos cargan a la vez y ven los mismos saldos', async () => {
  await ir(ana, 'Balances')
  await desplegarSinAsignar(ana)
  await ana.getByRole('region', { name: 'Sin asignar' }).getByRole('button', { name: 'Se lo queda quien lo compró' }).click()
  await Promise.all([cargarGasto(ana, 'Nafta', '9000'), cargarGasto(beto, 'Peaje', '3000')])
  for (const p of [ana, beto]) {
    await expect(tarjeta(p, /^Nafta/)).toContainText('$ 9.000')
    await expect(tarjeta(p, /^Peaje/)).toContainText('$ 3.000')
    await ir(p, 'Balances')
    const saldos = p.getByRole('region', { name: 'Saldos' })
    await expect(saldos.getByRole('button', { name: /^Ana/ })).toContainText('+$ 5.000')
    await expect(saldos.getByRole('button', { name: /^Beto/ })).toContainText('-$ 1.000')
    await expect(saldos.getByRole('button', { name: /^Caro/ })).toContainText('-$ 4.000')
  }
})

test('S04 lo cargado sin señal queda «Sin subir» y se sube al volver', async () => {
  await ir(beto, 'Compras')
  await llenarTicket(ana, 'Hielo', { producto: 'Hielo', categoria: 'Súper', unidad: 'u', qty: '1', precio: '4000' })
  await equipoAna.setOffline(true)
  await expect(ana.getByText('Sin conexión.')).toBeAttached()
  const antes = Date.now()
  await guardar(ana)
  await expect(ana.getByRole('dialog')).toHaveCount(0)
  expect(Date.now() - antes).toBeLessThan(1000)
  await expect(tarjeta(ana, /^Hielo/)).toContainText('Sin subir')
  await expect(tarjeta(ana, /^Coto/)).not.toContainText('Sin subir')
  await ir(ana, 'Balances')
  await expect(ana.getByRole('region', { name: 'Resumen' })).toContainText('$ 36.000')
  await ir(ana, 'Compras')
  await beto.waitForTimeout(1500)
  await expect(tarjeta(beto, /^Hielo/)).toHaveCount(0)

  await equipoAna.setOffline(false)
  await expect(tarjeta(beto, /^Hielo/)).toContainText('$ 4.000')
  await expect(ana.getByText('Sin subir')).toHaveCount(0)
  await expect(ana.getByText('Sin conexión.')).toHaveCount(0)
})

test('S05 lo cargado sin señal sobrevive a cerrar la pestaña', async () => {
  await equipoAna.setOffline(true)
  await llenarTicket(ana, 'Panadería', { producto: 'Pan', categoria: 'Comida', unidad: 'u', qty: '2', precio: '1000' })
  await guardar(ana)
  await expect(tarjeta(ana, /^Panadería/)).toContainText('Sin subir')
  await ana.close()
  await equipoAna.setOffline(false)
  ana = await equipoAna.newPage()
  await ana.goto(`${groupUrl}/compras`)
  await expect(tarjeta(ana, /^Panadería/)).toContainText('$ 2.000')
  await expect(tarjeta(beto, /^Panadería/)).toContainText('$ 2.000')
  await expect(ana.getByText('Sin subir')).toHaveCount(0)
})

async function anaYBetoEditanCoto() {
  await expect(tarjeta(ana, /^Coto/)).toContainText('$ 20.000')
  await tarjeta(ana, /^Coto/).click()
  await cambiarPrecioDelVacio(beto, '12000')
  await expect(enLaLista(ana, 'Coto')).toContainText('$ 24.000')
  await ana.getByLabel('¿Dónde compraste?').fill('Coto del 30')
  await guardar(ana)
  await expect(choque(ana, 'Coto')).toBeVisible()
}

test('S06 si otra persona lo cambió, Ana elige con qué se queda', async () => {
  await anaYBetoEditanCoto()
  await ana.getByRole('button', { name: 'Ver lo nuevo' }).click()
  await expect(ana.getByTestId('ticket-total')).toHaveText('$ 24.000')
  await expect(ana.getByLabel('¿Dónde compraste?')).toHaveValue('Coto')
  await ana.getByRole('button', { name: 'Cancelar' }).click()
  await expect(tarjeta(beto, /^Coto/)).toContainText('$ 24.000')

  await cambiarPrecioDelVacio(beto, '10000')
  await anaYBetoEditanCoto()
  await ana.getByRole('button', { name: 'Guardar lo mío' }).click()
  for (const p of [ana, beto]) await expect(tarjeta(p, /^Coto del 30/)).toContainText('$ 20.000')
  await expect(ana.getByRole('dialog')).toHaveCount(0)
})

test('S07 «Guardar lo mío» saca de la papelera lo que Beto borró', async () => {
  await tarjeta(ana, /^Hielo/).click()
  await tarjeta(beto, /^Hielo/).click()
  await beto.getByRole('button', { name: 'Borrar' }).click()
  await expect(tarjeta(beto, /^Hielo/)).toHaveCount(0)
  await expect(enLaLista(ana, 'Hielo')).toHaveCount(0)
  await ana.getByLabel('¿Dónde compraste?').fill('Hielo y carbón')
  await guardar(ana)
  await expect(choque(ana, 'Hielo')).toContainText('papelera')
  await ana.getByRole('button', { name: 'Guardar lo mío' }).click()
  for (const p of [ana, beto]) await expect(tarjeta(p, /^Hielo y carbón/)).toContainText('$ 4.000')
})

/** Un equipo nuevo, con la app ya cargada en Inicio. */
async function equipoNuevo(browser: Browser) {
  const equipo = await browser.newContext(CELULAR)
  const p = await equipo.newPage()
  await p.goto('/')
  await expect(p.getByRole('button', { name: 'Abrir el grupo' })).toBeVisible()
  return { equipo, p }
}

/** Ir a una dirección sin recargar: sin señal, el navegador no puede volver a bajar la app. */
const irSinRecargar = (p: Page, url: string) =>
  p.evaluate((u) => {
    history.pushState({}, '', u)
    dispatchEvent(new PopStateEvent('popstate', { state: {} }))
  }, url)

test('S08 un grupo que no existe y un grupo real abierto por primera vez sin señal', async ({ browser }) => {
  const { equipo, p } = await equipoNuevo(browser)
  await p.goto(`/g/${'x'.repeat(22)}`)
  await expect(p.getByRole('heading', { name: 'Este grupo no existe' })).toBeVisible()
  await p.goto('/g/cortado')
  await expect(p.getByRole('heading', { name: 'Este grupo no existe' })).toBeVisible()
  await equipo.close()

  const otro = await equipoNuevo(browser)
  await otro.equipo.setOffline(true)
  await irSinRecargar(otro.p, groupUrl)
  await expect(otro.p.getByRole('heading', { name: 'Falta conexión para abrir este grupo' })).toBeVisible()
  await otro.equipo.setOffline(false)
  await expect(otro.p.getByRole('heading', { name: '¿Quién sos?' })).toBeVisible()
  await otro.equipo.close()
})

test('S09 «Copiar el enlace» copia el enlace y lo confirma', async () => {
  await equipoAna.grantPermissions(['clipboard-read', 'clipboard-write'])
  await ana.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }))
  await ir(ana, 'Ajustes')
  await ana.getByRole('button', { name: 'Copiar el enlace' }).click()
  await expect(ana.getByText('Enlace copiado')).toBeVisible()
  expect(await ana.evaluate(() => navigator.clipboard.readText())).toBe(groupUrl)
})

// ---- Extras ------------------------------------------------------------------------------------

test('G12 lo guardado con las claves viejas no se toca ni aparece', async ({ browser }) => {
  const equipo = await browser.newContext(CELULAR)
  const p = await equipo.newPage()
  await p.goto('/')
  const token = 'v'.repeat(22)
  const viejas = {
    [`thefarm/groups/${token}`]: JSON.stringify({ id: token, name: 'Grupo viejo', currency: 'ARS', centlessMode: true, createdAt: 1 }),
    [`thefarm/groups/${token}/participants`]: '{"a":{"id":"a","name":"Ana","defaultWeight":1,"active":true}}',
    [`thefarm/me/${token}`]: 'a',
    'thefarm/recent': JSON.stringify([{ token, name: 'Grupo viejo', openedAt: 1 }]),
  }
  await p.evaluate((v) => Object.entries(v).forEach(([k, x]) => localStorage.setItem(k, x)), viejas)
  await p.reload()
  await expect(p.getByRole('heading', { name: 'Entrá a tu grupo' })).toBeVisible()
  const nuevo = await crearGrupo(p, 'Grupo nuevo', ['Ana', 'Beto'])
  await p.goto('/')
  await expect(p).toHaveURL(nuevo)
  await expect(p.getByRole('heading', { name: 'Grupo nuevo' })).toBeVisible()
  await expect(p.getByText('Grupo viejo')).toHaveCount(0)
  const quedaron = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('thefarm/'))))
  expect(quedaron).toEqual(viejas)
  await equipo.close()
})

test('G13 con la app abierta de nuevo y sin llegar al servidor, se lee y se guarda igual', async () => {
  // La app carga, pero ni la sesión ni los datos contestan: hay red y no hay internet.
  await equipoAna.route(/127\.0\.0\.1/, (r) => r.abort())
  await ana.goto(`${groupUrl}/compras`)
  await expect(tarjeta(ana, /^Coto del 30/)).toBeVisible()
  await expect(ana.getByText('Sin conexión.')).toBeVisible()
  await cargarGasto(ana, 'Leña', '1500')
  await expect(tarjeta(ana, /^Leña/)).toContainText('Sin subir', { timeout: 1000 })
  await equipoAna.unroute(/127\.0\.0\.1/)
  await ana.reload()
  await expect(tarjeta(beto, /^Leña/)).toContainText('$ 1.500')
  await expect(ana.getByText('Sin subir')).toHaveCount(0)
})

test('G14 el aviso de choque vale para un gasto y para un menú', async () => {
  await tarjeta(ana, /^Peaje/).click()
  await tarjeta(beto, /^Peaje/).click()
  await beto.getByLabel('Monto').fill('3300')
  await guardar(beto)
  await expect(enLaLista(ana, 'Peaje')).toContainText('$ 3.300')
  await ana.getByLabel('Título', { exact: true }).fill('Peajes')
  await guardar(ana)
  await expect(choque(ana, 'Peaje')).toBeVisible()
  // Esc vuelve al formulario, con lo propio todavía cargado.
  await ana.keyboard.press('Escape')
  await expect(choque(ana, 'Peaje')).toHaveCount(0)
  await expect(ana.getByLabel('Título', { exact: true })).toHaveValue('Peajes')
  await guardar(ana)
  await ana.getByRole('button', { name: 'Ver lo nuevo' }).click()
  await expect(ana.getByLabel('Monto')).toHaveValue('3300')
  await ana.getByRole('button', { name: 'Cancelar' }).click()

  await ir(ana, 'Menús')
  await ana.getByRole('button', { name: 'Armar un menú' }).click()
  await ana.getByLabel('Título (opcional)').fill('Asado')
  await ana.getByRole('button', { name: 'Agregar ítem' }).click()
  await ana.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: /Pan/ }).click()
  await ana.getByLabel('Cantidad usada').fill('1')
  await guardar(ana)
  await ir(beto, 'Menús')
  for (const p of [beto, ana]) {
    await tarjeta(p, /Almuerzo · Asado/).click()
    await p.getByRole('button', { name: 'Editar', exact: true }).click()
  }
  await beto.getByLabel('Título (opcional)').fill('Asado largo')
  await guardar(beto)
  await expect(ana.locator('[data-testid="group-main"]')).toContainText('Asado largo')
  await ana.getByLabel('Cantidad usada').fill('2')
  await guardar(ana)
  await expect(choque(ana, 'Almuerzo · Asado')).toBeVisible()
  await ana.getByRole('button', { name: 'Guardar lo mío' }).click()
  await expect(tarjeta(beto, /Almuerzo · Asado/)).toContainText('Pan 2 u')
  await expect(tarjeta(beto, /Asado largo/)).toHaveCount(0)
})

test('G15 accesibilidad de lo nuevo, en claro y oscuro, a 375 y 1280', async ({ browser }) => {
  test.setTimeout(90_000)
  const problemas: string[] = []
  const revisar = async (p: Page, donde: string) => {
    const r = await new AxeBuilder({ page: p }).analyze()
    problemas.push(...r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${donde}: ${v.id} ${v.nodes[0]?.target}`))
  }
  const { equipo, p } = await equipoNuevo(browser)
  await p.goto(`/g/${'x'.repeat(22)}`)
  await expect(p.getByRole('heading', { name: 'Este grupo no existe' })).toBeVisible()
  await revisar(p, 'no existe')
  await equipo.close()

  await ir(ana, 'Compras')
  await tarjeta(ana, /^Nafta/).click()
  await ir(beto, 'Compras')
  await tarjeta(beto, /^Nafta/).click()
  await beto.getByLabel('Monto').fill('9600')
  await guardar(beto)
  await expect(enLaLista(ana, 'Nafta')).toContainText('$ 9.600')
  await ana.getByRole('button', { name: 'Cancelar' }).click()
  await equipoAna.setOffline(true)
  await cargarGasto(ana, 'Propina', '500')
  await expect(tarjeta(ana, /^Propina/)).toContainText('Sin subir')
  for (const width of [375, 1280]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      await ana.setViewportSize({ width, height: 812 })
      await ana.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await expect(ana.getByText('Sin conexión.')).toBeVisible()
      await revisar(ana, `sin señal ${width} ${colorScheme}`)
    }
  }
  await equipoAna.setOffline(false)
  await expect(ana.getByText('Sin subir')).toHaveCount(0)

  // El aviso de choque, en la computadora y en el celular.
  for (const [i, width] of [375, 1280].entries()) {
    await ana.setViewportSize({ width, height: 812 })
    await tarjeta(ana, /^Propina/).click()
    await tarjeta(beto, /^Propina/).click()
    await beto.getByLabel('Monto').fill(`${600 + i}`)
    await guardar(beto)
    await expect(enLaLista(ana, 'Propina')).toContainText(`$ ${600 + i}`)
    await guardar(ana)
    await expect(choque(ana, 'Propina')).toBeVisible()
    for (const colorScheme of ['light', 'dark'] as const) {
      await ana.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await revisar(ana, `choque ${width} ${colorScheme}`)
    }
    await ana.getByRole('button', { name: 'Ver lo nuevo' }).click()
    await ana.getByRole('button', { name: 'Cancelar' }).click()
  }
  await ana.setViewportSize(CELULAR.viewport)
  expect(problemas).toEqual([])
})

test('G16 «Copiar el enlace», al lado de WhatsApp, lo copia aunque el celular tenga menú de compartir; en el celular nada se repite', async () => {
  await ana.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: () => Promise.reject(new Error('no se usa')), configurable: true })
    return navigator.clipboard.writeText('otra cosa')
  })
  for (const width of [375, 1280]) {
    await ana.setViewportSize({ width, height: 812 })
    const celular = width < 1024
    const deArriba = ana.locator('header').getByRole('link', { name: 'Compartir por WhatsApp' })
    await ir(ana, 'Compras')
    await expect(deArriba).toHaveCount(celular ? 1 : 0)
    await ir(ana, 'Ajustes')
    const compartir = ana.getByRole('region', { name: 'Compartir' })
    // En el celular hay un solo WhatsApp y el enlace no está escrito. La computadora sigue con los dos y el enlace a la vista.
    await expect(ana.getByRole('link', { name: 'Compartir por WhatsApp' })).toHaveCount(celular ? 1 : 2)
    await expect(deArriba).toHaveCount(0)
    await expect(compartir.getByText(groupUrl)).toBeVisible({ visible: !celular })
    await expect(compartir.getByText('Enlace copiado')).toHaveCount(0)
    const copiar = compartir.getByRole('button', { name: 'Copiar el enlace' })
    const caja = await copiar.boundingBox()
    expect(Math.min(caja?.width ?? 0, caja?.height ?? 0)).toBeGreaterThanOrEqual(44)
    await copiar.click()
    await expect(compartir.getByText('Enlace copiado')).toBeVisible()
    expect(await ana.evaluate(() => navigator.clipboard.readText())).toBe(groupUrl)
    for (const colorScheme of ['light', 'dark'] as const) {
      await ana.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      const r = await new AxeBuilder({ page: ana }).analyze()
      expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([])
    }
  }
  // Si el equipo no deja copiar, el enlace aparece escrito para copiarlo a mano.
  await ana.setViewportSize(CELULAR.viewport)
  await ana.reload()
  await ana.evaluate(() => Object.defineProperty(navigator.clipboard, 'writeText', { value: () => Promise.reject(new Error('no deja')), configurable: true }))
  const compartir = ana.getByRole('region', { name: 'Compartir' })
  await expect(compartir.getByText(groupUrl)).toBeHidden()
  await compartir.getByRole('button', { name: 'Copiar el enlace' }).click()
  await expect(compartir.getByText('No se pudo copiar solo.')).toBeVisible()
  await expect(compartir.getByText(groupUrl)).toBeVisible()
  await ana.reload()
})
