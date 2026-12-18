import { CloudOff } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Arriba de todo mientras no hay señal, o si el servidor no aceptó algo. La región está siempre, para que se anuncie. */
export function ConnectionNotice({ online, rejected, className }: { online: boolean; rejected: boolean; className?: string }) {
  return (
    <div aria-live="polite" className={cn((!online || rejected) && 'border-b-2 border-warn-border bg-warn px-4 py-2 text-sm text-warn-foreground', className)}>
      {!online ? (
        <p className="flex items-start gap-2">
          <CloudOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Sin conexión.</strong> Lo que cargues queda en este equipo y se sube solo cuando vuelva.
          </span>
        </p>
      ) : null}
      {rejected ? <p>Un cambio no se pudo guardar y se deshizo. Revisá la lista y volvé a cargarlo.</p> : null}
    </div>
  )
}
