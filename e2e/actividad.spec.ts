// Spec 006, parte A: Actividad y exportar. Ana y Beto en dos navegadores, sobre el mismo grupo y en orden.
//   N01–N05  cada cambio deja su línea, con quién, qué y monto (C63)
//   N06–N08  la línea viaja en el mismo lote que el cambio: choque, sin señal y reglas viejas (C64)
//   N09      el registro se lee solo con Actividad abierta, de a 50 (C66)
//   N10      cinco secciones que entran a 360 px, y Actividad en la barra lateral (C67)
//   N11      «Exportar movimientos» baja el archivo (C70)
//   G19      accesibilidad de Actividad y de lo nuevo de Ajustes, en claro y oscuro, a 375 y 1280
// Lo que está en el servidor se mira con la API del emulador, como administrador (`Bearer owner`): nunca pasa por la
// app y no gasta nada.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { crearGrupo, desplegarSinAsignar, enBalances } from './crear'
import { volverIngreso } from './ingreso'

test.describe.configure({ mode: 'serial' })

const CELULAR = { viewport: { width: 375, height: 812 } }
const EMULADOR = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'}`
const DOCS = `${EMULADOR}/v1/projects/demo-lagranja/databases/(default)/documents`
const HORA = '\\d\\d:\\d\\d'

let ana: Page
let beto: Page
let equipoAna: BrowserContext
let equipoBeto: BrowserContext
let groupUrl = ''
const token = () => groupUrl.split('/g/')[1]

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

type Seccion = 'Menús' | 'Compras' | 'Balances' | 'Ajustes' | 'Actividad'
const ir = (p: Page, name: Seccion) => p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name }).click()
const tarjeta = (p: Page, name: string | RegExp) => p.getByRole('button', { name })
const abrirMenu = async (p: Page, name: RegExp) => {
  await tarjeta(p, name).click()
  await p.getByRole('button', { name: 'Editar', exact: true }).click()
}
const guardar = (p: Page) => p.getByRole('button', { name: 'Guardar', exact: true }).click()
const lineas = (p: Page) => p.getByTestId('activity-line')

/** En Actividad hay exactamente una línea que dice eso, con su hora al final. */
async function hayLinea(p: Page, texto: string) {
  await ir(p, 'Actividad')
  const exacta = new RegExp(`^${texto.replace(/[.*+?^${}()|[\]\\$]/g, '\\$&')} · ${HORA}$`)
  await expect(lineas(p).filter({ hasText: exacta })).toHaveCount(1)
}

// ---- El servidor, visto por el emulador --------------------------------------------------------

type Valor = { stringValue?: string; integerValue?: string; doubleValue?: number; nullValue?: null }
type Doc = { name: string; fields: Record<string, Valor> }
const valor = (v: Valor | undefined) => v?.stringValue ?? v?.integerValue ?? v?.doubleValue ?? null

/** Los documentos de una subcolección del grupo, como los tiene el servidor. */
async function enElServidor(sub: string): Promise<Record<string, string | number | null>[]> {
  const out: Record<string, string | number | null>[] = []
  let pageToken = ''
  do {
    const res = await fetch(`${DOCS}/groups/${token()}/${sub}?pageSize=300${pageToken && `&pageToken=${pageToken}`}`, { headers: { authorization: 'Bearer owner' } })
    const body = (await res.json()) as { documents?: Doc[]; nextPageToken?: string }
    for (const d of body.documents ?? []) out.push(Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, valor(v)])))
    pageToken = body.nextPageToken ?? ''
  } while (pageToken)
  return out
}

/** Pone otras reglas en el emulador para `demo-lagranja`, como hace `@firebase/rules-unit-testing`. */
async function ponerReglas(content: string) {
  const res = await fetch(`${EMULADOR}/emulator/v1/projects/demo-lagranja:securityRules`, {
    method: 'PUT',
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content }] } }),
  })
  expect(res.ok).toBe(true)
}

// ---- Cargar cosas por la interfaz --------------------------------------------------------------

