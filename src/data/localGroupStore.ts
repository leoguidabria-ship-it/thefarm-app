// GroupStore sobre el almacenamiento local del navegador (spec 002, D1). Un grupo por clave de
// documento y una clave por subcolección, como en Firestore:
//   thefarm/groups/{token}                        documento del grupo
//   thefarm/groups/{token}/participants           { [id]: Participant }
//   thefarm/groups/{token}/purchases              { [id]: Purchase }
//   thefarm/groups/{token}/menus                  { [id]: Menu }
//   thefarm/groups/{token}/general_expenses       { [id]: GeneralExpense }
//   thefarm/groups/{token}/leftover_resolutions   { [id]: LeftoverResolution }
//   thefarm/me/{token}                            quién sos en ese grupo
//   thefarm/recent                                grupos recientes del equipo
// Este es el único archivo de la app que toca el almacenamiento del navegador.
import { generateGroupToken, newId } from '../lib/ids'
import type { GeneralExpense, Group, LeftoverResolution, Menu, Participant, Purchase } from '../types/domain'
import type { GroupSnapshot, GroupStore, RecentGroup, TrashKind } from './GroupStore'

const P = 'thefarm/'
const docKey = (token: string) => `${P}groups/${token}`
const subKey = (token: string, sub: Collection) => `${P}groups/${token}/${sub}`
const meKey = (token: string) => `${P}me/${token}`
const RECENT_KEY = `${P}recent`
const MAX_RECENT = 20

type Collection = 'participants' | 'purchases' | 'menus' | 'general_expenses' | 'leftover_resolutions'
type Docs<T> = Record<string, T>

const COLLECTION_OF: Record<TrashKind, Collection> = {
  purchase: 'purchases',
  menu: 'menus',
  expense: 'general_expenses',
  resolution: 'leftover_resolutions',
}

function readJson<T>(key: string, fallback: T): T {
  const raw = window.localStorage.getItem(key)
  if (raw === null) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  window.localStorage.setItem(key, JSON.stringify(value))
}

export function createLocalGroupStore(): GroupStore {
  const cache = new Map<string, GroupSnapshot | null>()
  const listeners = new Map<string, Set<() => void>>()
  const recentListeners = new Set<() => void>()
  let recentCache: RecentGroup[] | null = null

  const notify = (token: string) => {
    cache.delete(token)
    listeners.get(token)?.forEach((l) => l())
  }
  const notifyRecent = () => {
    recentCache = null
    recentListeners.forEach((l) => l())
  }

  // Otra pestaña del mismo navegador escribió: se vuelve a leer.
  window.addEventListener('storage', (e) => {
    if (e.key === null) {
      for (const token of listeners.keys()) notify(token)
      notifyRecent()
      return
    }
    if (e.key === RECENT_KEY) notifyRecent()
    const m = /^thefarm\/groups\/([^/]+)/.exec(e.key)
    if (m) notify(m[1])
  })

  const load = <T>(token: string, sub: Collection): Docs<T> => readJson<Docs<T>>(subKey(token, sub), {})
  const values = <T>(docs: Docs<T>): T[] => Object.values(docs)

  function read(token: string): GroupSnapshot | null {
    const group = readJson<Group | null>(docKey(token), null)
    if (!group) return null
    return {
      group,
      participants: values(load<Participant>(token, 'participants')),
      purchases: values(load<Purchase>(token, 'purchases')),
      menus: values(load<Menu>(token, 'menus')),
      generalExpenses: values(load<GeneralExpense>(token, 'general_expenses')),
      leftoverResolutions: values(load<LeftoverResolution>(token, 'leftover_resolutions')),
    }
  }

  function put<T extends { id: string }>(token: string, sub: Collection, doc: T): void {
    const docs = load<T>(token, sub)
    docs[doc.id] = doc
    writeJson(subKey(token, sub), docs)
    notify(token)
  }

  function mark(token: string, kind: TrashKind, id: string, deletedAt: number | null): void {
    const sub = COLLECTION_OF[kind]
    const docs = load<{ id: string; deletedAt?: number | null }>(token, sub)
    if (!docs[id]) return
    docs[id] = { ...docs[id], deletedAt }
    writeJson(subKey(token, sub), docs)
    notify(token)
  }

  const store: GroupStore = {
    async createGroup({ name, participantNames }) {
      const token = generateGroupToken()
      const group: Group = { id: token, name, currency: 'ARS', centlessMode: true, createdAt: Date.now() }
      const participants: Docs<Participant> = {}
      for (const n of participantNames) {
        const id = newId()
        participants[id] = { id, name: n, defaultWeight: 1, active: true }
      }
      writeJson(docKey(token), group)
      writeJson(subKey(token, 'participants'), participants)
      notify(token)
      return read(token) as GroupSnapshot
    },

    getSnapshot(token) {
      if (!cache.has(token)) cache.set(token, read(token))
      return cache.get(token) ?? null
    },

    subscribe(token, listener) {
      if (!listeners.has(token)) listeners.set(token, new Set())
      listeners.get(token)?.add(listener)
      return () => {
        listeners.get(token)?.delete(listener)
      }
    },

    async renameGroup(token, name) {
      const group = readJson<Group | null>(docKey(token), null)
      if (!group) return
      writeJson(docKey(token), { ...group, name })
      notify(token)
    },

    async addParticipant(token, name) {
      const participant: Participant = { id: newId(), name, defaultWeight: 1, active: true }
      put(token, 'participants', participant)
      return participant
    },

    async updateParticipant(token, id, patch) {
      const docs = load<Participant>(token, 'participants')
      if (!docs[id]) return
      docs[id] = { ...docs[id], ...patch }
      writeJson(subKey(token, 'participants'), docs)
      notify(token)
    },

    async savePurchase(token, purchase) {
      put(token, 'purchases', purchase)
    },
    async saveMenu(token, menu) {
      put(token, 'menus', menu)
    },
    async saveGeneralExpense(token, expense) {
      put(token, 'general_expenses', expense)
    },
    async saveLeftoverResolution(token, resolution) {
      put(token, 'leftover_resolutions', resolution)
    },

    async remove(token, kind, id) {
      mark(token, kind, id, Date.now())
    },
    async restore(token, kind, id) {
      mark(token, kind, id, null)
    },

    getMe(token) {
      return window.localStorage.getItem(meKey(token))
    },
    setMe(token, participantId) {
      window.localStorage.setItem(meKey(token), participantId)
      notify(token)
    },

    listRecent() {
      if (recentCache === null) recentCache = readJson<RecentGroup[]>(RECENT_KEY, [])
      return recentCache
    },
    touchRecent(token, name) {
      const rest = store.listRecent().filter((r) => r.token !== token)
      writeJson(RECENT_KEY, [{ token, name, openedAt: Date.now() }, ...rest].slice(0, MAX_RECENT))
      notifyRecent()
    },
    subscribeRecent(listener) {
      recentListeners.add(listener)
      return () => {
        recentListeners.delete(listener)
      }
    },
  }
  return store
}
