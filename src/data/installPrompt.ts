// El instalador del navegador (spec 006, punto 10). Chrome avisa una sola vez que se puede instalar, y suele hacerlo
// antes de que exista Ajustes: `main.tsx` importa esto al arrancar y el aviso queda guardado hasta que haga falta.
import { useSyncExternalStore } from 'react'

/** Todavía no está en los tipos de TypeScript: solo lo tienen los navegadores basados en Chromium. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

let offer: BeforeInstallPromptEvent | null = null
let justInstalled = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault() // sin el cartel propio del navegador: se instala desde Ajustes
  offer = e as BeforeInstallPromptEvent
  notify()
})
window.addEventListener('appinstalled', () => {
  offer = null
  justInstalled = true
  notify()
})

/** El instalador, si el navegador lo ofreció. Sirve una sola vez. */
export function useInstallOffer(): (() => void) | null {
  const current = useSyncExternalStore(subscribe, () => offer)
  if (!current) return null
  return () => {
    offer = null
    notify()
    void current.prompt()
  }
}

/** Verdadero en la app instalada, o en la pestaña desde la que se la acaba de instalar. */
export function useInstalled(): boolean {
  const installed = useSyncExternalStore(subscribe, () => justInstalled)
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
  return installed || standalone
}
