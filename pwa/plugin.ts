// La app instalable (spec 006, parte B): arma en la compilación el manifiesto, los colores de la barra y `sw.js`.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { isIOS } from '../src/lib/install.ts'
import { backgrounds } from './theme.mjs'

const root = path.resolve(import.meta.dirname, '..')
const sha256 = (content: string | Uint8Array) => createHash('sha256').update(content).digest('hex')

/** Lo que no se guarda: el video (la entrada sigue sin él) y los íconos que copia el sistema al instalar. */
const NOT_SAVED = /\.(mp4|png)$/

/**
 * La etiqueta del manifiesto la agrega la página, antes de que cargue la app, en todos lados menos en iPhone y iPad: así
 * el ícono de iPhone guarda la dirección en la que se está (`/g/<token>/instalar?soy=…`) y no `start_url` (spec 008,
 * punto 4). No va escrita en el HTML para sacarla después: Chrome, por ejemplo, se queda con el manifiesto que ya leyó.
 * La regla de qué es un iPhone es la de la app: se copia su función.
 */
const DECLARE_MANIFEST = `if (!(${isIOS})(navigator.userAgent, navigator.maxTouchPoints)) document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: '/manifest.webmanifest' }))`

function manifest() {
  const { light } = backgrounds()
  return {
    id: '/',
    name: 'La Granja',
    short_name: 'La Granja',
    description: 'Las cuentas del finde: compras, menús y quién le paga a quién.',
    lang: 'es-AR',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: light,
    background_color: light,
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}

export function installable(): Plugin {
  // La salida de emergencia es otra compilación del mismo código: docs/publicacion.md.
  const emergency = process.env.SALIDA_DE_EMERGENCIA === '1'
  let building = false
  return {
    name: 'installable',
    enforce: 'post',
    config(_, { command }) {
      building = command === 'build'
      return { define: { __SAVE_APP__: JSON.stringify(building && !emergency) } }
    },
    transformIndexHtml() {
      const { light, dark } = backgrounds()
      return [
        { tag: 'meta', attrs: { name: 'theme-color', media: '(prefers-color-scheme: light)', content: light }, injectTo: 'head' },
        { tag: 'meta', attrs: { name: 'theme-color', media: '(prefers-color-scheme: dark)', content: dark }, injectTo: 'head' },
        ...(building ? [{ tag: 'script', children: DECLARE_MANIFEST, injectTo: 'head' as const }] : []),
      ]
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const manifestText = JSON.stringify(manifest(), null, 2)
        this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifestText })
        if (emergency) {
          this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync(path.join(root, 'pwa/salida.js'), 'utf8') })
          return
        }
        const files: [string, string][] = [['/manifest.webmanifest', sha256(manifestText)]]
        for (const [name, file] of Object.entries(bundle)) {
          // La página se guarda como «/»: contesta por todas las direcciones de la app.
          files.push([name === 'index.html' ? '/' : `/${name}`, sha256(file.type === 'chunk' ? file.code : file.source)])
        }
        for (const name of readdirSync(path.join(root, 'public'))) files.push([`/${name}`, sha256(readFileSync(path.join(root, 'public', name)))])
        const saved = Object.fromEntries(files.filter(([name]) => !NOT_SAVED.test(name)).sort(([a], [b]) => (a < b ? -1 : 1)))
        if (!saved['/']) this.error('no se encontró index.html para guardar la app')
        const source = readFileSync(path.join(root, 'pwa/sw.js'), 'utf8')
        const version = sha256(JSON.stringify(saved) + source).slice(0, 12)
        this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const VERSION = ${JSON.stringify(version)}\nconst ARCHIVOS = ${JSON.stringify(saved)}\n${source}` })
      },
    },
  }
}
