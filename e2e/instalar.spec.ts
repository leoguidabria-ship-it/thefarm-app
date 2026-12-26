// Flujos P01–P15 de la spec 006, parte B: la app guardada en el equipo, las versiones nuevas, la salida de emergencia,
// «Abrir con un enlace» e «Instalar la app»; y P16–P24 de la spec 008, instalarla en pocos toques. Es el único archivo que deja guardar la app: los demás la bloquean
// (`serviceWorkers` en playwright.config.ts), así ninguno pasa con archivos de otra corrida.
// Cada prueba tiene su servidor, que aplica vercel.json, y su navegador vacío. «Publicar» es cambiar la carpeta servida.
import AxeBuilder from '@axe-core/playwright'
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { vercelServer } from '../evals/vercel-server.mjs'
import { readWorker } from '../pwa/saved.mjs'
import { crearGrupo, enBalances, llenarCrear, olvidarGrupo } from './crear'

const DIR = 'node_modules/.tmp/instalar'
const V1 = `${DIR}/v1`
const V2 = `${DIR}/v2`
const V3 = `${DIR}/v3`
const V4 = `${DIR}/v4`
const SALIDA = `${DIR}/salida`
const VISTA = '2999-01-01'

const published: { dir: string; missing?: string[] } = { dir: V1 }
let server: Server
let port = 0
let base = ''
const ctxs: BrowserContext[] = []

const listen = (at: number) => new Promise<void>((resolve) => server.listen(at, '127.0.0.1', () => resolve()))
/** Se cae el servidor, con las conexiones abiertas. */
async function serverDown() {
  const closed = new Promise((resolve) => server.close(resolve))
  server.closeAllConnections()
  await closed
}

test.beforeAll(() => {
  test.setTimeout(120_000)
  const compile = (dir: string, mark = '', env = {}) => execFileSync(process.execPath, ['e2e/build-version.mjs', dir, mark], { env: { ...process.env, ...env }, stdio: 'inherit' })
  compile(V1)
  compile(V2, 'Segunda')
  compile(V3, 'Tercera')
  compile(V4, 'Cuarta')
  compile(SALIDA, '', { SALIDA_DE_EMERGENCIA: '1' })
})

test.beforeEach(async () => {
  published.dir = V1
  published.missing = undefined
  server = vercelServer(published)
  await listen(0)
  port = (server.address() as AddressInfo).port
  base = `http://127.0.0.1:${port}`
})

test.afterEach(async () => {
  for (const c of ctxs.splice(0)) await c.close()
  if (server.listening) await serverDown()
})

type Options = NonNullable<Parameters<import('@playwright/test').Browser['newContext']>[0]>
/** Un equipo vacío, con la entrada ya vista salvo que se diga otra cosa. */
async function device(browser: import('@playwright/test').Browser, options: Options = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 },
    storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'lagranja/entrada', value: VISTA }] }] },
    ...options,
  })
  ctxs.push(ctx)
  return ctx
}

const worker = (dir: string) => readWorker(readFileSync(`${dir}/sw.js`, 'utf8')) as { version: string; files: Record<string, string> }
const cacheOf = (dir: string) => `lagranja-app-${worker(dir).version}`
const caches = (p: Page) => p.evaluate(() => window.caches.keys())
/** La versión que maneja al equipo es la de esa carpeta, ya activa. */
async function expectSaved(p: Page, dir: string) {
  await expect.poll(() => caches(p), { message: `no se guardó ${dir}`, timeout: 15_000 }).toContain(cacheOf(dir))
  await expect
    .poll(() => p.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration()
      return r ? `${r.active?.state} ${r.installing ? 'bajando' : ''}${r.waiting ? 'esperando' : ''}`.trim() : 'nada'
    }))
    .toBe('activated')
}
/** Qué versión se ve en «Entrá a tu grupo». */
const shown = (p: Page, mark: string | null) => expect(p.getByText('que te mandaron por WhatsApp')).toHaveText(new RegExp(mark ? `^${mark}\\. Tocá` : '^Tocá'))

/** Se va a otra app y vuelve después de esos segundos. */
const leaveAndReturn = (p: Page, seconds: number) =>
  p.evaluate((s) => {
    const see = (state: string) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
      document.dispatchEvent(new Event('visibilitychange'))
    }
    see('hidden')
    const now = Date.now
    Date.now = () => now() + s * 1000
    see('visible')
    Date.now = now
  }, seconds)
/** Una marca que se pierde si la pantalla se recarga. */
const mark = (p: Page) => p.evaluate(() => { (window as unknown as { sigue: boolean }).sigue = true })
const reloaded = (p: Page) => p.evaluate(() => (window as unknown as { sigue?: boolean }).sigue !== true).catch(() => true)

async function createGroup(p: Page, name = 'Finde') {
  return new URL(await crearGrupo(p, name, ['Ana', 'Beto'], base)).pathname
}
const section = (p: Page, name: string) => p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name })
async function newExpense(p: Page, title: string) {
  await section(p, 'Compras').click()
  await p.getByRole('button', { name: 'Cargar' }).click()
  await p.getByRole('button', { name: 'Gasto' }).click()
  await p.getByLabel('Título', { exact: true }).fill(title)
  await p.getByLabel('Monto').fill('9000')
}
/** Lo que el servidor del emulador tiene de un grupo, como administrador. */
async function serverTitles(token: string) {
  const res = await fetch(`http://127.0.0.1:8080/v1/projects/demo-lagranja/databases/(default)/documents/groups/${token}/general_expenses`, { headers: { authorization: 'Bearer owner' } })
  return JSON.stringify(await res.json())
}

