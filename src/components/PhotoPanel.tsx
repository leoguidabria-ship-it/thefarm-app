import { useRef, useState } from 'react'
import { Avatar } from '@/components/Avatar'
import { ErrorNote } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { shrinkPhoto } from '@/components/shrinkPhoto'
import { Button } from '@/components/ui/button'
import { shownPhoto } from '@/lib/avatar'
import type { Participant } from '@/types/domain'

/** La foto de una persona: elegirla, ver cómo queda y guardarla, o sacarla (spec 009, puntos 3 y 4). */
export function PhotoPanel({ person, onSave, onClose }: { person: Participant; onSave: (avatar: string | null) => void; onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const choose = async (chosen: File | undefined) => {
    if (!chosen) return
    setError(null)
    setDraft(null)
    try {
      setDraft(await shrinkPhoto(chosen))
    } catch {
      setError('No se pudo abrir ese archivo como imagen. Elegí una foto.')
    }
  }

  return (
    <FormDrawer
      open
      onClose={onClose}
      title={`Foto de ${person.name}`}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          {draft ? (
            <Button className="flex-1" onClick={() => onSave(draft)}>
              Guardar
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col items-center gap-3">
        <Avatar person={draft ? { ...person, avatar: draft } : person} className="size-40 text-6xl" />
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void choose(e.target.files?.[0])
            // Así elegir otra vez el mismo archivo vuelve a avisar.
            e.target.value = ''
          }}
        />
        <Button variant="secondary" className="w-full" onClick={() => file.current?.click()}>
          Elegir foto
        </Button>
        {shownPhoto(person.avatar) && !draft ? (
          <Button variant="outline" className="w-full" onClick={() => onSave(null)}>
            Quitar foto
          </Button>
        ) : null}
        <ErrorNote message={error} />
      </div>
    </FormDrawer>
  )
}
