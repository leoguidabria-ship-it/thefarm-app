// C75 y C76 de la spec 006 contra lo publicado: `node evals/published-app.mjs https://…`. Abre la app en un Chromium
// propio y corta todo lo que no sea la dirección de la app: no llega a Firebase, así que no crea usuarios ni escribe nada.
// - C75: abre sin señal en `/` y en un grupo. Los datos de un grupo no se miran acá: es R20.
// - C76 necesita dos publicaciones: la primera corrida guarda la app en un perfil de este equipo (node_modules/.tmp/),
//   y la primera corrida después de publicar otra versión comprueba cómo llega.
// `--local <carpeta> <carpeta>` prueba este mismo chequeo con dos compilaciones y evals/vercel-server.mjs.
import { chromium } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { rmSync } from 'node:fs'
import { readWorker } from '../pwa/saved.mjs'
import { vercelServer } from './vercel-server.mjs'

const PROFILE = 'node_modules/.tmp/app-publicada'
// Desde 1024 px no hay entrada que saltar.
const OPTIONS = { viewport: { width: 1280, height: 800 } }

/** Corta en el navegador entero, no solo en la página, todo sitio que no sea el de la app. */
const onlyHost = (base) => ({ args: [`--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE ${new URL(base).hostname}`] })
async function onlyTheApp(ctx, base) {
  await ctx.route((url) => url.origin !== new URL(base).origin, (r) => r.abort())
}
const servedVersion = async (base) => {
  const worker = readWorker(await (await fetch(new URL('/sw.js', base))).text())
  if (!worker) throw new Error('/sw.js no es lo que maneja las versiones: ver C77')
  if (worker.emergency) throw new Error('está publicada la salida de emergencia: no se guarda nada')
  return worker.version
}
const savedVersions = (page) => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('lagranja-app-')).map((k) => k.slice('lagranja-app-'.length)))
/** El código y los estilos de la versión que está en pantalla. */
const running = (page) => page.evaluate(() => Array.from(document.querySelectorAll('head script[src], head link[rel="stylesheet"]'), (el) => el.getAttribute('src') ?? el.getAttribute('href')).join(' '))
// «Entrá a tu grupo». La versión de antes de la spec 007 tenía el mismo botón en Inicio: la corrida que la encuentra
// guardada en este equipo también tiene que reconocerla.
const home = (page) => page.getByRole('button', { name: 'Abrir el grupo' }).waitFor({ timeout: 15_000 })

async function waitSaved(page, version) {
  for (let i = 0; i < 60; i++) {
    const active = await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated')
    if (active && (await savedVersions(page)).includes(version)) return
    await page.waitForTimeout(500)
  }
  throw new Error(`la versión ${version} no se guardó en 30 s`)
}

async function c75(base) {
  const version = await servedVersion(base)
  const browser = await chromium.launch(onlyHost(base))
  try {
    const ctx = await browser.newContext(OPTIONS)
    await onlyTheApp(ctx, base)
    const page = await ctx.newPage()
    await page.goto(base)
    await home(page)
    await waitSaved(page, version)
    await ctx.setOffline(true)
    await page.goto(new URL('/', base).href)
    await home(page)
    await page.goto(new URL(`/g/${randomBytes(16).toString('base64url')}`, base).href)
    await page.getByRole('heading', { name: 'Falta conexión para abrir este grupo' }).waitFor({ timeout: 15_000 })
    return `PASS C75 abre sin señal en la raíz y en un grupo, que avisa que falta conexión · versión ${version}`
  } finally {
    await browser.close()
  }
}

async function c76(base) {
  const version = await servedVersion(base)
  const ctx = await chromium.launchPersistentContext(PROFILE, { ...OPTIONS, ...onlyHost(base) })
  try {
    await onlyTheApp(ctx, base)
    const first = await ctx.newPage()
    await first.goto(base)
    await home(first)
    const saved = await savedVersions(first)
    const before = saved.at(-1)
    if (!before || before === version) {
      await waitSaved(first, version)
      return `PENDIENTE C76 este equipo de prueba quedó con la versión ${version}: volvé a correrlo después de publicar un cambio`
    }
    const old = await running(first)
    await first.evaluate(() => { window.sigue = true })
    await waitSaved(first, version)
    await first.waitForTimeout(3000)
    if (!(await first.evaluate(() => window.sigue === true))) return 'FAIL C76 la pantalla se recargó sola'
    if ((await running(first)) !== old) return 'FAIL C76 la pantalla abierta cambió de versión'
    await first.close()
    const second = await ctx.newPage()
    await second.goto(base)
    await home(second)
    const now = await running(second)
    const html = await (await fetch(base)).text()
    if (!now.split(' ').every((src) => html.includes(src))) return `FAIL C76 la segunda apertura no usa la versión ${version}`
    if (now === old) return `PENDIENTE C76 la versión ${version} llegó, pero el código es el mismo que el de ${before}: no se distingue. Repetilo con el próximo cambio`
    return `PASS C76 la versión ${before} siguió en pantalla sin recargarse, y la segunda apertura usa la ${version}`
  } finally {
    await ctx.close()
  }
}

const run = async (check, id, base) => {
  const line = await check(base).catch((e) => `FAIL ${id} ${e.message.split('\n')[0]}`)
  console.log(line)
  if (line.startsWith('FAIL')) process.exitCode = 1
}

const args = process.argv.slice(2)
if (args[0] === '--local') {
  const published = { dir: args[1] }
  const server = vercelServer(published)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  rmSync(PROFILE, { recursive: true, force: true })
  await run(c75, 'C75', base)
  await run(c76, 'C76', base)
  published.dir = args[2]
  await run(c76, 'C76', base)
  rmSync(PROFILE, { recursive: true, force: true })
  server.closeAllConnections()
  server.close()
} else if (args[0] && URL.canParse(args[0])) {
  await run(c75, 'C75', args[0])
  await run(c76, 'C76', args[0])
} else {
  console.error('Uso: node evals/published-app.mjs <dirección de la app>')
  process.exitCode = 2
}
