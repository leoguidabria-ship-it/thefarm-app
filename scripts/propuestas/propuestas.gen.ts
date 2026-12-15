// Genera la página de comparación de la fase A (spec 003, punto 5): las mismas tres pantallas, con
// los mismos datos (e2e/seed.ts), en 375 × 812 y 1280 × 800, en claro y oscuro, para cada dirección.
// 3 pantallas × 2 tamaños × 2 esquemas × 3 direcciones = 36 capturas. Se corre: `npm run propuestas`.
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { seedGroup } from '../../e2e/seed'

type Estilo = 'a' | 'b' | 'c'

interface Direccion {
  estilo: Estilo
  nombre: string
  idea: string
  letra: string
  forma: string
  paleta: { nombre: string; claro: string; oscuro: string }[]
}

// Los valores de la paleta repiten los de src/index.css para mostrarlos en la página.
const DIRECCIONES: Direccion[] = [
  {
    estilo: 'a',
    nombre: 'Talonario',
    idea: 'La cuenta clara. Un talonario de papel cuadriculado con copia carbónica: tinta azul marino, el azul del carbónico para lo que se toca y el rojo del sello para lo que se debe. Denso, ordenado, casi sin redondeo; los montos en letra de máquina, alineados como en una planilla.',
    letra: 'IBM Plex Sans para todo el texto e IBM Plex Mono para los montos. Las dos con ñ, acentos y números de ancho fijo.',
    forma: 'Radios de 3 a 4 px, bordes finos, sin sombras, fondo cuadriculado y el borde de la barra lateral punteado como un talonario.',
    paleta: [
      { nombre: 'Papel', claro: '#edf1f7', oscuro: '#0e1524' },
      { nombre: 'Tinta', claro: '#121d33', oscuro: '#e4eaf4' },
      { nombre: 'Carbónico', claro: '#2242c4', oscuro: '#8aa0ff' },
      { nombre: 'Sello', claro: '#b8232b', oscuro: '#ff8585' },
      { nombre: 'Aviso', claro: '#fff1c7', oscuro: '#392c0a' },
    ],
  },
  {
    estilo: 'b',
    nombre: 'Chacra',
    idea: 'La chacra. Verde de pino y amarillo de girasol sobre un fondo de pasto seco. Todo redondo y con aire, tarjetas sin borde que flotan con una sombra suave; lo importante («Quién paga ahora», la pestaña activa) se marca con el amarillo, como un sol.',
    letra: 'Bricolage Grotesque para títulos y montos, con carácter de cartel pintado a mano; Figtree para el texto. Las dos con ñ, acentos y números de ancho fijo.',
    forma: 'Radios de 14 a 22 px, botones en píldora, sin bordes en las tarjetas, sombras suaves y una barra lateral verde llena.',
    paleta: [
      { nombre: 'Pasto', claro: '#edf1e4', oscuro: '#111912' },
      { nombre: 'Pino', claro: '#2c5935', oscuro: '#9ccf87' },
      { nombre: 'Girasol', claro: '#f5d453', oscuro: '#e8c744' },
      { nombre: 'Tierra', claro: '#1c2719', oscuro: '#e7eddf' },
      { nombre: 'Ají', claro: '#ac2a1f', oscuro: '#ff8a7e' },
    ],
  },
  {
    estilo: 'c',
    nombre: 'Fogón',
    idea: 'El finde en grupo, de noche alrededor del fuego. Índigo de cielo nocturno y naranja de brasa. Bordes gruesos de tinta y sombras duras corridas, como un afiche de recital: se nota que es de un grupo de amigos, no de un banco. En oscuro, la sombra de cada tarjeta pasa a ser la brasa.',
    letra: 'Archivo para todo, ancha (125 %) en los títulos y normal en el texto. Con ñ, acentos y números de ancho fijo.',
    forma: 'Bordes de 2 px, sombras duras de 4 px sin difuminar, botones en píldora y una barra lateral índigo.',
    paleta: [
      { nombre: 'Noche', claro: '#1b1540', oscuro: '#131027' },
      { nombre: 'Brasa', claro: '#c23c0c', oscuro: '#ff7a45' },
      { nombre: 'Humo', claro: '#f0eef8', oscuro: '#1d1840' },
      { nombre: 'Rescoldo', claro: '#ffe1cf', oscuro: '#3b1f12' },
      { nombre: 'Monte', claro: '#136150', oscuro: '#63d6ab' },
    ],
  },
]

const PANTALLAS = [
  { id: 'compras', nombre: 'Compras' },
  { id: 'ticket', nombre: 'Ticket abierto (4 ítems)' },
  { id: 'balances', nombre: 'Balances con deudas y «Sin asignar»' },
] as const
const TAMANOS = [
  { id: '375', width: 375, height: 812, nombre: 'Celular 375 × 812' },
  { id: '1280', width: 1280, height: 800, nombre: 'Computadora 1280 × 800' },
] as const
const ESQUEMAS = [
  { id: 'claro', scheme: 'light' },
  { id: 'oscuro', scheme: 'dark' },
] as const

