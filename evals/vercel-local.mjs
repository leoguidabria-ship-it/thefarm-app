// Sirve dist/ aplicando vercel.json (evals/vercel-server.mjs) y corre evals/published.mjs contra eso: C43, C44 y C77 sin
// el caché, y C58. Es Node puro: Windows no lo bloquea.
// Lo que la documentación no dice (si los encabezados llegan a lo redirigido, el caché) se mira contra lo publicado.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { vercelServer } from './vercel-server.mjs'

const dir = process.argv[2] ?? 'dist' // otra carpeta, solo para probar los chequeos
if (!existsSync(join(dir, 'index.html'))) {
  console.error(`Falta ${dir}/: correr antes npm run build`)
  process.exit(2)
}

const server = vercelServer({ dir })
// Un puerto libre que elige el sistema: no choca con 4173, 8080 ni 9099.
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${server.address().port}`
const child = spawn(process.execPath, ['evals/published.mjs', base, '--local'], { stdio: 'inherit' })
const code = await new Promise((resolve) => child.on('exit', (c) => resolve(c ?? 2)))
server.close()
process.exit(code)
