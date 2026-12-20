// Última puerta antes de publicar: mira lo que quedó en dist/, no lo que se quiso compilar. Corre dentro de
// `npm run deploy`, que es el comando de publicación de Cloudflare. Nombra lo que falta; nunca muestra valores.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2] ?? 'dist' // otra carpeta, solo para probar este chequeo
const problems = []
const { WORKERS_CI, WORKERS_CI_BRANCH } = process.env

if (WORKERS_CI !== '1') problems.push('solo publica Cloudflare, cuando algo se suma a main. Desde una computadora no se publica')
else if (WORKERS_CI_BRANCH !== 'main') problems.push('solo se publica la rama main')

let files = []
try {
  files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))
} catch { /* no se compiló */ }
const code = files.filter((f) => /\.(js|html)$/.test(f)).map((f) => readFileSync(f, 'utf8')).join('\n')

if (!files.includes(join(dir, 'index.html'))) problems.push(`falta ${dir}/: la app no se compiló`)
else {
  if (!files.includes(join(dir, '_headers'))) problems.push(`${dir}/ no tiene _headers: saldría sin los encabezados`)
  for (const test of ['127.0.0.1', 'demo-lagranja']) {
    if (code.includes(test)) problems.push(`${dir}/ es una compilación de pruebas: nombra «${test}»`)
  }
  for (const name of ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_AUTH_DOMAIN', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_APP_ID']) {
    const value = process.env[name]?.trim()
    if (!value) problems.push(`falta la variable de compilación ${name}`)
    else if (!code.includes(value)) problems.push(`${dir}/ no tiene el valor actual de ${name}: hay que compilar de nuevo`)
  }
}

if (problems.length) {
  console.error(`No se publica:\n${problems.map((p) => `- ${p}`).join('\n')}`)
  process.exit(1)
}
console.log(`${dir}/ se puede publicar`)