async function cargarCompra(p: Page, titulo: string, producto: string, qty: string, precio: string) {
  await ir(p, 'Compras')
  await p.getByRole('button', { name: 'Cargar' }).click()
  await p.getByRole('button', { name: 'Compra de despensa' }).click()
  await p.getByLabel('¿Dónde compraste?').fill(titulo)
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  const panel = p.getByRole('dialog', { name: 'Sumar ítem' })
  await panel.getByLabel('Producto').fill(producto)
  await panel.getByRole('button', { name: 'Comida', exact: true }).click()
  await panel.getByRole('group', { name: 'Unidad', exact: true }).getByRole('button', { name: 'kg', exact: true }).click()
  await panel.getByLabel('Cantidad', { exact: true }).fill(qty)
  await panel.getByRole('button', { name: 'Por unidad', exact: true }).click()
  await panel.getByLabel('Precio por unidad').fill(precio)
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  await guardar(p)
  await expect(p.getByRole('dialog')).toHaveCount(0)
}

async function cargarMovimiento(p: Page, tipo: 'Gasto' | 'Transferencia', titulo: string, monto: string) {
  await ir(p, 'Compras')
  await p.getByRole('button', { name: 'Cargar' }).click()
  await p.getByRole('button', { name: tipo }).click()
  if (tipo === 'Transferencia') await p.getByLabel('Para quién').selectOption({ label: 'Beto' })
  else await p.getByLabel('Título', { exact: true }).fill(titulo)
  await p.getByLabel('Monto').fill(monto)
  await guardar(p)
  await expect(p.getByRole('dialog')).toHaveCount(0)
}

async function borrarYRestaurar(p: Page, abrir: () => Promise<void>, enPapelera: string) {
  await abrir()
  await p.getByRole('button', { name: 'Borrar' }).click()
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await ir(p, 'Ajustes')
  const papelera = p.getByRole('region', { name: 'Papelera' })
  await papelera.getByRole('listitem').filter({ hasText: enPapelera }).getByRole('button', { name: 'Restaurar' }).click()
  await expect(papelera).not.toContainText(enPapelera)
}

// ---- C63 -----------------------------------------------------------------------------------------

test('N01 crear, editar, borrar y restaurar una compra deja cuatro líneas', async () => {
  groupUrl = await crearGrupo(ana, 'Finde con registro', ['Ana', 'Beto'])

  await ir(ana, 'Actividad')
  await expect(ana.getByText('Todavía no hay actividad')).toBeVisible()

  await cargarCompra(ana, 'Coto', 'Vacío', '2', '10000')
  await tarjeta(ana, /^Coto/).click()
  await ana.getByLabel('¿Dónde compraste?').fill('Coto del 30')
  await guardar(ana)
  await borrarYRestaurar(ana, () => ir(ana, 'Compras').then(() => tarjeta(ana, /^Coto del 30/).click()), 'Coto del 30')

  await hayLinea(ana, 'Ana cargó la compra «Coto» · $ 20.000')
  await hayLinea(ana, 'Ana editó la compra «Coto del 30» · $ 20.000')
  await hayLinea(ana, 'Ana borró la compra «Coto del 30» · $ 20.000')
  await hayLinea(ana, 'Ana restauró la compra «Coto del 30» · $ 20.000')
  // Lo más nuevo arriba, agrupado por día.
  await expect(ana.getByRole('region', { name: 'Hoy' })).toBeVisible()
  await expect(lineas(ana).first()).toHaveText(new RegExp(`^Ana restauró la compra «Coto del 30» · \\$ 20\\.000 · ${HORA}$`))
  await expect(lineas(ana)).toHaveCount(4)
})

test('N02 crear, editar, borrar y restaurar un menú', async () => {
  await ir(ana, 'Menús')
  await ana.getByRole('button', { name: 'Armar un menú' }).click()
  await ana.getByLabel('Título (opcional)').fill('Asado')
  await ana.getByRole('button', { name: 'Agregar ítem' }).click()
  await ana.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: /Vacío/ }).click()
  await ana.getByLabel('Cantidad usada').fill('1')
  await guardar(ana)
  await expect(ana.getByRole('dialog')).toHaveCount(0)
  await abrirMenu(ana, /Almuerzo · Asado/)
  await ana.getByLabel('Cantidad usada').fill('1,5')
  await guardar(ana)
  await expect(ana.getByRole('dialog')).toHaveCount(0)
  await borrarYRestaurar(ana, () => ir(ana, 'Menús').then(() => abrirMenu(ana, /Almuerzo · Asado/)), 'Asado')

  await hayLinea(ana, 'Ana cargó el menú «Almuerzo · Asado» · $ 10.000')
  await hayLinea(ana, 'Ana editó el menú «Almuerzo · Asado» · $ 15.000')
  await hayLinea(ana, 'Ana borró el menú «Almuerzo · Asado» · $ 15.000')
  await hayLinea(ana, 'Ana restauró el menú «Almuerzo · Asado» · $ 15.000')
})