/** El usuario anónimo de este equipo, donde lo guarda Firebase. */
const sessionUid = (p: Page) =>
  p.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('firebaseLocalStorageDb')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const all = open.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll()
          all.onsuccess = () => resolve(all.result[0].value.uid)
        }
      }),
  )
/** Lo que queda guardado de la app en este equipo. */
const leftovers = (p: Page) => p.evaluate(async () => ({ caches: await window.caches.keys(), workers: (await navigator.serviceWorker.getRegistrations()).length }))

test('P01 sin señal abren la dirección sola y el grupo, con sus datos; un grupo que nunca se abrió muestra el aviso de siempre', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  const group = await createGroup(p)
  await newExpense(p, 'Nafta')
  await p.getByRole('button', { name: 'Guardar' }).click()
  await expect(p.getByRole('button', { name: /Nafta/ })).toBeVisible()
  await expectSaved(p, V1)

  await ctx.setOffline(true)
  await serverDown() // ni aunque el navegador crea que hay red
  await p.goto(`${base}${group}/compras`)
  await expect(p.getByRole('button', { name: /Nafta/ })).toBeVisible()
  await p.reload()
  await expect(p.getByRole('button', { name: /Nafta/ })).toBeVisible()
  // Desde cero: la pestaña se cierra y se abre otra.
  await p.close()
  const q = await ctx.newPage()
  await q.goto(`${base}/`)
  await expect(q.getByRole('heading', { name: 'Finde' })).toBeVisible()
  await expect.poll(() => q.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px "Figtree Variable"')))).toBe(true)
  // El logo también está guardado: se ve en «Entrá a tu grupo».
  await olvidarGrupo(q)
  await q.goto(`${base}/`)
  await expect.poll(() => q.getByRole('img', { name: /La Granja/ }).evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0)
  await q.goto(`${base}${group}`)
  await enBalances(q)
  await q.goto(`${base}/g/AbCdEfGhIjKlMnOpQrStUv`)
  await expect(q.getByRole('heading', { name: 'Falta conexión para abrir este grupo' })).toBeVisible({ timeout: 15_000 })
})

test('T19 sin señal la dirección sola muestra el tablero con sus datos', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  const group = await createGroup(p)
  await newExpense(p, 'Nafta')
  await p.getByRole('button', { name: 'Guardar' }).click()
  await expect(p.getByRole('button', { name: /Nafta/ })).toBeVisible()
  await expectSaved(p, V1)

  await ctx.setOffline(true)
  await serverDown()
  await p.close()
  const q = await ctx.newPage()
  await q.goto(`${base}/`)
  await expect(q).toHaveURL(`${base}${group}`)
  await enBalances(q)
  await expect(q.getByRole('region', { name: 'Deudas' }).getByRole('listitem', { name: 'Beto le paga a Ana' })).toBeVisible()
  await expect(q.getByRole('region', { name: 'Últimas compras' })).toContainText('Nafta')
  await expect(q.getByRole('region', { name: 'Saldos' })).toContainText('Ana')
})

test('P02 se guarda solo la app: ni direcciones de grupos ni nada de Firebase, que tampoco pasa por ahí', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  const group = await createGroup(p)
  await expectSaved(p, V1)
  const through: string[] = []
  const firebase: string[] = []
  p.on('response', (r) => {
    if (new URL(r.url()).origin !== base) firebase.push(r.url())
    if (r.fromServiceWorker()) through.push(r.url())
  })
  await p.goto(`${base}${group}/actividad`)
  await expect(p.getByRole('heading', { name: 'Actividad' })).toBeVisible()
  await newExpense(p, 'Hielo')
  await p.getByRole('button', { name: 'Guardar' }).click()
  await expect(p.getByRole('button', { name: /Hielo/ })).toBeVisible()
  expect(firebase.length, 'no hubo pedidos a Firebase').toBeGreaterThan(0)
  expect(through.length, 'la app no salió de lo guardado').toBeGreaterThan(0)
  expect(through.filter((u) => new URL(u).origin !== base)).toEqual([])
  const saved = await p.evaluate(async () => {
    const urls: string[] = []
    for (const name of await window.caches.keys()) for (const r of await (await window.caches.open(name)).keys()) urls.push(r.url)
    return urls
  })
  expect(saved.sort()).toEqual(Object.keys(worker(V1).files).map((f) => base + f).sort())
  expect(saved.filter((u) => u.includes('/g/') || u.includes('.mp4'))).toEqual([])
})

test('P03 una versión nueva: la primera apertura muestra la de antes y baja la nueva; la segunda la muestra', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await expectSaved(p, V1)
  await p.close()

  published.dir = V2
  const first = await ctx.newPage()
  await first.goto(`${base}/`)
  await shown(first, null)
  await mark(first)
  await expectSaved(first, V2)
  await first.waitForTimeout(500)
  expect(await reloaded(first), 'la pantalla se recargó sola').toBe(false)
  await shown(first, null)
  // Recargar la misma pestaña alcanza, sin cerrarla.
  await first.reload()
  await shown(first, 'Segunda')
  await first.close()
  const second = await ctx.newPage()
  await second.goto(`${base}/`)
  await shown(second, 'Segunda')
})

