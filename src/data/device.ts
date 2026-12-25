// Lo que es de este equipo y no se comparte: quién sos en cada grupo y los grupos recientes.
//   lagranja/me/{token}     quién sos en ese grupo
//   lagranja/recent         grupos recientes del equipo
//   lagranja/entrada        el último día en que se tocó la flecha de la bienvenida (spec 005)
//   lagranja/borrador/{token}/{quién}/{formulario}   lo que quedó a medio cargar
//   lagranja/instalar       `vista` si ya se ofreció instalarla; `pendiente` si el navegador avisó tarde (spec 008)
// Las claves `thefarm/…` son de antes de compartir los datos: no se leen ni se tocan (spec 004, D2).
import { newId } from '../lib/ids'
import type { RecentGroup } from './GroupStore'

const RECENT_KEY = 'lagranja/recent'
const ME_PREFIX = 'lagranja/me/'
const MAX_RECENT = 20
const ENTRY_KEY = 'lagranja/entrada'
const INSTALL_KEY = 'lagranja/instalar'

const UNFINISHED_PREFIX = 'lagranja/borrador/'
/** Cambia si cambia la forma de lo guardado: lo de otra versión no se lee. */
const UNFINISHED_VERSION = 1

/** Un formulario a medio cargar: lo escrito y, si se estaba editando, el documento tal como se abrió. */
export interface Unfinished<T, D> {
  draft: D
  opened?: T
}

const unfinishedKey = (token: string, meId: string, form: string) => `${UNFINISHED_PREFIX}${token}/${meId}/${form}`

export function readUnfinished<T, D>(token: string, meId: string, form: string): Unfinished<T, D> | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(unfinishedKey(token, meId, form)) ?? 'null') as (Unfinished<T, D> & { v: number }) | null
    return saved?.v === UNFINISHED_VERSION ? { draft: saved.draft, opened: saved.opened } : null
  } catch {
    return null
  }
}

/** Con `null`, lo borra. */
export function writeUnfinished<T, D>(token: string, meId: string, form: string, value: Unfinished<T, D> | null) {
  try {
    const key = unfinishedKey(token, meId, form)
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, JSON.stringify({ v: UNFINISHED_VERSION, ...value }))
  } catch {
    // Sin almacenamiento: el formulario anda igual, pero lo que quede a medias se pierde al cerrarlo.
  }
}

export type InstallOfferState = 'vista' | 'pendiente' | null

/** Si en este equipo ya se mostró la pantalla de instalar. Sin poder leerlo, se da por vista: no insistir. */
export function readInstallOffer(): InstallOfferState {
  try {
    return window.localStorage.getItem(INSTALL_KEY) as InstallOfferState
  } catch {
    return 'vista'
  }
}

export function writeInstallOffer(state: InstallOfferState) {
  try {
    if (state === null) window.localStorage.removeItem(INSTALL_KEY)
    else window.localStorage.setItem(INSTALL_KEY, state)
  } catch {
    // Sin almacenamiento: no hay nada que recordar.
  }
}

/** El último día (`YYYY-MM-DD`) en que se entró por la bienvenida, o null. */
export function readEntryDay(): string | null {
  try {
    return window.localStorage.getItem(ENTRY_KEY)
  } catch {
    return null
  }
}

export function writeEntryDay(day: string) {
  try {
    window.localStorage.setItem(ENTRY_KEY, day)
  } catch {
    // Sin almacenamiento (navegación privada): la entrada vuelve a aparecer, nada más.
  }
}

/** El código al azar de este equipo (spec 009, D9): no dice nada de quien entra. */
const DEVICE_KEY = 'lagranja/device'

export function createDevice(onMeChanged: (token: string) => void) {
  const listeners = new Set<() => void>()
  let cache: RecentGroup[] | null = null

  const notify = () => {
    cache = null
    listeners.forEach((l) => l())
  }

  // Otra pestaña del mismo navegador escribió.
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === RECENT_KEY) notify()
    if (e.key?.startsWith(ME_PREFIX)) onMeChanged(e.key.slice(ME_PREFIX.length))
  })

  const read = (): RecentGroup[] => {
    try {
      return JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]') as RecentGroup[]
    } catch {
      return []
    }
  }

  return {
    deviceCode(): string {
      const known = window.localStorage.getItem(DEVICE_KEY)
      if (known) return known
      const code = newId()
      window.localStorage.setItem(DEVICE_KEY, code)
      return code
    },
    getMe: (token: string) => window.localStorage.getItem(ME_PREFIX + token),
    setMe(token: string, participantId: string) {
      window.localStorage.setItem(ME_PREFIX + token, participantId)
      onMeChanged(token)
    },
    listRecent: () => (cache ??= read()),
    touchRecent(token: string, name: string) {
      const rest = read().filter((r) => r.token !== token)
      window.localStorage.setItem(RECENT_KEY, JSON.stringify([{ token, name, openedAt: Date.now() }, ...rest].slice(0, MAX_RECENT)))
      notify()
    },
    forgetRecent(token: string) {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(read().filter((r) => r.token !== token)))
      for (const key of Object.keys(window.localStorage)) if (key.startsWith(`${UNFINISHED_PREFIX}${token}/`)) window.localStorage.removeItem(key)
      notify()
    },
    subscribeRecent(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
