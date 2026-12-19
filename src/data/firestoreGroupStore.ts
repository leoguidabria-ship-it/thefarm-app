// GroupStore sobre Firestore, con la forma de la sección 5 del plan: `groups/{token}` y cinco
// subcolecciones. Firestore guarda una copia en el equipo (varias pestañas) y sube solo lo pendiente.
import { collection, doc, getDocFromCache, onSnapshot, writeBatch } from 'firebase/firestore'
import { generateGroupToken, newId, nextTimestamp } from '../lib/ids'
import type { GeneralExpense, Group, LeftoverResolution, Menu, Participant, Purchase } from '../types/domain'
import { createDevice } from './device'
import { connect, signIn } from './firebase'
import { NoConnectionError, type GroupSnapshot, type GroupState, type GroupStore, type SaveResult, type TrashKind } from './GroupStore'
import { note, takeUnfinished, type Op } from './outbox'
import { sameContent } from './same'

interface Docs {
  participants: Participant
  purchases: Purchase
  menus: Menu
  general_expenses: GeneralExpense
  leftover_resolutions: LeftoverResolution
}
type Sub = keyof Docs
const SUBS: Sub[] = ['participants', 'purchases', 'menus', 'general_expenses', 'leftover_resolutions']

const SUB_OF: Record<TrashKind, Sub> = {
  purchase: 'purchases',
  menu: 'menus',
  expense: 'general_expenses',
  resolution: 'leftover_resolutions',
}

const TOKEN = /^[A-Za-z0-9_-]{22}$/
/** Cuánto puede tardar el servidor en confirmar antes de avisar que no hay conexión. */
const STALE_MS = 3_000
/** Cuánto siguen los oyentes después de salir del grupo: cubre ir y volver. */
const RELEASE_MS = 1_000
const RETRY_MS = 5_000
const SIGN_IN_WAIT_MS = 10_000

const LOADING: GroupState = { status: 'loading', data: null, pending: new Set(), online: true, rejected: false }
const MISSING: GroupState = { ...LOADING, status: 'missing' }

/** Un grupo abierto: lo último que dijo cada oyente y el estado que ven las pantallas. */
interface Entry {
  /** `undefined` = el oyente todavía no habló; `null` = no está. */
  group: Group | null | undefined
  /** El servidor todavía no confirmó que esto es lo último. */
  fromCache: boolean
  stale: boolean
  rejected: boolean
  docs: { [K in Sub]?: Docs[K][] }
  pending: { [K in Sub]?: string[] }
  data: GroupSnapshot | null
  state: GroupState
  listeners: Set<() => void>
  stop: (() => void) | null
  staleTimer?: ReturnType<typeof setTimeout>
  releaseTimer?: ReturnType<typeof setTimeout>
}

/** Los participantes no tienen fecha: su id empieza con la hora, así el orden es el de carga en todos los equipos. */
const participantId = () => nextTimestamp().toString(16).padStart(12, '0') + newId().slice(0, 12)

