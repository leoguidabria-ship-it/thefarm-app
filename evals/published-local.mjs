// Corre published.mjs contra `wrangler dev`, que sirve dist/ con wrangler.jsonc y _headers como Cloudflare, en
// esta máquina y sin cuenta. Siempre apaga lo que prendió.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'

const READY_MS = 60_000

if (!existsSync('dist/index.html')) {
  console.error('Falta dist/: correr antes npm run build')
  process.exit(2)
}

// Dos puertos libres que elige el sistema: no chocan con 4173, 8080 ni 9099.
const servers = await Promise.all([0, 0].map(() => new Promise((resolve, reject) => {
  const s = createServer().once('error', reject)
  s.listen(0, '127.0.0.1', () => resolve(s))
})))
const [port, inspector] = servers.map((s) => s.address().port)
await Promise.all(servers.map((s) => new Promise((resolve) => s.close(resolve))))

let log = ''
const child = spawn(
  process.execPath,
  ['node_modules/wrangler/bin/wrangler.js', 'dev', '--local', '--ip', '127.0.0.1', '--port', port, '--inspector-port', inspector, '--show-interactive-dev-session=false'].map(String),
  {
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32', // en Linux y Mac, un grupo propio para cerrar también a los hijos
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_SEND_ERROR_REPORTS: 'false', CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'false' },
  },
)
for (const out of [child.stdout, child.stderr]) out.on('data', (d) => (log += d))

// wrangler prende otro proceso (workerd): matar solo al padre lo deja colgado en Windows.
function stop() {
  if (child.exitCode !== null || child.signalCode !== null) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else process.kill(-child.pid, 'SIGKILL')
}
process.on('exit', stop)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(130))

const base = `http://127.0.0.1:${port}`
const deadline = Date.now() + READY_MS
let ready = false
while (!ready && child.exitCode === null && Date.now() < deadline) {
  ready = await fetch(base, { signal: AbortSignal.timeout(2_000) }).then(() => true, () => false)
  if (!ready) await new Promise((r) => setTimeout(r, 200))
}
if (!ready) {
  console.error(`wrangler dev no arrancó:\n${log.split('\n').slice(-8).join('\n')}`)
  process.exit(2)
}
process.exit(spawnSync(process.execPath, ['evals/published.mjs', base], { stdio: 'inherit' }).status ?? 2)