test('P04 con un formulario abierto no se recarga nada, y la pantalla vieja sigue teniendo sus archivos', async ({ browser }) => {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1280, height: 800 }]) {
    published.dir = V1
    const ctx = await device(browser, { viewport })
    const p = await ctx.newPage()
    await createGroup(p)
    await expectSaved(p, V1)
    await p.reload() // desde acá la pantalla sale de lo guardado
    await newExpense(p, 'Peaje')
    await mark(p)

    published.dir = V2
    await leaveAndReturn(p, 3600) // al volver busca la versión nueva
    await expectSaved(p, V2)
    await leaveAndReturn(p, 3600) // y ahora ya está: con el formulario cerrado, acá se recargaría
    await p.waitForTimeout(700)
    expect(await reloaded(p), 'se recargó con un formulario abierto').toBe(false)
    await expect(p.getByLabel('Título', { exact: true })).toHaveValue('Peaje')

    // El código de la versión vieja ya no está publicado; la pantalla que lo usa lo sigue teniendo.
    const old = Object.keys(worker(V1).files).find((f) => f.endsWith('.js'))!
    expect((await fetch(base + old)).status).toBe(404)
    expect(await p.evaluate(async (u) => (await fetch(u)).status, old)).toBe(200)

    await p.getByRole('button', { name: 'Guardar' }).click()
    await expect(p.getByRole('button', { name: /Peaje/ })).toBeVisible()
    await olvidarGrupo(p)
    await p.goto(`${base}/`)
    await shown(p, 'Segunda')
  }
})

test('P05 la app que quedó suspendida: al volver busca la versión nueva, y la vez siguiente ya la usa', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  // Desde la primera visita, cuando todavía no sale de lo guardado, y también después.
  await p.goto(`${base}/`)
  await expectSaved(p, V1)
  for (const [dir, before, after] of [[V2, null, 'Segunda'], [V3, 'Segunda', 'Tercera']] as const) {
    await mark(p)
    published.dir = dir
    await leaveAndReturn(p, 3600)
    await expectSaved(p, dir)
    await shown(p, before)
    // Un vistazo a otra app no es volver a abrirla.
    await leaveAndReturn(p, 3)
    await p.waitForTimeout(500)
    expect(await reloaded(p), 'se recargó por un vistazo').toBe(false)
    // Algo a medio escribir fuera de un formulario también la frena.
    await p.getByLabel('Enlace del grupo').fill('a medias')
    await leaveAndReturn(p, 3600)
    await p.waitForTimeout(500)
    expect(await reloaded(p), 'se recargó con algo a medio escribir').toBe(false)
    await p.getByLabel('Enlace del grupo').fill('')
    await leaveAndReturn(p, 3600)
    await shown(p, after)
  }
})

test('P06 una versión que no baja entera no entra: sigue la anterior, también sin señal, y después llega', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await expectSaved(p, V1)

  published.dir = V2
  published.missing = [Object.keys(worker(V2).files).find((f) => f.endsWith('.js'))!]
  await p.reload()
  await p.waitForTimeout(1500)
  expect(await caches(p)).toEqual([cacheOf(V1)])
  await shown(p, null)
  await ctx.setOffline(true)
  await p.reload()
  await shown(p, null)
  await ctx.setOffline(false)

  published.missing = undefined
  await p.reload()
  await expectSaved(p, V2)
  await p.reload()
  await shown(p, 'Segunda')

  // Lo que falta y se contesta con la app (200 y HTML) tampoco se guarda como si fuera el archivo.
  published.missing = ['/icon.svg']
  const q = await (await device(browser)).newPage()
  await q.goto(`${base}/`)
  await q.waitForTimeout(1500)
  expect(await caches(q)).toEqual([])
})

test('P07 varias versiones seguidas y volver atrás: se usa siempre la publicada, y no se acumulan', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  for (const [dir, text] of [[V1, null], [V2, 'Segunda'], [V3, 'Tercera'], [V4, 'Cuarta'], [V3, 'Tercera']] as const) {
    published.dir = dir
    await p.goto(`${base}/`)
    // En este orden: al volver a una versión, lo suyo ya estaba guardado de antes y `expectSaved` solo no espera a que
    // entre. Que pase a ser lo último guardado dice que empezó a entrar; después, `expectSaved` espera a que termine.
    await expect.poll(async () => (await caches(p)).at(-1)).toBe(cacheOf(dir))
    await expectSaved(p, dir)
    await p.reload()
    await shown(p, text)
    await expect.poll(async () => (await caches(p)).length).toBeLessThanOrEqual(3)
  }
  expect(await caches(p)).toEqual([V2, V4, V3].map(cacheOf))
})

test('P15 publicar sin `sw.js` no cambia nada en los equipos: por eso la puerta lo exige y no se vuelve a esas versiones', async ({ browser }) => {
  const p = await (await device(browser)).newPage()
  await p.goto(`${base}/`)
  await expectSaved(p, V1)
  published.dir = V2
  published.missing = ['/sw.js'] // vercel.json contesta con la app: 200 y HTML
  for (let i = 0; i < 3; i++) {
    await p.reload()
    await p.waitForTimeout(800)
    await shown(p, null)
  }
  expect(await caches(p)).toEqual([cacheOf(V1)])
})

