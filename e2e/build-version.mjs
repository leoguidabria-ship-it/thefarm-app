// Compila otra versión de la app para el emulador, para probar cómo llega a un equipo que tiene la anterior (C76, C81).
// `node e2e/build-version.mjs <carpeta> [marca]`: la marca se ve en «Entrá a tu grupo». Con SALIDA_DE_EMERGENCIA=1 es la salida.
import { build } from 'vite'

const [outDir, mark] = process.argv.slice(2)
const ORIGINAL = 'Tocá el enlace que te mandaron'
let marked = false
await build({
  mode: 'emulator',
  logLevel: 'error',
  build: { outDir, emptyOutDir: true },
  plugins: [
    {
      name: 'mark-version',
      enforce: 'pre',
      transform(code, id) {
        if (!mark || !id.replaceAll('\\', '/').endsWith('/src/screens/Home.tsx') || !code.includes(ORIGINAL)) return
        marked = true
        return code.replace(ORIGINAL, `${mark}. ${ORIGINAL}`)
      },
    },
  ],
})
if (mark && !marked) throw new Error('no se encontró dónde poner la marca en Home.tsx')
