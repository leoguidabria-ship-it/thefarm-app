// C45 de la spec 004 y C71 de la spec 006: las reglas que están puestas rechazan lo que tienen que rechazar.
//   node evals/published-rules.mjs --real       el proyecto de VITE_FIREBASE_* (entorno o .env.local)
//   node evals/published-rules.mjs --emulator   el emulador, que tiene que estar prendido
// Sale con 0 si pasa, 1 si las reglas dejan pasar algo y 2 si no se pudo comprobar.
//
// Usa un grupo al azar que no existe, no escribe documentos y borra el usuario anónimo que crea. Editar una línea del
// registro va con la condición «tiene que existir»: aunque las reglas la dejaran pasar, no se escribe nada. Nunca muestra
// la configuración ni lo que contesta el servidor: con reglas abiertas, la lista trae grupos de verdad.
// Va por la API web y no por el SDK: el SDK da el mismo `permission-denied` cuando rechazan las reglas y
// cuando el proyecto o la clave están mal.
import { randomBytes } from 'node:crypto'
import { loadEnv } from 'vite'

const target = process.argv[2]
if (target !== '--real' && target !== '--emulator') {
  console.error('Uso: node evals/published-rules.mjs --real | --emulator')
  process.exit(2)
}

let apiKey = 'demo'
let projectId = 'demo-lagranja'
let firestore = `http://${process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'}`
let auth = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099'}/identitytoolkit.googleapis.com`
if (target === '--real') {
  const env = loadEnv('production', process.cwd(), 'VITE_FIREBASE_')
  const missing = ['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_PROJECT_ID'].filter((n) => !env[n]?.trim())
  if (missing.length) {
    console.error(`NO SE PUDO COMPROBAR: falta ${missing.join(' y ')} (.env.local o el entorno)`)
    process.exit(2)
  }
  apiKey = env.VITE_FIREBASE_API_KEY.trim()
  projectId = env.VITE_FIREBASE_PROJECT_ID.trim()
  firestore = 'https://firestore.googleapis.com'
  auth = 'https://identitytoolkit.googleapis.com'
}

class CannotCheck extends Error {}

async function call(url, { method = 'GET', body, idToken } = {}) {
  let res
  try {
    res = await fetch(url, {
      method,
      signal: AbortSignal.timeout(20_000),
      headers: { 'x-goog-api-key': apiKey, 'content-type': 'application/json', ...(idToken && { authorization: `Bearer ${idToken}` }) },
      body: body && JSON.stringify(body),
    })
  } catch (e) {
    throw new CannotCheck(`no hay conexión (${e.cause?.code ?? e.name})`)
  }
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data, error: (Array.isArray(data) ? data[0] : data)?.error }
}

/** Solo para errores: el estado y el motivo, que son códigos fijos de Google. El mensaje puede nombrar el proyecto. */
function describe({ status, error }) {
  const reason = error?.details?.find((d) => d.reason)?.reason
  return [`HTTP ${status}`, error?.status, reason].filter(Boolean).join(' · ')
}

/**
 * Rechazaron las reglas, y no otra cosa. Google contesta también 403 PERMISSION_DENIED si la API está apagada, el
 * proyecto no existe o la clave no sirve acá, pero con otro mensaje o con un motivo en `details`.
 */
function deniedByRules({ status, error }) {
  if (status !== 403 || error?.status !== 'PERMISSION_DENIED' || error.details?.some((d) => d.reason)) return false
  if (target === '--real') return error.message === 'Missing or insufficient permissions.'
  return true // el emulador explica qué línea de las reglas lo rechazó
}

const docs = `${firestore}/v1/projects/${projectId}/databases/(default)/documents`
const group = `${docs}/groups/${randomBytes(16).toString('base64url')}`
const holes = { C45: [], C71: [] }

async function mustBeDenied(criterion, what, url, options) {
  const res = await call(url, options)
  if (deniedByRules(res)) return console.log(`  rechazado: ${what}`)
  // 200 o «no existe»: las reglas lo dejaron pasar. Cualquier otra respuesta no dice nada de las reglas.
  if (res.status === 200 || (res.status === 404 && res.error?.status === 'NOT_FOUND' && options?.method !== 'DELETE' && url.startsWith(group))) {
    holes[criterion].push(what)
    return console.log(`  PERMITIDO: ${what}`)
  }
  throw new CannotCheck(`${what}: ${describe(res)}`)
}