function hoy(): string {
  const d = new Date()
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

const archivo = (e: Estilo, pantalla: string, tamano: string, esquema: string) => `${e}-${pantalla}-${tamano}-${esquema}.png`

test('propuestas: 36 capturas y la página de comparación', async ({ browser }) => {
  const fecha = hoy()
  const dir = path.resolve('docs/design', `${fecha}-propuestas`)
  mkdirSync(dir, { recursive: true })

  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  const url = await seedGroup(page)
  let n = 0

  for (const d of DIRECCIONES) {
    for (const t of TAMANOS) {
      await page.setViewportSize({ width: t.width, height: t.height })
      for (const s of ESQUEMAS) {
        await page.emulateMedia({ colorScheme: s.scheme, reducedMotion: 'reduce' })
        const q = `?estilo=${d.estilo}`
        const foto = async (pantalla: string) => {
          await page.evaluate(() => document.fonts.ready)
          await page.waitForTimeout(400)
          await page.screenshot({ path: path.join(dir, archivo(d.estilo, pantalla, t.id, s.id)) })
          n++
        }

        await page.goto(`${url}/compras${q}`)
        await expect(page.getByRole('button', { name: /Coto del 30/ })).toBeVisible()
        await foto('compras')

        await page.getByRole('button', { name: /Coto del 30/ }).click()
        await expect(page.getByTestId('ticket-total')).toBeVisible()
        await foto('ticket')

        await page.goto(`${url}${q}`)
        await expect(page.getByTestId('who-pays')).toBeVisible()
        await foto('balances')
      }
    }
  }
  await ctx.close()
  expect(n).toBe(36)
  writeFileSync(path.join(dir, 'index.html'), pagina(fecha))
})

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function pagina(fecha: string): string {
  const secciones = DIRECCIONES.map((d) => {
    const muestras = d.paleta
      .map(
        (c) => `<li><span class="sw" style="background:${c.claro}"></span><span class="sw" style="background:${c.oscuro}"></span><b>${esc(c.nombre)}</b> <code>${c.claro}</code> · <code>${c.oscuro}</code></li>`,
      )
      .join('')
    const filas = PANTALLAS.map((p) => {
      const celdas = TAMANOS.flatMap((t) =>
        ESQUEMAS.map((s) => {
          const f = archivo(d.estilo, p.id, t.id, s.id)
          return `<figure class="t${t.id}"><a href="${f}"><img src="${f}" alt="${esc(`${d.nombre}: ${p.nombre}, ${t.nombre}, ${s.id}`)}" loading="lazy"></a><figcaption>${t.id === '375' ? 'Celular' : 'Computadora'} · ${s.id}</figcaption></figure>`
        }),
      ).join('')
      return `<h3>${esc(p.nombre)}</h3><div class="fila">${celdas}</div>`
    }).join('')
    return `<section id="${d.estilo}">
  <header><p class="letra">Dirección ${d.estilo.toUpperCase()} · <code>?estilo=${d.estilo}</code></p><h2>${esc(d.nombre)}</h2></header>
  <div class="texto">
    <p>${esc(d.idea)}</p>
    <p><b>Letra.</b> ${esc(d.letra)}</p>
    <p><b>Forma.</b> ${esc(d.forma)}</p>
    <p><b>Paleta</b> (claro · oscuro):</p>
    <ul class="paleta">${muestras}</ul>
  </div>
  ${filas}
</section>`
  }).join('\n')

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>thefarm · tres propuestas de estilo · ${fecha}</title>
<style>
  body { margin: 0; font: 16px/1.5 system-ui, sans-serif; color: #1a1a1a; background: #f4f4f4; }
  main { max-width: 1500px; margin: 0 auto; padding: 32px 24px 80px; }
  h1 { margin: 0 0 4px; font-size: 28px; }
  nav a { margin-right: 16px; }
  section { margin-top: 48px; padding: 28px; background: #fff; border: 1px solid #ddd; border-radius: 8px; }
  section h2 { margin: 0; font-size: 26px; }
  .letra { margin: 0; color: #555; font-size: 14px; }
  .texto { max-width: 72ch; }
  .paleta { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
  .sw { display: inline-block; width: 22px; height: 22px; border: 1px solid #0003; border-radius: 4px; vertical-align: middle; margin-right: 4px; }
  h3 { margin: 32px 0 8px; font-size: 18px; }
  .fila { display: flex; gap: 12px; align-items: flex-start; overflow-x: auto; padding-bottom: 8px; }
  figure { margin: 0; flex: none; }
  figure.t375 img { width: 220px; }
  figure.t1280 img { width: 420px; }
  img { display: block; border: 1px solid #ccc; border-radius: 4px; }
  figcaption { font-size: 13px; color: #555; margin-top: 4px; }
</style>
</head>
<body>
<main>
  <h1>thefarm · tres propuestas de estilo</h1>
  <p>Spec 003, fase A · generado el ${fecha} con <code>npm run propuestas</code>. Las mismas pantallas y los mismos datos en las tres: Ana, Beto y Caro, dos tickets, un gasto y una cena. Tocá una captura para verla en tamaño real.</p>
  <nav>${DIRECCIONES.map((d) => `<a href="#${d.estilo}">${d.estilo.toUpperCase()} · ${esc(d.nombre)}</a>`).join('')}</nav>
${secciones}
</main>
</body>
</html>
`
}
