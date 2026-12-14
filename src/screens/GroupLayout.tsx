import { ChevronLeft, Scale, Settings as SettingsIcon, ShoppingCart, UtensilsCrossed } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router'
import { ErrorNote, Field } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useSnapshot, useStore } from '@/data/StoreContext'
import { cn } from '@/lib/utils'
import { GroupContext, type GroupCtx } from './GroupContext'

const TABS = [
  { to: 'menus', label: 'Menús', icon: UtensilsCrossed, end: false },
  { to: 'compras', label: 'Compras', icon: ShoppingCart, end: false },
  { to: '.', label: 'Balances', icon: Scale, end: true },
  { to: 'ajustes', label: 'Ajustes', icon: SettingsIcon, end: false },
] as const

export function GroupLayout() {
  const { token = '' } = useParams()
  const store = useStore()
  const data = useSnapshot(token)
  const groupName = data?.group.name

  useEffect(() => {
    if (groupName) store.touchRecent(token, groupName)
  }, [store, token, groupName])

  const meId = store.getMe(token)
  const ctx = useMemo<GroupCtx | null>(() => {
    if (!data || !meId || !data.participants.some((p) => p.id === meId)) return null
    return {
      token,
      data,
      store,
      meId,
      active: data.participants.filter((p) => p.active),
      nameOf: (id) => data.participants.find((p) => p.id === id)?.name ?? 'Alguien',
    }
  }, [data, meId, store, token])

  if (!data) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 py-10">
        <h1 className="text-xl font-bold">No encontramos este grupo en este equipo</h1>
        <p className="text-muted-foreground">Por ahora los datos quedan guardados solo en el celular donde se cargaron. Abrí el enlace desde ese celular.</p>
        <Button onClick={() => (window.location.href = '/')}>
          Ir al inicio
        </Button>
      </main>
    )
  }
  if (!ctx) return <WhoAreYou token={token} />

  return (
    <GroupContext.Provider value={ctx}>
      <div className="mx-auto flex min-h-dvh max-w-md flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-1 border-b bg-background/95 px-2 backdrop-blur">
          <Link to="/" aria-label="Volver al inicio" className="grid size-11 place-items-center rounded-lg hover:bg-accent">
            <ChevronLeft />
          </Link>
          <h1 className="truncate text-lg font-semibold">{data.group.name}</h1>
        </header>
        <div className="flex-1 px-4 pb-28 pt-4">
          <Outlet />
        </div>
        <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-4 border-t bg-background pb-[env(safe-area-inset-bottom)]">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn('flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium', isActive ? 'text-primary' : 'text-muted-foreground')
              }
            >
              <Icon className="size-5" />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </GroupContext.Provider>
  )
}

/** La primera vez que se abre un grupo en este equipo (D10). */
function WhoAreYou({ token }: { token: string }) {
  const store = useStore()
  const data = useSnapshot(token)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (!data) return null
  const active = data.participants.filter((p) => p.active)

  const join = async () => {
    const clean = name.trim()
    if (clean === '') return setError('Escribí tu nombre para sumarte')
    if (data.participants.some((p) => p.name.toLowerCase() === clean.toLowerCase())) return setError('Ya hay alguien con ese nombre. Elegilo de la lista')
    const p = await store.addParticipant(token, clean)
    store.setMe(token, p.id)
  }

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-10" aria-labelledby="who-title">
      <div className="space-y-1">
        <h1 id="who-title" className="text-2xl font-bold">¿Quién sos?</h1>
        <p className="text-muted-foreground">Elegí tu nombre en «{data.group.name}». Lo recordamos en este celular.</p>
      </div>
      <ul className="space-y-2">
        {active.map((p) => (
          <li key={p.id}>
            <Button variant="outline" className="w-full justify-start" onClick={() => store.setMe(token, p.id)}>
              {p.name}
            </Button>
          </li>
        ))}
      </ul>
      <div className="space-y-2 border-t pt-4">
        <Field label="¿No estás en la lista? Sumate con tu nombre">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" autoComplete="off" />
        </Field>
        <ErrorNote message={error} />
        <Button variant="secondary" className="w-full" onClick={join}>
          Sumarme
        </Button>
      </div>
    </main>
  )
}
