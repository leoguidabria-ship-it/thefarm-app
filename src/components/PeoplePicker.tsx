import { useId, useState, type ReactNode } from 'react'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/ui/button'
import { usedByOthers } from '@/lib/avatar'
import { cn } from '@/lib/utils'
import type { Participant } from '@/types/domain'

interface Props {
  people: Participant[]
  /** Quién es este equipo ahora, si ya lo dijo. Volver a elegirse no avisa. */
  meId: string | null
  /** El código de este equipo: su marca no cuenta como «en uso». */
  myCode: string
  onPick: (id: string) => void
  /** Lo que va debajo de la lista; no se ve mientras se pregunta. */
  children?: ReactNode
}

/**
 * La lista de «¿Quién sos?», al entrar y en Ajustes. Un nombre que ya usa otro equipo dice «en uso» y, al tocarlo, se
 * pregunta antes de entrar (spec 009). Es un aviso, no una traba (D8).
 */
export function PeoplePicker({ people, meId, myCode, onPick, children }: Props) {
  const [askingId, setAskingId] = useState<string | null>(null)
  const id = useId()
  const asking = people.find((p) => p.id === askingId)

  if (asking) {
    return (
      <div role="alertdialog" aria-labelledby={`${id}-name`} aria-describedby={`${id}-question`} className="surface space-y-4 p-4">
        <div className="flex items-center gap-3">
          <Avatar person={asking} className="size-14 text-xl" />
          <p id={`${id}-name`} className="min-w-0 text-lg font-bold wrap-anywhere">
            {asking.name}
          </p>
        </div>
        <p id={`${id}-question`}>Ya lo está usando otro celular. ¿Sos vos?</p>
        <div className="space-y-2">
          <Button className="w-full" onClick={() => onPick(asking.id)}>
            Sí, soy yo
          </Button>
          <Button variant="outline" className="w-full" onClick={() => setAskingId(null)} autoFocus>
            Elegir otro nombre
          </Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <ul className="space-y-2">
        {people.map((p) => {
          const taken = usedByOthers(p.devices, myCode)
          const mine = p.id === meId
          return (
            <li key={p.id}>
              <Button
                variant={mine ? 'default' : 'outline'}
                className="min-h-12 w-full justify-start gap-3 pl-1"
                // El botón se llama como la persona: el círculo y «en uso» no entran en el nombre; «en uso» es su descripción.
                aria-describedby={taken ? `${id}-${p.id}` : undefined}
                onClick={() => (taken && !mine ? setAskingId(p.id) : onPick(p.id))}
              >
                <Avatar person={p} />
                <span className="min-w-0 flex-1 truncate text-left">{p.name}</span>
                {taken ? (
                  <span id={`${id}-${p.id}`} aria-hidden="true" className={cn('text-[13px] font-normal', !mine && 'text-muted-foreground')}>
                    en uso
                  </span>
                ) : null}
              </Button>
            </li>
          )
        })}
      </ul>
      {children}
    </>
  )
}
