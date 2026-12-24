// Spec 009: la foto de cada persona y el nombre en uso. Ana (que administra) y Beto en dos navegadores,
// sobre el mismo grupo y en orden.
//   J01  se carga desde Ajustes, con vista previa, y aparece en otro equipo (C107)
//   J02  la foto o la inicial en las dos listas de «¿Quién sos?» (C106)
//   J03  solo la carga quien puede (C108); renombrar y desactivar no la borran (C112)
//   J04  «Quitar foto» vuelve a la inicial (C107)
//   J05  queda liviana, derecha y sin los datos que traía (C109)
//   J06  un archivo que no sirve (C110)
//   J07  no se llama afuera (C111)
//   J08  un nombre en uso no se puede elegir (C116)
//   J09  la marca dice la verdad (C117)
//   J10  la marca no dice nada de la persona (C118)
//   J11  accesibilidad y espacio (C113)
//   J12  quien administra habilita un equipo más, y se cierra solo (C119)
// Las imágenes se dibujan en e2e/dibujos.ts y los nombres son de ejemplo.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from '@playwright/test'
import { crearGrupo, enBalances } from './crear'
import { carita, fotoGiradaConUbicacion, ruido } from './dibujos'

test.describe.configure({ mode: 'serial' })

const CELULAR = { viewport: { width: 375, height: 812 } }
const EMULADOR = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'}`
const DOCS = `${EMULADOR}/v1/projects/demo-lagranja/databases/(default)/documents`
const AVISO = 'Ya lo está usando otro equipo.'

let ana: Page
let beto: Page
let groupUrl = ''
const abiertos: BrowserContext[] = []

async function equipo(browser: Browser, options: BrowserContextOptions = {}): Promise<Page> {
  const ctx = await browser.newContext({ ...CELULAR, ...options })
  abiertos.push(ctx)
  return ctx.newPage()
}

test.beforeAll(async ({ browser }) => {
  ana = await equipo(browser)
  beto = await equipo(browser)
})
test.afterAll(async () => {
  for (const ctx of abiertos) await ctx.close()
})

const token = (url: string) => url.split('/g/')[1]
const ir = (p: Page, name: 'Balances' | 'Ajustes' | 'Actividad') => p.getByRole('navigation', { name: 'Secciones' }).getByRole('link', { name }).click()
const boton = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const avatar = (donde: ReturnType<Page['getByRole']>) => donde.getByTestId('avatar')
const foto = (donde: ReturnType<Page['getByRole']>) => donde.getByTestId('avatar').locator('img')
/** La fila de una persona en Ajustes. */
const fila = (p: Page, nombre: string) => p.getByRole('region', { name: 'Participantes' }).getByRole('listitem', { name: nombre, exact: true })
const panel = (p: Page, nombre: string) => p.getByRole('dialog', { name: `Foto de ${nombre}` })
const lista = (p: Page) => p.getByRole('main').getByRole('listitem')

async function elegirArchivo(p: Page, buffer: Buffer, name = 'foto.png', mimeType = 'image/png') {
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), boton(p, 'Elegir foto').click()])
  await chooser.setFiles({ name, mimeType, buffer })
}

async function ponerFoto(p: Page, nombre: string, buffer: Buffer) {
  await boton(p, `Foto de ${nombre}`).click()
  await elegirArchivo(p, buffer)
  await boton(p, 'Guardar').click()
  await expect(panel(p, nombre)).toHaveCount(0)
  await expect(foto(fila(p, nombre))).toHaveCount(1)
}

// ---- El servidor, visto por el emulador --------------------------------------------------------

type Valor = { stringValue?: string; booleanValue?: boolean; arrayValue?: { values?: Valor[] } }
type Doc = { name: string; fields: Record<string, Valor> }

async function documentos(url: string, sub: string): Promise<Doc[]> {
  const res = await fetch(`${DOCS}/groups/${token(url)}/${sub}?pageSize=300`, { headers: { authorization: 'Bearer owner' } })
  return ((await res.json()) as { documents?: Doc[] }).documents ?? []
}

const persona = async (url: string, nombre: string) => (await documentos(url, 'participants')).find((d) => d.fields.name.stringValue === nombre)!
const marcas = async (url: string, nombre: string) => ((await persona(url, nombre))?.fields.devices?.arrayValue?.values ?? []).map((v) => v.stringValue)
const codigo = (p: Page) => p.evaluate(() => localStorage.getItem('lagranja/device'))

