// Flujos W01–W11 de la spec 005 (la entrada), W12 de la spec 008 (el enlace de un grupo) y el extra G18 (el logo no salta del video a la bienvenida).
// A 375 × 812 salvo que digan otro tamaño, con el video real y sin la entrada vista: este proyecto parte de
// un navegador vacío (ver `playwright.config.ts`). Se verifica mirando la pantalla.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { crearGrupo } from './crear'
import { seedGroup } from './seed'

const CELULAR = { width: 375, height: 812 }
const VIDEO = new URL('../src/assets/entrada.mp4', import.meta.url)
const fase = (p: Page) => p.getByTestId('entrada').getAttribute('data-fase')
const entrar = (p: Page) => p.getByRole('button', { name: 'Ingresar' })
// Lo que hay detrás de la entrada en un equipo sin grupo: «Entrá a tu grupo» (spec 007).
const inicio = (p: Page) => p.getByRole('button', { name: 'Abrir el grupo' })

/** Cuenta los pedidos del video (`.mp4`) que hace una página. */
function contarVideo(p: Page) {
  const pedidos: string[] = []
  p.on('request', (r) => {
    if (r.url().includes('.mp4')) pedidos.push(r.url())
  })
  return pedidos
}

/** Hoy en el reloj del navegador, como YYYY-MM-DD (igual que la app). */
const hoyEnElNavegador = (p: Page) =>
  p.evaluate(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(CELULAR)
})

test('W01 la animación nunca deja ver Inicio y termina en la bienvenida, en claro y en oscuro', async ({ page }) => {
  test.setTimeout(60_000)
  for (const esquema of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: esquema })
    await page.goto('/')
    await expect(page.getByTestId('entrada')).toBeVisible()
    // Mientras dura la animación, lo que se ve en los cuatro rincones y en el centro es la capa de la entrada.
    const t0 = Date.now()
    let muestras = 0
    while ((await fase(page)) !== 'bienvenida') {
      const cubierta = await page.evaluate(() =>
        [[2, 2], [373, 2], [2, 810], [373, 810], [187, 406]].every(([x, y]) => document.elementFromPoint(x, y)?.closest('.entrada') !== null),
      )
      expect(cubierta, `${esquema}: Inicio se asomó`).toBe(true)
      muestras++
      expect(Date.now() - t0, 'la bienvenida tarda más de 12 s').toBeLessThan(12_000)
      await page.waitForTimeout(150)
    }
    expect(muestras, 'no hubo animación').toBeGreaterThan(5)
    await expect(page.getByTestId('entrada').getByRole('img', { name: 'La Granja, new year weekend' })).toBeVisible()
    await expect(entrar(page)).toBeVisible()
    await entrar(page).click()
    await expect(page.getByTestId('entrada')).toHaveCount(0)
    await expect(inicio(page)).toBeVisible()
    await page.evaluate(() => localStorage.clear())
  }
})

test('W02 un toque durante la animación pasa a la bienvenida, sin entrar a la app', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('entrada')).toHaveAttribute('data-fase', 'video')
  const t0 = Date.now()
  await page.mouse.click(187, 700) // justo donde va a estar la flecha
  await expect(page.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida')
  expect(Date.now() - t0).toBeLessThan(1000)
  await page.waitForTimeout(800)
  await expect(page.getByTestId('entrada')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('lagranja/entrada'))).toBeNull()
})

test('W03 entrar, recargar y abrir en otra pestaña: Inicio directo, sin pedir el video', async ({ page, context }) => {
  await page.goto('/')
  await page.mouse.click(187, 400)
  await entrar(page).click()
  await expect(inicio(page)).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('lagranja/entrada'))).toBe(await hoyEnElNavegador(page))
  const pedidos = contarVideo(page)
  await page.reload()
  await expect(inicio(page)).toBeVisible()
  await expect(page.getByTestId('entrada')).toHaveCount(0)
  const otra = await context.newPage()
  const pedidosOtra = contarVideo(otra)
  await otra.goto('/')
  await expect(inicio(otra)).toBeVisible()
  await expect(otra.getByTestId('entrada')).toHaveCount(0)
  expect([...pedidos, ...pedidosOtra]).toEqual([])
})

