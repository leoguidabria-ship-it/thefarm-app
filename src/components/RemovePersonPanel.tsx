import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import type { Removal } from '@/lib/people'

/** Antes de eliminar a alguien del grupo: de qué menús sale y qué pasa con su parte, o por qué no se puede. */
export function RemovePersonPanel({ name, removal, onRemove, onClose }: { name: string; removal: Removal; onRemove: () => void; onClose: () => void }) {
  const { blocked, titles } = removal
  return (
    <FormDrawer
      open
      onClose={onClose}
      title={blocked ? `No se puede eliminar a ${name}` : `Eliminar a ${name}`}
      footer={
        blocked ? (
          <Button className="flex-1" onClick={onClose}>
            Entendido
          </Button>
        ) : (
          <>
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancelar
            </Button>
            <Button variant="destructive" className="flex-1" onClick={onRemove}>
              Eliminar
            </Button>
          </>
        )
      }
    >
      {blocked ? (
        <p>{blocked}</p>
      ) : (
        <>
          <p>Deja de verse en el grupo, para todos. No se puede deshacer.</p>
          {titles.length > 0 ? (
            <div className="space-y-2">
              <p>También sale de acá, y su parte del costo se reparte entre los demás:</p>
              <ul className="surface divide-y overflow-clip">
                {titles.map((t, i) => (
                  <li key={i} className="px-3 py-2.5 text-[15px] leading-tight wrap-anywhere">
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </FormDrawer>
  )
}
