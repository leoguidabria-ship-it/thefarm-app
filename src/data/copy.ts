// La copia del grupo que Firestore guarda en el equipo puede quedar a medias: el equipo cree que está al día, el
// servidor no manda nada nuevo y faltan documentos, o el grupo entero. Acá se la tira para bajarla de nuevo.
//   lagranja/copia     cuándo se rehízo por última vez y si se pudo borrar la de antes
import { clearIndexedDbPersistence, terminate, waitForPendingWrites, type Firestore } from 'firebase/firestore'

const KEY = 'lagranja/copia'
/** Rehacerla dos veces seguidas no arregla nada: sería recargar sin parar. */
const AGAIN_MS = 10 * 60_000
/** Cuánto se espera a que suba lo pendiente. Si no llega, la copia no se toca: ahí está lo único que hay de eso. */
const UPLOAD_MS = 10_000
/** Otra pestaña abierta puede demorar el borrado. */
const CLEAR_MS = 5_000

export type LastRebuild = 'none' | 'done' | 'failed'

export function lastRebuild(now = Date.now()): LastRebuild {
  try {
    const last = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as { at: number; ok: boolean } | null
    if (!last || now - last.at > AGAIN_MS) return 'none'
    return last.ok ? 'done' : 'failed'
  } catch {
    return 'none'
  }
}

/** «Volver a probar»: se vuelve a intentar aunque se acabe de probar. */
export function retryRebuild() {
  window.localStorage.removeItem(KEY)
  window.location.reload()
}

const within = (work: Promise<unknown>, ms: number) =>
  Promise.race([work.then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), ms))]).catch(() => false)

/** Las otras pestañas se quedaron sin copia: arrancan de nuevo con la que se está bajando. */
export function reloadWithOthers() {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue !== null) window.location.reload()
  })
}

/**
 * Tira la copia y recarga la app, que la baja entera. Falso si hay cambios de este equipo sin subir: no se tocó nada.
 * `hold` frena las escrituras nuevas mientras se borra; quedan anotadas y salen al recargar.
 */
export async function rebuildCopy(db: Firestore, hold: (on: boolean) => void): Promise<boolean> {
  if (!(await within(waitForPendingWrites(db), UPLOAD_MS))) return false
  hold(true)
  // Lo que se haya escrito mientras se esperaba.
  if (!(await within(waitForPendingWrites(db), UPLOAD_MS))) {
    hold(false)
    return false
  }
  const ok = await within(terminate(db).then(() => clearIndexedDbPersistence(db)), CLEAR_MS)
  window.localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), ok }))
  window.location.reload()
  return true
}