test('W04 al día siguiente vuelve a aparecer; con la app abierta, al pasar la medianoche, no', async ({ page }) => {
  await page.goto('/')
  await page.mouse.click(187, 400)
  await entrar(page).click()
  await expect(inicio(page)).toBeVisible()
  const hoy = await hoyEnElNavegador(page)
  // La app abierta cruza la medianoche: no se vuelve a decidir.
  await page.clock.setFixedTime(Date.now() + 30 * 3600 * 1000)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.waitForTimeout(500)
  await expect(page.getByTestId('entrada')).toHaveCount(0)
  await expect(inicio(page)).toBeVisible()
  // Se abre de nuevo al día siguiente (reloj adelantado): aparece.
  await page.reload()
  await expect(page.getByTestId('entrada')).toBeVisible()
  expect(await hoyEnElNavegador(page)).not.toBe(hoy)
  // Y con el reloj de hoy, otra vez nada.
  await page.clock.setFixedTime(Date.now() - 30 * 3600 * 1000)
  await page.reload()
  await expect(page.getByTestId('entrada')).toHaveCount(0)
})

test('W05 con «reducir movimiento» y, aparte, con ahorro de datos: bienvenida directo, sin pedir el video', async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const pedidos = contarVideo(page)
  await page.goto('/')
  await expect(page.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida')
  await expect(entrar(page)).toBeVisible()
  await page.waitForTimeout(500)
  expect(pedidos).toEqual([])

  const ctx = await browser.newContext({ viewport: CELULAR })
  const p = await ctx.newPage()
  await p.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  const pedidos2 = contarVideo(p)
  await p.goto('/')
  await expect(p.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida')
  await expect(entrar(p)).toBeVisible()
  await p.waitForTimeout(500)
  expect(pedidos2).toEqual([])
  await ctx.close()
})

test('W06 con el video bloqueado, o que no termina de bajar: bienvenida antes de 4 s, sin error', async ({ page, browser }) => {
  await page.route('**/*.mp4', (r) => r.abort())
  await page.goto('/')
  await expect(page.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida', { timeout: 4000 })
  await expect(page.getByText(/error|no se pudo/i)).toHaveCount(0)
  await entrar(page).click()
  await expect(inicio(page)).toBeVisible()

  const ctx = await browser.newContext({ viewport: CELULAR })
  const p = await ctx.newPage()
  await p.route('**/*.mp4', async (r) => {
    await new Promise((res) => setTimeout(res, 8000))
    await r.abort().catch(() => {})
  })
  const t0 = Date.now()
  await p.goto('/')
  await expect(p.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida', { timeout: 4000 })
  expect(Date.now() - t0).toBeLessThan(4000)
  await expect(p.getByText(/error|no se pudo/i)).toHaveCount(0)
  await entrar(p).click()
  await expect(inicio(p)).toBeVisible()
  await ctx.close()
})

test('W07 si el navegador no deja arrancar el video: bienvenida, sin botón de reproducir ni error', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException('play() rechazado', 'NotAllowedError'))
  })
  await page.goto('/')
  await expect(page.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida', { timeout: 4000 })
  await expect(page.getByRole('button', { name: /reproducir|play/i })).toHaveCount(0)
  expect(await page.locator('video[controls]').count()).toBe(0)
  await expect(page.getByText(/error|no se pudo/i)).toHaveCount(0)
  await expect(entrar(page)).toBeVisible()
})

test('W08 abrir la dirección de Compras de un grupo: entrada y, al tocar la flecha, Compras de ese grupo', async ({ browser }) => {
  test.setTimeout(90_000)
  const vista = { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'lagranja/entrada', value: '2999-01-01' }] }] }
  const duenio = await browser.newContext({ viewport: CELULAR, storageState: vista })
  const groupUrl = await seedGroup(await duenio.newPage())
  const estado = await duenio.storageState()
  // El mismo equipo, pero sin la entrada vista.
  for (const o of estado.origins) o.localStorage = o.localStorage.filter((x) => x.name !== 'lagranja/entrada')
  await duenio.close()

  const ctx = await browser.newContext({ viewport: CELULAR, storageState: estado })
  const p = await ctx.newPage()
  const destino = `${groupUrl}/compras`
  await p.goto(destino)
  await expect(p.getByTestId('entrada')).toBeVisible()
  await expect(p.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida', { timeout: 12_000 })
  expect(p.url()).toBe(destino)
  await entrar(p).click()
  await expect(p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name: 'Compras' })).toBeVisible()
  await expect(p.getByRole('button', { name: /^Coto del 30/ }).or(p.getByText('Todavía no hay compras'))).toBeVisible()
  expect(p.url()).toBe(destino)
  await ctx.close()
})

