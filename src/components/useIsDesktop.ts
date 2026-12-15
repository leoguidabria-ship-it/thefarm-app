import { useSyncExternalStore } from 'react'

/** El corte de la versión de computadora (spec 003, D2). Igual al `lg:` de Tailwind (64rem). */
export const DESKTOP_QUERY = '(min-width: 64rem)'

function subscribe(listener: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY)
  mq.addEventListener('change', listener)
  return () => mq.removeEventListener('change', listener)
}

/** Verdadero desde 1024 px de ancho: barra lateral, dos columnas y ventanas centradas. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(DESKTOP_QUERY).matches)
}