test('N03 crear, editar, borrar y restaurar un gasto y una transferencia; y un ingreso de antes', async () => {
  const casos = [
    { tipo: 'Gasto', titulo: 'Nafta', ve: /^Nafta/, papelera: 'Nafta', nombre: 'el gasto «Nafta»' },
    { tipo: 'Transferencia', titulo: '', ve: /^Ana → Beto/, papelera: 'Ana → Beto', nombre: 'la transferencia «Ana → Beto»' },
    { tipo: 'Ingreso', titulo: 'Devolución', ve: /^Devolución/, papelera: 'Devolución', nombre: 'el ingreso «Devolución»' },
  ] as const
  for (const c of casos) {
    // Un ingreso ya no se carga: el de antes nace como gasto y se le cambia el tipo.
    await cargarMovimiento(ana, c.tipo === 'Ingreso' ? 'Gasto' : c.tipo, c.titulo, '9000')
    if (c.tipo === 'Ingreso') {
      await volverIngreso(groupUrl, c.titulo)
      await expect(tarjeta(ana, c.ve)).toContainText('Ingreso')
    }
    await tarjeta(ana, c.ve).click()
    await ana.getByLabel('Monto').fill('9600')
    await guardar(ana)
    await expect(ana.getByRole('dialog')).toHaveCount(0)
    await borrarYRestaurar(ana, () => ir(ana, 'Compras').then(() => tarjeta(ana, c.ve).click()), c.papelera)
    if (c.tipo !== 'Ingreso') await hayLinea(ana, `Ana cargó ${c.nombre} · $ 9.000`)
    await hayLinea(ana, `Ana editó ${c.nombre} · $ 9.600`)
    await hayLinea(ana, `Ana borró ${c.nombre} · $ 9.600`)
    await hayLinea(ana, `Ana restauró ${c.nombre} · $ 9.600`)
  }
})

test('N04 asignar y deshacer un sobrante, y «Marcar como pagado»', async () => {
  await ir(ana, 'Balances')
  const sin = ana.getByRole('region', { name: 'Sin asignar' })
  await desplegarSinAsignar(ana)
  await sin.getByRole('listitem', { name: 'Vacío' }).getByRole('button', { name: 'Se lo queda quien lo compró' }).click()
  await expect(sin).toHaveCount(0)
  await ana.getByRole('region', { name: 'Sobrantes resueltos' }).getByRole('listitem', { name: 'Vacío' }).getByRole('button', { name: 'Deshacer' }).click()
  await desplegarSinAsignar(ana)
  await expect(sin.getByRole('listitem', { name: 'Vacío' })).toBeVisible()

  const deuda = ana.getByRole('region', { name: 'Deudas' }).getByRole('listitem').first()
  const quien = (await deuda.getAttribute('aria-label')) ?? ''
  const monto = (await deuda.locator('strong').last().textContent()) ?? ''
  const [de, a] = quien.split(' le paga a ')
  await deuda.getByRole('button', { name: 'Marcar como pagado' }).click()
  await expect(ana.getByRole('region', { name: 'Deudas' }).getByText('No hay deudas pendientes.')).toBeVisible()

  await hayLinea(ana, 'Ana asignó el sobrante de «Vacío» · $ 5.000')
  await hayLinea(ana, 'Ana deshizo el sobrante de «Vacío» · $ 5.000')
  await hayLinea(ana, `Ana marcó como pagada la transferencia «${de} → ${a}» · ${monto}`)
})

