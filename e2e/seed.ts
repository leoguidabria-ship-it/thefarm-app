// Un grupo con datos fijos, cargado siempre por la interfaz (spec 003): lo usan los flujos de
// computadora, la revisión de accesibilidad y las capturas de las propuestas.
// Ana, Beto y Caro · dos tickets (uno de 4 ítems) · un gasto · un menú · deudas y «Sin asignar».
import { expect, type Page } from '@playwright/test'

export const SEED_GROUP = 'Finde en la chacra'

type Item = { producto: string; categoria: 'Comida' | 'Bebida' | 'Súper'; unidad: 'u' | 'kg' | 'l'; qty: string; total?: boolean; monto: string }

const seccion = (p: Page, name: string) => p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name })

async function cargar(p: Page, tipo: string) {
  await seccion(p, 'Compras').click()
  await p.getByRole('button', { name: 'Cargar' }).click()
  await p.getByRole('button', { name: tipo }).click()
}

async function sumarItem(p: Page, it: Item) {
  await p.getByRole('button', { name: 'Sumar ítem' }).click()
  const panel = p.getByRole('dialog', { name: 'Sumar ítem' })
  await panel.getByLabel('Producto').fill(it.producto)
  await panel.getByRole('button', { name: it.categoria, exact: true }).click()
  await panel.getByRole('group', { name: 'Unidad', exact: true }).getByRole('button', { name: it.unidad, exact: true }).click()
  await panel.getByLabel('Cantidad', { exact: true }).fill(it.qty)
  await panel.getByRole('button', { name: it.total ? 'Total pagado' : 'Por unidad', exact: true }).click()
  await panel.getByLabel(it.total ? 'Total pagado por este ítem' : 'Precio por unidad').fill(it.monto)
  await panel.getByRole('button', { name: 'Listo', exact: true }).click()
  await expect(panel).toHaveCount(0)
}

async function ticket(p: Page, titulo: string, pagador: string, items: Item[]) {
  await cargar(p, 'Compra de despensa')
  await p.getByLabel('¿Dónde compraste?').fill(titulo)
  await p.getByLabel('Fecha').fill('2026-12-30')
  await p.getByLabel('Quién pagó').selectOption({ label: pagador })
  for (const it of items) await sumarItem(p, it)
  await p.getByRole('button', { name: 'Guardar' }).click()
  await expect(p.getByRole('button', { name: new RegExp(titulo) })).toBeVisible()
}

/** Crea el grupo de muestra y devuelve su dirección. Deja la app en Balances. */
export async function seedGroup(p: Page): Promise<string> {
  await p.goto('/')
  await p.getByRole('button', { name: 'Crear un grupo' }).click()
  await p.getByLabel('Nombre del grupo').fill(SEED_GROUP)
  await p.getByLabel('Participante 1').fill('Ana')
  await p.getByLabel('Participante 2').fill('Beto')
  await p.getByRole('button', { name: 'Sumar otro participante' }).click()
  await p.getByLabel('Participante 3').fill('Caro')
  await p.getByRole('button', { name: 'Crear grupo' }).click()
  await p.getByRole('button', { name: 'Ana' }).click()
  await expect(p.getByText('Tu saldo neto')).toBeVisible()
  const url = p.url()

  await ticket(p, 'Coto del 30', 'Ana (vos)', [
    { producto: 'Vacío', categoria: 'Comida', unidad: 'kg', qty: '2,5', total: true, monto: '30000' },
    { producto: 'Fernet', categoria: 'Bebida', unidad: 'u', qty: '1', monto: '14500' },
    { producto: 'Carbón', categoria: 'Súper', unidad: 'u', qty: '2', monto: '4500' },
    { producto: 'Hielo', categoria: 'Súper', unidad: 'u', qty: '3', monto: '1500' },
  ])
  await ticket(p, 'Verdulería', 'Beto', [
    { producto: 'Tomate', categoria: 'Comida', unidad: 'kg', qty: '2', monto: '3000' },
    { producto: 'Papa', categoria: 'Comida', unidad: 'kg', qty: '3', monto: '1200' },
  ])

  await cargar(p, 'Gasto')
  await p.getByLabel('Título', { exact: true }).fill('Nafta')
  await p.getByLabel('Monto').fill('9000')
  await p.getByLabel('Quién pagó').selectOption({ label: 'Beto' })
  await p.getByRole('button', { name: 'Guardar' }).click()
  await expect(p.getByRole('button', { name: /Nafta/ })).toBeVisible()

  await seccion(p, 'Menús').click()
  await p.getByRole('button', { name: 'Armar un menú' }).click()
  await p.getByLabel('Fecha').fill('2026-12-30')
  await p.getByRole('group', { name: 'Tipo de comida' }).getByRole('button', { name: 'Cena' }).click()
  await p.getByLabel('Título (opcional)').fill('Asado')
  await p.getByRole('group', { name: 'Comensales' }).getByRole('button', { name: 'Todos' }).click()
  for (const [producto, cantidad] of [['Vacío', '2'], ['Carbón', '2']]) {
    await p.getByRole('button', { name: 'Agregar ítem' }).click()
    await p.getByRole('group', { name: 'Elegir ítem' }).getByRole('button', { name: new RegExp(producto) }).click()
    await p.getByRole('group', { name: producto }).getByLabel('Cantidad usada').fill(cantidad)
  }
  await p.getByRole('button', { name: 'Guardar' }).click()
  await expect(p.locator('[data-date="2026-12-30"]')).toContainText('Asado')

  await seccion(p, 'Balances').click()
  await expect(p.getByTestId('who-pays')).toBeVisible()
  return url
}