/** Una línea del registro con forma válida (spec 006), en el formato de la API. */
const line = {
  fields: {
    id: { stringValue: 'ninguna' },
    at: { integerValue: '1' },
    actorId: { nullValue: null },
    action: { stringValue: 'edit' },
    subject: { stringValue: 'group' },
    subjectId: { stringValue: 'ninguno' },
    label: { stringValue: 'prueba' },
    amount: { nullValue: null },
  },
}

let idToken
try {
  const session = await call(`${auth}/v1/accounts:signUp`, { method: 'POST', body: { returnSecureToken: true } })
  idToken = session.data.idToken
  if (!idToken) throw new CannotCheck(`no se pudo entrar como anónimo: ${describe(session)}`)

  // El control: con sesión, pedir un grupo por su token está permitido y contesta «no existe». Prueba que la
  // clave, el proyecto y la sesión andan, y que los rechazos de abajo no son de una base cerrada del todo. Si falta
  // la base entera también es un 404, con otro mensaje.
  const control = await call(group, { idToken })
  if (control.status === 404 && control.error?.status === 'NOT_FOUND' && !/does not exist/.test(control.error.message ?? '')) console.log('  permitido: con sesión, leer un grupo por su token')
  else if (deniedByRules(control)) {
    holes.C45.push('con sesión, leer un grupo por su token tiene que estar permitido')
    console.log('  RECHAZADO: con sesión, leer un grupo por su token')
  } else throw new CannotCheck(`leer un grupo con sesión: ${describe(control)}`)

  await mustBeDenied('C45', 'sin sesión, leer un grupo', group)
  await mustBeDenied('C45', 'con sesión, listar los grupos', `${docs}/groups?pageSize=1&mask.fieldPaths=id`, { idToken })
  await mustBeDenied('C45', 'con sesión, borrar un grupo', group, { method: 'DELETE', idToken })
  await mustBeDenied('C45', 'con sesión, borrar un ticket', `${group}/purchases/ninguno`, { method: 'DELETE', idToken })

  // C71. El control: con sesión, leer el registro de un grupo está permitido y viene vacío. Con las reglas de antes de
  // la spec 006 se rechaza: así se sabe que las reglas nuevas están puestas, y no que todo se rechaza igual.
  const log = `${group}/activity_log`
  const control71 = await call(`${log}?pageSize=1`, { idToken })
  if (control71.status === 200) console.log('  permitido: con sesión, leer el registro de Actividad')
  else if (deniedByRules(control71)) {
    holes.C71.push('con sesión, leer el registro tiene que estar permitido: faltan las reglas de la spec 006')
    console.log('  RECHAZADO: con sesión, leer el registro de Actividad')
  } else throw new CannotCheck(`leer el registro con sesión: ${describe(control71)}`)
  await mustBeDenied('C71', 'sin sesión, leer el registro', `${log}?pageSize=1`)
  await mustBeDenied('C71', 'con sesión, editar una línea del registro', `${log}/ninguna?currentDocument.exists=true`, { method: 'PATCH', body: line, idToken })
  await mustBeDenied('C71', 'con sesión, borrar una línea del registro', `${log}/ninguna`, { method: 'DELETE', idToken })

  if (holes.C45.length) console.log(`FAIL C45 las reglas puestas no son las del repositorio: ${holes.C45.join('; ')}`)
  else console.log('PASS C45 las reglas puestas rechazan leer sin sesión, listar y borrar')
  if (holes.C71.length) console.log(`FAIL C71 las reglas puestas no cuidan el registro: ${holes.C71.join('; ')}`)
  else console.log('PASS C71 las reglas puestas rechazan leer el registro sin sesión, y editar o borrar una línea')
  if (holes.C45.length || holes.C71.length) process.exitCode = 1
} catch (e) {
  if (!(e instanceof CannotCheck)) throw e
  console.error(`NO SE PUDO COMPROBAR C45 NI C71: ${e.message}`)
  process.exitCode = 2
} finally {
  if (idToken) {
    const gone = await call(`${auth}/v1/accounts:delete`, { method: 'POST', body: { idToken } }).catch((e) => ({ status: e.message }))
    if (gone.status !== 200) console.error(`  aviso: quedó un usuario anónimo de prueba sin borrar (${gone.status})`)
  }
}
