// Crear un grupo como se crea desde la spec 007: en `/crear`, con «Tu nombre» primero. Quien crea queda administrador y
// como «quién sos» en ese equipo: no se pregunta. Lo usan todos los archivos de flujos.
import { expect, type Page } from '@playwright/test'

/** `gente[0]` es quien crea. Termina en la pantalla «¡Listo! Ahora invitá al grupo». */
export async function llenarCrear(p: Page, nombre: string, gente: string[], base = '') {
  await p.goto(`${base}/crear`)
  await p.getByLabel('Tu nombre').fill(gente[0])
  await p.getByLabel('Nombre del grupo').fill(nombre)
  for (const [i, n] of gente.slice(1).entries()) {
    if (i > 0) await p.getByRole('button', { name: 'Sumar otro participante' }).click()
    await p.getByLabel(`Participante ${i + 2}`).fill(n)
  }
  await p.getByRole('button', { name: 'Crear grupo' }).click()
  await expect(p.getByRole('heading', { name: '¡Listo! Ahora invitá al grupo' })).toBeVisible()
}

/** Crea el grupo y deja la app en Balances. Devuelve su dirección. */
export async function crearGrupo(p: Page, nombre: string, gente: string[] = ['Ana', 'Beto', 'Caro'], base = ''): Promise<string> {
  await llenarCrear(p, nombre, gente, base)
  await p.getByRole('link', { name: 'Ir a Balances' }).click()
  await enBalances(p)
  return p.url()
}

/** Adentro del grupo, en Balances. */
export const enBalances = (p: Page) => expect(p.getByRole('heading', { name: 'Balances', exact: true })).toBeVisible()

/** Este equipo se olvida de su grupo: `/` vuelve a mostrar «Entrá a tu grupo». */
export const olvidarGrupo = (p: Page) => p.evaluate(() => localStorage.removeItem('lagranja/recent'))

/** Deja a la vista qué hacer con el primer producto: en el celular «Sin asignar» arranca plegado; en la computadora, cada producto, salvo que haya uno solo. */
export async function desplegarSinAsignar(p: Page) {
  const sin = p.getByRole('region', { name: 'Sin asignar' })
  await expect(sin).toBeVisible()
  const ver = sin.getByRole('button', { name: 'Ver lo que está sin asignar' })
  if (await ver.count()) await ver.click()
  else if (!(await sin.getByRole('button', { name: 'Repartir entre…' }).count())) await sin.getByRole('listitem').first().getByRole('button').click()
}

/** Deja a la vista los saldos de todos: en el celular, con más de tres personas, arranca solo el propio. */
export async function desplegarSaldos(p: Page) {
  const saldos = p.getByRole('region', { name: 'Saldos' })
  await expect(saldos).toBeVisible()
  const ver = saldos.getByRole('button', { name: /^Ver los \d+$/ })
  if (await ver.count()) await ver.click()
}
