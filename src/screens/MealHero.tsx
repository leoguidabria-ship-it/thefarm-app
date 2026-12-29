import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { MenuPhoto } from '@/components/MenuPhoto'
import { eaters, mealHeadline, mealWhen } from '@/lib/meals'
import { cn } from '@/lib/utils'
import type { Menu } from '@/types/domain'

interface Props {
  menu: Menu
  then: Menu | null
  /** Lo que está todo el día (budín, salame, pan), además del menú. */
  allDay: Menu[]
  today: string
  activeIds: string[]
  /** En el celular, la foto pasa por debajo de la cabecera. */
  underHeader: boolean
  /** Donde Balances pone su botón en la computadora. */
  actionRef: (el: HTMLElement | null) => void
}

const nameOf = (m: Menu) => m.title ?? 'Menú a definir'

/** Lo que se come ahora, o lo primero que viene, arriba de Balances y a todo el ancho. */
export function MealHero({ menu, then, allDay, today, activeIds, underHeader, actionRef }: Props) {
  return (
    <section
      aria-label="Qué se come"
      data-testid="meal-hero"
      className={cn('comida relative isolate flex shrink-0 flex-col justify-end overflow-clip [--ring:var(--sidebar-ring)]', underHeader ? '-mt-14 min-h-98 pt-14' : 'min-h-84', 'lg:mt-0 lg:min-h-0 lg:pt-0')}
    >
      <MenuPhoto key={menu.id} menu={menu} className="comida-foto absolute inset-0 -z-20 size-full" />
      <div aria-hidden="true" className="comida-sombra absolute inset-0 -z-10" />
      <div ref={actionRef} className="absolute right-10 top-6 hidden lg:block bajo:top-4" />
      <div className="comida-pie mx-auto w-full max-w-[76rem] px-4 pb-9 lg:px-10 lg:pb-6 bajo:pb-4">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-1.5 lg:max-w-[40rem] bajo:gap-1">
          <p className="text-sm font-semibold lg:text-base bajo:text-sm">
            {mealHeadline(menu, today)} · {menu.allDay ? 'para todos' : eaters(menu.dinerIds, activeIds)}
          </p>
          <Link to="menus" state={{ ver: menu.id }} className="rounded-md hover:underline hover:decoration-2 hover:underline-offset-4">
            <h2 className="line-clamp-6 text-pretty text-2xl font-extrabold leading-7 wrap-anywhere lg:line-clamp-3 lg:text-[2rem] lg:leading-[1.16] bajo:line-clamp-2 bajo:text-2xl bajo:leading-7">{nameOf(menu)}</h2>
          </Link>
          {allDay.length > 0 || then ? (
            // En una pantalla baja van en un renglón: no hay lugar para dos.
            <div className="mt-1 bajo:mt-0 bajo:flex bajo:gap-6">
              {allDay.length > 0 ? (
                <More see={allDay.length === 1 ? allDay[0].id : undefined} when={menu.allDay ? 'También' : 'Todo el día'} what={allDay.map(nameOf).join(', ')} />
              ) : null}
              {then ? <More see={then.id} when={mealWhen(then, today)} what={nameOf(then)} /> : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}

/** Un renglón que lleva a Menús: con `see`, a ese; sin él, a la lista. */
function More({ see, when, what }: { see?: string; when: string; what: string }) {
  return (
    <Link to="menus" state={see ? { ver: see } : undefined} className="comida-raya flex min-h-11 min-w-0 items-center gap-1.5 border-t text-sm hover:underline lg:min-h-8 lg:border-t-0 lg:text-[15px]">
      <span className="line-clamp-2 min-w-0 py-1 lg:line-clamp-1 lg:py-0">
        {when}: <strong className="font-semibold">{what}</strong>
      </span>
      <ChevronRight aria-hidden="true" className="ml-auto size-4 shrink-0 lg:ml-0" />
    </Link>
  )
}