test('N05 sumar, renombrar y desactivar participantes, cambiar el nombre del grupo, y sumarse desde otro equipo', async () => {
  await ir(ana, 'Ajustes')
  await ana.getByLabel('Sumar un participante').fill('Caro')
  await ana.getByRole('button', { name: 'Sumar participante' }).click()
  await ana.getByRole('button', { name: 'Renombrar a Caro' }).click()
  await ana.getByLabel('Nuevo nombre de Caro').fill('Carolina')
  await ana.getByRole('button', { name: 'Guardar nombre' }).last().click()
  await ana.getByRole('button', { name: 'Desactivar a Carolina' }).click()
  await ana.getByRole('button', { name: 'Reactivar a Carolina' }).click()
  await expect(ana.getByRole('button', { name: 'Desactivar a Carolina' })).toBeVisible()
  await ana.getByLabel('Nombre del grupo').fill('Finde con registro largo')
  await ana.getByRole('button', { name: 'Guardar nombre' }).first().click()

  // Sumarse solo vale en un grupo sin administrador (spec 007, punto 18): se le saca, como a un grupo de antes.
  const res = await fetch(`${DOCS}/groups/${token()}?updateMask.fieldPaths=adminId`, { method: 'PATCH', headers: { authorization: 'Bearer owner' }, body: JSON.stringify({ fields: {} }) })
  expect(res.ok).toBe(true)
  await beto.goto(groupUrl)
  await beto.getByLabel('¿No estás en la lista? Sumate con tu nombre').fill('Dani')
  await beto.getByRole('button', { name: 'Sumarme' }).click()
  await enBalances(beto)

  await hayLinea(ana, 'Ana sumó a Caro al grupo')
  await hayLinea(ana, 'Ana le cambió el nombre a alguien del grupo: ahora es «Carolina»')
  await hayLinea(ana, 'Ana desactivó a Carolina')
  await hayLinea(ana, 'Ana reactivó a Carolina')
  await hayLinea(ana, 'Ana le cambió el nombre al grupo: ahora es «Finde con registro largo»')
  await hayLinea(ana, 'Dani se sumó al grupo')
  // Lo de otro equipo aparece mientras Actividad está abierta.
  await cargarMovimiento(beto, 'Gasto', 'Peaje', '3000')
  await expect(lineas(ana).first()).toHaveText(new RegExp(`^Dani cargó el gasto «Peaje» · \\$ 3\\.000 · ${HORA}$`))
})

// ---- C64 -----------------------------------------------------------------------------------------

test('N06 en un choque resuelto con «Ver lo nuevo» no queda línea', async () => {
  await ir(ana, 'Compras')
  await ir(beto, 'Compras')
  await tarjeta(ana, /^Peaje/).click()
  await tarjeta(beto, /^Peaje/).click()
  await beto.getByLabel('Monto').fill('3300')
  await guardar(beto)
  await expect(ana.locator('[data-testid="group-main"] li').filter({ hasText: 'Peaje' })).toContainText('$ 3.300')
  const antes = (await enElServidor('activity_log')).length
  await ana.getByLabel('Título', { exact: true }).fill('Peajes')
  await guardar(ana)
  await expect(ana.getByRole('dialog', { name: 'Peaje cambió mientras lo editabas' })).toBeVisible()
  await ana.getByRole('button', { name: 'Ver lo nuevo' }).click()
  await ana.getByRole('button', { name: 'Cancelar' }).click()
  await ana.waitForTimeout(1000)
  const lineasDespues = await enElServidor('activity_log')
  expect(lineasDespues.length).toBe(antes)
  expect(lineasDespues.filter((l) => l.label === 'Peajes')).toEqual([])
  await hayLinea(ana, 'Dani editó el gasto «Peaje» · $ 3.300')
})

test('N07 sin señal, el cambio y su línea quedan pendientes y suben juntos, también después de cerrar la pestaña', async () => {
  await equipoAna.setOffline(true)
  await cargarMovimiento(ana, 'Gasto', 'Leña', '1500')
  await hayLinea(ana, 'Ana cargó el gasto «Leña» · $ 1.500')
  await ana.close()
  await beto.waitForTimeout(1500)
  expect((await enElServidor('general_expenses')).filter((d) => d.title === 'Leña')).toEqual([])
  expect((await enElServidor('activity_log')).filter((d) => d.label === 'Leña')).toEqual([])

  await equipoAna.setOffline(false)
  ana = await equipoAna.newPage()
  await ana.goto(groupUrl)
  // Mientras sube, nunca está uno sin el otro. Las dos lecturas no son simultáneas: si llegaron juntos, lo que ya
  // estaba en la primera está también en la segunda. Se alterna cuál va primero.
  const gastos = async () => (await enElServidor('general_expenses')).filter((d) => d.title === 'Leña').length
  const lineasLeña = async () => (await enElServidor('activity_log')).filter((d) => d.label === 'Leña').length
  const hasta = Date.now() + 15_000
  let llegaron = false
  for (let i = 0; !llegaron && Date.now() < hasta; i++) {
    if (i % 2 === 0) {
      const l = await lineasLeña()
      expect(await gastos()).toBeGreaterThanOrEqual(l)
    } else {
      const g = await gastos()
      expect(await lineasLeña()).toBeGreaterThanOrEqual(g)
      llegaron = g === 1
    }
  }
  expect(llegaron).toBe(true)
  await hayLinea(beto, 'Ana cargó el gasto «Leña» · $ 1.500')
})

