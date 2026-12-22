import { Link as LinkIcon, Plus, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import logoOnDark from '@/assets/logo-fondo-oscuro.webp'
import logo from '@/assets/logo.webp'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NoConnectionError } from '@/data/GroupStore'
import { useRecent, useStore } from '@/data/StoreContext'
import { groupTokenFrom } from '@/lib/groupLink'

export function Home() {
  const recent = useRecent()
  const [open, setOpen] = useState(false)
  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-8 lg:max-w-lg lg:py-20">
      <header className="space-y-4">
        <h1>
          <picture>
            <source srcSet={logoOnDark} media="(prefers-color-scheme: dark)" />
            <img src={logo} alt="La Granja, new year weekend" width={996} height={728} className="h-auto w-44 lg:w-56" />
          </picture>
        </h1>
        <p className="text-muted-foreground">Las cuentas del finde: compras, menús y quién le paga a quién.</p>
      </header>
      <Button className="w-full" onClick={() => setOpen(true)}>
        <Plus /> Crear un grupo
      </Button>
      <section aria-label="Grupos recientes" className="space-y-2">
        <h2 className="font-stretch-normal text-sm font-semibold uppercase tracking-wide text-muted-foreground">Recientes en este equipo</h2>
        {recent.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Todavía no abriste ningún grupo. Creá uno para empezar, o abrí uno con su enlace.</p>
        ) : (
          <ul className="space-y-2">
            {recent.map((r) => (
              <li key={r.token}>
                <Link to={`/g/${r.token}`} className="flex min-h-14 items-center gap-3 surface px-4 py-2">
                  <Users className="size-5 text-primary-text" aria-hidden="true" />
                  <span className="font-medium">{r.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <OpenWithLink />
      <CreateGroupDrawer open={open} onClose={() => setOpen(false)} />
    </main>
  )
}

/**
 * La app instalada en un iPhone no comparte la memoria de Safari, y los enlaces se abren en Safari: esta es la forma de
 * llegar a un grupo desde ahí (spec 006, punto 9).
 */
function OpenWithLink() {
  const navigate = useNavigate()
  const [link, setLink] = useState('')
  const [error, setError] = useState<string | null>(null)

  const open = (e: FormEvent) => {
    e.preventDefault()
    const token = groupTokenFrom(link)
    if (!token) return setError(link.trim() === '' ? 'Pegá primero el enlace del grupo' : 'Eso no es el enlace de un grupo. Copialo entero desde Ajustes, con «Compartir grupo»')
    navigate(`/g/${token}`)
  }

  return (
    <form className="space-y-3 border-t pt-6" onSubmit={open} noValidate>
      <Field label="Abrir con un enlace" hint="Pegá el enlace que te pasaron. Está en los Ajustes del grupo, en «Compartir grupo».">
        <Input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
      </Field>
      <ErrorNote message={error} />
      <Button type="submit" variant="secondary" className="w-full">
        <LinkIcon /> Abrir el grupo
      </Button>
    </form>
  )
}

function CreateGroupDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const store = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [people, setPeople] = useState(['', ''])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const create = async () => {
    const cleanName = name.trim()
    const names = people.map((p) => p.trim()).filter((p) => p !== '')
    if (cleanName === '') return setError('Poné un nombre para el grupo, por ejemplo «Finde largo»')
    if (names.length < 2) return setError('Sumá al menos 2 participantes con su nombre')
    if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return setError('Hay dos participantes con el mismo nombre. Cambiá uno')
    setError(null)
    setBusy(true)
    try {
      navigate(`/g/${await store.createGroup({ name: cleanName, participantNames: names })}`)
    } catch (e) {
      if (!(e instanceof NoConnectionError)) throw e
      setBusy(false)
      setError('Para empezar en este equipo hace falta conexión. Probá de nuevo cuando tengas señal')
    }
  }

  return (
    <FormDrawer
      open={open}
      onClose={onClose}
      title="Crear un grupo"
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            Cancelar
          </Button>
          <Button className="flex-1" onClick={create} disabled={busy}>
            Crear grupo
          </Button>
        </>
      }
    >
      <Field label="Nombre del grupo" hint="Ej.: Finde largo.">
        <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
      </Field>
      <div className="space-y-2" role="group" aria-label="Participantes">
        <span className="text-sm font-medium">Participantes (al menos 2)</span>
        {people.map((p, i) => (
          <Input
            key={i}
            aria-label={`Participante ${i + 1}`}
            value={p}
            onChange={(e) => setPeople(people.map((x, j) => (j === i ? e.target.value : x)))}
            autoComplete="off"
          />
        ))}
        <Button variant="outline" className="w-full" onClick={() => setPeople([...people, ''])}>
          <Plus /> Sumar otro participante
        </Button>
      </div>
      <ErrorNote message={error} />
    </FormDrawer>
  )
}
