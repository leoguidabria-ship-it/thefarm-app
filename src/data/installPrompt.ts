// El instalador del navegador (spec 006, punto 10). Chrome avisa una sola vez que se puede instalar, y suele hacerlo
// antes de que exista la pantalla que lo ofrece: `main.tsx` importa esto al arrancar y el aviso queda guardado hasta que haga falta.
import { useSyncExternalStore } from 'react'
import { installMode, type InstallEnv, type InstallMode } from '@/lib/install'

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
  e.preventDefault() // sin el cartel propio del navegador: lo ofrece la app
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

/** Se está usando la app instalada (abierta desde su ícono). */
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

/** Lo que hace falta para decidir qué ofrecer en este equipo, y el instalador si el navegador lo dio. */
export function useInstall(): { env: InstallEnv; mode: InstallMode; install: (() => void) | null } {
  const install = useInstallOffer()
  const justDone = useSyncExternalStore(subscribe, () => justInstalled)
  // `installed`: en la app instalada, o en la pestaña desde la que se la acaba de instalar.
  const env = { installed: justDone || isStandalone(), offered: install !== null, userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints }
  return { env, mode: installMode(env), install }
}