test('N08 con las reglas de antes, el servidor rechaza el lote entero: ni el cambio ni su línea', async () => {
  const viejas = execFileSync('git', ['show', 'c878f7d:firestore.rules'], { encoding: 'utf8' })
  await ponerReglas(viejas)
  try {
    await cargarMovimiento(ana, 'Gasto', 'Hielo', '800')
    await expect(ana.getByText('Un cambio no se pudo guardar y se deshizo.')).toBeVisible({ timeout: 10_000 })
    await expect(tarjeta(ana, /^Hielo/)).toHaveCount(0)
    expect((await enElServidor('general_expenses')).filter((d) => d.title === 'Hielo')).toEqual([])
    expect((await enElServidor('activity_log')).filter((d) => d.label === 'Hielo')).toEqual([])
  } finally {
    await ponerReglas(readFileSync('firestore.rules', 'utf8'))
  }
  await ana.reload()
})

// ---- C66 -----------------------------------------------------------------------------------------

test('N09 el registro no se lee hasta abrir Actividad; trae 50 y «Ver más» trae otras 50', async ({ browser }) => {
  test.setTimeout(60_000)
  const equipo = await browser.newContext(CELULAR)
  const p = await equipo.newPage()
  const lecturas: string[] = []
  // Cada consulta que se abre viaja en el canal `Listen` de Firestore; las escrituras van por `Write`.
  p.on('request', (r) => {
    if (r.method() === 'POST' && r.url().includes('/Listen/')) lecturas.push(decodeURIComponent(r.postData() ?? ''))
  })
  const delRegistro = () => lecturas.filter((b) => b.includes('activity_log') && b.includes('addTarget'))

  const otro = (await crearGrupo(p, 'Grupo con mucha actividad', ['Ana', 'Beto'])).split('/g/')[1]
  await cargarMovimiento(p, 'Gasto', 'Nafta', '9000')
  for (const s of ['Menús', 'Balances', 'Ajustes', 'Compras'] as const) await ir(p, s)
  await p.waitForTimeout(1000)
  expect(lecturas.length).toBeGreaterThan(0)
  expect(delRegistro()).toEqual([])

  // 120 líneas más, una por minuto hacia atrás: con la de la nafta son 121.
  const ahora = Date.now() - 60_000
  const writes = Array.from({ length: 120 }, (_, i) => ({
    update: {
      name: `projects/demo-lagranja/databases/(default)/documents/groups/${otro}/activity_log/seed${String(i).padStart(3, '0')}`,
      fields: {
        id: { stringValue: `seed${String(i).padStart(3, '0')}` },
        at: { integerValue: String(ahora - i * 60_000) },
        actorId: { nullValue: null },
        action: { stringValue: 'create' },
        subject: { stringValue: 'expense' },
        subjectId: { stringValue: `g${i}` },
        label: { stringValue: `Gasto ${i}` },
        amount: { stringValue: '100000' },
      },
    },
  }))
  const res = await fetch(`${DOCS}:commit`, { method: 'POST', headers: { authorization: 'Bearer owner' }, body: JSON.stringify({ writes }) })
  expect(res.ok).toBe(true)

  await ir(p, 'Actividad')
  await expect(lineas(p)).toHaveCount(50)
  await expect(lineas(p).first()).toContainText('Ana cargó el gasto «Nafta»')
  await expect(lineas(p).nth(1)).toContainText('Alguien cargó el gasto «Gasto 0» · $ 1.000')
  expect(delRegistro()).toHaveLength(1)
  await p.getByRole('button', { name: 'Ver más' }).click()
  await expect(lineas(p)).toHaveCount(100)
  await p.getByRole('button', { name: 'Ver más' }).click()
  await expect(lineas(p)).toHaveCount(121)
  await expect(p.getByRole('button', { name: 'Ver más' })).toHaveCount(0)

  // Al salir de Actividad se deja de escuchar el registro.
  const antes = lecturas.length
  await ir(p, 'Compras')
  await expect.poll(() => lecturas.slice(antes).some((b) => b.includes('removeTarget'))).toBe(true)
  await equipo.close()
})

// ---- C67 -----------------------------------------------------------------------------------------