/** El grupo recién creado ya llegó al servidor: otro equipo que lo abra lo encuentra. */
const enElServidor = (url: string, cuantos: number) => expect.poll(async () => (await documentos(url, 'participants')).length).toBe(cuantos)

async function ponerCampo(url: string, nombre: string, campo: string, valor: string) {
  const { name } = await persona(url, nombre)
  const res = await fetch(`${EMULADOR}/v1/${name}?updateMask.fieldPaths=${campo}`, {
    method: 'PATCH',
    headers: { authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: { [campo]: { stringValue: valor } } }),
  })
  expect(res.ok).toBe(true)
}

// ---- Los flujos --------------------------------------------------------------------------------

test('J01 la foto se carga desde Ajustes, se ve antes de guardar y aparece en otro equipo', async () => {
  groupUrl = await crearGrupo(ana, 'Finde con fotos', ['Ana', 'Beto', 'Caro'])
  await enElServidor(groupUrl, 3)
  await beto.goto(groupUrl)
  await expect(beto.getByRole('heading', { name: '¿Quién sos?' })).toBeVisible()
  await ir(ana, 'Ajustes')
  const dibujo = await carita(ana, '#7ab6e8', '#e8b48c')

  // «Cancelar» no guarda.
  await boton(ana, 'Foto de Ana').click()
  await expect(avatar(panel(ana, 'Ana'))).toHaveText('A')
  await expect(boton(ana, 'Guardar')).toHaveCount(0)
  await expect(boton(ana, 'Quitar foto')).toHaveCount(0)
  await elegirArchivo(ana, dibujo)
  await expect(foto(panel(ana, 'Ana'))).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  // La vista previa es un círculo.
  const redondo = await avatar(panel(ana, 'Ana')).evaluate((e) => ({ radio: parseFloat(getComputedStyle(e).borderRadius), ancho: e.clientWidth, alto: e.clientHeight }))
  expect(redondo.ancho).toBe(redondo.alto)
  expect(redondo.radio).toBeGreaterThanOrEqual(redondo.ancho / 2)
  await boton(ana, 'Cancelar').click()
  await expect(panel(ana, 'Ana')).toHaveCount(0)
  await expect(foto(fila(ana, 'Ana'))).toHaveCount(0)
  expect((await persona(groupUrl, 'Ana')).fields.avatar).toBeUndefined()

  await boton(ana, 'Foto de Ana').click()
  await elegirArchivo(ana, dibujo)
  const previa = await foto(panel(ana, 'Ana')).getAttribute('src')
  await boton(ana, 'Guardar').click()
  await expect(panel(ana, 'Ana')).toHaveCount(0)
  await expect(foto(fila(ana, 'Ana'))).toHaveAttribute('src', previa!)
  // Llega sola al otro equipo, sin recargar.
  await expect(foto(boton(beto, 'Ana'))).toHaveAttribute('src', previa!)
})

test('J02 en las dos listas de «¿Quién sos?» está la foto o la inicial, y el botón se llama como la persona', async () => {
  const revisar = async (p: Page, donde: Page | ReturnType<Page['getByRole']>) => {
    const de = (name: string) => donde.getByRole('button', { name, exact: true })
    await expect(foto(de('Ana'))).toHaveCount(1)
    await expect(foto(de('Beto'))).toHaveCount(0)
    await expect(avatar(de('Beto'))).toHaveText('B')
    await expect(avatar(de('Caro'))).toHaveText('C')
    for (const nombre of ['Ana', 'Beto', 'Caro']) await expect(de(nombre)).toHaveAccessibleName(nombre)
    // El círculo va a la izquierda del nombre.
    const circulo = (await avatar(de('Ana')).boundingBox())!
    const texto = (await de('Ana').getByText('Ana', { exact: true }).boundingBox())!
    expect(circulo.x + circulo.width).toBeLessThanOrEqual(texto.x)
  }
  await revisar(beto, beto.getByRole('main'))
  // El mismo color de la inicial en los dos equipos.
  const color = (p: Page, donde: ReturnType<Page['getByRole']>) => avatar(donde).evaluate((e) => getComputedStyle(e).backgroundColor)
  const enBeto = await color(beto, boton(beto, 'Caro'))
  expect(await color(ana, fila(ana, 'Caro'))).toBe(enBeto)

  await boton(ana, 'Cambiar quién sos').click()
  const cambiar = ana.getByRole('dialog', { name: '¿Quién sos?' })
  await revisar(ana, cambiar)
  expect(await color(ana, cambiar.getByRole('button', { name: 'Caro', exact: true }))).toBe(enBeto)
  await ana.keyboard.press('Escape')
  await expect(cambiar).toHaveCount(0)
})