test('P08 la salida de emergencia borra la app guardada y la da de baja, sin tocar los datos ni lo que falta subir', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  const group = await createGroup(p)
  const token = group.split('/').pop()!
  await expectSaved(p, V1)
  await p.reload()
  await enBalances(p)
  const session = await sessionUid(p)
  const before = await p.evaluate(() => ({ ...localStorage }))

  // Un gasto cargado sin llegar a Firebase: queda pendiente en el equipo.
  await ctx.route(/127\.0\.0\.1:8080/, (r) => r.abort())
  await newExpense(p, 'Sin subir')
  await p.getByRole('button', { name: 'Guardar' }).click()
  await expect(p.getByRole('button', { name: /Sin subir/ })).toBeVisible()
  expect(await serverTitles(token)).not.toContain('Sin subir')

  // Se publica la salida con otro formulario abierto: no se recarga.
  await newExpense(p, 'A medias')
  await mark(p)
  published.dir = SALIDA
  await leaveAndReturn(p, 3600)
  await expect.poll(() => leftovers(p), { timeout: 15_000 }).toEqual({ caches: [], workers: 0 })
  await leaveAndReturn(p, 3600)
  await p.waitForTimeout(500)
  expect(await reloaded(p)).toBe(false)
  await expect(p.getByLabel('Título', { exact: true })).toHaveValue('A medias')

  // La próxima apertura sale de internet y no vuelve a guardar nada.
  const q = await ctx.newPage()
  await p.close()
  const res = await q.goto(`${base}${group}/compras`)
  expect(res!.fromServiceWorker()).toBe(false)
  await expect(q.getByRole('button', { name: /Sin subir/ })).toBeVisible()
  await q.waitForTimeout(1000)
  expect(await leftovers(q)).toEqual({ caches: [], workers: 0 })
  const after = await q.evaluate(() => ({ ...localStorage }))
  for (const key of [`lagranja/me/${token}`, 'lagranja/entrada']) expect(after[key]).toBe(before[key])
  expect(after['lagranja/recent']).toContain(token)
  await ctx.unroute(/127\.0\.0\.1:8080/)
  await q.reload()
  await expect.poll(() => serverTitles(token), { timeout: 20_000 }).toContain('Sin subir')
  expect(await sessionUid(q)).toBe(session)

  // Arreglado el problema, se publica normal y la app se vuelve a guardar.
  published.dir = V2
  await olvidarGrupo(q)
  await q.goto(`${base}/`)
  await shown(q, 'Segunda')
  await expectSaved(q, V2)
})

test('P09 la salida saca a un equipo trabado: la página guardada no arranca y no puede ayudar', async ({ browser }) => {
  const ctx = await device(browser)
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await expectSaved(p, V1)
  // La página guardada se rompe: no corre nada del código de la app.
  await p.evaluate(async (name) => {
    const c = await window.caches.open(name)
    await c.put('/', new Response('<!doctype html><title>Rota</title>', { headers: { 'content-type': 'text/html' } }))
  }, cacheOf(V1))
  await p.reload()
  await expect(p).toHaveTitle('Rota')
  published.dir = SALIDA
  await p.reload() // la primera apertura: todavía la rota; el navegador busca `sw.js` solo
  await expect(p).toHaveTitle('Rota')
  await expect.poll(() => p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length + (await window.caches.keys()).length), { timeout: 15_000 }).toBe(0)
  await p.reload()
  await shown(p, null)
})

test('P10 en «Entrá a tu grupo» se abre un grupo con su enlace, con el mensaje que lo trae o con el token', async ({ browser }) => {
  const owner = await (await device(browser)).newPage()
  const group = await createGroup(owner, 'Grupo compartido')
  const token = group.split('/').pop()!
  const p = await (await device(browser)).newPage()
  const field = p.getByLabel('Enlace del grupo')
  const open = p.getByRole('button', { name: 'Abrir el grupo' })
  await p.goto(`${base}/`)
  for (const wrong of ['', 'hola', 'https://ejemplo.com/', `${token}x`]) {
    await field.fill(wrong)
    await open.click()
    await expect(p.getByRole('alert')).toBeVisible()
    expect(new URL(p.url()).pathname).toBe('/')
  }
  for (const text of [`${base}${group}`, `Te sumo a «Grupo compartido» en La Granja ${base}${group}`, token]) {
    await olvidarGrupo(p)
    await p.goto(`${base}/`)
    await field.fill(text)
    if (text === token) await field.press('Enter')
    else await open.click()
    await expect(p.getByText('Elegí tu nombre en «Grupo compartido»')).toBeVisible()
    expect(new URL(p.url()).pathname).toBe(group)
  }
})

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
const install = (p: Page) => p.getByRole('region', { name: 'Instalar la app' })
/** Un equipo donde la pantalla de instalar ya se vio. */
const seen = () => ({ cookies: [], origins: [{ origin: base, localStorage: [{ name: 'lagranja/entrada', value: VISTA }, { name: 'lagranja/instalar', value: 'vista' }] }] })

test('P11 con el instalador del navegador, Ajustes muestra el botón, aunque el aviso llegue antes de abrir Ajustes', async ({ browser }) => {
  const p = await (await device(browser)).newPage()
  const group = await createGroup(p)
  await p.goto(`${base}${group}`)
  await enBalances(p)
  const prevented = await p.evaluate(() => {
    const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        const w = window as unknown as { pedidos?: number }
        w.pedidos = (w.pedidos ?? 0) + 1
      },
    })
    window.dispatchEvent(e)
    return e.defaultPrevented
  })
  expect(prevented).toBe(true)
  await section(p, 'Ajustes').click()
  await install(p).getByRole('button', { name: 'Instalar', exact: true }).click()
  expect(await p.evaluate(() => (window as unknown as { pedidos?: number }).pedidos)).toBe(1)
  // Se usa una sola vez: sin otro aviso del navegador, no hay botón que no haga nada.
  await expect(install(p).getByRole('button')).toHaveCount(0)
  await expect(install(p)).toContainText('no ofrece instalarla')
  await p.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
  await expect(install(p)).toHaveCount(0)
})

