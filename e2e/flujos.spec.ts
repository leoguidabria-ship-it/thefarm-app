// Flujos F01–F15 de la spec 002: un solo escenario, en orden, sobre el mismo navegador. Se verifica
// mirando la pantalla, nunca el almacenamiento. Participantes: Ana, Beto, Caro.
import { expect, test, type Page } from '@playwright/test'
import { crearGrupo, desplegarSaldos, desplegarSinAsignar, enBalances, llenarCrear, olvidarGrupo } from './crear'
import { volverIngreso } from './ingreso'

test.describe.configure({ mode: 'serial' })

let page: Page
let groupUrl = ''

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
})
test.afterAll(async () => {
  await page.close()
})

const tab = (name: 'Menús' | 'Compras' | 'Balances' | 'Ajustes') => page.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name })
const saldos = () => page.getByRole('region', { name: 'Saldos' })
const saldoDe = (nombre: string) => saldos().getByRole('button', { name: new RegExp(`^${nombre}`) })

async function expectSaldos(esperados: Record<string, string>) {
  await tab('Balances').click()
  await desplegarSaldos(page)
  for (const [nombre, monto] of Object.entries(esperados)) {
    await expect(saldoDe(nombre)).toContainText(monto)
  }
}

async function cargar(tipo: 'Compra de despensa' | 'Gasto' | 'Transferencia') {
  await tab('Compras').click()
  await page.getByRole('button', { name: 'Cargar' }).click()
  await page.getByRole('button', { name: tipo }).click()
}

type ItemCarga = { producto: string; categoria: 'Comida' | 'Bebida' | 'Súper'; unidad: 'u' | 'kg' | 'l'; qty: string; total?: boolean; monto: string }

/** Carga un ítem en el panel del ítem (G7). Con \`otro\`, toca «Listo y otro»; si no, «Listo». */
async function cargarItem(p: Page, it: ItemCarga, otro = false) {
  const panel = p.getByRole('dialog', { name: 'Sumar ítem' })
  await panel.getByLabel('Producto').fill(it.producto)
  await panel.getByRole('button', { name: it.categoria, exact: true }).click()
  await panel.getByRole('group', { name: 'Unidad', exact: true }).getByRole('button', { name: it.unidad, exact: true }).click()
  await panel.getByLabel('Cantidad', { exact: true }).fill(it.qty)
  await panel.getByRole('button', { name: it.total ? 'Total pagado' : 'Por unidad', exact: true }).click()
  await panel.getByLabel(it.total ? 'Total pagado por este ítem' : 'Precio por unidad').fill(it.monto)
  await panel.getByRole('button', { name: otro ? 'Listo y otro' : 'Listo', exact: true }).click()
}

async function sumarItem(p: Page, it: ItemCarga) {
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  await cargarItem(p, it)
}

test('F01 crear el grupo, elegir quién sos y que no vuelva a preguntar', async ({ browser }) => {
  // Desde la spec 007 quien crea ya queda elegido: no se le pregunta, ni al volver a abrir.
  groupUrl = await crearGrupo(page, 'Finde de prueba')
  await expect(page).toHaveURL(/\/g\/[A-Za-z0-9_-]{22}$/)
  await expect(tab('Balances')).toHaveAttribute('aria-current', 'page')
  await page.reload()
  await enBalances(page)
  await expect(page.getByRole('heading', { name: '¿Quién sos?' })).toHaveCount(0)

  // Otro equipo abre el enlace: elige su nombre y no se le vuelve a preguntar.
  const otro = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const p = await otro.newPage()
  await p.goto(groupUrl)
  await expect(p.getByRole('heading', { name: '¿Quién sos?' })).toBeVisible()
  for (const n of ['Ana', 'Beto', 'Caro']) await expect(p.getByRole('button', { name: n })).toBeVisible()
  await p.getByRole('button', { name: 'Beto' }).click()
  await enBalances(p)
  await p.reload()
  await enBalances(p)
  await expect(p.getByRole('heading', { name: '¿Quién sos?' })).toHaveCount(0)
  await otro.close()
})

test('F02 la dirección sola abre el grupo de este equipo', async () => {
  await page.goto('/')
  await expect(page).toHaveURL(groupUrl)
  await enBalances(page)
  await expect(page.getByRole('heading', { name: 'Finde de prueba' })).toBeVisible()
})