test('J03 quien no administra ve las fotos y no puede cambiarlas; renombrar y desactivar no la borran', async () => {
  await boton(beto, 'Beto').click()
  await enBalances(beto)
  await ir(beto, 'Ajustes')
  await expect(foto(fila(beto, 'Ana'))).toHaveCount(1)
  await expect(avatar(fila(beto, 'Caro'))).toHaveText('C')
  await expect(beto.getByRole('button', { name: /^Foto de/ })).toHaveCount(0)
  await avatar(fila(beto, 'Ana')).click()
  await expect(beto.getByRole('dialog')).toHaveCount(0)

  await ponerFoto(ana, 'Caro', await carita(ana, '#f2c14e', '#b97a56'))
  const antes = await foto(fila(ana, 'Caro')).getAttribute('src')
  await boton(ana, 'Renombrar a Caro').click()
  await ana.getByLabel('Nuevo nombre de Caro').fill('Carola')
  await ana.getByRole('region', { name: 'Participantes' }).getByRole('button', { name: 'Guardar nombre' }).click()
  await expect(foto(fila(beto, 'Carola'))).toHaveAttribute('src', antes!)
  await boton(ana, 'Desactivar a Carola').click()
  await expect(fila(beto, 'Carola')).toContainText('desactivado')
  await expect(foto(fila(beto, 'Carola'))).toHaveAttribute('src', antes!)
  await boton(ana, 'Reactivar a Carola').click()
  await boton(ana, 'Renombrar a Carola').click()
  await ana.getByLabel('Nuevo nombre de Carola').fill('Caro')
  await ana.getByRole('region', { name: 'Participantes' }).getByRole('button', { name: 'Guardar nombre' }).click()
  await expect(foto(fila(beto, 'Caro'))).toHaveAttribute('src', antes!)
})

test('J04 «Quitar foto» vuelve a la inicial, en los dos equipos', async () => {
  await boton(ana, 'Foto de Caro').click()
  await boton(ana, 'Quitar foto').click()
  await expect(panel(ana, 'Caro')).toHaveCount(0)
  for (const p of [ana, beto]) {
    await expect(foto(fila(p, 'Caro'))).toHaveCount(0)
    await expect(avatar(fila(p, 'Caro'))).toHaveText('C')
  }
})

/** Lo que quedó guardado: cuánto mide, sus bytes y el color de cuatro puntos. */
async function guardada(p: Page, nombre: string) {
  await expect.poll(async () => (await persona(groupUrl, nombre)).fields.avatar?.stringValue).toBeTruthy()
  const dato = (await persona(groupUrl, nombre)).fields.avatar.stringValue!
  const imagen = await p.evaluate(async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const c = canvas.getContext('2d')!
    c.drawImage(img, 0, 0)
    const punto = (x: number, y: number) => [...c.getImageData(x, y, 1, 1).data].slice(0, 3)
    return { ancho: img.naturalWidth, alto: img.naturalHeight, puntos: [punto(20, 8), punto(170, 80), punto(20, 112), punto(170, 184)] }
  }, dato)
  return { dato, bytes: Buffer.from(dato.split(',')[1], 'base64'), ...imagen }
}

test('J05 una foto grande, girada y con ubicación queda de 192 × 192, derecha, liviana y sin esos datos', async () => {
  const original = await fotoGiradaConUbicacion(ana)
  expect(original.includes('Exif')).toBe(true)
  await boton(ana, 'Foto de Caro').click()
  await elegirArchivo(ana, original, 'vacaciones.jpg', 'image/jpeg')
  await boton(ana, 'Guardar').click()
  const g = await guardada(ana, 'Caro')

  expect(g.dato).toMatch(/^data:image\/jpeg;base64,/)
  expect([g.ancho, g.alto]).toEqual([192, 192])
  expect(g.dato.length).toBeLessThan(20_000)
  expect(g.bytes.includes('Exif')).toBe(false)
  expect(g.bytes.includes(Buffer.from([0xff, 0xe1]))).toBe(false)
  // Derecha y recortada desde el centro: rojo arriba, azul abajo, y nada del verde de los bordes.
  const dominante = (rgb: number[]) => ['rojo', 'verde', 'azul'][rgb.indexOf(Math.max(...rgb))]
  expect(g.puntos.map(dominante)).toEqual(['rojo', 'rojo', 'azul', 'azul'])

  // Lo que peor se comprime también entra.
  await ponerCampo(groupUrl, 'Caro', 'avatar', '')
  await expect(foto(fila(ana, 'Caro'))).toHaveCount(0)
  await ponerFoto(ana, 'Caro', await ruido(ana, 1200))
  const dificil = await guardada(ana, 'Caro')
  expect(dificil.dato.length).toBeLessThan(20_000)
  expect([dificil.ancho, dificil.alto]).toEqual([192, 192])
})

