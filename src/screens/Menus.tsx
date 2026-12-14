import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { sortMenus } from '@/lib/sorting'
import { menuDetails } from '@/lib/summary'
import type { Menu } from '@/types/domain'
import { useGroup } from './GroupContext'
import { MenuForm } from './forms/MenuForm'

export function Menus() {
  const { data, nameOf } = useGroup()
  const [form, setForm] = useState<{ editing?: Menu } | null>(null)
  const menus = sortMenus(data.menus)
  const dates = [...new Set(menus.map((m) => m.date))]

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold">Menús</h2>
      <Button className="w-full" onClick={() => setForm({})}>
        <Plus /> Armar un menú
      </Button>
      {menus.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Todavía no hay menús. Cargá primero una compra en Compras y después armá el menú con lo que se comió.
        </p>
      ) : null}
      {dates.map((date) => (
        <section key={date} data-date={date} aria-label={formatDate(date)} className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{formatDate(date)}</h3>
          {menus
            .filter((m) => m.date === date)
            .map((m) => {
              const d = menuDetails(data, m)
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setForm({ editing: m })}
                  className="block w-full space-y-1 rounded-xl border bg-card p-3 text-left"
                  aria-label={`${m.mealType === 'cena' ? 'Cena' : 'Almuerzo'}${m.title ? ` ${m.title}` : ''}`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">
                      {m.mealType === 'cena' ? 'Cena' : 'Almuerzo'}
                      {m.title ? ` · ${m.title}` : ''}
                    </span>
                    <span className="font-semibold">{formatMoney(d.total)}</span>
                  </span>
                  <span className="block text-sm text-muted-foreground">{d.items.map((i) => `${i.name} ${i.qty}`).join(', ')}</span>
                  <span className="block text-sm text-muted-foreground">
                    {m.dinerIds.map(nameOf).join(', ')}
                    {d.perDiner.length > 0 ? ` · ${formatMoney(d.perDiner[0].amount)} por persona` : ''}
                  </span>
                </button>
              )
            })}
        </section>
      ))}
      {form ? <MenuForm key={form.editing?.id ?? 'new'} editing={form.editing} onClose={() => setForm(null)} /> : null}
    </div>
  )
}
