// La foto de cada persona y la marca de los equipos que la usan (spec 009). Puro: sin React, red ni almacenamiento.
import type { Participant } from '../types/domain'

/** El lado de la foto que se guarda, en píxeles. */
export const PHOTO_SIZE = 192
/** La foto guardada, como texto, mide menos que esto. */
export const PHOTO_MAX = 20_000

const PHOTO = /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/

/**
 * La imagen que se puede dibujar, o null. Solo una guardada adentro del grupo (spec 009, D7): quien tiene el enlace
 * puede escribir, y una dirección de internet haría que cada equipo llame afuera.
 */
export const shownPhoto = (avatar: unknown): string | null => (typeof avatar === 'string' && PHOTO.test(avatar) ? avatar : null)

/** La primera letra del nombre, en mayúscula. */
export const initialOf = (name: string): string => (Array.from(name.trim())[0] ?? '?').toLocaleUpperCase('es')

/** Qué color le toca a una persona: sale de su id, así es el mismo en todos los equipos. */
export function colorIndex(id: string, colors: number): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193)
  return (hash >>> 0) % colors
}

/** El cuadrado del medio de una imagen: lo que queda de la foto. */
export function centerSquare(width: number, height: number): { x: number; y: number; side: number } {
  const side = Math.min(width, height)
  return { x: (width - side) / 2, y: (height - side) / 2, side }
}

const codes = (devices: unknown): unknown[] => (Array.isArray(devices) ? devices : [])

/** Algún otro equipo usa este nombre. */
export const usedByOthers = (devices: unknown, myCode: string): boolean => codes(devices).some((code) => code !== myCode)

export interface MarkChange {
  id: string
  change: 'add' | 'remove'
}

/**
 * Qué hay que escribir para que la marca de este equipo quede solo en `meId`. `previous` es el nombre que tenía recién:
 * se suelta aunque la copia del equipo todavía no muestre la marca, y entonces la de `meId` se vuelve a poner.
 */
export function markChanges(people: Pick<Participant, 'id' | 'devices'>[], meId: string, myCode: string, previous?: string): MarkChange[] {
  const changes: MarkChange[] = []
  for (const p of people) {
    const mine = codes(p.devices).includes(myCode)
    if (p.id === meId) {
      if (!mine || previous !== undefined) changes.push({ id: p.id, change: 'add' })
    } else if (mine || p.id === previous) changes.push({ id: p.id, change: 'remove' })
  }
  return changes
}