test('J06 un archivo que no es una imagen avisa y no guarda', async () => {
  const antes = (await persona(groupUrl, 'Ana')).fields.avatar.stringValue
  const errores: string[] = []
  ana.on('pageerror', (e) => errores.push(e.message))
  await boton(ana, 'Foto de Ana').click()
  for (const [name, mimeType] of [['lista.txt', 'text/plain'], ['rota.jpg', 'image/jpeg']]) {
    await elegirArchivo(ana, Buffer.from('esto no es una imagen'), name, mimeType)
    await expect(panel(ana, 'Ana').getByRole('alert')).toHaveText('No se pudo abrir ese archivo como imagen. Elegí una foto.')
    await expect(boton(ana, 'Guardar')).toHaveCount(0)
  }
  await boton(ana, 'Cancelar').click()
  await expect(foto(fila(ana, 'Ana'))).toHaveAttribute('src', antes!)
  expect((await persona(groupUrl, 'Ana')).fields.avatar.stringValue).toBe(antes)
  expect(errores).toEqual([])
})

test('J07 con una dirección de internet en la foto se ve la inicial y no se pide nada afuera', async ({ browser }) => {
  await ponerCampo(groupUrl, 'Beto', 'avatar', 'https://fotos.example.invalid/beto.jpg')
  const otro = await equipo(browser)
  const pedidos: string[] = []
  otro.context().on('request', (r) => pedidos.push(r.url()))
  await otro.goto(groupUrl)
  await expect(avatar(boton(otro, 'Beto'))).toHaveText('B')
  await expect(foto(boton(otro, 'Ana'))).toHaveCount(1)
  await expect(avatar(fila(ana, 'Beto'))).toHaveText('B')
  await boton(ana, 'Foto de Beto').click()
  await expect(avatar(panel(ana, 'Beto'))).toHaveText('B')
  await expect(boton(ana, 'Quitar foto')).toHaveCount(0)
  await boton(ana, 'Cancelar').click()
  await otro.waitForTimeout(500)
  expect(pedidos.filter((u) => u.includes('example.invalid'))).toEqual([])
  expect(pedidos.length).toBeGreaterThan(0)
  await ponerCampo(groupUrl, 'Beto', 'avatar', '')
})

let url2 = ''
let uno: Page
let dos: Page

const habilitados = (p: Page) => p.getByRole('dialog', { name: 'Habilitar otro equipo' })
/** Lo que hace quien administra: deja entrar un equipo más con ese nombre. */
async function habilitar(p: Page, url: string, nombre: string) {
  await ir(p, 'Ajustes')
  await boton(p, 'Habilitar otro equipo').click()
  await boton(p, `Habilitar otro equipo para ${nombre}`).click()
  await expect(habilitados(p).getByRole('listitem', { name: nombre, exact: true })).toContainText('Puede entrar un equipo más')
  await expect.poll(async () => (await persona(url, nombre)).fields.letIn?.booleanValue).toBe(true)
}
const yo = (p: Page, url: string) => p.evaluate((t) => localStorage.getItem(`lagranja/me/${t}`), token(url))