test('P12 en un iPhone y en un iPad, Ajustes muestra los pasos; ya instalada, nada', async ({ browser }) => {
  for (const [name, options] of [
    ['iPhone', { userAgent: IPHONE }],
    ['iPad', { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', hasTouch: true }],
  ] as const) {
    // La pantalla que se ofrece sola ya se vio en este equipo (spec 008): acá se mira Ajustes.
    const ctx = await device(browser, { ...options, storageState: seen() })
    if (name === 'iPad') await ctx.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }))
    const p = await ctx.newPage()
    const group = await createGroup(p)
    await p.goto(`${base}${group}/ajustes`)
    // Spec 008, punto 6: los pasos no se ven en /ajustes sino en la dirección que tiene que guardar el ícono.
    await expect(install(p).getByRole('listitem'), name).toHaveCount(0)
    await expect(install(p).getByRole('button'), name).toHaveText('Ver los tres pasos')
    for (const colorScheme of ['light', 'dark'] as const) {
      await p.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await p.waitForTimeout(500)
      const { violations } = await new AxeBuilder({ page: p }).analyze()
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ') + n.failureSummary).join(' | ')}`)).toEqual([])
    }
    expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    // La misma pantalla adentro de la app instalada.
    await p.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await p.reload()
    await expect(p.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
    await expect(install(p)).toHaveCount(0)
  }
  // En Android y en la computadora se sabe por cómo se muestra la ventana.
  const p = await (await device(browser)).newPage()
  const group = await createGroup(p)
  await p.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (q) => (q === '(display-mode: standalone)' ? ({ matches: true } as MediaQueryList) : real(q))
  })
  await p.goto(`${base}${group}/ajustes`)
  await expect(p.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  await expect(install(p)).toHaveCount(0)
})

test('P13 la primera visita no baja nada de más hasta que la entrada tiene su video', async ({ browser }) => {
  const ctx = await device(browser, { storageState: { cookies: [], origins: [] } })
  const order: string[] = []
  ctx.on('request', (r) => order.push(new URL(r.url()).pathname))
  const p = await ctx.newPage()
  await p.route('**/*.mp4', async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    order.push('video listo')
    await r.continue()
  })
  await p.goto(`${base}/`)
  await expect(p.getByTestId('entrada')).toHaveAttribute('data-fase', 'video')
  await expectSaved(p, V1)
  const before = order.slice(0, order.indexOf('video listo')).filter((u) => !u.startsWith('/v1/') && !u.startsWith('/identitytoolkit') && !u.startsWith('/google'))
  expect(before.filter((u) => u === '/sw.js' || u.includes('latin-ext') || u.includes('vietnamese'))).toEqual([])
  expect(order.indexOf('/sw.js')).toBeGreaterThan(order.indexOf('video listo'))
})

test('P14 sin señal, la entrada llega a la bienvenida en 3 s como máximo y deja pasar', async ({ browser }) => {
  const ctx = await device(browser, { storageState: { cookies: [], origins: [] } })
  const p = await ctx.newPage()
  await p.goto(`${base}/`)
  await expectSaved(p, V1)
  await ctx.setOffline(true)
  await serverDown()
  const t0 = Date.now()
  await p.reload()
  await expect(p.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida', { timeout: 3000 })
  expect(Date.now() - t0).toBeLessThan(3000)
  await p.getByRole('button', { name: 'Ingresar' }).click()
  await expect(p.getByRole('button', { name: 'Abrir el grupo' })).toBeVisible()
})

// --- Spec 008 · instalarla en pocos toques -----------------------------------------------------------

const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1'
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
const SCREEN = 'Poné La Granja en tu celular'
const screen = (p: Page) => p.getByRole('heading', { name: SCREEN })
const who = (p: Page) => p.getByRole('heading', { name: '¿Quién sos?' })
/**
 * Elige un nombre. En estas pruebas varios equipos son la misma persona, y un nombre en uso está cerrado: si hace falta,
 * se lo habilita directo en el servidor, como lo haría quien administra (el botón de Ajustes lo prueba J12).
 */
async function pick(p: Page, name: string) {
  const enter = p.getByRole('button', { name: 'Entrar', exact: true })
  const taken = p.getByRole('alertdialog')
  const token = new URL(p.url()).pathname.split('/')[2]
  await p.getByRole('button', { name, exact: true }).click()
  await expect.poll(async () => (await taken.isVisible()) || (await p.getByRole('heading', { name: '¿Quién sos?' }).count()) === 0).toBe(true)
  if (!(await taken.isVisible())) return
  const server = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'}/v1`
  const headers = { authorization: 'Bearer owner' }
  const people = `${server}/projects/demo-lagranja/databases/(default)/documents/groups/${token}/participants`
  const { documents } = (await (await fetch(people, { headers })).json()) as { documents: { name: string; fields: { name: { stringValue: string } } }[] }
  const doc = documents.find((d) => d.fields.name.stringValue === name)!
  const res = await fetch(`${server}/${doc.name}?updateMask.fieldPaths=letIn`, { method: 'PATCH', headers, body: JSON.stringify({ fields: { letIn: { booleanValue: true } } }) })
  expect(res.ok).toBe(true)
  await enter.click()
}
const installState = (p: Page) => p.evaluate(() => localStorage.getItem('lagranja/instalar'))
const manifestLinks = (p: Page) => p.locator('link[rel="manifest"]')
const myId = (p: Page, group: string) => p.evaluate((t) => localStorage.getItem(`lagranja/me/${t}`), group.split('/').pop()!)

/** El navegador avisa que se puede instalar. Cuenta las veces que se abre el instalador en `window.pedidos`. */
const fireOffer = () => {
  window.dispatchEvent(
    Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt: async () => {
        const w = window as unknown as { pedidos?: number }
        w.pedidos = (w.pedidos ?? 0) + 1
      },
    }),
  )
}
const offer = (p: Page) => p.evaluate(fireOffer)
const prompts = (p: Page) => p.evaluate(() => (window as unknown as { pedidos?: number }).pedidos ?? 0)