test('F03 cargar la compra «Súper» con sus líneas y su total', async () => {
  await cargar('Compra de despensa')
  await page.getByLabel('¿Dónde compraste?').fill('Súper')
  await page.getByLabel('Fecha').fill('2026-12-30')
  await sumarItem(page, { producto: 'Carne', categoria: 'Comida', unidad: 'kg', qty: '2', monto: '10000' })
  await sumarItem(page, { producto: 'Coca', categoria: 'Bebida', unidad: 'u', qty: '3', monto: '2500' })

  const lista = page.getByRole('list', { name: 'Ítems cargados' })
  await expect(lista.getByRole('listitem').filter({ hasText: 'Carne' })).toContainText('$ 20.000')
  await expect(lista.getByRole('listitem').filter({ hasText: 'Coca' })).toContainText('$ 7.500')
  await expect(page.getByTestId('ticket-total')).toHaveText('$ 27.500')
  await page.getByRole('button', { name: 'Guardar' }).click()

  const fila = page.getByRole('button', { name: /Súper/ })
  await expect(fila).toBeVisible()
  await expect(fila).toContainText('$ 27.500')
})

test('F04 armar la cena con 1,5 kg de carne', async () => {
  await tab('Menús').click()
  await page.getByRole('button', { name: 'Armar un menú' }).click()
  await page.getByLabel('Fecha').fill('2026-12-30')
  await page.getByRole('group', { name: 'Tipo de comida' }).getByRole('button', { name: 'Cena' }).click()
  await page.getByRole('group', { name: 'Comensales' }).getByRole('button', { name: 'Todos' }).click()
  await page.getByRole('button', { name: 'Agregar ítem' }).click()
  await page.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: /Carne/ }).click()
  await page.getByRole('group', { name: 'Carne' }).getByLabel('Cantidad usada').fill('1,5')

  await expect(page.getByRole('group', { name: 'Carne' })).toContainText('$ 15.000')
  await expect(page.getByTestId('menu-total')).toHaveText('$ 15.000')
  await expect(page.getByTestId('menu-per-diner')).toHaveText('$ 5.000')
  await page.getByRole('button', { name: 'Guardar' }).click()

  const dia = page.locator('[data-date="2026-12-30"]')
  await expect(dia).toBeVisible()
  await expect(dia).toContainText('Cena')
  await expect(dia).toContainText('$ 15.000')
})

test('F05 no deja pasarse del stock y dice cuánto queda', async () => {
  await tab('Menús').click()
  await page.getByRole('button', { name: 'Armar un menú' }).click()
  await page.getByRole('button', { name: 'Agregar ítem' }).click()
  const lista = page.getByRole('group', { name: 'Elegir ítem' })
  await expect(lista.getByRole('button', { name: /Carne/ })).toContainText('0,5 kg disponible')
  await expect(lista.getByRole('button', { name: /Coca/ })).toContainText('3 u disponible')
  await lista.getByRole('button', { name: /Carne/ }).click()
  await page.getByRole('group', { name: 'Carne' }).getByLabel('Cantidad usada').fill('1')
  await expect(page.getByRole('group', { name: 'Carne' })).toContainText('quedan 0,5 kg')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('alert')).toContainText('quedan 0,5 kg')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('button', { name: 'Armar un menú' })).toBeVisible()
  await expect(page.locator('[data-date]')).toHaveCount(1)
})

test('F06 saldos y «Sin asignar» tras la cena', async () => {
  await expectSaldos({ Ana: '+$ 10.000', Beto: '-$ 5.000', Caro: '-$ 5.000' })
  await expect(page.getByTestId('unassigned-total')).toHaveText('$ 12.500')
  const sin = page.getByRole('region', { name: 'Sin asignar' })
  await desplegarSinAsignar(page)
  await expect(sin.getByRole('listitem', { name: 'Carne' })).toContainText('0,5 kg')
  await expect(sin.getByRole('listitem', { name: 'Carne' })).toContainText('$ 5.000')
  await expect(sin.getByRole('listitem', { name: 'Coca' })).toContainText('3 u')
  await expect(sin.getByRole('listitem', { name: 'Coca' })).toContainText('$ 7.500')
})

