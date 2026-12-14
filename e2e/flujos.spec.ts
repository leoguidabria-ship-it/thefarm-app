// Flujos F01–F15 de la spec 002: un solo escenario, en orden, sobre el mismo navegador. Se verifica
// mirando la pantalla, nunca el almacenamiento. Participantes: Ana, Beto, Caro.
import { expect, test, type Page } from '@playwright/test'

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
  for (const [nombre, monto] of Object.entries(esperados)) {
    await expect(saldoDe(nombre)).toContainText(monto)
  }
}

async function cargar(tipo: 'Compra de despensa' | 'Gasto' | 'Transferencia' | 'Ingreso') {
  await tab('Compras').click()
  await page.getByRole('button', { name: 'Cargar' }).click()
  await page.getByRole('button', { name: tipo }).click()
}

test('F01 crear el grupo, elegir quién sos y que no vuelva a preguntar', async () => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Crear un grupo' }).click()
  await page.getByLabel('Nombre del grupo').fill('Finde de prueba')
  await page.getByLabel('Participante 1').fill('Ana')
  await page.getByLabel('Participante 2').fill('Beto')
  await page.getByRole('button', { name: 'Sumar otro participante' }).click()
  await page.getByLabel('Participante 3').fill('Caro')
  await page.getByRole('button', { name: 'Crear grupo' }).click()

  await expect(page).toHaveURL(/\/g\/[A-Za-z0-9_-]{22}$/)
  groupUrl = page.url()
  await expect(page.getByRole('heading', { name: '¿Quién sos?' })).toBeVisible()
  for (const n of ['Ana', 'Beto', 'Caro']) await expect(page.getByRole('button', { name: n })).toBeVisible()
  await page.getByRole('button', { name: 'Ana' }).click()
  await expect(page.getByText('Tu saldo neto')).toBeVisible()
  await expect(tab('Balances')).toHaveAttribute('aria-current', 'page')

  await page.reload()
  await expect(page.getByText('Tu saldo neto')).toBeVisible()
  await expect(page.getByRole('heading', { name: '¿Quién sos?' })).toHaveCount(0)
})

test('F02 el grupo aparece en los recientes y se abre', async () => {
  await page.getByRole('link', { name: 'Volver al inicio' }).click()
  await expect(page).toHaveURL(/\/$/)
  const reciente = page.getByRole('link', { name: 'Finde de prueba' })
  await expect(reciente).toBeVisible()
  await reciente.click()
  await expect(page).toHaveURL(groupUrl)
  await expect(page.getByText('Tu saldo neto')).toBeVisible()
})

test('F03 cargar la compra «Súper» con sus líneas y su total', async () => {
  await cargar('Compra de despensa')
  await page.getByLabel('Título', { exact: true }).fill('Súper')
  await page.getByLabel('Fecha').fill('2026-12-30')
  const item1 = page.getByRole('group', { name: 'Ítem 1' })
  await item1.getByLabel('Nombre del ítem').fill('Carne')
  await item1.getByLabel('Unidad', { exact: true }).selectOption('kg')
  await item1.getByLabel('Cantidad', { exact: true }).fill('2')
  await item1.getByLabel('Precio por unidad').fill('10000')
  await page.getByRole('button', { name: 'Sumar otro ítem' }).click()
  const item2 = page.getByRole('group', { name: 'Ítem 2' })
  await item2.getByLabel('Nombre del ítem').fill('Coca')
  await item2.getByLabel('Categoría').selectOption('bebida')
  await item2.getByLabel('Unidad', { exact: true }).selectOption('u')
  await item2.getByLabel('Cantidad', { exact: true }).fill('3')
  await item2.getByLabel('Precio por unidad').fill('2500')

  await expect(item1).toContainText('$ 20.000')
  await expect(item2).toContainText('$ 7.500')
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
  await expect(sin.getByRole('listitem', { name: 'Carne' })).toContainText('0,5 kg')
  await expect(sin.getByRole('listitem', { name: 'Carne' })).toContainText('$ 5.000')
  await expect(sin.getByRole('listitem', { name: 'Coca' })).toContainText('3 u')
  await expect(sin.getByRole('listitem', { name: 'Coca' })).toContainText('$ 7.500')
})

test('F07 repartir la Coca a Caro y adjudicar la carne a quien la compró', async () => {
  const sin = page.getByRole('region', { name: 'Sin asignar' })
  await sin.getByRole('listitem', { name: 'Coca' }).getByRole('button', { name: 'Repartir entre…' }).click()
  await page.getByRole('group', { name: 'Entre quiénes' }).getByRole('button', { name: 'Caro' }).click()
  await page.getByRole('button', { name: 'Repartir', exact: true }).click()
  await sin.getByRole('listitem', { name: 'Carne' }).getByRole('button', { name: 'Se lo queda quien lo compró' }).click()

  await expect(sin).toHaveCount(0)
  await expectSaldos({ Ana: '+$ 17.500', Beto: '-$ 5.000', Caro: '-$ 12.500' })
  await expect(page.getByTestId('who-pays')).toHaveText('Caro')
  const deudas = page.getByRole('region', { name: 'Deudas' })
  await expect(deudas.getByRole('listitem', { name: 'Caro le paga a Ana' })).toContainText('$ 12.500')
  await expect(deudas.getByRole('listitem', { name: 'Beto le paga a Ana' })).toContainText('$ 5.000')
})

test('F08 deshacer un sobrante y volver a adjudicarlo', async () => {
  const resueltos = page.getByRole('region', { name: 'Sobrantes resueltos' })
  await resueltos.getByRole('listitem', { name: 'Carne' }).getByRole('button', { name: 'Deshacer' }).click()
  const sin = page.getByRole('region', { name: 'Sin asignar' })
  await expect(sin.getByRole('listitem', { name: 'Carne' })).toContainText('$ 5.000')
  await expect(page.getByTestId('unassigned-total')).toHaveText('$ 5.000')

  await sin.getByRole('listitem', { name: 'Carne' }).getByRole('button', { name: 'Se lo queda quien lo compró' }).click()
  await expect(sin).toHaveCount(0)
  await expectSaldos({ Ana: '+$ 17.500', Beto: '-$ 5.000', Caro: '-$ 12.500' })
})

test('F09 «Marcar como pagado» carga la transferencia', async () => {
  const deudas = page.getByRole('region', { name: 'Deudas' })
  await deudas.getByRole('listitem', { name: 'Caro le paga a Ana' }).getByRole('button', { name: 'Marcar como pagado' }).click()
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
  await page.getByLabel('Ana: $').fill('4000')
  await page.getByLabel('Beto: $').fill('4000')
  await expect(page.getByRole('status')).toContainText('Faltan $ 1.000')
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeDisabled()
  await page.getByLabel('Caro: $').fill('1000')
  await expect(page.getByRole('status')).toContainText('Faltan $ 0')
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.getByRole('button', { name: /Prueba/ })).toHaveCount(0)
})

test('F12 ingreso con una cuenta en el monto', async () => {
  await cargar('Ingreso')
  await page.getByLabel('Título', { exact: true }).fill('Devolución')
  await page.getByLabel('Monto').fill('1000+2000')
  await expect(page.getByText('= $ 3.000')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: /Devolución/ })).toContainText('$ 3.000')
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
