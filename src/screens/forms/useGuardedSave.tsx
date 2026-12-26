import { useRef, useState } from 'react'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import type { SaveResult } from '@/data/GroupStore'
import { useGroup } from '../GroupContext'

interface Options<T> {
  /** Guarda; con `opened`, solo si nadie lo cambió desde entonces. */
  write: (next: T, opened?: T) => Promise<SaveResult<T>>
  /** Cómo se llama esto en la lista. */
  titleOf: (doc: T) => string
  /** Lo que se avisa al guardar: «Compra guardada». */
  saved: string
  /** Cierra el formulario. */
  onClose: () => void
  /** «Ver lo nuevo»: el formulario descarta lo propio y sigue con la versión actual. */
  onReload: (current: T) => void
}

/**
 * Guardar cuidando que otra persona no lo haya cambiado mientras se editaba (spec 004, D3).
 * `notice` se dibuja al lado del formulario, que sigue montado debajo con lo propio.
 */
export function useGuardedSave<T extends { deletedAt?: number | null }>({ write, titleOf, saved, onClose, onReload }: Options<T>) {
  const { online, announce } = useGroup()
  const [clash, setClash] = useState<{ mine: T; opened: T; current: T } | null>(null)
  // Se marcan en el momento, antes de que React redibuje: un segundo toque en «Guardar» se compararía
  // con lo propio, y un Esc recién abierto el aviso le llegaría al formulario (ver G10).
  const clashing = useRef(false)
  const busy = useRef(false)

  const dismiss = () => {
    clashing.current = false
    setClash(null)
  }

  const save = async (mine: T, opened?: T) => {
    if (busy.current) return
    busy.current = true
    try {
      const result = await write(mine, opened)
      if (result.saved) {
        // Sin señal quedó acá y todavía no lo ve nadie más.
        announce(online ? saved : `${saved} en este equipo`)
        return onClose()
      }
      clashing.current = true
      setClash({ mine, opened: opened as T, current: result.current })
    } finally {
      busy.current = false
    }
  }

  const trashed = Boolean(clash?.current.deletedAt)
  const seeNew = () => {
    const current = clash?.current
    dismiss()
    // Si ahora está en la papelera no hay nada para editar: se vuelve a la lista, que ya es la nueva.
    if (!current || trashed) onClose()
    else onReload(current)
  }

  const notice = clash ? (
    <FormDrawer
      open
      onClose={dismiss}
      title={`${titleOf(clash.opened)} cambió mientras lo editabas`}
      footer={
        <div className="flex w-full min-w-0 flex-col gap-2">
          <Button variant="outline" className="w-full" onClick={seeNew}>
            Ver lo nuevo
          </Button>
          <Button className="w-full" onClick={() => void save(clash.mine)}>
            Guardar lo mío
          </Button>
        </div>
      }
    >
      <p>{trashed ? 'Otra persona lo mandó a la papelera.' : 'Otra persona guardó cambios. Todavía no se guardó lo tuyo.'}</p>
      <ul className="list-disc space-y-2 pl-5">
        <li>
          <strong>Ver lo nuevo:</strong> {trashed ? 'queda en la papelera y se pierde lo que cambiaste vos.' : 'abre cómo quedó y se pierde lo que cambiaste vos.'}
        </li>
        <li>
          <strong>Guardar lo mío:</strong> {trashed ? 'vuelve a la lista, como lo tenés vos.' : 'queda como lo tenés vos y se pierde lo que cambió la otra persona.'}
        </li>
      </ul>
    </FormDrawer>
  ) : null

  return { save, notice, isClashing: () => clashing.current, dismiss }
}
