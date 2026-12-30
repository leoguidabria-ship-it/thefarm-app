import { ChevronDown, Croissant, Plus } from 'lucide-react'
import { useState } from 'react'
import { useLocation } from 'react-router'
import { DetailColumnContext } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { useIsDesktop } from '@/components/useIsDesktop'
import { useMealSlot } from '@/components/useMealSlot'
import { readUnfinished } from '@/data/device'
import { dayRange, lastDay, longDay } from '@/lib/meals'
import { formatMoney } from '@/lib/money'
import { sortMenus } from '@/lib/sorting'
import { menuDetails } from '@/lib/summary'
import { cn } from '@/lib/utils'
import type { Menu } from '@/types/domain'
import { useGroup } from './GroupContext'
import { MenuView } from './MenuView'
import { NotUploaded } from './NotUploaded'
import { MenuForm } from './forms/MenuForm'
import { EmptyDetail } from './Purchases'
import { menuTitle } from '@/lib/titles'

type Panel = { kind: 'view'; id: string } | { kind: 'edit'; menu: Menu } | { kind: 'new' } | { kind: 'newAllDay' } | null

const amount = (n: number, one: string, many: string) => (n === 0 ? [] : [n === 1 ? `1 ${one}` : `${n} ${many}`])
/** `3 menús`, `1 para todo el día` o `3 menús y 1 para todo el día`. */
function counted(list: Menu[]): string {
  const allDay = list.filter((m) => m.allDay).length
  return [...amount(list.length - allDay, 'menú', 'menús'), ...amount(allDay, 'para todo el día', 'para todo el día')].join(' y ')
}

