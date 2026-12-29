// El contrato entre las pantallas y los datos. Lo implementa firestoreGroupStore.ts; las pantallas solo
// conocen esto.
import type { Removal } from '../lib/people'
import type { ActivityEntry, GeneralExpense, Group, LeftoverResolution, Menu, Participant, Purchase } from '../types/domain'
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
 * - `damaged`: existe, pero lo guardado en este equipo quedó a medias y no se pudo rehacer solo.
 * - `offline`: nunca se abrió en este equipo y no se pudo llegar al servidor. Entra solo al volver la señal.
 */
export type GroupStatus = 'loading' | 'ready' | 'missing' | 'damaged' | 'offline'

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

/** Cuántas líneas de Actividad trae cada lectura (spec 006, D7). */
export const ACTIVITY_PAGE = 50

/** Lo que se ve en Actividad. `failed`: no se pudo leer, ni desde el equipo. */
export interface ActivityFeed {
  status: 'loading' | 'ready' | 'failed'
  /** Lo más nuevo primero. */
  entries: ActivityEntry[]
  /** La última lectura vino llena: puede haber más atrás. */
  hasMore: boolean
  loadingMore: boolean
}

export interface RecentGroup {
  token: string
  name: string
  openedAt: number
}

/**
 * Toda escritura termina cuando quedó en el equipo: no espera a internet. Cada una lleva su línea de Actividad en
 * el mismo lote (spec 006, D5): si el cambio no se guarda, no queda línea.
 */
export interface GroupStore {
  /**
   * Crea el grupo con sus participantes (en el orden dado) y devuelve su token. La primera persona de la lista queda
   * como administradora y como «quién sos» en este equipo (spec 007, punto 13). Puede lanzar `NoConnectionError`.
   */
  createGroup(input: { name: string; participantNames: string[] }): Promise<string>
  /** Cómo está el grupo ahora. Misma referencia mientras no cambie. */
  getState(token: string): GroupState
  /** Abre el grupo y avisa en cada cambio. Devuelve la función para dejar de escuchar. */
  subscribe(token: string, listener: () => void): () => void

  renameGroup(token: string, name: string): Promise<void>
  /** «Ser administrador» y «Pasar la administración»: cambia solo `adminId` del grupo. */
  setAdmin(token: string, participantId: string): Promise<void>
  /** Con `joining`, la persona se suma a sí misma desde «¿Quién sos?»: la línea la nombra a ella. */
  addParticipant(token: string, name: string, options?: { joining?: boolean }): Promise<Participant>
  /**
   * `avatar: null` saca la foto. `letIn` deja entrar un equipo más con ese nombre, y se apaga solo cuando entra. Ninguno
   * de los dos deja línea de Actividad (spec 009, D5).
   */
  updateParticipant(token: string, id: string, patch: { name?: string; active?: boolean; avatar?: string | null; letIn?: boolean }): Promise<void>
  /** Elimina a alguien del grupo y lo saca de los menús y sobrantes de `removal`, todo en el mismo lote. */
  removeParticipant(token: string, id: string, removal: Pick<Removal, 'menuIds' | 'resolutionIds'>): Promise<void>

  /**
   * Alta o edición. Con `opened` (el documento tal como se abrió) no guarda si ya no es igual a lo último
   * que conoce el equipo; sin `opened`, pisa.
   */
  savePurchase(token: string, purchase: Purchase, opened?: Purchase): Promise<SaveResult<Purchase>>
  saveMenu(token: string, menu: Menu, opened?: Menu): Promise<SaveResult<Menu>>
  saveGeneralExpense(token: string, expense: GeneralExpense, opened?: GeneralExpense): Promise<SaveResult<GeneralExpense>>
  /** «Marcar pagado»: guarda la transferencia que salda una deuda. */
  markPaid(token: string, transfer: GeneralExpense): Promise<void>
  saveLeftoverResolution(token: string, resolution: LeftoverResolution): Promise<void>

  /** Nunca borra de verdad: marca `deletedAt`. */
  remove(token: string, kind: TrashKind, id: string): Promise<void>
  restore(token: string, kind: TrashKind, id: string): Promise<void>

  /**
   * Actividad: lee el registro solo mientras alguien la mira (spec 006, D7). Avisa con cada cambio; `more` trae las
   * líneas anteriores y `stop` deja de leer.
   */
  watchActivity(token: string, listener: (feed: ActivityFeed) => void): { more(): Promise<void>; stop(): void }
  /** «Volver a probar» con el grupo en `damaged`: vuelve a rehacer lo guardado en este equipo y recarga. */
  retryCopy(): void

  /** Quién sos en este grupo, en este equipo. */
  getMe(token: string): string | null
  setMe(token: string, participantId: string): void
  /**
   * El código al azar de este equipo. Con el grupo abierto, queda anotado en la persona elegida y en ninguna otra
   * (spec 009): así los demás ven qué nombres están en uso.
   */
  deviceCode(): string

  /** Grupos abiertos en este equipo, el más reciente primero. */
  listRecent(): RecentGroup[]
  touchRecent(token: string, name: string): void
  /** Saca de los recientes un grupo que ya no existe (spec 007, punto 24). No borra nada más. */
  forgetRecent(token: string): void
  subscribeRecent(listener: () => void): () => void
}
