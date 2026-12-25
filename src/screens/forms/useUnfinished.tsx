import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { readUnfinished, writeUnfinished } from '@/data/device'
import { sameContent } from '@/data/same'
import { useGroup } from '../GroupContext'

interface Options<T, D> {
  /** Qué formulario es: `purchase`, `menu`… o, si se está editando, eso y el id del documento. */
  form: string
  editing?: T
  toDraft: (doc: T) => D
  /** Con qué arranca uno nuevo. */
  blank: () => D
}

/**
 * Lo escrito en un formulario, que se guarda en este equipo con cada cambio: cerrarlo sin querer, volver atrás o cambiar
 * de sección no lo pierde. Al abrir el mismo formulario sigue donde quedó. Se borra con `forget`: al guardar, al
 * cancelar y al mandar el documento a la papelera.
 */
export function useUnfinished<T, D>({ form, editing, toDraft, blank }: Options<T, D>) {
  const { token, meId } = useGroup()
  const [saved] = useState(() => readUnfinished<T, D>(token, meId, form))
  const [restored, setRestored] = useState(saved !== null)
  // Lo que se está editando, tal como se abrió: con eso se compara al guardar.
  const [opened, setOpened] = useState(saved ? saved.opened : editing)
  // El punto de partida: si lo escrito es igual a esto, no hay nada a medias.
  const [start, setStart] = useState<D>(() => (opened ? toDraft(opened) : blank()))
  const [draft, setDraft] = useState<D>(() => saved?.draft ?? start)

  useEffect(() => {
    writeUnfinished(token, meId, form, sameContent(draft, start) ? null : { draft, opened })
  }, [token, meId, form, draft, start, opened])

  /** Descarta lo escrito y sigue con ese documento; sin él, con uno nuevo. */
  const restart = (doc?: T) => {
    const next = doc ? toDraft(doc) : blank()
    setOpened(doc)
    setStart(next)
    setDraft(next)
    setRestored(false)
  }
  const forget = () => writeUnfinished(token, meId, form, null)

  return { draft, setDraft, opened, restored, restart, forget }
}

/** Arriba del formulario, cuando se abre con lo que había quedado a medias. */
export function RestoredNote({ editing, onDiscard }: { editing?: boolean; onDiscard: () => void }) {
  return (
    <div role="status" className="flex items-center justify-between gap-2 rounded-lg bg-secondary py-1 pl-3 pr-1 text-sm text-secondary-foreground">
      <span className="font-medium">{editing ? 'Tenés cambios sin guardar.' : 'Seguís donde habías quedado.'}</span>
      <Button variant="ghost" size="sm" className="shrink-0 underline underline-offset-2 hover:bg-transparent" onClick={onDiscard}>
        {editing ? 'Descartarlos' : 'Empezar de cero'}
      </Button>
    </div>
  )
}
