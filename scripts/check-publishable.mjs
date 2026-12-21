// Última puerta antes de publicar: mira lo que quedó en dist/, no lo que se quiso compilar. Corre al final de
// `npm run build:vercel`, que es la compilación de Vercel: en Vercel se publica lo que deja la compilación, así que si
// esto falla la compilación falla y sigue en pie la versión anterior. Nombra lo que falta; nunca muestra valores.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readWorker } from '../pwa/saved.mjs'

const dir = process.argv[2] ?? 'dist' // otra carpeta, solo para probar este chequeo
const problems = []
const { VERCEL, VERCEL_ENV, VERCEL_GIT_COMMIT_REF } = process.env

// Las tres las pone Vercel en cada compilación (docs/publicacion.md, «De dónde sale cada cosa»).
if (VERCEL !== '1') {
  problems.push('falta VERCEL=1: solo publica Vercel, cuando algo se suma a main. Desde una computadora no se publica. En Vercel, falta tildar «Enable access to System Environment Variables»')
}
else {
  if (VERCEL_ENV !== 'production') problems.push('solo se publica la versión de producción (VERCEL_ENV no es production)')
  if (VERCEL_GIT_COMMIT_REF !== 'main') problems.push('solo se publica la rama main (VERCEL_GIT_COMMIT_REF no es main)')
}
if (!existsSync('vercel.json')) problems.push('falta vercel.json: saldría sin los encabezados y los enlaces de grupo darían error')

let files = []
try {
  files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))
} catch { /* no se compiló */ }
const code = files.filter((f) => /\.(js|html)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n')

if (!files.includes(join(dir, 'index.html'))) problems.push(`falta ${dir}/: la app no se compiló`)
else {
  for (const test of ['127.0.0.1', 'demo-lagranja']) {
    if (code.includes(test)) problems.push(`${dir}/ es una compilación de pruebas: nombra «${test}»`)
  }
  for (const name of ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID']) {
    const value = process.env[name]?.trim()
    if (!value) problems.push(`falta la variable de compilación ${name}`)
    else if (!code.includes(value)) problems.push(`${dir}/ no tiene el valor actual de ${name}: hay que compilar de nuevo`)
  }
  problems.push(...installable())
}

/** Lo que hace instalable a la app y lo que se guarda en los equipos (C77): un error acá queda en celulares ajenos. */
function installable() {
  const found = []
  const read = (name) => (files.includes(join(dir, name)) ? readFileSync(join(dir, name)) : null)
  try {
    const manifest = JSON.parse(read('manifest.webmanifest').toString())
    if (!manifest.name || !manifest.icons?.length) found.push('manifest.webmanifest no tiene nombre o íconos')
    for (const { src } of manifest.icons ?? []) if (!read(src.slice(1))) found.push(`falta el ícono ${src} que nombra el manifiesto`)
  } catch {
    found.push('falta manifest.webmanifest o no se puede leer: la app no se podría instalar')
  }
  const worker = readWorker(read('sw.js')?.toString() ?? '')
  if (!worker) return [...found, 'falta sw.js o no se puede leer: los equipos que ya guardaron la app quedarían en la versión vieja']
  const emergency = process.env.SALIDA_DE_EMERGENCIA === '1'
  if (Boolean(worker.emergency) !== emergency) return [...found, emergency ? 'SALIDA_DE_EMERGENCIA es 1 y sw.js no es la salida' : 'sw.js es la salida de emergencia y SALIDA_DE_EMERGENCIA no es 1']
  if (emergency) return found
  for (const [path, hash] of Object.entries(worker.files)) {
    const bytes = read(path === '/' ? 'index.html' : path.slice(1))
    if (!bytes) found.push(`sw.js guarda ${path} y no está en ${dir}/`)
    else if (createHash('sha256').update(bytes).digest('hex') !== hash) found.push(`sw.js espera otro contenido en ${path}: ningún equipo recibiría esta versión`)
  }
  // El video queda afuera a propósito (decisions.md).
  for (const file of files) {
    const path = `/${file.slice(join(dir, '/').length).replaceAll('\\', '/')}`
    if (path.startsWith('/assets/') && !path.endsWith('.mp4') && !worker.files[path]) found.push(`sw.js no guarda ${path}: la app no abriría entera sin señal`)
  }
  if (!worker.files['/']) found.push('sw.js no guarda la página de la app')
  return found
}

if (problems.length) {
  console.error(`No se publica:\n${problems.map((p) => `- ${p}`).join('\n')}`)
  process.exit(1)
}
console.log(`${dir}/ se puede publicar${process.env.SALIDA_DE_EMERGENCIA === '1' ? ' · SALIDA DE EMERGENCIA: borra la app guardada en los equipos' : ''}`)
