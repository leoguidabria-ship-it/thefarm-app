import { Check } from 'lucide-react'
import { useEffect } from 'react'

/** Lo que dura a la vista. No hay nada para tocar ni para decidir: lo guardado ya está en la lista. */
const SHOWN_MS = 4000

/**
 * «Compra guardada»: un aviso corto que se va solo. Flota encima de la barra de abajo, no mueve nada y deja pasar los
 * toques. La región está siempre, para que se anuncie.
 */
export function SavedNotice({ saved, onDone }: { saved: { text: string } | null; onDone: () => void }) {
  // Cada guardado es un objeto nuevo: dos seguidos con el mismo texto vuelven a contar desde cero.
  useEffect(() => {
    if (!saved) return
    const timer = setTimeout(onDone, SHOWN_MS)
    return () => clearTimeout(timer)
  }, [saved, onDone])

  return (
    <div aria-live="polite" data-testid="saved-notice" className="pointer-events-none fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 lg:bottom-6 lg:left-60">
      {saved ? (
        <p className="flex min-h-11 items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-[15px] leading-tight font-semibold text-background">
          <Check className="size-4 shrink-0" aria-hidden="true" />
          {saved.text}
        </p>
      ) : null}
    </div>
  )
}
