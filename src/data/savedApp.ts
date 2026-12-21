// La app guardada en el equipo (spec 006, puntos 7 y 8): la página pide que se guarde y decide cuándo pasar a una versión
// nueva. Guardarla y contestar sin señal lo hace `pwa/sw.js`.
//
// Una versión nueva se usa sola al abrir o recargar. Falta un caso: la app instalada queda suspendida días en el celular
// y volver a ella no la abre de nuevo. Volver después de un rato cuenta como abrirla (D10): si ya hay una versión nueva y
// no hay nada a medio escribir, se recarga en ese momento, antes de que se empiece a usar. Con algo a medio escribir, no.

/** Volver antes de esto es seguir usándola (mirar otra app un segundo), no abrirla de nuevo. */
const AWAY_MS = 10_000

const FORM_OPEN = '[role="dialog"], dialog[open], [data-form-panel]'

let changed = false
let first: ServiceWorker | null = null
let started = false

/** Se llama una sola vez, al arrancar: anota desde el principio si entra otra versión con esta pantalla abierta. */
export function watchVersions() {
  if (!('serviceWorker' in navigator)) return
  // En la primera visita nadie controla la página: no hay aviso, y se compara con la que se guardó (`first`).
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => (changed = true))

  const typed = new Set<HTMLInputElement | HTMLTextAreaElement>()
  document.addEventListener(
    'input',
    (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) typed.add(e.target)
    },
    true,
  )
  const halfWritten = () => document.querySelector(FORM_OPEN) !== null || [...typed].some((el) => el.isConnected && el.value !== '')

  let leftAt: number | null = null
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      leftAt = Date.now()
      return
    }
    const away = leftAt === null ? 0 : Date.now() - leftAt
    leftAt = null
    void comeBack(away >= AWAY_MS && !halfWritten())
  })
}

async function comeBack(canReload: boolean) {
  const registration = await navigator.serviceWorker.getRegistration().catch(() => undefined)
  if (canReload && (changed || (first !== null && registration?.active && registration.active !== first))) return window.location.reload()
  // Volver no hace que el navegador busque una versión nueva, como sí hace al abrir: se le pide.
  await registration?.update().catch(() => {}) // sin señal, o publicada a medias: se busca la próxima vez
}

/** Guarda la app en el equipo. Se llama cuando ya no hay nada bajando para mostrarla: no compite con la entrada. */
export async function saveApp() {
  if (!__SAVE_APP__ || started || !('serviceWorker' in navigator)) return
  started = true
  if (document.readyState !== 'complete') await new Promise((resolve) => window.addEventListener('load', resolve, { once: true }))
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    if (navigator.serviceWorker.controller) await registration.update()
    else first = (await navigator.serviceWorker.ready).active
  } catch {
    // Sin señal, sin lugar o en navegación privada: la app sigue con lo que tenga, y se prueba la próxima vez.
  }
}
