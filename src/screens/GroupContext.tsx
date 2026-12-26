import { createContext, useContext } from 'react'
import type { GroupSnapshot, GroupStore } from '@/data/GroupStore'
import type { Participant } from '@/types/domain'

export interface GroupCtx {
  token: string
  data: GroupSnapshot
  /** Ids con cambios que todavía no llegaron al servidor. */
  pending: ReadonlySet<string>
  online: boolean
  store: GroupStore
  /** Quién sos en este grupo. */
  meId: string
  /** Participantes activos (los que se pueden elegir en cargas nuevas). */
  active: Participant[]
  nameOf: (id: string) => string
  /** Quien invita y maneja el grupo (spec 007), o null en un grupo sin administrador. */
  admin: Participant | null
  /** Sos quien administra este grupo. */
  isAdmin: boolean
  /**
   * Podés invitar y manejar el grupo: sos quien lo administra, o no tiene administrador y sigue como antes. Es lo que
   * la pantalla muestra, no un candado (D6).
   */
  canManage: boolean
  /** El lugar de la cabecera del celular donde una sección pone su botón. */
  headerSlot: HTMLElement | null
  /** El lugar sobre la foto de «Qué se come» donde Balances pone su botón en la computadora. Null si no hay menú para mostrar. */
  heroSlot: HTMLElement | null
  /** Muestra un aviso corto que se va solo, como «Compra guardada». */
  announce: (text: string) => void
}

export const GroupContext = createContext<GroupCtx | null>(null)

export function useGroup(): GroupCtx {
  const ctx = useContext(GroupContext)
  if (!ctx) throw new Error('Falta el contexto del grupo')
  return ctx
}