test('W09 en la computadora, la app directo; acostado, la bienvenida sin animación; ninguno pide el video', async ({ page }) => {
  const pedidos = contarVideo(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await expect(inicio(page)).toBeVisible()
  await expect(page.getByTestId('entrada')).toHaveCount(0)

  await page.setViewportSize({ width: 812, height: 375 })
  await page.goto('/')
  await expect(page.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida')
  await expect(page.getByTestId('entrada').getByRole('img', { name: 'La Granja, new year weekend' })).toBeInViewport({ ratio: 1 })
  await expect(entrar(page)).toBeInViewport({ ratio: 1 })
  await page.waitForTimeout(500)
  expect(pedidos).toEqual([])
})

test('W10 la bienvenida a 360 × 640, 375 × 812 y 412 × 915: logo centrado, logo y flecha enteros, sin desplazar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of [[360, 640], [375, 812], [412, 915]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const logo = page.getByTestId('entrada').getByRole('img', { name: 'La Granja, new year weekend' })
    await expect(logo).toBeInViewport({ ratio: 1 })
    await expect(entrar(page)).toBeInViewport({ ratio: 1 })
    const c = (await logo.boundingBox())!
    expect(Math.abs(c.x + c.width / 2 - width / 2), `${width}×${height} horizontal`).toBeLessThanOrEqual(1)
    expect(Math.abs(c.y + c.height / 2 - height / 2), `${width}×${height} vertical`).toBeLessThanOrEqual(1)
    const b = (await entrar(page).boundingBox())!
    expect(c.y + c.height, 'el logo pisa la flecha').toBeLessThan(b.y)
    const sobra = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight, capa: document.querySelector('.entrada')!.scrollHeight - innerHeight }))
    expect(sobra.x).toBeLessThanOrEqual(0)
    expect(sobra.capa).toBeLessThanOrEqual(0)
    if (width === 375) {
      // Las medidas de la spec.
      expect(c.width).toBeCloseTo(316.4, 0)
      expect(c.height).toBeCloseTo(231.3, 0)
      expect(b.width).toBe(52)
      expect(b.height).toBe(52)
      expect(b.y).toBe(696)
      expect(Math.abs(b.x + b.width / 2 - width / 2)).toBeLessThanOrEqual(0.5)
    }
  }
})

