import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ErrorNote, Field } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NoConnectionError } from '@/data/GroupStore'
import { useStore } from '@/data/StoreContext'

/** `/crear` (spec 007, punto 22). Quien crea queda como administrador: su nombre es el primero que se pide. */
export function CreateGroup() {
  const store = useStore()
  const navigate = useNavigate()
  const [me, setMe] = useState('')
  const [name, setName] = useState('')
  const [others, setOthers] = useState([''])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const create = async (e: FormEvent) => {
    e.preventDefault()
    const mine = me.trim()
    const groupName = name.trim()
    const rest = others.map((p) => p.trim()).filter((p) => p !== '')
    if (mine === '') return setError('Poné tu nombre')
    if (groupName === '') return setError('Poné un nombre para el grupo, por ejemplo «Finde largo»')
    if (rest.length < 1) return setError('Sumá al menos a una persona más con su nombre')
    const names = [mine, ...rest]
    if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return setError('Hay dos participantes con el mismo nombre. Cambiá uno')
    setError(null)
    setBusy(true)
    try {
      const token = await store.createGroup({ name: groupName, participantNames: names })
      navigate(`/g/${token}/invitar`, { replace: true })
    } catch (err) {
      if (!(err instanceof NoConnectionError)) throw err
      setBusy(false)
      setError('Para empezar en este equipo hace falta conexión. Probá de nuevo cuando tengas señal')
    }
  }

  return (
    <main className="mx-auto max-w-md px-5 py-10 lg:py-20">
      <form className="space-y-5" onSubmit={create} noValidate>
        <h1 className="text-2xl font-bold">Crear un grupo</h1>
        <Field label="Tu nombre" hint="Vas a administrar el grupo: invitás y sumás gente.">
          <Input value={me} onChange={(e) => setMe(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Nombre del grupo" hint="Ej.: Finde largo.">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </Field>
        <div className="space-y-2" role="group" aria-label="Participantes">
          <span className="text-sm font-medium">Los demás (al menos una persona)</span>
          {others.map((p, i) => (
            <Input key={i} aria-label={`Participante ${i + 2}`} value={p} onChange={(e) => setOthers(others.map((x, j) => (j === i ? e.target.value : x)))} autoComplete="off" />
          ))}
          <Button variant="outline" className="w-full" onClick={() => setOthers([...others, ''])}>
            <Plus /> Sumar otro participante
          </Button>
        </div>
        <ErrorNote message={error} />
        <Button type="submit" className="w-full" disabled={busy}>
          Crear grupo
        </Button>
      </form>
    </main>
  )
}