export function Menus() {
  const { data, pending, nameOf, token, meId } = useGroup()
  const desktop = useIsDesktop()
  const { today } = useMealSlot()
  // Desde la foto de Balances se llega con un menú para ver.
  const { state } = useLocation() as { state: { ver?: string } | null }
  const [panel, setPanel] = useState<Panel>(state?.ver ? { kind: 'view', id: state.ver } : null)
  const [showPast, setShowPast] = useState(false)
  const menus = sortMenus(data.menus)
  const coming = menus.filter((m) => lastDay(m) >= today)
  const past = menus.filter((m) => lastDay(m) < today)
  const viewed = panel?.kind === 'view' ? (menus.find((m) => m.id === panel.id) ?? null) : null
  const selectedId = viewed?.id ?? (panel?.kind === 'edit' ? panel.menu.id : null)
  // Terminado el finde no queda nada por venir: se ven todos, sin nada que desplegar.
  const folds = past.length > 0 && coming.length > 0

  const card = (selected: boolean) => cn('block w-full space-y-1 p-3 text-left hover:bg-accent/60 focus-visible:outline-4', selected && 'bg-accent outline-2 outline-offset-2 outline-selected outline-solid')
  // Lo que está todo el día acompaña: va después de los almuerzos y las cenas, sin tarjeta, con letra más liviana y el nombre
  // en un renglón. Entero, y con lo que costó, se ve al abrirlo.
  const allDay = (some: Menu[]) =>
    some.some((m) => m.allDay) ? (
      <section aria-label="Para todo el día" className="space-y-1">
        <h3 className="text-base font-semibold text-muted-foreground">Para todo el día</h3>
        <ul className="divide-y">
          {some
            .filter((m) => m.allDay)
            .map((m) => {
              const d = menuDetails(data, m)
              const selected = m.id === selectedId
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => setPanel({ kind: 'view', id: m.id })}
                    aria-current={selected ? 'true' : undefined}
                    className={cn('-mx-3 block min-h-11 w-[calc(100%+1.5rem)] rounded-lg px-3 py-2 text-left hover:bg-accent/60 focus-visible:-outline-offset-4', selected && 'bg-accent outline-2 -outline-offset-2 outline-selected outline-solid')}
                  >
                    <span className="block truncate text-[15px]">{m.title}</span>
                    <span className="block text-[13px] text-muted-foreground">
                      {dayRange(m)} · {d.items.length === 0 ? 'sin compras asignadas' : `${formatMoney(d.perDiner[0]?.amount ?? 0)} por persona`}
                    </span>
                    {pending.has(m.id) ? <NotUploaded /> : null}
                  </button>
                </li>
              )
            })}
        </ul>
      </section>
    ) : null
  const days = (all: Menu[]) => {
    const some = all.filter((m) => !m.allDay)
    return [...new Set(some.map((m) => m.date))].map((date) => (
      <section key={date} data-date={date} aria-label={longDay(date, today)} className="space-y-2">
        <h3 className="text-base font-bold">{longDay(date, today)}</h3>
        {some
          .filter((m) => m.date === date)
          .map((m) => {
            const d = menuDetails(data, m)
            const selected = m.id === selectedId
            const waiting = m.consumptions.length === 0
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setPanel({ kind: 'view', id: m.id })}
                aria-current={selected ? 'true' : undefined}
                className={cn('surface', card(selected))}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{menuTitle(m)}</span>
                  {waiting ? null : <span className="shrink-0 font-semibold">{formatMoney(d.total)}</span>}
                </span>
                <span className="block text-sm text-muted-foreground">{waiting ? 'Sin compras asignadas' : d.items.map((i) => `${i.name} ${i.qty}`).join(', ')}</span>
                <span className="block text-sm text-muted-foreground">
                  {m.dinerIds.map(nameOf).join(', ')}
                  {!waiting && d.perDiner.length > 0 ? ` · ${formatMoney(d.perDiner[0].amount)} por persona` : ''}
                </span>
                {pending.has(m.id) ? <NotUploaded /> : null}
              </button>
            )
          })}
      </section>
    ))
  }

  const list = (
    <div className="space-y-5">
      <h2 className="text-xl font-bold lg:text-2xl">Menús</h2>
      <Button className="w-full" onClick={() => setPanel({ kind: 'new' })}>
        <Plus /> {panel?.kind !== 'new' && readUnfinished(token, meId, 'menu') ? 'Seguir con el menú sin terminar' : 'Armar un menú'}
      </Button>
      {menus.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Todavía no hay menús. Podés armarlos ahora y asignarles las compras después.
        </p>
      ) : null}
      {days(folds ? coming : menus)}
      <div className="space-y-1 border-t pt-4">
        {allDay(folds ? coming : menus)}
        <Button variant="ghost" className="-ml-3 px-3 text-primary-text" onClick={() => setPanel({ kind: 'newAllDay' })}>
          <Croissant /> {panel?.kind !== 'newAllDay' && readUnfinished(token, meId, 'allDay') ? 'Seguir con lo de todo el día' : 'Sumar algo para todo el día'}
        </Button>
      </div>
      {folds ? (
        <>
          <button type="button" aria-expanded={showPast} onClick={() => setShowPast(!showPast)} className="surface flex min-h-11 w-full items-center gap-2 px-3 text-left text-[15px] hover:bg-accent/60">
            <span className="flex-1">
              <span className="font-semibold">Ya pasaron</span> <span className="text-muted-foreground">· {counted(past)}</span>
            </span>
            <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-muted-foreground', showPast && 'rotate-180')} />
          </button>
          {showPast ? days(past) : null}
          {showPast ? allDay(past) : null}
        </>
      ) : null}
    </div>
  )
  const close = () => setPanel(null)
  const detail =
    viewed !== null ? (
      <MenuView key={viewed.id} menu={viewed} today={today} onEdit={() => setPanel({ kind: 'edit', menu: viewed })} onClose={close} />
    ) : panel?.kind === 'edit' ? (
      <MenuForm key={panel.menu.id} editing={panel.menu} onClose={close} />
    ) : panel?.kind === 'new' ? (
      <MenuForm key="new" onClose={close} />
    ) : panel?.kind === 'newAllDay' ? (
      <MenuForm key="newAllDay" allDay onClose={close} />
    ) : null

  if (!desktop) {
    return (
      <div>
        {list}
        {detail}
      </div>
    )
  }

  // Computadora (D2): la lista a la izquierda y el menú abierto a la derecha.
  return (
    <div className="grid grid-cols-[clamp(17rem,calc(43.75vw-11rem),24rem)_minmax(0,44rem)] items-start gap-8">
      {list}
      <div className="sticky top-8 h-[calc(100dvh-4rem)] min-h-[28rem]">
        <DetailColumnContext.Provider value={true}>{detail ?? <EmptyDetail>Elegí un menú o armá uno nuevo</EmptyDetail>}</DetailColumnContext.Provider>
      </div>
    </div>
  )
}