test('J08 un nombre en uso no se puede elegir, ni al entrar ni desde Ajustes, tampoco quien administra; uno libre entra', async ({ browser }) => {
  // Quien crea queda marcado: es «el primer equipo que elige a Ana».
  uno = await equipo(browser)
  url2 = await crearGrupo(uno, 'Finde de la marca', ['Ana', 'Beto', 'Caro'])
  await expect.poll(async () => (await marcas(url2, 'Ana')).length).toBe(1)
  await enElServidor(url2, 3)

  dos = await equipo(browser)
  await dos.goto(url2)
  await expect(boton(dos, 'Ana')).toContainText('en uso')
  await expect(boton(dos, 'Ana')).toHaveAccessibleDescription('en uso')
  await expect(boton(dos, 'Beto')).not.toContainText('en uso')

  await boton(dos, 'Ana').click()
  const aviso = dos.getByRole('alertdialog')
  await expect(aviso).toContainText(AVISO)
  await expect(aviso).toContainText('desde el equipo que ya usás')
  await expect(aviso.getByRole('button')).toHaveText(['Elegir otro nombre'])
  await boton(dos, 'Elegir otro nombre').click()
  await expect(aviso).toHaveCount(0)
  expect(await yo(dos, url2)).toBeNull()

  // Un nombre libre entra sin preguntar.
  await boton(dos, 'Beto').click()
  await enBalances(dos)
  await expect.poll(() => marcas(url2, 'Beto')).toEqual([await codigo(dos)])

  // Desde Ajustes tampoco: ni Beto a Ana, ni Ana, que administra, a Beto.
  for (const [p, ajeno, propio, dice] of [[dos, 'Ana', 'Beto', 'desde el equipo que ya usás'], [uno, 'Beto', 'Ana', 'Para que entre un equipo más']] as const) {
    const antes = await yo(p, url2)
    await ir(p, 'Ajustes')
    await boton(p, 'Cambiar quién sos').click()
    const lista = p.getByRole('dialog', { name: '¿Quién sos?' })
    await expect(lista.getByRole('button', { name: ajeno, exact: true })).toContainText('en uso')
    await expect(lista.getByRole('button', { name: propio, exact: true })).not.toContainText('en uso')
    await lista.getByRole('button', { name: ajeno, exact: true }).click()
    await expect(p.getByRole('alertdialog')).toContainText(AVISO)
    await expect(p.getByRole('alertdialog')).toContainText(dice)
    await expect(p.getByRole('alertdialog').getByRole('button')).toHaveText(['Elegir otro nombre'])
    await boton(p, 'Elegir otro nombre').click()
    await p.keyboard.press('Escape')
    await expect(p.getByRole('dialog')).toHaveCount(0)
    expect(await yo(p, url2)).toBe(antes)
  }
  // A quien no es Ana se le dice a quién pedirle.
  const tres = await equipo(browser)
  await tres.goto(url2)
  await boton(tres, 'Beto').click()
  await expect(tres.getByRole('alertdialog')).toContainText('Si sos vos, pedile a Ana que te habilite.')
  expect(await marcas(url2, 'Ana')).toEqual([await codigo(uno)])
  expect(await marcas(url2, 'Beto')).toEqual([await codigo(dos)])
})

test('J09 la marca sigue a la persona: se suelta, se marca sola, y sin señal elegir anda igual', async ({ browser }) => {
  const cambiar = async (p: Page, nombre: string) => {
    await ir(p, 'Ajustes')
    await boton(p, 'Cambiar quién sos').click()
    await p.getByRole('dialog', { name: '¿Quién sos?' }).getByRole('button', { name: nombre, exact: true }).click()
    await expect(p.getByRole('dialog')).toHaveCount(0)
    await expect(p.getByRole('alertdialog')).toHaveCount(0)
  }
  // Volver a elegir el propio nombre siempre se puede.
  await cambiar(dos, 'Beto')
  // Al cambiar, este equipo suelta el anterior, que queda libre para otro.
  const mira = await equipo(browser)
  await mira.goto(url2)
  await expect(boton(mira, 'Beto')).toContainText('en uso')
  await cambiar(dos, 'Caro')
  await expect.poll(() => marcas(url2, 'Caro')).toEqual([await codigo(dos)])
  await expect.poll(() => marcas(url2, 'Beto')).toEqual([])
  await expect(boton(mira, 'Beto')).not.toContainText('en uso')
  await expect(boton(mira, 'Caro')).toContainText('en uso')

  // Un equipo que ya había elegido antes de esta versión sigue adentro y queda marcado al abrir, aunque el nombre esté en uso.
  const viejo = await equipo(browser)
  await viejo.goto('/')
  const ana = (await persona(url2, 'Ana')).name.split('/').pop()!
  await viejo.evaluate(([t, id]) => localStorage.setItem(`lagranja/me/${t}`, id), [token(url2), ana])
  await viejo.goto(url2)
  await enBalances(viejo)
  await expect.poll(async () => (await marcas(url2, 'Ana')).sort()).toEqual([await codigo(uno), await codigo(viejo)].sort())

  // Volver a elegirse cuando el equipo no lo recuerda: su marca lo deja entrar.
  await viejo.evaluate((t) => localStorage.removeItem(`lagranja/me/${t}`), token(url2))
  await viejo.reload()
  await expect(boton(viejo, 'Ana')).not.toContainText('en uso')
  await boton(viejo, 'Ana').click()
  await enBalances(viejo)

  // Sin señal se elige igual un nombre libre, y la marca sube al volver.
  await mira.context().setOffline(true)
  await boton(mira, 'Beto').click()
  await enBalances(mira)
  await mira.context().setOffline(false)
  await expect.poll(async () => marcas(url2, 'Beto')).toEqual([await codigo(mira)])
})