test('F07 repartir la Coca a Caro y adjudicar la carne a quien la compró', async () => {
  const sin = page.getByRole('region', { name: 'Sin asignar' })
  await desplegarSinAsignar(page)
  await sin.getByRole('listitem', { name: 'Coca' }).getByRole('button', { name: 'Repartir entre…' }).click()
  await page.getByRole('group', { name: 'Entre quiénes' }).getByRole('button', { name: 'Caro' }).click()
  await page.getByRole('button', { name: 'Repartir', exact: true }).click()
  await sin.getByRole('listitem', { name: 'Carne' }).getByRole('button', { name: 'Se lo queda quien lo compró' }).click()

  await expect(sin).toHaveCount(0)
  await expectSaldos({ Ana: '+$ 17.500', Beto: '-$ 5.000', Caro: '-$ 12.500' })
  const deudas = page.getByRole('region', { name: 'Deudas' })
  await expect(deudas.getByRole('listitem', { name: 'Caro le paga a Ana' })).toContainText('$ 12.500')
  await expect(deudas.getByRole('listitem', { name: 'Beto le paga a Ana' })).toContainText('$ 5.000')
})

test('F08 deshacer un sobrante y volver a adjudicarlo', async () => {
  const resueltos = page.getByRole('region', { name: 'Sobrantes resueltos' })
  await resueltos.getByRole('listitem', { name: 'Carne' }).getByRole('button', { name: 'Deshacer' }).click()
  const sin = page.getByRole('region', { name: 'Sin asignar' })
  await desplegarSinAsignar(page)
  await expect(sin.getByRole('listitem', { name: 'Carne' })).toContainText('$ 5.000')
  await expect(page.getByTestId('unassigned-total')).toHaveText('$ 5.000')

  await sin.getByRole('listitem', { name: 'Carne' }).getByRole('button', { name: 'Se lo queda quien lo compró' }).click()
  await expect(sin).toHaveCount(0)
  await expectSaldos({ Ana: '+$ 17.500', Beto: '-$ 5.000', Caro: '-$ 12.500' })
})

test('F09 «Marcar pagado» carga la transferencia', async () => {
  const deudas = page.getByRole('region', { name: 'Deudas' })
  await deudas.getByRole('listitem', { name: 'Caro le paga a Ana' }).getByRole('button', { name: 'Marcar pagado' }).click()
  await expectSaldos({ Ana: '+$ 5.000', Beto: '-$ 5.000', Caro: '$ 0' })
  await expect(deudas.getByRole('listitem')).toHaveCount(1)
  await expect(deudas.getByRole('listitem', { name: 'Beto le paga a Ana' })).toContainText('$ 5.000')
  await tab('Compras').click()
  await expect(page.getByRole('button', { name: /Caro → Ana/ })).toContainText('$ 12.500')
})

test('F10 gasto de la nafta, repartido en partes iguales', async () => {
  await cargar('Gasto')
  await page.getByLabel('Título', { exact: true }).fill('Nafta')
  await page.getByLabel('Monto').fill('9000')
  await page.getByLabel('Quién pagó').selectOption({ label: 'Beto' })
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expectSaldos({ Ana: '+$ 2.000', Beto: '+$ 1.000', Caro: '-$ 3.000' })
})

test('F11 reparto exacto: cuenta lo que falta y no deja guardar hasta que da justo', async () => {
  await cargar('Gasto')
  await page.getByLabel('Título', { exact: true }).fill('Prueba')
  await page.getByLabel('Monto').fill('9000')
  await page.getByRole('button', { name: 'Exacto' }).click()
  await page.getByLabel('Ana', { exact: true }).fill('4000')
  await page.getByLabel('Beto', { exact: true }).fill('4000')
  await expect(page.getByRole('status')).toContainText('Faltan $ 1.000')
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  await page.getByLabel('Caro', { exact: true }).fill('1000')
  await expect(page.getByRole('status')).toContainText('Faltan $ 0')
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('button', { name: /Prueba/ })).toHaveCount(0)
})

