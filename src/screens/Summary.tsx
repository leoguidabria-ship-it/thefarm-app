import { ChevronDown, TriangleAlert } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Avatar } from '@/components/Avatar'
import { useIsDesktop } from '@/components/useIsDesktop'
import { useMealSlot } from '@/components/useMealSlot'
import { computeBalances } from '@/lib/ledger'
import { longDay } from '@/lib/meals'
import { formatMoney } from '@/lib/money'
import { sortMenus } from '@/lib/sorting'
import { daySummary, type PersonDays, type PersonMeal } from '@/lib/summary'
import { menuTitle } from '@/lib/titles'
import { cn } from '@/lib/utils'
import type { Participant } from '@/types/domain'
import { useGroup } from './GroupContext'

const mealName = (m: PersonMeal) => (m.menu.mealType === 'cena' ? 'Cena' : 'Almuerzo')
/** `Almuerzo y cena`, aunque haya dos de la misma. */
const mealNames = (meals: PersonMeal[]) => [...new Set(meals.map(mealName))].join(' y ').replace(' y Cena', ' y cena')
const waiting = (meals: PersonMeal[]) => meals.length > 0 && meals.every((m) => m.waiting)

/** Lo que le toca a cada uno, día por día, según las comidas en las que está anotado. */
export function Summary() {
  const { data, meId } = useGroup()
  const desktop = useIsDesktop()
  const { today } = useMealSlot()
  const [openId, setOpenId] = useState<string | null>(desktop ? null : meId)
  const toggle = (id: string) => setOpenId(openId === id ? null : id)

  const { summary, unassigned } = useMemo(() => {
    const all = daySummary(data, sortMenus(data.menus), data.participants.map((p) => p.id))
    // Quien ya no está se ve solo si algo le toca.
    const shown = (d: PersonDays) => data.participants.some((p) => p.id === d.participantId && p.active) || d.total !== '0'
    const own = (d: PersonDays) => (d.participantId === meId ? 0 : 1)
    return { summary: { ...all, people: all.people.filter(shown).sort((a, b) => own(a) - own(b)) }, unassigned: computeBalances(data).unassignedTotal }
  }, [data, meId])
  const person = (id: string) => data.participants.find((p) => p.id === id)!
  const hasAllDay = data.menus.some((m) => m.allDay && !m.deletedAt)
  const hasOther = summary.otherTotal !== '0'
  const shared = { summary, today, meId, openId, toggle, person, hasAllDay, hasOther }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-xl font-bold lg:text-2xl">Resumen</h2>
        <p className="text-sm text-muted-foreground lg:text-[15px]">Lo que le toca a cada uno por día, según las comidas en las que está.</p>
      </div>
      {unassigned !== '0' ? (
        <p className="flex gap-2 rounded-lg bg-warn px-3 py-2 text-sm text-warn-foreground">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>
            Quedan <strong>{formatMoney(unassigned)}</strong> sin asignar: cuando los asignes, estos números van a cambiar.{' '}
            <Link to=".." relative="path" className="font-semibold underline underline-offset-2">
              Ver en Balances
            </Link>
          </span>
        </p>
      ) : null}
      {summary.days.length === 0 && !hasAllDay && !hasOther ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Todavía no hay comidas. Cuando armes un menú, acá vas a ver cuánto le toca a cada uno.</p>
      ) : desktop ? (
        <DaysTable {...shared} />
      ) : (
        <PeopleList {...shared} />
      )}
    </div>
  )
}

interface ViewProps {
  summary: ReturnType<typeof daySummary>
  today: string
  meId: string
  openId: string | null
  toggle: (id: string) => void
  person: (id: string) => Participant
  hasAllDay: boolean
  hasOther: boolean
}

