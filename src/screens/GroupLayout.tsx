import { History, Scale, Settings as SettingsIcon, ShoppingCart, UtensilsCrossed } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useMatch, useNavigate, useParams, useSearchParams } from 'react-router'
import logoOnDark from '@/assets/logo-fondo-oscuro.webp'
import { ConnectionNotice } from '@/components/ConnectionNotice'
import { ErrorNote, Field } from '@/components/Field'
import { PeoplePicker } from '@/components/PeoplePicker'
import { SavedNotice } from '@/components/SavedNotice'
import { useMealSlot } from '@/components/useMealSlot'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isStandalone } from '@/data/installPrompt'
import { useGroupState, useStore } from '@/data/StoreContext'
import type { GroupSnapshot, GroupStatus } from '@/data/GroupStore'
import type { Participant } from '@/types/domain'
import { installPath } from '@/lib/install'
import { currentMenu } from '@/lib/meals'
import { cn } from '@/lib/utils'
import { GroupContext, type GroupCtx } from './GroupContext'
import { MealHero } from './MealHero'
import { WhatsAppLink } from './Share'
import { useInstallEntry } from './useInstallEntry'

// El tablero va primero (spec 007, D3).
const TABS = [
  { to: '.', label: 'Balances', icon: Scale, end: true },
  { to: 'compras', label: 'Compras', icon: ShoppingCart, end: false },
  { to: 'menus', label: 'Menús', icon: UtensilsCrossed, end: false },
  { to: 'actividad', label: 'Actividad', icon: History, end: false },
  { to: 'ajustes', label: 'Ajustes', icon: SettingsIcon, end: false },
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
  const inviting = useMatch('/g/:token/invitar') !== null
  const installing = useMatch('/g/:token/instalar') !== null
  const atHome = useMatch('/g/:token') !== null
  const inSettings = useMatch('/g/:token/ajustes') !== null
  const soy = useSearchParams()[0].get('soy')
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null)
  const [heroSlot, setHeroSlot] = useState<HTMLElement | null>(null)
  const [saved, setSaved] = useState<{ text: string } | null>(null)
  const announce = useCallback((text: string) => setSaved({ text }), [])
  const clearSaved = useCallback(() => setSaved(null), [])
  const slot = useMealSlot()
  const meal = atHome && data ? currentMenu(data.menus, slot) : null
  // Con un aviso arriba, la cabecera queda con su fondo y la foto empieza debajo.
  const underHeader = meal !== null && online && !rejected
  const { mainRef, reached } = useReachedHeader(underHeader)
  const adminId = data?.group.adminId
  // Un `adminId` que ya no está activo (lo desactivó una versión de antes) es como no tener: si no, nadie podría manejarlo.
  const admin = data?.participants.find((p) => p.id === adminId && p.active) ?? null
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
      admin,
      isAdmin: admin?.id === meId,
      canManage: admin === null || admin.id === meId,
      headerSlot,
      heroSlot,
      announce,
    }
  }, [data, pending, online, meId, store, token, admin, headerSlot, heroSlot, announce])

  // El ícono del iPhone (spec 008, puntos 4 y 5): `soy` vale solo en la app instalada, para una persona activa, y nunca
  // pisa lo que este equipo ya eligió.
  const fromIcon = !ctx && installing && isStandalone() && data?.participants.some((p) => p.id === soy && p.active) === true
  useEffect(() => {
    if (fromIcon && soy) store.setMe(token, soy)
  }, [fromIcon, soy, store, token])

  const entry = useInstallEntry(inviting ? 'invitar' : installing ? 'instalar' : atHome ? 'inicio' : 'otro', ctx !== null)

  if (!data) return <NotReady token={token} status={state.status} />
  if (!ctx) {
    if (fromIcon) return null // ya se sabe quién es: sin mostrar «¿Quién sos?» ni un instante
    return (
      <>
        <ConnectionNotice online={online} rejected={rejected} />
        <WhoAreYou token={token} data={data} admin={admin} />
      </>
    )
  }

  // Instalada, la dirección del ícono es la puerta del grupo: se pasa a Balances sin dejarla en el historial.
  if (installing && isStandalone()) return <Navigate to={`/g/${token}`} replace />
  if (entry === 'ofrecer') return <Navigate to={installPath(token, ctx.meId)} replace />
  if (entry === 'esperar') return <p className="mx-auto max-w-md px-4 py-10 text-muted-foreground">Abriendo el grupo…</p>

  // Sin navegación: «Invitá al grupo» y la pantalla de instalar.
  if (inviting || installing) {
    return (
      <GroupContext.Provider value={ctx}>
        <ConnectionNotice online={online} rejected={rejected} />
        <Outlet />
      </GroupContext.Provider>
    )
  }

  return (
    <GroupContext.Provider value={ctx}>
      {/* Computadora (desde 1024 px): barra lateral fija con el grupo y las secciones (D2). */}
      <aside aria-label="Barra lateral" data-testid="sidebar" className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-sidebar text-sidebar-foreground [--ring:var(--sidebar-ring)] lg:flex">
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
        {ctx.isAdmin ? <WhatsAppLink className="mx-3 mb-5 mt-auto" /> : null}
      </aside>

      {/* En la computadora, Balances mide lo que la ventana: si algo no entra, se desplaza adentro de su columna. */}
      <div className={cn('mx-auto flex min-h-dvh max-w-md flex-col lg:ml-60 lg:mr-0 lg:max-w-none', atHome && 'lg:h-dvh lg:min-h-[34rem]')}>
        <div className="sticky top-0 z-30">
          <header
            data-over-photo={underHeader && !reached ? '' : undefined}
            className={cn('flex min-h-14 items-center gap-2 px-4 pt-1 lg:hidden', underHeader && !reached ? 'text-sidebar-foreground [--ring:var(--sidebar-ring)]' : 'bg-background/95 backdrop-blur')}
          >
            <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{data.group.name}</h1>
            <div ref={setHeaderSlot} className="contents" />
            {/* En Ajustes ya está «Compartir por WhatsApp», con el mismo mensaje. */}
            {ctx.isAdmin && !inSettings ? <WhatsAppLink iconOnly /> : null}
          </header>
          <ConnectionNotice online={online} rejected={rejected} className="lg:px-10" />
        </div>
        {meal ? <MealHero {...meal} today={slot.today} activeIds={ctx.active.map((p) => p.id)} underHeader={underHeader} actionRef={setHeroSlot} /> : null}
        <div
          ref={mainRef}
          data-testid="group-main"
          className={cn(
            'flex-1 px-4 pb-28 pt-4 lg:mx-auto lg:w-full lg:max-w-[76rem] lg:px-10 lg:pt-8',
            atHome ? 'lg:min-h-0 lg:pb-6 lg:pt-6' : 'lg:pb-10',
            meal && 'relative -mt-5 rounded-t-[20px] bg-background lg:mt-0 lg:rounded-none lg:pt-4',
          )}
        >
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
      <SavedNotice saved={saved} onDone={clearSaved} />
    </GroupContext.Provider>
  )
}