test('F12 una cuenta en el monto, y un ingreso de antes sigue contando', async () => {
  await cargar('Gasto')
  await page.getByLabel('Título', { exact: true }).fill('Devolución')
  await page.getByLabel('Monto').fill('1000+2000')
  await expect(page.getByText('= $ 3.000')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /Devolución/ })).toContainText('$ 3.000')
  await volverIngreso(groupUrl, 'Devolución')
  await expect(page.getByRole('button', { name: /Devolución/ })).toContainText('Ingreso')
  await expectSaldos({ Ana: '$ 0', Beto: '+$ 2.000', Caro: '-$ 2.000' })
})

test('F13 borrar la nafta y restaurarla desde la papelera', async () => {
  await tab('Compras').click()
  await page.getByRole('button', { name: /Nafta/ }).click()
  await page.getByRole('button', { name: 'Borrar' }).click()
  await expectSaldos({ Ana: '+$ 3.000', Beto: '-$ 4.000', Caro: '+$ 1.000' })

  await tab('Ajustes').click()
  const papelera = page.getByRole('region', { name: 'Papelera' })
  await expect(papelera).toContainText('Nafta')
  await papelera.getByRole('button', { name: 'Restaurar' }).click()
  await expect(papelera).not.toContainText('Nafta')
  await expectSaldos({ Ana: '$ 0', Beto: '+$ 2.000', Caro: '-$ 2.000' })
})

test('F14 el desglose de Beto suma su saldo', async () => {
  await tab('Balances').click()
  await saldoDe('Beto').click()
  const desglose = page.getByRole('region', { name: 'Saldos' }).getByLabel('Desglose del saldo')
  const fila = (rotulo: string) => desglose.locator('div', { has: page.getByText(rotulo, { exact: true }) }).first()
  await expect(fila('Pagó en gastos')).toContainText('+$ 9.000')
  await expect(fila('Consumo en menús')).toContainText('-$ 5.000')
  await expect(fila('Su parte de gastos')).toContainText('-$ 3.000')
  await expect(fila('Ingresos')).toContainText('+$ 1.000')
  await expect(fila('Total')).toContainText('+$ 2.000')
  await expect(saldoDe('Beto')).toContainText('+$ 2.000')
})

test('F15 desactivar a Caro y sumar a Dani; todo sigue tras recargar', async () => {
  await tab('Ajustes').click()
  await page.getByRole('button', { name: 'Desactivar a Caro' }).click()
  await page.getByLabel('Sumar un participante').fill('Dani')
  await page.getByRole('button', { name: 'Sumar participante' }).click()
  await expect(page.getByRole('listitem', { name: 'Dani' })).toBeVisible()

  await tab('Menús').click()
  await page.getByRole('button', { name: 'Armar un menú' }).click()
  const comensales = page.getByRole('group', { name: 'Comensales' })
  await expect(comensales.getByRole('button', { name: 'Dani' })).toBeVisible()
  await expect(comensales.getByRole('button', { name: 'Caro' })).toHaveCount(0)
  await comensales.getByRole('button', { name: 'Ninguno' }).click()
  await comensales.getByRole('button', { name: 'Todos' }).click()
  await expect(comensales.getByRole('button', { name: 'Dani' })).toHaveAttribute('aria-pressed', 'true')
  await expect(comensales.getByRole('button', { name: 'Caro' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancelar' }).click()

  await expectSaldos({ Caro: '-$ 2.000', Beto: '+$ 2.000', Dani: '$ 0' })

  await page.reload()
  await expectSaldos({ Ana: '$ 0', Beto: '+$ 2.000', Caro: '-$ 2.000' })
  await tab('Compras').click()
  for (const t of [/Súper/, /Nafta/, /Devolución/, /Caro → Ana/]) await expect(page.getByRole('button', { name: t })).toBeVisible()
  await tab('Menús').click()
  await expect(page.locator('[data-date="2026-12-30"]')).toContainText('Cena')
})

// ---- Ajustes de Gate 2: F16–F21, sobre un grupo nuevo ------------------------------------------

async function nuevoGrupo(p: Page, nombre: string) {
  await crearGrupo(p, nombre, ['Ana', 'Beto', 'Caro'])
}

test('F16 ticket con el total pagado de un ítem', async () => {
  await nuevoGrupo(page, 'Grupo de ajustes')
  await cargar('Compra de despensa')
  await page.getByLabel('¿Dónde compraste?').fill('Coto del 30')
  await page.getByLabel('Fecha').fill('2026-12-30')
  await page.getByRole('button', { name: 'Sumar ítem' }).click()
  const panel = page.getByRole('dialog', { name: 'Sumar ítem' })
  await panel.getByLabel('Producto').fill('Vacío')
  await panel.getByRole('button', { name: 'Comida' }).click()
  await panel.getByRole('group', { name: 'Unidad', exact: true }).getByRole('button', { name: 'kg', exact: true }).click()
  // 450 g, con el punto que traen algunos teclados: es decimal, no miles.
  await panel.getByLabel('Cantidad', { exact: true }).fill('0.450')
  await panel.getByLabel('Precio por unidad').fill('10000')
  await expect(panel).toContainText('$ 4.500')
  await panel.getByLabel('Cantidad', { exact: true }).fill('2,5')
  await panel.getByRole('button', { name: 'Total pagado', exact: true }).click()
  await panel.getByLabel('Total pagado por este ítem').fill('30000')
  await expect(panel).toContainText('$ 30.000')
  await expect(panel).toContainText('$ 12.000 por kg')
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Ítems cargados' })).toContainText('$ 30.000')
  await expect(page.getByTestId('ticket-total')).toHaveText('$ 30.000')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /Coto del 30/ })).toContainText('$ 30.000')

  await tab('Menús').click()
  await page.getByRole('button', { name: 'Armar un menú' }).click()
  await page.getByRole('button', { name: 'Agregar ítem' }).click()
  await page.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: /Vacío/ }).click()
  await page.getByRole('group', { name: 'Vacío' }).getByLabel('Cantidad usada').fill('1')
  await expect(page.getByTestId('menu-total')).toHaveText('$ 12.000')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /Armar un menú/ })).toBeVisible()
})