/** Abierta desde su ícono en un iPhone. */
const asInstalled = (ctx: BrowserContext) => ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))

/** Un grupo creado desde una computadora, con Ana (que administra), Beto y Caro. */
async function sharedGroup(browser: import('@playwright/test').Browser) {
  const owner = await (await device(browser)).newPage()
  const group = new URL(await crearGrupo(owner, 'Finde', ['Ana', 'Beto', 'Caro'], base)).pathname
  return { owner, group }
}
/** El id de una persona: lo que guarda un equipo que la elige. */
async function idOf(browser: import('@playwright/test').Browser, group: string, name: string) {
  const p = await (await device(browser)).newPage()
  await p.goto(`${base}${group}`)
  await pick(p, name)
  await enBalances(p)
  return (await myId(p, group))!
}
/** Un celular que abre el enlace por primera vez: queda en «¿Quién sos?». */
async function phone(browser: import('@playwright/test').Browser, group: string, userAgent: string, options: Options = {}) {
  const ctx = await device(browser, { userAgent, hasTouch: true, ...options })
  const p = await ctx.newPage()
  await p.goto(`${base}${group}`)
  await expect(who(p)).toBeVisible()
  return { ctx, p }
}

test('P16 en un celular se ofrece sola después de «¿Quién sos?», y «Ahora no» la saca para siempre', async ({ browser }) => {
  const { group } = await sharedGroup(browser)
  for (const userAgent of [ANDROID, IPHONE]) {
    const { p } = await phone(browser, group, userAgent)
    await expect(screen(p)).toHaveCount(0) // primero se dice quién es
    if (userAgent === ANDROID) await offer(p)
    await pick(p, 'Beto')
    await expect(screen(p)).toBeVisible()
    await expect(p.getByRole('navigation', { name: 'Secciones' })).toHaveCount(0)
    expect(new URL(p.url()).pathname).toBe(`${group}/instalar`)
    await p.getByRole('button', { name: 'Ahora no' }).click()
    await enBalances(p)
    expect(new URL(p.url()).pathname).toBe(group)
    await p.reload()
    await enBalances(p)
    if (userAgent === ANDROID) await offer(p)
    await p.waitForTimeout(500)
    await expect(screen(p)).toHaveCount(0)
    await p.goto(`${base}/`)
    await enBalances(p)
  }
  // Quien crea el grupo en el celular ve primero la invitación, y después la pantalla, una vez.
  const creator = await (await device(browser, { userAgent: IPHONE, hasTouch: true })).newPage()
  await llenarCrear(creator, 'Otro finde', ['Ana', 'Beto'], base)
  await expect(screen(creator)).toHaveCount(0)
  await creator.getByRole('link', { name: 'Ir a Balances' }).click()
  await expect(screen(creator)).toBeVisible()
  await creator.getByRole('button', { name: 'Ahora no' }).click()
  await enBalances(creator)
})

test('P17 no aparece en la computadora, ni instalada, ni en un Android sin instalador', async ({ browser }) => {
  const { group } = await sharedGroup(browser)
  const quiet = async (p: Page) => {
    await enBalances(p)
    await p.waitForTimeout(500)
    await expect(screen(p)).toHaveCount(0)
    expect(new URL(p.url()).pathname).toBe(group)
  }
  // La computadora, con instalador y todo; tampoco entrando por la dirección de la pantalla.
  const desktop = await (await device(browser, { viewport: { width: 1280, height: 800 } })).newPage()
  await desktop.goto(`${base}${group}`)
  await offer(desktop)
  await pick(desktop, 'Beto')
  await quiet(desktop)
  await desktop.goto(`${base}${group}/instalar`)
  await quiet(desktop)
  expect(await installState(desktop)).toBeNull()

  const iphone = await phone(browser, group, IPHONE)
  await asInstalled(iphone.ctx)
  await iphone.p.reload()
  await pick(iphone.p, 'Beto')
  await quiet(iphone.p)

  const android = await phone(browser, group, ANDROID)
  await android.ctx.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (q) => (q === '(display-mode: standalone)' ? ({ matches: true } as MediaQueryList) : real(q))
  })
  await android.p.reload()
  await expect(who(android.p)).toBeVisible()
  await offer(android.p)
  await pick(android.p, 'Beto')
  await quiet(android.p)

  const without = await phone(browser, group, ANDROID)
  await pick(without.p, 'Beto')
  await quiet(without.p)
  await without.p.reload()
  await quiet(without.p)
  expect(await installState(without.p)).toBeNull()
})