/** Si lo de abajo de la foto ya llegó a la cabecera del celular: ahí deja de ser transparente. */
function useReachedHeader(watching: boolean) {
  const mainRef = useRef<HTMLDivElement>(null)
  const [reached, setReached] = useState(false)
  useEffect(() => {
    if (!watching) return
    const check = () => setReached((mainRef.current?.getBoundingClientRect().top ?? 0) <= HEADER_HEIGHT)
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
    }
  }, [watching])
  return { mainRef, reached }
}

/** Lo que mide la cabecera del celular (`min-h-14`). */
const HEADER_HEIGHT = 56

const NOT_READY: Record<Exclude<GroupStatus, 'ready' | 'loading'>, { title: string; body: string }> = {
  missing: { title: 'Este grupo no existe', body: 'Puede que el enlace esté cortado. Pedile a quien te invitó que te lo mande de nuevo.' },
  damaged: { title: 'No pudimos abrir el grupo en este equipo', body: 'El grupo existe. Lo que quedó mal es lo guardado en este navegador. Cerrá las otras pestañas de La Granja, fijate de tener señal y volvé a probar.' },
  offline: { title: 'Falta conexión para abrir este grupo', body: 'Es la primera vez que lo abrís en este equipo y hay que traerlo de internet. Dejá esta pantalla abierta: entra solo cuando vuelva la señal.' },
}

/** Todavía no hay grupo para mostrar: se está abriendo, no existe o falta conexión. */
function NotReady({ token, status }: { token: string; status: GroupStatus }) {
  const store = useStore()
  const navigate = useNavigate()
  // El grupo de este equipo dejó de existir: se saca de los recientes y se pasa a «Entrá a tu grupo» (spec 007, punto 24).
  useEffect(() => {
    if (status !== 'missing' || !store.listRecent().some((r) => r.token === token)) return
    store.forgetRecent(token)
    navigate('/', { replace: true, state: { gone: true } })
  }, [status, store, token, navigate])

  const text = status === 'loading' || status === 'ready' ? null : NOT_READY[status]
  return (
    <main aria-live="polite" className="mx-auto max-w-md space-y-4 px-4 py-10">
      {text ? (
        <>
          <h1 className="text-xl font-bold">{text.title}</h1>
          <p className="text-muted-foreground">{text.body}</p>
          {status === 'damaged' ? (
            <Button onClick={store.retryCopy}>Volver a probar</Button>
          ) : (
            <Link to="/" className={buttonVariants()}>
              Ir al inicio
            </Link>
          )}
        </>
      ) : (
        <p className="text-muted-foreground">Abriendo el grupo…</p>
      )}
    </main>
  )
}

/** La primera vez que se abre un grupo en este equipo (D10). */
function WhoAreYou({ token, data, admin }: { token: string; data: GroupSnapshot; admin: Participant | null }) {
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
      <PeoplePicker people={active} meId={store.getMe(token)} myCode={store.deviceCode()} admin={admin} onPick={(id) => store.setMe(token, id)}>
        {admin ? (
          <p className="border-t pt-4 text-muted-foreground">¿No estás en la lista? Pedile a {admin.name} que te sume.</p>
        ) : (
          <div className="space-y-2 border-t pt-4">
            <Field label="¿No estás en la lista? Sumate con tu nombre">
              <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
            </Field>
            <ErrorNote message={error} />
            <Button variant="secondary" className="w-full" onClick={join}>
              Sumarme
            </Button>
          </div>
        )}
      </PeoplePicker>
    </main>
  )
}
