import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import type { GroupState, GroupStore, RecentGroup } from './GroupStore'

const StoreContext = createContext<GroupStore | null>(null)

export function StoreProvider({ store, children }: { store: GroupStore; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useStore(): GroupStore {
  const store = useContext(StoreContext)
  if (!store) throw new Error('Falta el StoreProvider')
  return store
}

/** El grupo, siempre al día: se vuelve a dibujar en cada cambio del store. */
export function useGroupState(token: string): GroupState {
  const store = useStore()
  return useSyncExternalStore(
    (listener) => store.subscribe(token, listener),
    () => store.getState(token),
  )
}

export function useRecent(): RecentGroup[] {
  const store = useStore()
  return useSyncExternalStore(
    (listener) => store.subscribeRecent(listener),
    () => store.listRecent(),
  )
}