test('P18 en Android, el aviso que llega tarde no interrumpe: se ofrece la próxima vez, y «Instalar» llama al instalador', async ({ browser }) => {
  const { group } = await sharedGroup(browser)
  const { p } = await phone(browser, group, ANDROID)
  await pick(p, 'Beto')
  await enBalances(p)
  // Con un formulario a medio escribir.
  await newExpense(p, 'Hielo')
  await offer(p)
  await p.waitForTimeout(500)
  await expect(screen(p)).toHaveCount(0)
  await expect(p.getByLabel('Título', { exact: true })).toHaveValue('Hielo')
  await p.getByRole('button', { name: 'Guardar' }).click()
  await section(p, 'Balances').click()
  await enBalances(p)
  await expect(screen(p)).toHaveCount(0)
  expect(await installState(p)).toBe('pendiente')

  // La próxima apertura espera el aviso un momento.
  await p.reload()
  await p.waitForTimeout(1200)
  await offer(p)
  await expect(screen(p)).toBeVisible()
  expect(await installState(p)).toBe('vista')
  await p.getByRole('button', { name: 'Instalar', exact: true }).click()
  expect(await prompts(p)).toBe(1)
  await enBalances(p)

  // Y si esta vez no llega, sigue a Balances y no vuelve a esperar.
  await p.evaluate(() => localStorage.setItem('lagranja/instalar', 'pendiente'))
  await p.reload()
  await enBalances(p)
  await expect(screen(p)).toHaveCount(0)
  expect(await installState(p)).toBeNull()
})

test('P19 con Chrome de verdad la página sigue siendo instalable, y en iPhone y iPad no declara manifiesto', async () => {
  // El Chrome instalado en la máquina: el navegador sin ventana de Playwright contesta «sin errores» aun sin manifiesto.
  const open = async (name: string, userAgent?: string) => {
    const ctx = await chromium.launchPersistentContext(`${DIR}/perfil-${name}`, { channel: 'chrome', viewport: { width: 375, height: 812 }, userAgent })
    ctxs.push(ctx)
    if (name === 'ipad') await ctx.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }))
    const p = await ctx.newPage()
    await p.goto(`${base}/`)
    await expect(p.getByRole('button', { name: 'Ingresar' }).or(p.getByRole('button', { name: 'Abrir el grupo' })).first()).toBeVisible()
    await p.waitForLoadState('load')
    const cdp = await ctx.newCDPSession(p)
    // Primero el manifiesto: hasta que Chrome no lo leyó, la lista de errores puede venir vacía.
    const { url } = await cdp.send('Page.getAppManifest')
    const errors = async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map((e) => e.errorId)
    return { p, url, errors }
  }
  for (const [name, userAgent] of [['android', ANDROID], ['computadora', undefined]] as const) {
    const { p, url, errors } = await open(name, userAgent)
    await expect(manifestLinks(p)).toHaveCount(1)
    expect(url, name).toBe(`${base}/manifest.webmanifest`)
    expect(await errors(), name).toEqual([])
  }
  // Sin el manifiesto, Chrome sí lo dice: el chequeo de arriba mira algo.
  for (const [name, userAgent] of [['iphone', IPHONE], ['ipad', IPAD]] as const) {
    const { p, errors } = await open(name, userAgent)
    await expect(manifestLinks(p)).toHaveCount(0)
    await expect.poll(errors, { message: name }).toContain('no-manifest')
  }
})

test('P20 en iPhone son tres pasos con su dibujo, sin copiar ni pegar; desde Ajustes se llega a la misma dirección', async ({ browser }) => {
  const { group } = await sharedGroup(browser)
  for (const [userAgent, first] of [[IPHONE, 'tres puntos'], [CHROME_IOS, 'en Safari']] as const) {
    const { p } = await phone(browser, group, userAgent)
    await pick(p, 'Beto')
    await expect(screen(p)).toBeVisible()
    const steps = p.getByRole('list', { name: 'Pasos para instalarla' }).getByRole('listitem')
    await expect(steps).toHaveCount(3)
    await expect(steps.getByTestId('step-drawing')).toHaveCount(3)
    for (const [i, button] of ['Compartir', 'Agregar a Inicio', 'Agregar'].entries()) await expect(steps.nth(i).locator('strong')).toHaveText(button)
    await expect(steps.nth(0)).toContainText(first)
    await expect(p.getByRole('main')).not.toContainText(/copi|peg|enlace/i)
    await expect(p.getByRole('button', { name: 'Instalar' })).toHaveCount(0)
    const url = p.url()

    await p.getByRole('button', { name: 'Ahora no' }).click()
    await section(p, 'Ajustes').click()
    await expect(install(p).getByRole('listitem')).toHaveCount(0)
    await install(p).getByRole('button', { name: 'Ver los tres pasos' }).click()
    await expect(steps).toHaveCount(3)
    expect(p.url()).toBe(url)
    await p.getByRole('button', { name: 'Volver' }).click()
    await expect(p.getByRole('heading', { name: 'Ajustes' })).toBeVisible()
  }
})

