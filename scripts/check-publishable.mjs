// Última puerta antes de publicar: mira lo que quedó en dist/, no lo que se quiso compilar. Corre al final de
// `npm run build:vercel`, que es la compilación de Vercel: en Vercel se publica lo que deja la compilación, así que si
// esto falla la compilación falla y sigue en pie la versión anterior. Nombra lo que falta; nunca muestra valores.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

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
}

if (problems.length) {
  console.error(`No se publica:\n${problems.map((p) => `- ${p}`).join('\n')}`)
  process.exit(1)
}
console.log(`${dir}/ se puede publicar`)
