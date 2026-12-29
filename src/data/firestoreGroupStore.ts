// GroupStore sobre Firestore, con la forma de la sección 5 del plan: `groups/{token}` y cinco
// subcolecciones. Firestore guarda una copia en el equipo (varias pestañas) y sube solo lo pendiente.
// Cada cambio lleva su línea de Actividad (`activity_log`) en el mismo lote (spec 006, D5).
import { arrayRemove, arrayUnion, collection, doc, getCountFromServer, getDocFromCache, getDocs, limit, onSnapshot, orderBy, query, startAfter, writeBatch, type QueryDocumentSnapshot } from 'firebase/firestore'
import { markChanges, nameStatus } from '../lib/avatar'
import { adminActivity, entryActivity, groupActivity, leftoverActivity, menuActivity, participantActivity, purchaseActivity, type ActivityFields } from '../lib/activity'
import { generateGroupToken, newId, nextTimestamp } from '../lib/ids'
import type { ActivityAction, ActivityEntry, GeneralExpense, Group, LeftoverResolution, Menu, Participant, Purchase } from '../types/domain'
import { lastRebuild, rebuildCopy, reloadWithOthers, retryRebuild } from './copy'
import { createDevice } from './device'
import { connect, signIn } from './firebase'
import { ACTIVITY_PAGE, NoConnectionError, type ActivityFeed, type GroupSnapshot, type GroupState, type GroupStore, type SaveResult, type TrashKind } from './GroupStore'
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