/** Computadora: una fila por persona y una columna por día. Al tocar un nombre se ve cada comida. */
function DaysTable({ summary, today, meId, openId, toggle, person, hasAllDay, hasOther }: ViewProps) {
  const head = 'px-2 xl:px-3 py-2.5 text-right align-bottom text-sm font-semibold leading-tight'
  const cell = 'whitespace-nowrap px-2 xl:px-3 py-2 text-right'
  const foot = 'whitespace-nowrap px-2 xl:px-3 py-2.5 text-right font-semibold'
  // Con muchos días la tabla se desplaza de costado: el total queda siempre a la vista.
  const last = 'sticky right-0 border-l bg-card pr-4 font-bold'
  const columns = 2 + summary.days.length + (hasAllDay ? 1 : 0) + (hasOther ? 1 : 0)
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b">
            <th scope="col" className={cn(head, 'pl-4 text-left xl:pl-4')}>
              Quién
            </th>
            {summary.days.map((d) => {
              const [near, day] = longDay(d, today).split(', ')
              return (
                <th key={d} scope="col" className={cn(head, d === today && 'bg-accent')}>
                  {day ? (
                    <>
                      <span className="block">{near}</span>
                      <span className="block font-normal text-muted-foreground">{day}</span>
                    </>
                  ) : (
                    near
                  )}
                </th>
              )
            })}
            {hasAllDay ? (
              <th scope="col" className={head}>
                Para todo el día
              </th>
            ) : null}
            {hasOther ? (
              <th scope="col" className={head}>
                Gastos y sobrantes
              </th>
            ) : null}
            <th scope="col" className={cn(head, last)}>
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {summary.people.map((p) => {
            const who = person(p.participantId)
            const open = openId === p.participantId
            return (
              <Fragment key={p.participantId}>
                <tr className="border-b">
                  <th scope="row" className="py-1 pl-2 pr-3 text-left font-semibold">
                    <button type="button" aria-expanded={open} onClick={() => toggle(p.participantId)} className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left hover:bg-accent/60 focus-visible:-outline-offset-2">
                      <Avatar person={who} className="size-8 text-[13px]" />
                      <span className="max-w-40 truncate">
                        {who.name}
                        {p.participantId === meId ? ' (vos)' : ''}
                      </span>
                      <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-muted-foreground', open && 'rotate-180')} />
                    </button>
                  </th>
                  {summary.days.map((d) => {
                    const day = p.byDay.get(d)
                    return (
                      <td key={d} className={cn(cell, d === today && 'bg-accent')}>
                        {!day ? (
                          <span className="text-sm text-muted-foreground">No come</span>
                        ) : waiting(day.meals) ? (
                          <span className="text-sm text-muted-foreground">Sin compras</span>
                        ) : (
                          <>
                            <span className="block font-medium leading-tight">{formatMoney(day.amount)}</span>
                            <span className="hidden text-[13px] leading-tight text-muted-foreground xl:block">{mealNames(day.meals)}</span>
                          </>
                        )}
                      </td>
                    )
                  })}
                  {hasAllDay ? <td className={cell}>{formatMoney(p.allDay.amount)}</td> : null}
                  {hasOther ? <td className={cell}>{formatMoney(p.other)}</td> : null}
                  <td className={cn(cell, last)}>{formatMoney(p.total)}</td>
                </tr>
                {open ? (
                  <tr className="border-b">
                    <td colSpan={columns} className="px-4 pb-4 pt-2">
                      <Meals person={p} today={today} hasOther={hasOther} className="ml-10.5 max-w-xl" />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            )
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" className="py-2.5 pl-4 pr-3 text-left font-semibold">
              Entre todos
            </th>
            {summary.days.map((d) => (
              <td key={d} className={cn(foot, d === today && 'bg-accent')}>
                {formatMoney(summary.dayTotals.get(d) ?? '0')}
              </td>
            ))}
            {hasAllDay ? <td className={foot}>{formatMoney(summary.allDayTotal)}</td> : null}
            {hasOther ? <td className={foot}>{formatMoney(summary.otherTotal)}</td> : null}
            <td className={cn(foot, last)}>{formatMoney(summary.total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

/** Celular: una persona por renglón, con sus días al abrirla. Arranca abierta la propia. */
function PeopleList({ summary, today, meId, openId, toggle, person, hasOther }: ViewProps) {
  return (
    <ul className="surface divide-y overflow-clip">
      {summary.people.map((p) => {
        const who = person(p.participantId)
        const open = openId === p.participantId
        return (
          <li key={p.participantId}>
            <button type="button" aria-expanded={open} onClick={() => toggle(p.participantId)} className="flex min-h-13 w-full items-center gap-2.5 px-3 text-left hover:bg-accent/60 focus-visible:-outline-offset-2">
              <Avatar person={who} className="size-8 text-[13px]" />
              <span className="min-w-0 flex-1 truncate font-semibold">
                {who.name}
                {p.participantId === meId ? ' (vos)' : ''}
              </span>
              <strong className="whitespace-nowrap">{formatMoney(p.total)}</strong>
              <ChevronDown aria-hidden="true" className={cn('size-4 shrink-0 text-muted-foreground', open && 'rotate-180')} />
            </button>
            {open ? <Meals person={p} today={today} hasOther={hasOther} className="px-3 pb-4 pt-1" /> : null}
          </li>
        )
      })}
    </ul>
  )
}

/** Cada día de una persona, con sus comidas. */
function Meals({ person, today, hasOther, className }: { person: PersonDays; today: string; hasOther: boolean; className?: string }) {
  const nothing = person.byDay.size === 0 && person.allDay.meals.length === 0 && person.other === '0'
  return (
    <div className={cn('space-y-3', className)}>
      {nothing ? <p className="text-sm text-muted-foreground">Todavía no está en ninguna comida.</p> : null}
      {[...person.byDay].map(([date, day]) => (
        <Block key={date} title={longDay(date, today)} amount={day.amount} waiting={waiting(day.meals)} meals={day.meals} name={(m) => menuTitle(m.menu)} />
      ))}
      {person.allDay.meals.length > 0 ? <Block title="Para todo el día" amount={person.allDay.amount} waiting={waiting(person.allDay.meals)} meals={person.allDay.meals} name={(m) => m.menu.title ?? ''} /> : null}
      {hasOther && person.other !== '0' ? <Block title="Gastos y sobrantes" amount={person.other} waiting={false} meals={[]} name={() => ''} /> : null}
    </div>
  )
}

function Block({ title, amount, waiting, meals, name }: { title: string; amount: string; waiting: boolean; meals: PersonMeal[]; name: (m: PersonMeal) => string }) {
  return (
    <section aria-label={title}>
      <div className="flex items-baseline justify-between gap-3 text-[15px] font-semibold">
        <h3>{title}</h3>
        {waiting ? null : <span className="shrink-0">{formatMoney(amount)}</span>}
      </div>
      <ul>
        {meals.map((m) => (
          <li key={m.menu.id} className="flex items-baseline justify-between gap-3 text-sm text-muted-foreground">
            <span className="min-w-0">{name(m)}</span>
            <span className="shrink-0">{m.waiting ? 'Sin compras' : formatMoney(m.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
