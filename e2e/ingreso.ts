// «Ingreso» salió de «Cargar» el 2026-12-24, pero un grupo puede tener uno cargado de antes: tiene que seguir contando,
// viéndose y editándose. Como ya no hay botón, se carga un gasto y se le cambia el tipo directo en el emulador.
import { expect } from '@playwright/test'

const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-lagranja/databases/(default)/documents'
const admin = { authorization: 'Bearer owner' }

export async function volverIngreso(groupUrl: string, titulo: string) {
  const token = new URL(groupUrl).pathname.split('/')[2]
  const buscar = async () => {
    const res = await fetch(`${DOCS}/groups/${token}/general_expenses?pageSize=300`, { headers: admin })
    const { documents = [] } = (await res.json()) as { documents?: { name: string; fields: { title?: { stringValue?: string } } }[] }
    return documents.filter((d) => d.fields.title?.stringValue === titulo)
  }
  await expect.poll(async () => (await buscar()).length, { message: `«${titulo}» está en el emulador` }).toBe(1)
  const [doc] = await buscar()
  const res = await fetch(`http://127.0.0.1:8080/v1/${doc.name}?updateMask.fieldPaths=type`, { method: 'PATCH', headers: admin, body: JSON.stringify({ fields: { type: { stringValue: 'income' } } }) })
  expect(res.ok).toBe(true)
}