test('N10 a 360 px la barra de abajo muestra las cinco secciones enteras; la barra lateral tiene Actividad', async () => {
  await ana.setViewportSize({ width: 360, height: 740 })
  await ana.goto(groupUrl)
  const barra = ana.getByTestId('bottom-nav')
  const links = barra.getByRole('link')
  await expect(links).toHaveText(['Balances', 'Compras', 'Menús', 'Actividad', 'Ajustes'])
  const primera = await links.first().boundingBox()
  for (const link of await links.all()) {
    const caja = await link.boundingBox()
    expect(caja && caja.x >= 0 && caja.x + caja.width <= 360).toBe(true)
    // Las cinco en un solo renglón y del mismo ancho: ninguna baja ni se achica.
    expect(caja?.y).toBe(primera?.y)
    expect(Math.abs((caja?.width ?? 0) - 72)).toBeLessThanOrEqual(1)
    expect(Math.min(caja?.width ?? 0, caja?.height ?? 0)).toBeGreaterThanOrEqual(44)
    // El rótulo entra en su lugar: no se corta ni se desborda.
    expect(await link.evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true)
  }
  expect(await ana.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await ir(ana, 'Actividad')
  await expect(links.filter({ hasText: 'Actividad' })).toHaveAttribute('aria-current', 'page')

  await ana.setViewportSize({ width: 1280, height: 800 })
  const lateral = ana.getByTestId('sidebar')
  await expect(lateral.getByRole('link', { name: 'Actividad' })).toBeVisible()
  await expect(lateral.getByRole('link', { name: 'Actividad' })).toHaveAttribute('aria-current', 'page')
  await ana.setViewportSize(CELULAR.viewport)
})

// ---- C70 -----------------------------------------------------------------------------------------

test('N11 «Exportar movimientos» baja la-granja-<grupo>-<aaaa-mm-dd>.csv con las filas esperadas', async () => {
  await ana.goto(groupUrl)
  await ir(ana, 'Ajustes')
  const bajada = ana.waitForEvent('download')
  await ana.getByRole('button', { name: 'Exportar movimientos' }).click()
  const archivo = await bajada
  const d = new Date()
  const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  expect(archivo.suggestedFilename()).toBe(`la-granja-finde-con-registro-largo-${hoy}.csv`)
  const texto = readFileSync(await archivo.path(), 'utf8')
  expect(texto.charCodeAt(0)).toBe(0xfeff)
  const filas = texto.slice(1).split('\r\n').filter((l) => l !== '').map((l) => l.split(';'))
  expect(filas[0]).toEqual(['Fecha', 'Tipo', 'Descripción', 'Quién', 'Para quiénes', 'Pagado', 'Transferido', 'Recibido', 'Consumido'])
  const tipos = filas.slice(1).map((f) => `${f[1]} ${f[2]}`)
  for (const t of ['Compra Coto del 30', 'Menú Almuerzo · Asado', 'Gasto Nafta', 'Gasto Peaje', 'Gasto Leña', 'Ingreso Devolución']) expect(tipos).toContain(t)
  expect(tipos.filter((t) => t.startsWith('Transferencia'))).toHaveLength(2)
  expect(tipos.join('|')).not.toContain('Hielo')
  // La suma de lo pagado es el «Total del grupo» de Balances.
  const pagado = filas.slice(1).reduce((s, f) => s + Number(f[5] || 0), 0)
  await ir(ana, 'Balances')
  await expect(ana.getByRole('region', { name: 'Resumen' })).toContainText(`$ ${pagado.toLocaleString('es-AR')}`)
})

// ---- Extra -----------------------------------------------------------------------------------------

test('G19 accesibilidad de Actividad y de Ajustes con «Exportar», en claro y oscuro, a 375 y 1280', async () => {
  test.setTimeout(60_000)
  const problemas: string[] = []
  for (const width of [375, 1280]) {
    await ana.setViewportSize({ width, height: 812 })
    for (const seccion of ['Actividad', 'Ajustes'] as const) {
      await ir(ana, seccion)
      if (seccion === 'Actividad') await expect(lineas(ana).first()).toBeVisible()
      for (const colorScheme of ['light', 'dark'] as const) {
        await ana.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
        const r = await new AxeBuilder({ page: ana }).analyze()
        problemas.push(...r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${seccion} ${width} ${colorScheme}: ${v.id} ${v.nodes[0]?.target}`))
      }
    }
  }
  await ana.setViewportSize(CELULAR.viewport)
  expect(problemas).toEqual([])
})