test('J12 quien administra habilita un equipo más: entra uno solo y el nombre se vuelve a cerrar', async ({ browser }) => {
  const admin = await equipo(browser)
  const url = await crearGrupo(admin, 'Finde con cambio', ['Ana', 'Beto', 'Caro'])
  await enElServidor(url, 3)
  const viejo = await equipo(browser)
  await viejo.goto(url)
  await boton(viejo, 'Beto').click()
  await enBalances(viejo)
  await expect.poll(async () => (await marcas(url, 'Beto')).length).toBe(1)

  // Solo lo ve quien administra, y solo en los nombres en uso.
  await ir(admin, 'Ajustes')
  await boton(admin, 'Habilitar otro equipo').click()
  await expect(habilitados(admin).getByRole('listitem')).toHaveCount(2)
  await expect(boton(admin, 'Habilitar otro equipo para Beto')).toBeVisible()
  await expect(boton(admin, 'Habilitar otro equipo para Ana')).toBeVisible()
  await admin.keyboard.press('Escape')
  await expect(habilitados(admin)).toHaveCount(0)
  await ir(viejo, 'Ajustes')
  await expect(fila(viejo, 'Beto')).toBeVisible()
  await expect(viejo.getByRole('button', { name: /Habilitar otro equipo/ })).toHaveCount(0)

  // «Cancelar» lo vuelve a cerrar.
  const nuevo = await equipo(browser)
  const otro = await equipo(browser)
  for (const p of [nuevo, otro]) await p.goto(url)
  await habilitar(admin, url, 'Beto')
  await expect(boton(nuevo, 'Beto')).toHaveAccessibleDescription('habilitado')
  await boton(admin, 'Cancelar otro equipo para Beto').click()
  await expect(boton(nuevo, 'Beto')).toHaveAccessibleDescription('en uso')
  await admin.keyboard.press('Escape')
  await expect(habilitados(admin)).toHaveCount(0)

  // Los dos esperan; al habilitar les aparece «Entrar». Entra uno y al otro se le cierra.
  for (const p of [nuevo, otro]) {
    await boton(p, 'Beto').click()
    await expect(p.getByRole('alertdialog')).toContainText(AVISO)
  }
  await habilitar(admin, url, 'Beto')
  await expect(boton(otro, 'Entrar')).toBeVisible()
  await boton(nuevo, 'Entrar').click()
  await enBalances(nuevo)
  await expect.poll(async () => (await marcas(url, 'Beto')).sort()).toEqual([await codigo(viejo), await codigo(nuevo)].sort())
  await expect.poll(async () => (await persona(url, 'Beto')).fields.letIn?.booleanValue).toBe(false)
  await expect(otro.getByRole('alertdialog')).toContainText(AVISO)
  await expect(boton(otro, 'Entrar')).toHaveCount(0)
  await expect(boton(admin, 'Habilitar otro equipo para Beto')).toBeVisible()

  // El de antes sigue adentro, y nada quedó anotado en Actividad.
  await viejo.reload()
  await expect(viejo.getByRole('heading', { name: '¿Quién sos?' })).toHaveCount(0)
  expect(await documentos(url, 'activity_log')).toEqual([])
})

