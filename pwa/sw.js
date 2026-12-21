// Lo que guarda la app en el equipo para que abra sin señal (spec 006, puntos 7 y 8). `pwa/plugin.ts` le pone arriba
// VERSION (sale del contenido: si nada cambió, este archivo es idéntico y nadie baja nada) y ARCHIVOS (ruta → SHA-256).
//
// - Una versión nueva se baja entera, se comprueba y recién ahí entra. Si algo falla, sigue la anterior.
// - Entra sin esperar a que se cierre la app (`skipWaiting`), pero la pantalla abierta no se recarga: lo que ve quien la
//   usa sigue igual, y la próxima vez que se abre es la nueva. Los archivos de las dos versiones anteriores quedan
//   guardados para las pantallas que todavía las usan.
// - Solo toca lo de la app: ni Firebase, ni Google, ni las direcciones de los grupos, que son su llave.
// Si esto se traba en los equipos: docs/publicacion.md, «La salida de emergencia».
/* global VERSION, ARCHIVOS */
const PREFIJO = 'lagranja-app-'
const GUARDADO = PREFIJO + VERSION
const ANTERIORES = 2

self.addEventListener('install', (e) => e.waitUntil(guardar().then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(limpiar()))

async function guardar() {
  const archivos = await Promise.all(Object.entries(ARCHIVOS).map(async ([ruta, huella]) => [ruta, await traer(ruta, huella)]))
  // Al volver a una versión anterior puede haber quedado lo suyo: se rehace, y así pasa a ser lo último guardado.
  await caches.delete(GUARDADO)
  try {
    const guardado = await caches.open(GUARDADO)
    await Promise.all(archivos.map(([ruta, respuesta]) => guardado.put(ruta, respuesta)))
  } catch (error) {
    await caches.delete(GUARDADO)
    throw error
  }
}

/** Un archivo de esta versión, comprobado. Lo que no cambió sale de lo que ya estaba guardado. */
async function traer(ruta, huella) {
  const guardada = await buscar(ruta)
  if (guardada && (await huellaDe(guardada)) === huella) return guardada
  const respuesta = await fetch(ruta, { cache: 'no-cache' })
  // El servidor contesta con la app, y 200, a lo que no existe; y se puede publicar otra versión en el medio de la bajada.
  if (!respuesta.ok || respuesta.redirected || (await huellaDe(respuesta)) !== huella) throw new Error(`${ruta} no es el de esta versión`)
  return respuesta
}

async function huellaDe(respuesta) {
  const bytes = await crypto.subtle.digest('SHA-256', await respuesta.clone().arrayBuffer())
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Lo guardado para una ruta: primero lo de esta versión, después lo de las otras. */
async function buscar(ruta) {
  const opciones = { ignoreSearch: true, ignoreVary: true }
  const deEsta = await caches.match(ruta, { ...opciones, cacheName: GUARDADO })
  if (deEsta) return deEsta
  for (const nombre of (await guardados()).reverse()) {
    const otra = await caches.match(ruta, { ...opciones, cacheName: nombre })
    if (otra) return otra
  }
}

const guardados = async () => (await caches.keys()).filter((nombre) => nombre.startsWith(PREFIJO))

/** `caches.keys()` viene en el orden en que se guardó. */
async function limpiar() {
  const nombres = await guardados()
  const viejos = nombres.slice(0, nombres.indexOf(GUARDADO))
  await Promise.all(viejos.slice(0, -ANTERIORES).map((nombre) => caches.delete(nombre)))
}

self.addEventListener('fetch', (e) => {
  const { request } = e
  const { origin, pathname } = new URL(request.url)
  if (request.method !== 'GET' || origin !== self.location.origin) return
  const esArchivo = pathname.startsWith('/assets/') || (pathname !== '/' && Object.hasOwn(ARCHIVOS, pathname))
  if (request.mode === 'navigate') {
    // Una sola página para todas las direcciones de la app, como en vercel.json.
    if (!esArchivo && pathname !== '/sw.js') e.respondWith(responder('/', request))
  } else if (esArchivo && !pathname.endsWith('.mp4')) {
    e.respondWith(responder(pathname, request))
  }
})

/** De lo guardado; si no está o el navegador falla al leerlo, de internet, como si nada de esto existiera. */
async function responder(ruta, request) {
  const guardada = await buscar(ruta).catch(() => undefined)
  return guardada ?? fetch(request)
}