test('F17 un ítem sin categoría no se guarda', async () => {
  await cargar('Compra de despensa')
  await page.getByLabel('¿Dónde compraste?').fill('Kiosco')
  await page.getByRole('button', { name: 'Sumar ítem' }).click()
  const panel = page.getByRole('dialog', { name: 'Sumar ítem' })
  await panel.getByLabel('Producto').fill('Hielo')
  await panel.getByLabel('Cantidad', { exact: true }).fill('1')
  await panel.getByLabel('Precio por unidad').fill('1000')
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  await expect(panel.getByRole('alert')).toContainText('Elegí la categoría de Hielo')
  await panel.getByRole('button', { name: 'Súper' }).click()
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /Kiosco/ })).toBeVisible()
})

test('F18 la calculadora se ve y suma', async () => {
  await cargar('Gasto')
  await page.getByLabel('Título', { exact: true }).fill('Peajes')
  const monto = page.getByLabel('Monto', { exact: true })
  await monto.fill('1500')
  await page.getByRole('button', { name: 'Sumar (+)' }).click()
  await monto.pressSequentially('2500')
  await expect(monto).toHaveValue('1500+2500')
  await expect(page.getByText('= $ 4.000')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /Peajes/ })).toContainText('$ 4.000')
})

test('F19 la fecha se lee día/mes/año con el navegador en inglés', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'en-US', viewport: { width: 375, height: 812 } })
  const p = await ctx.newPage()
  await nuevoGrupo(p, 'English group')
  await p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Compras' }).click()
  await p.getByRole('button', { name: 'Cargar' }).click()
  await p.getByRole('button', { name: 'Compra de despensa' }).click()
  const hoy = new Date()
  const esperado = [String(hoy.getDate()).padStart(2, '0'), String(hoy.getMonth() + 1).padStart(2, '0'), String(hoy.getFullYear())].join('/')
  await expect(p.getByTestId('date-display')).toContainText(esperado)
  await p.getByLabel('¿Dónde compraste?').fill('Super')
  await p.getByLabel('Fecha').fill('2026-12-30')
  await expect(p.getByTestId('date-display')).toContainText('30/12/2026')
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  await cargarItem(p, { producto: 'Pan', categoria: 'Comida', unidad: 'u', qty: '1', monto: '1000' })
  await p.getByRole('button', { name: 'Guardar' }).click()
  await expect(p.getByRole('button', { name: /Super/ })).toContainText('30/12/2026')
  await ctx.close()
})

