import { Plus } from 'lucide-react'
import { useState } from 'react'
import { DetailColumnContext } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { useIsDesktop } from '@/components/useIsDesktop'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { sortMenus } from '@/lib/sorting'
import { menuDetails } from '@/lib/summary'
import { cn } from '@/lib/utils'
import type { Menu } from '@/types/domain'
import { useGroup } from './GroupContext'
import { NotUploaded } from './NotUploaded'
import { MenuForm } from './forms/MenuForm'
import { EmptyDetail } from './Purchases'
import { menuTitle } from '@/lib/titles'

export function Menus() {
  const { data, pending, nameOf } = useGroup()
  const desktop = useIsDesktop()
  const [form, setForm] = useState<{ editing?: Menu } | null>(null)
  const menus = sortMenus(data.menus)
  const dates = [...new Set(menus.map((m) => m.date))]
  const selectedId = form?.editing?.id ?? null

  const list = (
    <div className="space-y-5">
      <h2 className="text-xl font-bold lg:text-2xl">Menús</h2>
      <Button className="w-full" onClick={() => setForm({})}>
        <Plus /> Armar un menú
      </Button>
      {menus.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Todavía no hay menús. Podés armarlos ahora y asignarles las compras después.
        </p>
      ) : null}
      {dates.map((date) => (
        <section key={date} data-date={date} aria-label={formatDate(date)} className="space-y-2">
          <h3 className="text-sm font-semibold">{formatDate(date)}</h3>
          {menus
            .filter((m) => m.date === date)
            .map((m) => {
              const d = menuDetails(data, m)
              const selected = m.id === selectedId
              const waiting = m.consumptions.length === 0
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setForm({ editing: m })}
                  aria-current={selected ? 'true' : undefined}
                  className={cn('surface block w-full space-y-1 p-3 text-left hover:bg-accent/60 focus-visible:outline-4', selected && 'bg-accent outline-2 outline-offset-2 outline-selected outline-solid')}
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
      ))}
    </div>
  )
  const menuForm = form ? <MenuForm key={form.editing?.id ?? 'new'} editing={form.editing} onClose={() => setForm(null)} /> : null

  if (!desktop) {
    return (
      <div>
        {list}
        {menuForm}
      </div>
    )
  }

  // Computadora (D2): la lista a la izquierda y el menú abierto a la derecha.
  return (
    <div className="grid grid-cols-[clamp(17rem,calc(43.75vw-11rem),24rem)_minmax(0,44rem)] items-start gap-8">
      {list}
      <div className="sticky top-8 h-[calc(100dvh-4rem)] min-h-[28rem]">
        <DetailColumnContext.Provider value={true}>{menuForm ?? <EmptyDetail>Elegí un menú o armá uno nuevo</EmptyDetail>}</DetailColumnContext.Provider>
      </div>
    </div>
  )
}
