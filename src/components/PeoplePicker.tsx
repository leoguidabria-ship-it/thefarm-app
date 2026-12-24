import { useId, useState, type ReactNode } from 'react'
import { Avatar } from '@/components/Avatar'
import { Button } from '@/components/ui/button'
import { letInHelp, nameStatus } from '@/lib/avatar'
import { cn } from '@/lib/utils'
import type { Participant } from '@/types/domain'

interface Props {
  people: Participant[]
  /** Quién es este equipo ahora, si ya lo dijo. Volver a elegirse siempre se puede. */
  meId: string | null
  /** El código de este equipo: un nombre con su marca no está ocupado para él. */
  myCode: string
  /** Quien habilita otro equipo; `null` si el grupo no tiene administrador. */
  admin: Pick<Participant, 'id' | 'name'> | null
  onPick: (id: string) => void
  /** Lo que va debajo de la lista; no se ve mientras se muestra un nombre ocupado. */
  children?: ReactNode
}

/**
 * La lista de «¿Quién sos?», al entrar y en Ajustes. Un nombre que ya usa otro equipo dice «en uso» y no se puede
 * elegir: al tocarlo se explica cómo entrar si es el propio. Si lo habilitan mientras se mira, aparece «Entrar».
 */
export function PeoplePicker({ people, meId, myCode, admin, onPick, children }: Props) {
  const [askingId, setAskingId] = useState<string | null>(null)
  const id = useId()
  const asking = people.find((p) => p.id === askingId)

  if (asking) {
    const taken = nameStatus(asking, myCode) === 'taken'
    return (
      <div role="alertdialog" aria-labelledby={`${id}-name`} aria-describedby={`${id}-reason`} className="surface space-y-4 p-4">
        <div className="flex items-center gap-3">
          <Avatar person={asking} className="size-14 text-xl" />
          <p id={`${id}-name`} className="min-w-0 text-lg font-bold wrap-anywhere">
            {asking.name}
          </p>
        </div>
        <div id={`${id}-reason`} aria-live="polite" className="space-y-1">
          {taken ? (
            <>
              <p className="font-medium">Ya lo está usando otro equipo.</p>
              <p className="text-muted-foreground">{letInHelp(asking.id, meId, admin)}</p>
            </>
          ) : (
            <p className="font-medium">Listo, ya podés entrar.</p>
          )}
        </div>
        <div className="space-y-2">
          {taken ? null : (
            <Button className="w-full" onClick={() => onPick(asking.id)}>
              Entrar
            </Button>
          )}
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
          const mine = p.id === meId
          const status = mine ? 'free' : nameStatus(p, myCode)
          const taken = status === 'taken'
          return (
            <li key={p.id}>
              <Button
                variant={mine ? 'default' : 'outline'}
                className={cn('min-h-12 w-full justify-start gap-3 pl-1', taken && 'bg-muted text-muted-foreground')}
                // El botón se llama como la persona: el círculo y «en uso» no entran en el nombre; «en uso» es su descripción.
                aria-describedby={status === 'free' ? undefined : `${id}-${p.id}`}
                onClick={() => (taken ? setAskingId(p.id) : onPick(p.id))}
              >
                <Avatar person={p} className={taken ? 'grayscale' : undefined} />
                <span className="min-w-0 flex-1 truncate text-left">{p.name}</span>
                {status === 'free' ? null : (
                  <span id={`${id}-${p.id}`} aria-hidden="true" className="text-[13px] font-normal text-muted-foreground">
                    {taken ? 'en uso' : 'habilitado'}
                  </span>
                )}
              </Button>
            </li>
          )
        })}
      </ul>
      {children}
    </>
  )
}