/** Ningún panel queda desplazado: el contenedor no scrollea, el pie pega abajo y el borde de arriba se ve. */
async function expectPanelesQuietos(p: Page) {
  const paneles = await p.evaluate(() =>
    Array.from(document.querySelectorAll('[role="dialog"]')).map((d) => {
      const r = d.getBoundingClientRect()
      const pie = d.lastElementChild as HTMLElement
      // El contenedor no se puede desplazar ni a la fuerza (lo que hacía el foco de un campo).
      ;(d as HTMLElement).scrollTop = 100
      const forzado = (d as HTMLElement).scrollTop
      return { scrollTop: forzado, arriba: r.top, difPie: Math.abs(pie.getBoundingClientRect().bottom - r.bottom) }
    }),
  )
  expect(paneles.length).toBeGreaterThan(0)
  for (const x of paneles) {
    expect(x.scrollTop).toBe(0)
    expect(x.difPie).toBeLessThanOrEqual(1)
    expect(x.arriba).toBeGreaterThanOrEqual(0)
  }
}

async function expectSinCortes(p: Page) {
  await expectPanelesQuietos(p)
  const r = await p.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement
    const w = window.innerWidth
    const fuera = Array.from(dialog.querySelectorAll('*'))
      .filter((el) => el.getBoundingClientRect().right > w + 0.5)
      .map((el) => el.tagName + ':' + (el.textContent ?? '').slice(0, 20))
    const scroller = dialog.querySelector('[data-vaul-no-drag]') as HTMLElement
    const botones = Array.from(dialog.querySelectorAll('button')).filter((b) => ['Guardar', 'Cancelar'].includes(b.textContent ?? ''))
    const bajo = botones.map((b) => b.getBoundingClientRect().bottom).filter((y) => y > window.innerHeight + 0.5)
    return { bajo, pagina: document.documentElement.scrollWidth, w, fuera, cuerpo: scroller.scrollWidth - scroller.clientWidth, dialogo: dialog.scrollWidth - dialog.clientWidth }
  })
  expect(r.bajo).toEqual([])
  expect(r.pagina).toBeLessThanOrEqual(r.w)
  expect(r.fuera).toEqual([])
  expect(r.cuerpo).toBeLessThanOrEqual(0)
  expect(r.dialogo).toBeLessThanOrEqual(0)
}

test('F20 a 360 px nada se corta en el ticket ni en el menú', async () => {
  await page.setViewportSize({ width: 360, height: 740 })
  await cargar('Compra de despensa')
  await page.getByLabel('¿Dónde compraste?').fill('Verdulería')
  await sumarItem(page, { producto: 'Tomate', categoria: 'Comida', unidad: 'kg', qty: '2,5', monto: '10000' })
  for (let n = 0; n < 2; n++) await sumarItem(page, { producto: 'Cerveza artesanal', categoria: 'Bebida', unidad: 'u', qty: '12', monto: '3500' })
  await expect(page.getByTestId('ticket-total')).toBeVisible()
  await expectSinCortes(page)
  const total = await page.getByTestId('ticket-total').boundingBox()
  expect((total?.x ?? 999) + (total?.width ?? 999)).toBeLessThanOrEqual(360)
  await page.getByRole('button', { name: 'Cancelar' }).click()

  await tab('Menús').click()
  await page.getByRole('button', { name: 'Armar un menú' }).click()
  await page.getByRole('group', { name: 'Comensales' }).getByRole('button', { name: 'Todos' }).click()
  for (const [producto, cantidad] of [['Vacío', '1,5'], ['Hielo', '1']]) {
    await page.getByRole('button', { name: 'Agregar ítem' }).click()
    await page.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: new RegExp(producto) }).click()
    await page.getByRole('group', { name: producto }).getByLabel('Cantidad usada').fill(cantidad)
  }
  await expect(page.getByTestId('menu-total')).not.toHaveText('$ 0')
  await expectSinCortes(page)
  const mt = await page.getByTestId('menu-total').boundingBox()
  expect((mt?.x ?? 999) + (mt?.width ?? 999)).toBeLessThanOrEqual(360)
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.setViewportSize({ width: 375, height: 812 })
})