const byCreation = (a: { id: string; createdAt?: number }, b: { id: string; createdAt?: number }) =>
  (a.createdAt ?? 0) - (b.createdAt ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export function createFirestoreGroupStore(): GroupStore {
  const { auth, db } = connect()
  const entries = new Map<string, Entry>()
  let signInTrouble = false

  const refreshAll = () => entries.forEach(refresh)
  const device = createDevice((token) => {
    const entry = entries.get(token)
    if (entry) refresh(entry)
  })
  const signedIn = signIn(auth, () => {
    signInTrouble = true
    refreshAll()
  }).then(() => {
    signInTrouble = false
    for (const ops of takeUnfinished()) void write(ops)
  })
  window.addEventListener('online', refreshAll)
  window.addEventListener('offline', refreshAll)

  const groupPath = (token: string) => `groups/${token}`
  const subPath = (token: string, sub: Sub, id: string) => `groups/${token}/${sub}/${id}`

  function statusOf(entry: Entry, online: boolean): GroupState['status'] {
    if (entry.group === undefined) return online && !signInTrouble ? 'loading' : 'offline'
    if (entry.group === null) return entry.fromCache ? 'offline' : 'missing'
    return entry.data ? 'ready' : 'loading'
  }

  function refresh(entry: Entry): void {
    const online = navigator.onLine && !entry.stale
    entry.state = {
      status: statusOf(entry, online),
      data: entry.data,
      pending: new Set(Object.values(entry.pending).flat()),
      online,
      rejected: entry.rejected,
    }
    entry.listeners.forEach((l) => l())
  }

  /** Rearma el grupo cuando cambió su contenido. Antes de que hablen todos los oyentes no hay grupo. */
  function rebuild(entry: Entry): void {
    const { participants, purchases, menus, general_expenses, leftover_resolutions } = entry.docs
    if (!entry.group || !participants || !purchases || !menus || !general_expenses || !leftover_resolutions) {
      entry.data = null
      return
    }
    entry.data = { group: entry.group, participants, purchases, menus, generalExpenses: general_expenses, leftoverResolutions: leftover_resolutions }
  }

  function setFromCache(entry: Entry, fromCache: boolean): void {
    entry.fromCache = fromCache
    if (!fromCache) {
      clearTimeout(entry.staleTimer)
      entry.staleTimer = undefined
      entry.stale = false
    } else {
      entry.staleTimer ??= setTimeout(() => {
        entry.stale = true
        refresh(entry)
      }, STALE_MS)
    }
  }

  function listen(token: string, entry: Entry): void {
    let stopped = false
    let retry: ReturnType<typeof setTimeout> | undefined
    const offs: (() => void)[] = []
    const stop = () => {
      stopped = true
      clearTimeout(retry)
      offs.forEach((off) => off())
      entry.stop = null
    }
    entry.stop = stop

    const failed = (error: Error) => {
      console.error('Se cortó la lectura del grupo', error)
      if (stopped) return
      stop()
      entry.stop = () => clearTimeout(retry)
      entry.stale = true
      refresh(entry)
      retry = setTimeout(() => listen(token, entry), RETRY_MS)
    }

    const listenSub = <K extends Sub>(sub: K) => {
      let first = true
      return onSnapshot(
        collection(db, 'groups', token, sub),
        { includeMetadataChanges: true },
        (snap) => {
          // Que algo se haya subido no cambia el contenido: solo lo pendiente.
          if (first || snap.docChanges().length > 0) {
            entry.docs[sub] = snap.docs.map((d) => d.data() as Docs[K]).sort(byCreation) as Entry['docs'][K]
            rebuild(entry)
            first = false
          }
          entry.pending[sub] = snap.docs.filter((d) => d.metadata.hasPendingWrites).map((d) => d.id)
          refresh(entry)
        },
        failed,
      )
    }

    void signedIn.then(() => {
      if (stopped) return
      offs.push(
        onSnapshot(
          doc(db, groupPath(token)),
          { includeMetadataChanges: true },
          (snap) => {
            const group = (snap.data() as Group | undefined) ?? null
            if (entry.group === undefined || !sameContent(entry.group, group)) {
              entry.group = group
              rebuild(entry)
            }
            setFromCache(entry, snap.metadata.fromCache)
            refresh(entry)
          },
          failed,
        ),
        ...SUBS.map((sub) => listenSub(sub)),
      )
    })
  }

  function open(token: string): Entry {
    const known = entries.get(token)
    if (known) return known
    const entry: Entry = { group: undefined, fromCache: true, stale: false, rejected: false, docs: {}, pending: {}, data: null, state: LOADING, listeners: new Set(), stop: null }
    entries.set(token, entry)
    listen(token, entry)
    refresh(entry)
    return entry
  }

  function releaseSoon(token: string, entry: Entry): void {
    clearTimeout(entry.releaseTimer)
    entry.releaseTimer = setTimeout(() => {
      if (entry.listeners.size > 0) return
      entry.stop?.()
      clearTimeout(entry.staleTimer)
      entries.delete(token)
    }, RELEASE_MS)
  }

  /**
   * Termina cuando el cambio quedó en el equipo. La promesa de Firestore recién contesta con el servidor:
   * solo se la mira por si lo rechaza. La lectura local entra en la misma fila que la escritura, detrás.
   */
  async function write(ops: Op[]): Promise<void> {
    const done = note(ops)
    const batch = writeBatch(db)
    for (const op of ops) {
      const ref = doc(db, op.path)
      if (op.type === 'set') batch.set(ref, op.data)
      else batch.update(ref, op.data)
    }
    batch.commit().catch((error: unknown) => {
      console.error('El servidor rechazó un cambio', error)
      const entry = entries.get(ops[0].path.split('/')[1])
      if (!entry) return
      entry.rejected = true
      refresh(entry)
    })
    await getDocFromCache(doc(db, ops[0].path)).catch(() => undefined)
    done()
  }

  async function save<K extends Exclude<Sub, 'participants'>>(token: string, sub: K, next: Docs[K], opened?: Docs[K]): Promise<SaveResult<Docs[K]>> {
    if (opened) {
      const current = (entries.get(token)?.docs[sub] as Docs[K][] | undefined)?.find((d) => d.id === opened.id)
      if (current && !sameContent(current, opened)) return { saved: false, current }
    }
    await write([{ path: subPath(token, sub, next.id), type: 'set', data: next }])
    return { saved: true }
  }

  const patch = (path: string, data: object) => write([{ path, type: 'update', data }])

  return {
    async createGroup({ name, participantNames }) {
      let timer: ReturnType<typeof setTimeout> | undefined
      await Promise.race([
        signedIn,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new NoConnectionError()), navigator.onLine ? SIGN_IN_WAIT_MS : 0)
        }),
      ]).finally(() => clearTimeout(timer))

      const token = generateGroupToken()
      const group: Group = { id: token, name, currency: 'ARS', centlessMode: true, createdAt: Date.now() }
      const participants = participantNames.map((n): Participant => ({ id: participantId(), name: n, defaultWeight: 1, active: true }))
      await write([
        { path: groupPath(token), type: 'set', data: group },
        ...participants.map((p): Op => ({ path: subPath(token, 'participants', p.id), type: 'set', data: p })),
      ])

      // Recién creado ya se sabe todo: se entra sin esperar a que el servidor diga que lo demás está vacío.
      const entry = open(token)
      entry.group = group
      entry.docs = { participants, purchases: [], menus: [], general_expenses: [], leftover_resolutions: [], ...entry.docs }
      rebuild(entry)
      refresh(entry)
      releaseSoon(token, entry)
      return token
    },

    getState(token) {
      return entries.get(token)?.state ?? (TOKEN.test(token) ? LOADING : MISSING)
    },

    subscribe(token, listener) {
      if (!TOKEN.test(token)) return () => undefined
      const entry = open(token)
      entry.listeners.add(listener)
      return () => {
        entry.listeners.delete(listener)
        if (entry.listeners.size === 0) releaseSoon(token, entry)
      }
    },

    renameGroup: (token, name) => patch(groupPath(token), { name }),
    async addParticipant(token, name) {
      const participant: Participant = { id: participantId(), name, defaultWeight: 1, active: true }
      await write([{ path: subPath(token, 'participants', participant.id), type: 'set', data: participant }])
      return participant
    },
    updateParticipant: (token, id, fields) => patch(subPath(token, 'participants', id), fields),

    savePurchase: (token, purchase, opened) => save(token, 'purchases', purchase, opened),
    saveMenu: (token, menu, opened) => save(token, 'menus', menu, opened),
    saveGeneralExpense: (token, expense, opened) => save(token, 'general_expenses', expense, opened),
    async saveLeftoverResolution(token, resolution) {
      await save(token, 'leftover_resolutions', resolution)
    },

    remove: (token, kind, id) => patch(subPath(token, SUB_OF[kind], id), { deletedAt: Date.now() }),
    restore: (token, kind, id) => patch(subPath(token, SUB_OF[kind], id), { deletedAt: null }),

    ...device,
  }
}