const SUB_OF: Record<TrashKind, Exclude<Sub, 'participants'>> = {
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
/** Cuánto se espera la cuenta del servidor. */
const COUNT_MS = 10_000
/** Lo que el servidor ya contó puede estar todavía en camino. */
const ARRIVE_MS = 3_000

const EMPTY: GroupSnapshot = {
  group: { id: '', name: '', currency: 'ARS', centlessMode: true, createdAt: 0 },
  participants: [],
  purchases: [],
  menus: [],
  leftoverResolutions: [],
  generalExpenses: [],
}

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
  /** Las colecciones que el servidor ya dio por completas. */
  synced: Set<Sub>
  /**
   * Si lo de este equipo está completo, preguntado al servidor. `gone`: el grupo no existe. `damaged`: existe, pero la
   * copia de acá quedó mal y no se pudo rehacer. `failed`: no contestó; se vuelve a preguntar.
   */
  check: 'pending' | 'asking' | 'failed' | 'complete' | 'gone' | 'damaged'
  checkTimer?: ReturnType<typeof setTimeout>
  /** La persona en la que ya se dejó la marca de este equipo desde que se abrió el grupo. */
  marked?: string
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
  /** Se está rehaciendo la copia: lo que se guarde queda anotado y sale al recargar. */
  let held = false
  reloadWithOthers()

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
  const subPath = (token: string, sub: Sub | 'activity_log', id: string) => `groups/${token}/${sub}/${id}`

  function statusOf(entry: Entry, online: boolean): GroupState['status'] {
    if (entry.group === undefined) return online && !signInTrouble ? 'loading' : 'offline'
    if (entry.group === null) {
      if (entry.fromCache || entry.check === 'failed') return 'offline'
      if (entry.check === 'gone') return 'missing'
      return entry.check === 'damaged' ? 'damaged' : 'loading'
    }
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
    mark(entry)
  }

  /**
   * La marca de este equipo va en quien es ahora y en nadie más (spec 009, puntos 9 y 10). Se mira una vez por grupo
   * abierto y persona, y se escribe solo lo que falta. No deja línea de Actividad.
   */
  function mark(entry: Entry): void {
    if (!entry.data) return
    const { group, participants } = entry.data
    const meId = device.getMe(group.id)
    if (!meId || meId === entry.marked || !participants.some((p) => p.id === meId)) return
    const code = device.deviceCode()
    const changes = markChanges(participants, meId, code, entry.marked)
    entry.marked = meId
    if (changes.length === 0) return
    const ops = changes.map(({ id, change }): Op => ({ path: subPath(group.id, 'participants', id), type: change === 'add' ? 'union' : 'remove', data: { devices: code } }))
    // Entró el equipo habilitado: el nombre se vuelve a cerrar, en el mismo lote que la marca.
    const me = participants.find((p) => p.id === meId)
    if (me && nameStatus(me, code) === 'letIn') ops.push({ path: subPath(group.id, 'participants', meId), type: 'update', data: { letIn: false } })
    void write(ops)
  }

  /** Rearma el grupo cuando cambió su contenido. Antes de que hablen todos los oyentes no hay grupo. */
  function rebuild(entry: Entry): void {
    const { participants, purchases, menus, general_expenses, leftover_resolutions } = entry.docs
    if (!entry.group || !participants || !purchases || !menus || !general_expenses || !leftover_resolutions) {
      entry.data = null
      return
    }
    // Los eliminados no llegan a ninguna pantalla.
    entry.data = { group: entry.group, participants: participants.filter((p) => !p.deletedAt), purchases, menus, generalExpenses: general_expenses, leftoverResolutions: leftover_resolutions }
  }

  /**
   * Una vez por grupo abierto, cuando el equipo ya se cree al día: le pregunta al servidor cuánto hay, sin pasar por la
   * copia. Nada se borra de verdad, así que tener menos de lo que hay quiere decir que la copia quedó a medias.
   */
  async function inspect(token: string, entry: Entry): Promise<void> {
    if (entry.check !== 'pending' && entry.check !== 'failed') return
    if (entry.group === undefined || entry.fromCache || entry.synced.size < SUBS.length) return
    const settle = (check: Entry['check']) => {
      entry.check = check
      refresh(entry)
    }
    entry.check = 'asking'
    let counts: number[]
    try {
      counts = await Promise.race([
        Promise.all(SUBS.map(async (sub) => (await getCountFromServer(collection(db, 'groups', token, sub))).data().count)),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('El servidor no contestó')), COUNT_MS)),
      ])
    } catch (error) {
      if (entries.get(token) !== entry) return
      console.error('No se pudo comprobar si el grupo está completo', error)
      settle('failed')
      entry.checkTimer = setTimeout(() => void inspect(token, entry), RETRY_MS)
      return
    }
    const lacking = () => (entry.group === null && counts[SUBS.indexOf('participants')] > 0) || SUBS.some((sub, i) => (entry.docs[sub]?.length ?? 0) < counts[i])
    if (lacking()) await new Promise((resolve) => setTimeout(resolve, ARRIVE_MS))
    if (entries.get(token) !== entry) return
    const last = lastRebuild()
    if (!lacking() || last === 'done') return settle(entry.group === null ? 'gone' : 'complete')

    console.error('Lo guardado en este equipo quedó a medias')
    if (last === 'none' && (await rebuildCopy(db, hold))) return
    settle('damaged')
  }

  function hold(on: boolean): void {
    held = on
    if (!on) for (const ops of takeUnfinished()) void write(ops)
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
          if (!snap.metadata.fromCache) entry.synced.add(sub)
          refresh(entry)
          void inspect(token, entry)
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
            void inspect(token, entry)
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
    const entry: Entry = { group: undefined, fromCache: true, stale: false, rejected: false, docs: {}, pending: {}, synced: new Set(), check: 'pending', data: null, state: LOADING, listeners: new Set(), stop: null }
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
      clearTimeout(entry.checkTimer)
      entries.delete(token)
    }, RELEASE_MS)
  }

  /**
   * Termina cuando el cambio quedó en el equipo. La promesa de Firestore recién contesta con el servidor:
   * solo se la mira por si lo rechaza. La lectura local entra en la misma fila que la escritura, detrás.
   */
  async function write(ops: Op[]): Promise<void> {
    const done = note(ops)
    if (held) return
    const batch = writeBatch(db)
    for (const op of ops) {
      const ref = doc(db, op.path)
      if (op.type === 'set') batch.set(ref, op.data)
      else if (op.type === 'update') batch.update(ref, op.data)
      else {
        const change = op.type === 'union' ? arrayUnion : arrayRemove
        batch.update(ref, Object.fromEntries(Object.entries(op.data).map(([field, value]) => [field, change(value)])))
      }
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

  /** La línea de Actividad de un cambio: quién es la persona elegida en este equipo, si se sabe. */
  function line(token: string, fields: ActivityFields, actorId = device.getMe(token)): Op {
    const entry: ActivityEntry = { id: newId(), at: nextTimestamp(), actorId: actorId ?? null, ...fields }
    return { path: subPath(token, 'activity_log', entry.id), type: 'set', data: entry }
  }

  /** El grupo como lo conoce este equipo, para armar el título y el monto de la línea. */
  const known = (token: string): GroupSnapshot => entries.get(token)?.data ?? EMPTY
  const findDoc = <K extends Sub>(token: string, sub: K, id: string) => (entries.get(token)?.docs[sub] as Docs[K][] | undefined)?.find((d) => d.id === id)

  function activityOf(token: string, sub: Exclude<Sub, 'participants'>, action: ActivityAction, d: Docs[Exclude<Sub, 'participants'>]): ActivityFields {
    const input = known(token)
    if (sub === 'purchases') return purchaseActivity(action, d as Purchase)
    if (sub === 'menus') return menuActivity(action, input, d as Menu)
    if (sub === 'general_expenses') return entryActivity(action, input, d as GeneralExpense)
    return leftoverActivity(action, input, d as LeftoverResolution)
  }

  /**
   * Alta o edición, con su línea en el mismo lote. Si choca con lo último que conoce el equipo no escribe nada:
   * ni el cambio ni la línea.
   */
  async function save<K extends Exclude<Sub, 'participants'>>(token: string, sub: K, next: Docs[K], opened?: Docs[K], action?: ActivityAction): Promise<SaveResult<Docs[K]>> {
    const current = findDoc(token, sub, next.id)
    if (opened && current && !sameContent(current, opened)) return { saved: false, current }
    const fields = activityOf(token, sub, action ?? (current ? 'edit' : 'create'), next)
    await write([{ path: subPath(token, sub, next.id), type: 'set', data: next }, line(token, fields)])
    return { saved: true }
  }

  /** Borrar o restaurar: cambia solo `deletedAt`, y anota el título y el monto que tenía. */
  function setDeleted(token: string, kind: TrashKind, id: string, deletedAt: number | null) {
    const sub = SUB_OF[kind]
    const ops: Op[] = [{ path: subPath(token, sub, id), type: 'update', data: { deletedAt } }]
    const d = findDoc(token, sub, id)
    // El monto es el que tenía en la lista: un menú en la papelera no cuesta nada para el motor.
    if (d) ops.push(line(token, activityOf(token, sub, deletedAt === null ? 'restore' : 'delete', { ...d, deletedAt: null })))
    return write(ops)
  }


  /**
   * Actividad (spec 006, D7): nada se lee del registro hasta que se abre la sección. Mientras está abierta escucha
   * las últimas `ACTIVITY_PAGE` líneas; `more` trae las `ACTIVITY_PAGE` anteriores una sola vez, sin escucharlas.
   * Las líneas nunca se borran: lo que ya se vio queda aunque salga de la ventana de las últimas.
   */
  function watchActivity(token: string, listener: (feed: ActivityFeed) => void) {
    const log = collection(db, 'groups', token, 'activity_log')
    const seen = new Map<string, QueryDocumentSnapshot>()
    let feed: ActivityFeed = { status: 'loading', entries: [], hasMore: false, loadingMore: false }
    let stopped = false
    let off: (() => void) | null = null
    let pagedOnce = false

    const publish = (patch: Partial<ActivityFeed>) => {
      if (stopped) return
      const entries = [...seen.values()].map((d) => d.data() as ActivityEntry).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))
      feed = { ...feed, ...patch, entries }
      listener(feed)
    }
    const oldest = () => [...seen.values()].reduce<QueryDocumentSnapshot | null>((o, d) => {
      if (!o) return d
      const a = d.data() as ActivityEntry
      const b = o.data() as ActivityEntry
      return a.at < b.at || (a.at === b.at && a.id < b.id) ? d : o
    }, null)

    void signedIn.then(() => {
      if (stopped) return
      off = onSnapshot(
        query(log, orderBy('at', 'desc'), limit(ACTIVITY_PAGE)),
        (snap) => {
          for (const d of snap.docs) seen.set(d.id, d)
          publish({ status: 'ready', hasMore: pagedOnce ? feed.hasMore : snap.size === ACTIVITY_PAGE })
        },
        (error) => {
          console.error('No se pudo leer la actividad', error)
          publish({ status: 'failed' })
        },
      )
    })

    return {
      async more() {
        const cursor = oldest()
        if (!cursor || feed.loadingMore) return
        publish({ loadingMore: true })
        try {
          const page = await getDocs(query(log, orderBy('at', 'desc'), startAfter(cursor), limit(ACTIVITY_PAGE)))
          for (const d of page.docs) seen.set(d.id, d)
          pagedOnce = true
          publish({ loadingMore: false, hasMore: page.size === ACTIVITY_PAGE })
        } catch (error) {
          console.error('No se pudo leer más actividad', error)
          publish({ loadingMore: false })
        }
      },
      stop() {
        stopped = true
        off?.()
      },
    }
  }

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
      const participants = participantNames.map((n): Participant => ({ id: participantId(), name: n, defaultWeight: 1, active: true }))
      const adminId = participants[0].id
      const group: Group = { id: token, name, currency: 'ARS', centlessMode: true, createdAt: Date.now(), adminId }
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
      device.setMe(token, adminId)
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

    renameGroup: (token, name) => write([{ path: groupPath(token), type: 'update', data: { name } }, line(token, groupActivity(token, name))]),
    setAdmin(token, id) {
      const name = findDoc(token, 'participants', id)?.name ?? ''
      return write([{ path: groupPath(token), type: 'update', data: { adminId: id } }, line(token, adminActivity({ id, name }))])
    },
    async addParticipant(token, name, options) {
      const participant: Participant = { id: participantId(), name, defaultWeight: 1, active: true }
      // Quien se suma desde «¿Quién sos?» todavía no está elegido en este equipo: la línea es suya.
      const actor = options?.joining ? participant.id : undefined
      await write([{ path: subPath(token, 'participants', participant.id), type: 'set', data: participant }, line(token, participantActivity('create', participant), actor)])
      return participant
    },
    updateParticipant(token, id, fields) {
      const before = findDoc(token, 'participants', id)
      const ops: Op[] = [{ path: subPath(token, 'participants', id), type: 'update', data: fields }]
      const name = fields.name ?? before?.name ?? ''
      if (fields.name !== undefined && fields.name !== before?.name) ops.push(line(token, participantActivity('rename', { id, name })))
      if (fields.active !== undefined && fields.active !== before?.active) ops.push(line(token, participantActivity(fields.active ? 'reactivate' : 'deactivate', { id, name })))
      return write(ops)
    },

    removeParticipant(token, id, { menuIds, resolutionIds }) {
      const name = findDoc(token, 'participants', id)?.name ?? ''
      return write([
        { path: subPath(token, 'participants', id), type: 'update', data: { active: false, deletedAt: Date.now() } },
        ...menuIds.map((m): Op => ({ path: subPath(token, 'menus', m), type: 'remove', data: { dinerIds: id } })),
        ...resolutionIds.map((r): Op => ({ path: subPath(token, 'leftover_resolutions', r), type: 'remove', data: { participantIds: id } })),
        line(token, participantActivity('delete', { id, name })),
      ])
    },

    savePurchase: (token, purchase, opened) => save(token, 'purchases', purchase, opened),
    saveMenu: (token, menu, opened) => save(token, 'menus', menu, opened),
    saveGeneralExpense: (token, expense, opened) => save(token, 'general_expenses', expense, opened),
    async markPaid(token, transfer) {
      await save(token, 'general_expenses', transfer, undefined, 'mark_paid')
    },
    async saveLeftoverResolution(token, resolution) {
      await save(token, 'leftover_resolutions', resolution)
    },

    remove: (token, kind, id) => setDeleted(token, kind, id, Date.now()),
    restore: (token, kind, id) => setDeleted(token, kind, id, null),

    watchActivity,
    retryCopy: retryRebuild,

    ...device,
  }
}
