// El contrato entre las pantallas y los datos. La implementación de hoy guarda en el navegador
// (localGroupStore.ts); la spec 003 pone Firestore detrás de la misma interfaz.
import type { GeneralExpense, Group, LeftoverResolution, Menu, Participant, Purchase } from '../types/domain'
import type { LedgerInput } from '../lib/ledger'

/** Todo lo de un grupo, con la forma de Firestore: el documento del grupo y sus subcolecciones. */
export interface GroupSnapshot extends LedgerInput {
  group: Group
  participants: Participant[]
  purchases: Purchase[]
  menus: Menu[]
  leftoverResolutions: LeftoverResolution[]
  generalExpenses: GeneralExpense[]
}

/** Lo que se puede borrar (marca `deletedAt`) y restaurar. */
export type TrashKind = 'purchase' | 'menu' | 'expense' | 'resolution'

export interface RecentGroup {
  token: string
  name: string
  openedAt: number
}

export interface GroupStore {
  /** Crea el grupo con su token y sus participantes (en el orden dado). */
  createGroup(input: { name: string; participantNames: string[] }): Promise<GroupSnapshot>
  /** Lo último leído del grupo, o null si este equipo no lo tiene. Misma referencia mientras no cambie. */
  getSnapshot(token: string): GroupSnapshot | null
  /** Avisa en cada cambio. Devuelve la función para dejar de escuchar. */
  subscribe(token: string, listener: () => void): () => void

  renameGroup(token: string, name: string): Promise<void>
  addParticipant(token: string, name: string): Promise<Participant>
  updateParticipant(token: string, id: string, patch: { name?: string; active?: boolean }): Promise<void>

  /** Alta o edición: si ya existe un documento con ese `id`, lo pisa. */
  savePurchase(token: string, purchase: Purchase): Promise<void>
  saveMenu(token: string, menu: Menu): Promise<void>
  saveGeneralExpense(token: string, expense: GeneralExpense): Promise<void>
  saveLeftoverResolution(token: string, resolution: LeftoverResolution): Promise<void>

  /** Nunca borra de verdad: marca `deletedAt`. */
  remove(token: string, kind: TrashKind, id: string): Promise<void>
  restore(token: string, kind: TrashKind, id: string): Promise<void>

  /** Quién sos en este grupo, en este equipo. */
  getMe(token: string): string | null
  setMe(token: string, participantId: string): void

  /** Grupos abiertos en este equipo, el más reciente primero. */
  listRecent(): RecentGroup[]
  touchRecent(token: string, name: string): void
  subscribeRecent(listener: () => void): () => void
}
