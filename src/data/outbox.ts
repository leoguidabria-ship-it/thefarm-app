// Firestore tarda unos milisegundos en anotar un cambio en el equipo. Si en ese hueco se cierra o se
// cambia de página, el cambio se pierde. Por eso cada escritura se anota antes, en el acto, y se tacha
// cuando Firestore ya la tiene. Lo que quedó sin tachar se repite al abrir la app.
//   lagranja/outbox/{id}    una escritura a medio anotar
import { newId } from '../lib/ids'

const PREFIX = 'lagranja/outbox/'

/**
 * `update` cambia solo esos campos; `set` reemplaza el documento entero. `union` y `remove` suman o sacan el valor de
 * cada campo, que es una lista, sin pisar lo que sumaron otros equipos.
 */
export interface Op {
  path: string
  type: 'set' | 'update' | 'union' | 'remove'
  data: object
}

/** Anota la escritura y devuelve cómo tacharla. */
export function note(ops: Op[]): () => void {
  const key = PREFIX + newId()
  window.localStorage.setItem(key, JSON.stringify(ops))
  return () => window.localStorage.removeItem(key)
}

/** Saca y devuelve lo que quedó sin tachar. */
export function takeUnfinished(): Op[][] {
  const keys = Object.keys(window.localStorage).filter((k) => k.startsWith(PREFIX))
  return keys.map((key) => {
    const ops = JSON.parse(window.localStorage.getItem(key) ?? '[]') as Op[]
    window.localStorage.removeItem(key)
    return ops
  })
}
