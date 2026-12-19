// El contrato entre las pantallas y los datos. Lo implementa firestoreGroupStore.ts; las pantallas solo
// conocen esto.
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

/**
 * - `loading`: se está abriendo.
 * - `ready`: hay datos para mostrar, aunque no haya señal.
 * - `missing`: el servidor contestó que no existe.
 * - `offline`: nunca se abrió en este equipo y no se pudo llegar al servidor. Entra solo al volver la señal.
 */
export type GroupStatus = 'loading' | 'ready' | 'missing' | 'offline'

/** El grupo y lo que pasa alrededor. Lo pendiente de subir viaja acá, nunca adentro de los documentos. */
export interface GroupState {
  status: GroupStatus
  /** Nunca es null con `ready`. */
  data: GroupSnapshot | null
  /** Ids de los documentos con cambios que todavía no llegaron al servidor. */
  pending: ReadonlySet<string>
  online: boolean
  /** El servidor rechazó un cambio de esta sesión: ya no está en la lista. */
  rejected: boolean
}

/** `saved: false` = otra persona lo cambió desde que se abrió y no se guardó nada. `current` es lo último. */
export type SaveResult<T> = { saved: true } | { saved: false; current: T }

/** No se puede empezar sin conexión en un equipo que nunca la tuvo. */
export class NoConnectionError extends Error {}

/** Lo que se puede borrar (marca `deletedAt`) y restaurar. */
export type TrashKind = 'purchase' | 'menu' | 'expense' | 'resolution'

export interface RecentGroup {
  token: string
  name: string
  openedAt: number
}

/** Toda escritura termina cuando quedó en el equipo: no espera a internet. */
export interface GroupStore {
  /** Crea el grupo con sus participantes (en el orden dado) y devuelve su token. Puede lanzar `NoConnectionError`. */
  createGroup(input: { name: string; participantNames: string[] }): Promise<string>
  /** Cómo está el grupo ahora. Misma referencia mientras no cambie. */
  getState(token: string): GroupState
  /** Abre el grupo y avisa en cada cambio. Devuelve la función para dejar de escuchar. */
  subscribe(token: string, listener: () => void): () => void

  renameGroup(token: string, name: string): Promise<void>
  addParticipant(token: string, name: string): Promise<Participant>
  updateParticipant(token: string, id: string, patch: { name?: string; active?: boolean }): Promise<void>

  /**
   * Alta o edición. Con `opened` (el documento tal como se abrió) no guarda si ya no es igual a lo último
   * que conoce el equipo; sin `opened`, pisa.
   */
  savePurchase(token: string, purchase: Purchase, opened?: Purchase): Promise<SaveResult<Purchase>>
  saveMenu(token: string, menu: Menu, opened?: Menu): Promise<SaveResult<Menu>>
  saveGeneralExpense(token: string, expense: GeneralExpense, opened?: GeneralExpense): Promise<SaveResult<GeneralExpense>>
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