test('W11 teclado y lector de pantalla: el foco queda en «Ingresar» sin Tab, Enter entra, la animación se saltea, Tab no llega a la app', async ({ browser }) => {
  test.setTimeout(60_000)
  const anillo = (p: Page) => entrar(p).evaluate((el) => ({ estilo: getComputedStyle(el).outlineStyle, ancho: getComputedStyle(el).outlineWidth }))

  // La bienvenida directo: el foco ya está en la flecha, sin anillo hasta que se usa el teclado.
  const ctx2 = await browser.newContext({ viewport: CELULAR, reducedMotion: 'reduce' })
  const q = await ctx2.newPage()
  await q.goto('/')
  await expect(q.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida')
  await expect(entrar(q)).toBeFocused()
  expect((await anillo(q)).estilo, 'anillo sin haber usado el teclado').toBe('none')
  const caja = (await entrar(q).boundingBox())!
  expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44)
  await q.keyboard.press('Tab')
  await expect(entrar(q)).toBeFocused()
  expect(await anillo(q), 'anillo después de un Tab').toEqual({ estilo: 'solid', ancho: '2px' })
  for (let i = 0; i < 6; i++) {
    await q.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab')
    expect(await q.evaluate(() => document.activeElement?.closest('.entrada') !== null), `Tab ${i + 1}`).toBe(true)
  }
  expect(await q.getByRole('dialog', { name: 'Bienvenida a La Granja' }).getAttribute('aria-modal')).toBe('true')
  expect(await q.evaluate(() => document.querySelector('#root > div.contents')?.hasAttribute('inert'))).toBe(true)
  const r = await new AxeBuilder({ page: q }).analyze()
  expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
  await q.keyboard.press('Enter')
  await expect(inicio(q)).toBeVisible()
  await expect(q.getByTestId('entrada')).toHaveCount(0)
  await ctx2.close()

  // Saltear con un toque: la flecha queda con el foco, sin anillo, y ese toque no entra.
  const ctx3 = await browser.newContext({ viewport: CELULAR })
  const t = await ctx3.newPage()
  await t.goto('/')
  await expect(t.getByTestId('entrada')).toHaveAttribute('data-fase', 'video')
  await t.mouse.click(187, 400)
  await expect(t.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida')
  await expect(entrar(t)).toBeFocused()
  expect((await anillo(t)).estilo).toBe('none')
  await t.keyboard.press('Enter')
  await expect(inicio(t)).toBeVisible()
  await ctx3.close()

  // Con teclado: Enter en «Saltar la animación» pasa a la bienvenida, aunque se deje apretado, y no entra.
  const ctx = await browser.newContext({ viewport: CELULAR })
  const p = await ctx.newPage()
  await p.goto('/')
  await expect(p.getByTestId('entrada')).toHaveAttribute('data-fase', 'video')
  await p.keyboard.press('Tab')
  await expect(p.getByRole('button', { name: 'Saltar la animación' })).toBeFocused()
  await p.keyboard.down('Enter')
  await p.keyboard.down('Enter') // repetición de tecla
  await p.keyboard.down('Enter')
  await expect(p.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida')
  await expect(entrar(p)).toBeFocused()
  await p.waitForTimeout(300)
  await expect(p.getByTestId('entrada')).toBeVisible()
  await p.keyboard.up('Enter')
  await p.waitForTimeout(200)
  await expect(p.getByTestId('entrada')).toBeVisible()
  await p.keyboard.press('Enter')
  await expect(inicio(p)).toBeVisible()
  await ctx.close()

  // El video termina solo con el foco en «Saltar la animación»: el foco pasa a la flecha.
  const ctx4 = await browser.newContext({ viewport: CELULAR })
  const u = await ctx4.newPage()
  await u.goto('/')
  await expect(u.getByTestId('entrada')).toHaveAttribute('data-fase', 'video')
  await u.keyboard.press('Tab')
  await expect(u.getByRole('button', { name: 'Saltar la animación' })).toBeFocused()
  await expect(u.getByTestId('entrada')).toHaveAttribute('data-fase', 'bienvenida', { timeout: 12_000 })
  await expect(entrar(u)).toBeFocused()
  expect((await anillo(u)).estilo, 'ya se usó el teclado').toBe('solid')
  await u.keyboard.press('Enter')
  await expect(inicio(u)).toBeVisible()
  await ctx4.close()
})

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'

test('W12 el enlace de un grupo, sin nadie elegido, va directo a «¿Quién sos?»: sin entrada ni video, y sin contarla como vista', async ({ browser }) => {
  test.setTimeout(90_000)
  const vista = { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'lagranja/entrada', value: '2999-01-01' }] }] }
  // Quien crea queda abierto: al cerrarlo en el acto, el grupo podría no llegar al servidor.
  const nuevoGrupo = async (nombre: string) => {
    const ctx = await browser.newContext({ viewport: CELULAR, storageState: vista })
    const url = await crearGrupo(await ctx.newPage(), nombre, ['Ana', 'Beto'])
    return new URL(url).pathname
  }
  const grupo = await nuevoGrupo('Finde')
  const otro = await nuevoGrupo('Otro finde')

  /** Un celular vacío que anota si la capa de la entrada llegó a estar en la página, aunque sea un instante. */
  const celular = async (instalada = false) => {
    const ctx = await browser.newContext({ viewport: CELULAR, userAgent: IPHONE, hasTouch: true })
    if (instalada) await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
    await ctx.addInitScript(() => {
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="entrada"]')) (window as unknown as { huboEntrada: boolean }).huboEntrada = true
      }).observe(document, { childList: true, subtree: true })
    })
    const p = await ctx.newPage()
    return { ctx, p, video: contarVideo(p) }
  }
  const huboEntrada = (p: Page) => p.evaluate(() => (window as unknown as { huboEntrada?: boolean }).huboEntrada === true)
  const quienSos = (p: Page) => p.getByRole('heading', { name: '¿Quién sos?' })
  const vistaGuardada = (p: Page) => p.evaluate(() => localStorage.getItem('lagranja/entrada'))
  const sinEntrada = async (p: Page, video: string[]) => {
    await p.waitForTimeout(500)
    expect(await huboEntrada(p), 'apareció la entrada').toBe(false)
    expect(video, 'se pidió el video').toEqual([])
    expect(await vistaGuardada(p)).toBeNull()
  }

  const { ctx, p, video } = await celular()
  // Una dirección de adentro del grupo, también.
  for (const ruta of [`${grupo}/compras`, grupo]) {
    await p.goto(ruta)
    await expect(quienSos(p)).toBeVisible()
    await sinEntrada(p, video)
  }
  // Elegir el nombre no la trae de golpe: sigue la pantalla de instalar.
  await p.getByRole('button', { name: 'Beto', exact: true }).click()
  await expect(p.getByRole('heading', { name: 'Poné La Granja en tu celular' })).toBeVisible()
  await sinEntrada(p, video)
  // La próxima vez que se abre, como siempre.
  await p.reload()
  await expect(p.getByTestId('entrada')).toHaveAttribute('data-fase', 'video')
  expect(video.length).toBeGreaterThan(0)
  // Con un grupo ya elegido en el equipo, el enlace de otro también va directo.
  video.length = 0
  await p.goto(otro)
  await expect(quienSos(p)).toBeVisible()
  await sinEntrada(p, video)
  await ctx.close()

  // Un grupo que no existe y uno al que no se llega: el aviso de siempre, sin animación adelante.
  const roto = await celular()
  await roto.p.goto('/g/AbCdEfGhIjKlMnOpQrStUv')
  await expect(roto.p.getByRole('heading', { name: 'Este grupo no existe' })).toBeVisible({ timeout: 15_000 })
  await sinEntrada(roto.p, roto.video)
  await roto.ctx.route(/127\.0\.0\.1:8080/, (r) => r.abort())
  await roto.p.goto(grupo)
  await expect(roto.p.getByRole('heading', { name: 'Falta conexión para abrir este grupo' })).toBeVisible({ timeout: 20_000 })
  await sinEntrada(roto.p, roto.video)
  await roto.ctx.close()

  // Instalada no cambia nada.
  const app = await celular(true)
  await app.p.goto(grupo)
  await expect(app.p.getByTestId('entrada')).toHaveAttribute('data-fase', 'video')
  await app.ctx.close()
})

