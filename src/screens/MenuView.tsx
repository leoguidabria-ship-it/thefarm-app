import { Pencil } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { FormDrawer } from '@/components/FormDrawer'
import { MenuPhoto } from '@/components/MenuPhoto'
import { Button } from '@/components/ui/button'
import { allDayLine, longDay } from '@/lib/meals'
import { formatMoney } from '@/lib/money'
import { menuDetails } from '@/lib/summary'
import { menuTitle } from '@/lib/titles'
import type { Menu } from '@/types/domain'
import { useGroup } from './GroupContext'

/** Un menú, o algo que está todo el día, para leer: qué hay, quiénes comen y cuánto sale. Se edita con su botón. */
export function MenuView({ menu, today, onEdit, onClose }: { menu: Menu; today: string; onEdit: () => void; onClose: () => void }) {
  const { data } = useGroup()
  const d = menuDetails(data, menu)
  const diners = data.participants.filter((p) => menu.dinerIds.includes(p.id))

  return (
    <FormDrawer
      open
      main
      onClose={onClose}
      title={menuTitle(menu)}
      description={menu.allDay ? allDayLine(menu) : longDay(menu.date, today)}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onEdit}>
            <Pencil /> Editar
          </Button>
          <Button className="flex-1" onClick={onClose}>
            Cerrar
          </Button>
        </>
      }
    >
      <MenuPhoto menu={menu} className="h-48 w-full rounded-xl lg:h-64" />
      <section aria-label={menu.allDay ? 'Qué lleva' : 'Qué hay'} className="space-y-2">
        <h3 className="text-base font-bold">{menu.allDay ? 'Qué lleva' : 'Qué hay'}</h3>
        {d.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no tiene compras asignadas.</p>
        ) : (
          <ul className="surface divide-y overflow-clip">
            {d.items.map((item, i) => (
              <li key={i} className="flex min-h-11 items-center justify-between gap-2 px-3.5 py-1 text-[15px]">
                <span className="min-w-0 wrap-anywhere">{item.name}</span>
                <span className="shrink-0 text-muted-foreground">{item.qty}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Quiénes comen" className="space-y-2">
        <h3 className="text-base font-bold">{menu.allDay ? 'Para todos' : diners.length === 1 ? 'Come 1' : `Comen ${diners.length}`}</h3>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-2">
          {diners.map((p) => (
            <li key={p.id} className="flex min-w-0 items-center gap-2 text-[15px]">
              <Avatar person={p} className="size-8 text-sm" />
              <span className="truncate">{p.name}</span>
            </li>
          ))}
        </ul>
      </section>
      {d.items.length > 0 && d.perDiner.length > 0 ? (
        <p className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-muted px-3.5 text-[15px]">
          {menu.allDay ? 'Total' : 'Por persona'} <strong>{formatMoney(menu.allDay ? d.total : d.perDiner[0].amount)}</strong>
        </p>
      ) : null}
    </FormDrawer>
  )
}