test('F21 ningún campo tiene texto de ejemplo adentro', async () => {
  const sinEjemplos = () => expect(page.locator('[placeholder]')).toHaveCount(0)
  for (const tipo of ['Compra de despensa', 'Gasto', 'Transferencia'] as const) {
    await cargar(tipo)
    await sinEjemplos()
    if (tipo === 'Compra de despensa') {
      await page.getByRole('button', { name: 'Sumar ítem' }).click()
      await sinEjemplos()
      await page.keyboard.press('Escape')
    }
    await page.getByRole('button', { name: 'Cancelar' }).click()
  }
  await tab('Menús').click()
  await page.getByRole('button', { name: 'Armar un menú' }).click()
  await sinEjemplos()
  await page.getByRole('button', { name: 'Agregar ítem' }).click()
  await page.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: /Hielo/ }).click()
  await sinEjemplos()
  // Entra con todo lo que queda; se borra y no hay costo; «Usar todo» lo vuelve a poner.
  const hielo = page.getByRole('group', { name: 'Hielo' })
  const usada = hielo.getByLabel('Cantidad usada')
  const usarTodo = hielo.getByRole('button', { name: 'Usar todo' })
  const todo = await usada.inputValue()
  expect(todo).toMatch(/^\d/)
  await expect(hielo).toContainText(`Disponible: ${todo} u · usás todo`)
  await expect(hielo).toContainText('Costo')
  await expect(usarTodo).toHaveCount(0)
  await usada.fill('')
  await expect(hielo).not.toContainText('Costo')
  await usarTodo.click()
  await expect(usada).toHaveValue(todo)
  // Al tocar el campo, lo que se escribe reemplaza la cantidad.
  await usada.click()
  await page.keyboard.type('0,5')
  await expect(usada).toHaveValue('0,5')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await tab('Ajustes').click()
  await sinEjemplos()
  await olvidarGrupo(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Entrá a tu grupo' })).toBeVisible()
  await sinEjemplos()
  await llenarCrear(page, 'Sin ejemplos', ['Ana', 'Beto'])
  await sinEjemplos()
  await page.goto('/crear')
  await expect(page.getByRole('button', { name: 'Crear grupo' })).toBeVisible()
  await sinEjemplos()
})

// ---- G7: lista de ítems + panel por ítem, sobre un grupo nuevo a 360 × 740 ------------------------

test('F22 cargar cinco ítems con «Listo y otro»: el panel conserva lo que corresponde y la lista es corta', async () => {
  await page.setViewportSize({ width: 360, height: 740 })
  await nuevoGrupo(page, 'Grupo de ítems')
  await cargar('Compra de despensa')
  await page.getByLabel('¿Dónde compraste?').fill('Coto del 30')
  await page.getByRole('button', { name: 'Sumar ítem' }).click()
  const panel = page.getByRole('dialog', { name: 'Sumar ítem' })

  await cargarItem(page, { producto: 'Vacío', categoria: 'Comida', unidad: 'kg', qty: '2,5', total: true, monto: '30000' }, true)
  // El panel queda vacío en producto, cantidad y monto, y conserva categoría, unidad y forma de precio.
  await expect(panel.getByLabel('Producto')).toHaveValue('')
  await expect(panel.getByLabel('Producto')).toBeFocused()
  await expect(panel.getByLabel('Cantidad', { exact: true })).toHaveValue('')
  await expect(panel.getByLabel('Total pagado por este ítem')).toHaveValue('')
  await expect(panel.getByRole('button', { name: 'Comida' })).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByRole('group', { name: 'Unidad', exact: true }).getByRole('button', { name: 'kg', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.getByRole('button', { name: 'Total pagado', exact: true })).toHaveAttribute('aria-pressed', 'true')

  await cargarItem(page, { producto: 'Fernet', categoria: 'Bebida', unidad: 'u', qty: '1', monto: '14500' }, true)
  await cargarItem(page, { producto: 'Carbón', categoria: 'Súper', unidad: 'u', qty: '2', monto: '4500' }, true)
  await cargarItem(page, { producto: 'Hielo', categoria: 'Súper', unidad: 'u', qty: '3', monto: '1500' }, true)
  await cargarItem(page, { producto: 'Coca', categoria: 'Bebida', unidad: 'u', qty: '2', monto: '2500' })

  const lista = page.getByRole('list', { name: 'Ítems cargados' })
  const filas = lista.getByRole('listitem')
  await expect(filas).toHaveCount(5)
  const esperado = ['$ 30.000', '$ 14.500', '$ 9.000', '$ 4.500', '$ 5.000']
  for (const [i, monto] of esperado.entries()) await expect(filas.nth(i)).toContainText(monto)
  await expect(page.getByTestId('ticket-total')).toHaveText('$ 63.000')
  const caja = await lista.boundingBox()
  expect(caja?.height ?? 999).toBeLessThanOrEqual(5 * 64)
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeInViewport()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /Coto del 30/ })).toContainText('$ 63.000')
})

