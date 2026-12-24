import { Avatar } from '@/components/Avatar'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import type { Participant } from '@/types/domain'

interface Props {
  /** Los nombres en uso: los demás ya se pueden elegir. */
  people: Participant[]
  onChange: (id: string, letIn: boolean) => void
  onClose: () => void
}

/**
 * «Habilitar otro equipo»: un nombre en uso está cerrado, y desde acá quien administra deja entrar un equipo más. Va en un
 * panel y no en cada fila de Ajustes para que la lista siga compacta (spec 007, C84).
 */
export function LetInPanel({ people, onChange, onClose }: Props) {
  return (
    <FormDrawer open onClose={onClose} title="Habilitar otro equipo">
      <div className="space-y-4 pb-2">
        <p className="text-muted-foreground">Para quien cambió de celular o quiere entrar también desde otro. Entra un equipo más y el nombre se vuelve a cerrar solo.</p>
        <ul className="surface divide-y overflow-clip">
          {people.map((p) => (
            <li key={p.id} aria-label={p.name} className="flex min-h-14 items-center gap-3 px-3 py-1.5">
              <Avatar person={p} className="size-9 text-sm" />
              <div className="min-w-0 flex-1 leading-tight">
                <p className="font-medium wrap-anywhere">{p.name}</p>
                {p.letIn ? <p className="text-[13px] text-muted-foreground">Puede entrar un equipo más</p> : null}
              </div>
              {p.letIn ? (
                <Button variant="ghost" size="sm" onClick={() => onChange(p.id, false)} aria-label={`Cancelar otro equipo para ${p.name}`}>
                  Cancelar
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => onChange(p.id, true)} aria-label={`Habilitar otro equipo para ${p.name}`}>
                  Habilitar
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </FormDrawer>
  )
}
