import { ChevronLeft, History, Scale, Settings as SettingsIcon, ShoppingCart, UtensilsCrossed } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useParams } from 'react-router'
import logoOnDark from '@/assets/logo-fondo-oscuro.webp'
import { ConnectionNotice } from '@/components/ConnectionNotice'
import { ErrorNote, Field } from '@/components/Field'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useGroupState, useStore } from '@/data/StoreContext'
import type { GroupSnapshot, GroupStatus } from '@/data/GroupStore'
import { cn } from '@/lib/utils'
import { GroupContext, type GroupCtx } from './GroupContext'

const TABS = [
  { to: 'menus', label: 'Menús', icon: UtensilsCrossed, end: false },
  { to: 'compras', label: 'Compras', icon: ShoppingCart, end: false },
  { to: '.', label: 'Balances', icon: Scale, end: true },
  { to: 'ajustes', label: 'Ajustes', icon: SettingsIcon, end: false },
  // Quinta sección (spec 006, D2).
  { to: 'actividad', label: 'Actividad', icon: History, end: false },
] as const

export function GroupLayout() {
  const { token = '' } = useParams()
  const store = useStore()
  const state = useGroupState(token)
  const { data, pending, online, rejected } = state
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
      pending,
      online,
      store,
      meId,
      active: data.participants.filter((p) => p.active),
      nameOf: (id) => data.participants.find((p) => p.id === id)?.name ?? 'Alguien',
    }
  }, [data, pending, online, meId, store, token])

  if (!data) return <NotReady status={state.status} />
  if (!ctx) {
    return (
      <>
        <ConnectionNotice online={online} rejected={rejected} />
        <WhoAreYou token={token} data={data} />
      </>
    )
  }

  return (
    <GroupContext.Provider value={ctx}>
      {/* Computadora (desde 1024 px): barra lateral fija con el grupo y las secciones (D2). */}
      <aside aria-label="Barra lateral" data-testid="sidebar" className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r-2 bg-sidebar text-sidebar-foreground [--ring:var(--sidebar-ring)] lg:flex">
        <div className="px-5 pb-6 pt-6">
          <img src={logoOnDark} alt="La Granja, new year weekend" width={996} height={728} className="h-auto w-40" />
          {/* «Finde en la chacra» entra en un renglón (K10); uno más largo ocupa dos y se corta. */}
          <h1 title={data.group.name} className="mt-4 line-clamp-2 text-[17px] font-bold leading-snug wrap-anywhere">
            {data.group.name}
          </h1>
        </div>
        <nav aria-label="Secciones" className="flex flex-col gap-1 px-3">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 items-center gap-3 rounded-btn px-3 text-[15px] font-semibold',
                  isActive ? 'bg-sidebar-active text-sidebar-active-foreground' : 'text-sidebar-foreground hover:bg-sidebar-foreground/10',
                )
              }
            >
              <Icon className="size-5" />
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/" aria-label="Volver al inicio" className="mx-3 mb-5 mt-auto flex min-h-11 items-center gap-2 rounded-btn px-3 text-sm font-medium text-sidebar-muted hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground">
          <ChevronLeft className="size-4" /> Inicio
        </Link>
      </aside>

      <div className="mx-auto flex min-h-dvh max-w-md flex-col lg:ml-60 lg:mr-0 lg:max-w-none">
        <div className="sticky top-0 z-30">
          <header className="flex items-center gap-1 border-b bg-background/95 px-2 backdrop-blur lg:hidden">
            <Link to="/" aria-label="Volver al inicio" className="grid size-11 place-items-center rounded-lg hover:bg-accent">
              <ChevronLeft />
            </Link>
            <h1 className="truncate text-lg font-semibold">{data.group.name}</h1>
          </header>
          <ConnectionNotice online={online} rejected={rejected} className="lg:px-10" />
        </div>
        <div data-testid="group-main" className="flex-1 px-4 pb-28 pt-4 lg:mx-auto lg:w-full lg:max-w-[76rem] lg:px-10 lg:pb-10 lg:pt-8">
          <Outlet />
        </div>
        <nav aria-label="Secciones" data-testid="bottom-nav" className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
          {TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn('flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 text-xs font-semibold', isActive ? 'text-primary-text' : 'text-muted-foreground')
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

const NOT_READY: Record<Exclude<GroupStatus, 'ready' | 'loading'>, { title: string; body: string }> = {
  missing: { title: 'Este grupo no existe', body: 'Puede que el enlace esté cortado. Pedile a alguien del grupo que te lo comparta de nuevo desde Ajustes.' },
  offline: { title: 'Falta conexión para abrir este grupo', body: 'Es la primera vez que lo abrís en este equipo y hay que traerlo de internet. Dejá esta pantalla abierta: entra solo cuando vuelva la señal.' },
}

/** Todavía no hay grupo para mostrar: se está abriendo, no existe o falta conexión. */
function NotReady({ status }: { status: GroupStatus }) {
  const text = status === 'missing' || status === 'offline' ? NOT_READY[status] : null
  return (
    <main aria-live="polite" className="mx-auto max-w-md space-y-4 px-4 py-10">
      {text ? (
        <>
          <h1 className="text-xl font-bold">{text.title}</h1>
          <p className="text-muted-foreground">{text.body}</p>
          <Link to="/" className={buttonVariants()}>
            Ir al inicio
          </Link>
        </>
      ) : (
        <p className="text-muted-foreground">Abriendo el grupo…</p>
      )}
    </main>
  )
}

/** La primera vez que se abre un grupo en este equipo (D10). */
function WhoAreYou({ token, data }: { token: string; data: GroupSnapshot }) {
  const store = useStore()
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const active = data.participants.filter((p) => p.active)

  const join = async () => {
    const clean = name.trim()
    if (clean === '') return setError('Escribí tu nombre para sumarte')
    if (data.participants.some((p) => p.name.toLowerCase() === clean.toLowerCase())) return setError('Ya hay alguien con ese nombre. Elegilo de la lista')
    const p = await store.addParticipant(token, clean, { joining: true })
    store.setMe(token, p.id)
  }

  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-10 lg:max-w-lg lg:py-20" aria-labelledby="who-title">
      <div className="space-y-1">
        <h1 id="who-title" className="text-2xl font-bold">¿Quién sos?</h1>
        <p className="text-muted-foreground">Elegí tu nombre en «{data.group.name}». Lo recordamos en este equipo.</p>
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
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </Field>
        <ErrorNote message={error} />
        <Button variant="secondary" className="w-full" onClick={join}>
          Sumarme
        </Button>
      </div>
    </main>
  )
}