test('P21 el ícono abre en el grupo: la dirección lleva quién sos, y en un equipo vacío llega a Balances sin preguntar, también sin señal', async ({ browser }) => {
  const { group } = await sharedGroup(browser)
  const beto = await idOf(browser, group, 'Beto')
  const icon = `${base}${group}/instalar?soy=${beto}`
  for (const userAgent of [IPHONE, IPAD]) {
    const ctx = await device(browser, { userAgent, hasTouch: true })
    if (userAgent === IPAD) await ctx.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }))
    const p = await ctx.newPage()
    await p.goto(`${base}${group}`)
    await pick(p, 'Beto')
    await expect(screen(p)).toBeVisible()
    await expect(p).toHaveURL(icon)
    await expect(manifestLinks(p)).toHaveCount(0)
    await expect(p.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute('content', 'yes')
  }

  // La app instalada en un iPhone arranca sin nada guardado: pasa por la bienvenida y llega a Balances.
  const ctx = await device(browser, { userAgent: IPHONE, hasTouch: true, reducedMotion: 'reduce', storageState: { cookies: [], origins: [] } })
  await asInstalled(ctx)
  await ctx.addInitScript(() => {
    new MutationObserver(() => {
      if (document.body?.textContent?.includes('¿Quién sos?')) (window as unknown as { preguntado: boolean }).preguntado = true
    }).observe(document, { childList: true, subtree: true })
  })
  const p = await ctx.newPage()
  await p.goto(icon)
  await p.getByRole('button', { name: 'Ingresar' }).click()
  await enBalances(p)
  await expect(p).toHaveURL(`${base}${group}`)
  await expect(screen(p)).toHaveCount(0)
  expect(await p.evaluate(() => (window as unknown as { preguntado?: boolean }).preguntado)).toBeUndefined()
  expect(await myId(p, group)).toBe(beto)
  await p.goBack() // la dirección del ícono no quedó en el historial
  expect(p.url()).toBe('about:blank')

  await p.goto(icon)
  await enBalances(p)
  await expectSaved(p, V1)
  await ctx.setOffline(true)
  await serverDown()
  await p.close()
  const q = await ctx.newPage()
  await q.goto(icon)
  await enBalances(q)
  await expect(q).toHaveURL(`${base}${group}`)
})

test('P22 `soy` no hace pasar por otro: en el navegador se ignora, instalada exige una persona activa y no pisa lo elegido', async ({ browser }) => {
  const { owner, group } = await sharedGroup(browser)
  const ana = (await myId(owner, group))!
  const beto = await idOf(browser, group, 'Beto')
  const caro = await idOf(browser, group, 'Caro')
  await section(owner, 'Ajustes').click()
  await owner.getByRole('button', { name: 'Desactivar a Caro' }).click()
  await expect(owner.getByRole('button', { name: 'Reactivar a Caro' })).toBeVisible()

  // En el navegador: alguien comparte su dirección. Quien la recibe elige, y el ícono suyo lleva su nombre.
  const browserPhone = await (await device(browser, { userAgent: IPHONE, hasTouch: true })).newPage()
  await browserPhone.goto(`${base}${group}/instalar?soy=${ana}`)
  await expect(who(browserPhone)).toBeVisible()
  expect(await myId(browserPhone, group)).toBeNull()
  await pick(browserPhone, 'Beto')
  await expect(screen(browserPhone)).toBeVisible()
  await expect(browserPhone).toHaveURL(`${base}${group}/instalar?soy=${beto}`)
  // Con alguien ya elegido, tampoco cambia.
  await browserPhone.goto(`${base}${group}/instalar?soy=${ana}`)
  await expect(browserPhone).toHaveURL(`${base}${group}/instalar?soy=${beto}`)
  expect(await myId(browserPhone, group)).toBe(beto)

  for (const soy of ['no-existe', caro]) {
    const ctx = await device(browser, { userAgent: IPHONE, hasTouch: true })
    await asInstalled(ctx)
    const p = await ctx.newPage()
    await p.goto(`${base}${group}/instalar?soy=${soy}`)
    await expect(who(p)).toBeVisible()
    expect(await myId(p, group)).toBeNull()
    await pick(p, 'Beto')
    await enBalances(p)
    await expect(p).toHaveURL(`${base}${group}`)
  }

  // El ícono abre la misma dirección cada vez: quien después cambió de nombre en Ajustes lo conserva.
  const ctx = await device(browser, { userAgent: IPHONE, hasTouch: true })
  await asInstalled(ctx)
  const p = await ctx.newPage()
  await p.goto(`${base}${group}/instalar?soy=${ana}`)
  await enBalances(p)
  expect(await myId(p, group)).toBe(ana)
  await section(p, 'Ajustes').click()
  await p.getByRole('button', { name: 'Cambiar quién sos' }).click()
  await pick(p, 'Beto')
  await p.goto(`${base}${group}/instalar?soy=${ana}`)
  await enBalances(p)
  expect(await myId(p, group)).toBe(beto)
})

test('P23 axe sin problemas serios en la pantalla de instalar y en Ajustes, en claro y oscuro, a 375', async ({ browser }) => {
  test.setTimeout(90_000) // doce revisiones de axe, como T21
  const { group } = await sharedGroup(browser)
  const check = async (p: Page, what: string) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await p.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await p.waitForTimeout(500)
      const { violations } = await new AxeBuilder({ page: p }).analyze()
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${what} ${colorScheme} ${v.id}: ${v.nodes.map((n) => n.target.join(' ') + n.failureSummary).join(' | ')}`)).toEqual([])
      expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), what).toBeLessThanOrEqual(0)
    }
  }
  for (const [name, userAgent] of [['iphone', IPHONE], ['iphone-otro', CHROME_IOS], ['android', ANDROID]] as const) {
    const { p } = await phone(browser, group, userAgent)
    if (userAgent === ANDROID) await offer(p)
    await pick(p, 'Beto')
    await expect(screen(p)).toBeVisible()
    await check(p, name)
    await p.getByRole('button', { name: 'Ahora no' }).click()
    await section(p, 'Ajustes').click()
    if (userAgent === ANDROID) await offer(p)
    await expect(install(p).getByRole('button')).toBeVisible()
    await check(p, `${name} ajustes`)
  }
})