/** Rectángulo de las letras blancas (los tres canales por encima de 225) en una captura, solo por encima de `hasta` px. */
async function rectanguloBlanco(browser: Browser, png: Buffer, hasta: number) {
  const ctx = await browser.newContext()
  const p = await ctx.newPage()
  const r = await p.evaluate(
    async ({ b64, limite }) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')!
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, c.width, Math.min(c.height, Math.floor(limite))).data
      let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 225 && d[i + 1] > 225 && d[i + 2] > 225) {
          const x = (i / 4) % c.width
          const y = Math.floor(i / 4 / c.width)
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
      }
      return { x0, y0, x1, y1 }
    },
    { b64: png.toString('base64'), limite: hasta },
  )
  await ctx.close()
  return r
}

test('G18 el logo no salta del video a la bienvenida: las letras blancas caen en el mismo rectángulo (3 px)', async ({ browser }) => {
  test.setTimeout(60_000)
  const bytes = readFileSync(VIDEO).toString('base64')
  for (const [width, height] of [[360, 640], [375, 812], [412, 915]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
    // La bienvenida.
    const p = await ctx.newPage()
    await p.goto('/')
    await expect(entrar(p)).toBeVisible()
    await p.evaluate(() => document.fonts.ready)
    const tope = (await entrar(p).boundingBox())!.y - 6
    const bienvenida = await rectanguloBlanco(browser, await p.screenshot(), tope)
    // El último cuadro del video, llenando la pantalla igual que en la entrada (`object-fit: cover`).
    const v = await ctx.newPage()
    await v.setContent('<style>html,body{margin:0;background:#000}video{position:fixed;inset:0;width:100%;height:100%;object-fit:cover}</style><video id="v" muted playsinline></video>')
    await v.evaluate(async (b64) => {
      const buf = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const el = document.getElementById('v') as HTMLVideoElement
      el.src = URL.createObjectURL(new Blob([buf], { type: 'video/mp4' }))
      await new Promise((res) => el.addEventListener('loadedmetadata', res, { once: true }))
      const visto = new Promise((res) => el.addEventListener('seeked', res, { once: true }))
      el.currentTime = el.duration - 0.01
      await visto
      await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)))
    }, bytes)
    await v.waitForTimeout(300)
    const video = await rectanguloBlanco(browser, await v.screenshot(), tope)
    await ctx.close()
    for (const k of ['x0', 'y0', 'x1', 'y1'] as const) {
      expect(Math.abs(video[k] - bienvenida[k]), `${width}×${height} ${k}: video ${JSON.stringify(video)} bienvenida ${JSON.stringify(bienvenida)}`).toBeLessThanOrEqual(3)
    }
  }
})