test('J10 la marca es solo un código al azar y no suma líneas de Actividad', async ({ browser }) => {
  const p = await equipo(browser)
  const url = await crearGrupo(p, 'Finde sin rastro', ['Ana', 'Beto'])
  await enElServidor(url, 2)
  const otro = await equipo(browser)
  await otro.goto(url)
  await boton(otro, 'Beto').click()
  await enBalances(otro)
  await expect.poll(async () => (await marcas(url, 'Beto')).length).toBe(1)
  await expect.poll(async () => (await marcas(url, 'Ana')).length).toBe(1)
  const docs = await documentos(url, 'participants')
  for (const d of docs) {
    expect(Object.keys(d.fields).sort()).toEqual(['active', 'defaultWeight', 'devices', 'id', 'name'])
    for (const marca of d.fields.devices.arrayValue!.values!) expect(marca.stringValue).toMatch(/^[0-9a-f]{24}$/)
  }
  // Ni la marca ni la foto quedan anotadas.
  await ir(p, 'Ajustes')
  await ponerFoto(p, 'Ana', await carita(p, '#7ab6e8', '#e8b48c'))
  await expect.poll(async () => (await persona(url, 'Ana')).fields.avatar?.stringValue).toBeTruthy()
  expect(await documentos(url, 'activity_log')).toEqual([])
})

const OCHO = ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede', 'Gabi', 'Hugo']

test('J11 sin problemas serios de accesibilidad, y con 8 personas la lista entra en 375 × 812', async ({ browser }) => {
  test.setTimeout(120_000)
  const quienAdministra = await equipo(browser)
  const url = await crearGrupo(quienAdministra, 'Finde de ocho', OCHO)
  await enElServidor(url, 8)
  await ir(quienAdministra, 'Ajustes')
  await ponerFoto(quienAdministra, 'Ana', await carita(quienAdministra, '#7ab6e8', '#e8b48c'))
  const nuevo = await equipo(browser)

  const entra = async (items: ReturnType<Page['locator']>) => {
    await expect(items).toHaveCount(8)
    for (const item of await items.all()) await expect(item).toBeInViewport({ ratio: 1 })
  }
  await nuevo.goto(url)
  await entra(lista(nuevo))
  expect(await nuevo.evaluate(() => window.scrollY)).toBe(0)
  await boton(quienAdministra, 'Cambiar quién sos').click()
  await quienAdministra.waitForTimeout(600)
  await entra(quienAdministra.getByRole('dialog', { name: '¿Quién sos?' }).getByRole('listitem'))
  await quienAdministra.keyboard.press('Escape')

  const problemas: string[] = []
  const revisar = async (p: Page, nombre: string) => {
    await p.waitForTimeout(500)
    await p.evaluate(() => document.fonts.ready)
    const r = await new AxeBuilder({ page: p }).analyze()
    problemas.push(...r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${nombre}: ${v.id} → ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`))
  }
  const dibujo = await carita(quienAdministra, '#d96c75', '#8d5a3b')
  for (const [width, height] of [[375, 812], [1280, 800]] as const) {
    for (const colorScheme of ['light', 'dark'] as const) {
      const caso = `${width} ${colorScheme}`
      for (const p of [quienAdministra, nuevo]) {
        await p.setViewportSize({ width, height })
        await p.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      }
      await nuevo.goto(url)
      await expect(boton(nuevo, 'Ana')).toContainText('en uso')
      await revisar(nuevo, `Quién sos ${caso}`)
      await boton(nuevo, 'Ana').click()
      await expect(nuevo.getByRole('alertdialog')).toBeVisible()
      await revisar(nuevo, `Nombre en uso ${caso}`)

      await quienAdministra.goto(`${url}/ajustes`)
      await expect(foto(fila(quienAdministra, 'Ana'))).toHaveCount(1)
      await revisar(quienAdministra, `Ajustes ${caso}`)
      await boton(quienAdministra, 'Habilitar otro equipo').click()
      await expect(habilitados(quienAdministra)).toBeVisible()
      await revisar(quienAdministra, `Habilitar otro equipo ${caso}`)
      await quienAdministra.keyboard.press('Escape')
      await expect(habilitados(quienAdministra)).toHaveCount(0)
      await boton(quienAdministra, 'Cambiar quién sos').click()
      await revisar(quienAdministra, `Cambiar quién sos ${caso}`)
      await quienAdministra.keyboard.press('Escape')
      await boton(quienAdministra, 'Foto de Beto').click()
      await elegirArchivo(quienAdministra, dibujo)
      await expect(foto(panel(quienAdministra, 'Beto'))).toHaveCount(1)
      await revisar(quienAdministra, `Panel de la foto ${caso}`)
      await boton(quienAdministra, 'Cancelar').click()
    }
  }
  expect(problemas).toEqual([])
})