test('F23 editar la cantidad de un ítem y quitar otro', async () => {
  await page.getByRole('button', { name: /Coto del 30/ }).click()
  const lista = page.getByRole('list', { name: 'Ítems cargados' })
  await lista.getByRole('button', { name: 'Editar Hielo' }).click()
  const panel = page.getByRole('dialog', { name: 'Editar ítem' })
  await panel.getByLabel('Cantidad', { exact: true }).fill('4')
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  const hielo = lista.getByRole('listitem').filter({ hasText: 'Hielo' })
  await expect(hielo).toContainText('4 u')
  await expect(hielo).toContainText('$ 6.000')
  await expect(page.getByTestId('ticket-total')).toHaveText('$ 64.500')

  await lista.getByRole('button', { name: 'Editar Coca' }).click()
  await page.getByRole('dialog', { name: 'Editar ítem' }).getByRole('button', { name: 'Quitar ítem' }).click()
  await expect(lista.getByRole('listitem')).toHaveCount(4)
  await expect(page.getByTestId('ticket-total')).toHaveText('$ 59.500')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /Coto del 30/ })).toContainText('$ 59.500')
})

test('F24 un ticket sin ítems no se guarda', async () => {
  await cargar('Compra de despensa')
  await page.getByLabel('¿Dónde compraste?').fill('Almacén')
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('alert')).toContainText('Sumá al menos un ítem')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('button', { name: /Almacén/ })).toHaveCount(0)
  await page.setViewportSize({ width: 375, height: 812 })
})

// ---- Panel que no se desplaza al escribir (G01, flujo extra) ---------------------------------------

test('G01 el panel no se corre al escribir y el pie queda pegado abajo', async () => {
  await page.setViewportSize({ width: 360, height: 740 })
  // Un ticket guardado con varios ítems, que se vuelve a abrir: el cuerpo del panel queda más alto que la pantalla.
  await cargar('Compra de despensa')
  await page.getByLabel('¿Dónde compraste?').fill('Base')
  for (const n of ['Sal', 'Aceite', 'Harina', 'Azúcar']) await sumarItem(page, { producto: n, categoria: 'Súper', unidad: 'u', qty: '1', monto: '1000' })
  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: /Base/ }).click()
  await page.getByLabel('¿Dónde compraste?').fill('Verdulería')
  await expectPanelesQuietos(page)

  await page.getByRole('button', { name: 'Sumar ítem' }).click()
  const panel = page.getByRole('dialog', { name: 'Sumar ítem' })
  await panel.getByLabel('Producto').fill('Papa')
  await panel.getByRole('button', { name: 'Comida' }).click()
  await panel.getByLabel('Cantidad', { exact: true }).fill('3')
  await panel.getByLabel('Precio por unidad').fill('1200')
  await expectPanelesQuietos(page)
  await panel.getByRole('button', { name: 'Listo y otro', exact: true }).click()

  await panel.getByLabel('Producto').fill('Cebolla')
  await panel.getByLabel('Cantidad', { exact: true }).fill('2')
  await panel.getByLabel('Precio por unidad').fill('900')
  await expectPanelesQuietos(page)
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()

  await expect(page.getByRole('list', { name: 'Ítems cargados' }).getByRole('listitem')).toHaveCount(6)
  await expectPanelesQuietos(page)
  await page.getByLabel('¿Dónde compraste?').fill('Verdulería del centro')
  await expectPanelesQuietos(page)
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.setViewportSize({ width: 375, height: 812 })
})
