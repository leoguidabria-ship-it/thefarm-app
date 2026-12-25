import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { MenuPhoto } from '@/components/MenuPhoto'
import { eaters, mealHeadline, mealWhen } from '@/lib/meals'
import { cn } from '@/lib/utils'
import type { Menu } from '@/types/domain'

interface Props {
  menu: Menu
  then: Menu | null
  today: string
  activeIds: string[]
  /** En el celular, la foto pasa por debajo de la cabecera. */
  underHeader: boolean
  /** Donde Balances pone su botón en la computadora. */
  actionRef: (el: HTMLElement | null) => void
}

const nameOf = (m: Menu) => m.title ?? 'Menú a definir'

/** Lo que se come ahora, o lo primero que viene, arriba de Balances y a todo el ancho. */
export function MealHero({ menu, then, today, activeIds, underHeader, actionRef }: Props) {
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
            {mealHeadline(menu, today)} · {eaters(menu.dinerIds, activeIds)}
          </p>
          <Link to="menus" state={{ ver: menu.id }} className="rounded-md hover:underline hover:decoration-2 hover:underline-offset-4">
            <h2 className="line-clamp-6 text-pretty text-2xl font-extrabold leading-7 wrap-anywhere lg:line-clamp-3 lg:text-[2rem] lg:leading-[1.16] bajo:line-clamp-2 bajo:text-2xl bajo:leading-7">{nameOf(menu)}</h2>
          </Link>
          {then ? (
            <Link to="menus" state={{ ver: then.id }} className="comida-raya mt-1 flex min-h-11 items-center gap-1.5 border-t text-sm hover:underline lg:min-h-8 lg:border-t-0 lg:text-[15px] bajo:mt-0">
              <span className="min-w-0 truncate">
                {mealWhen(then, today)}: <strong className="font-semibold">{nameOf(then)}</strong>
              </span>
              <ChevronRight aria-hidden="true" className="ml-auto size-4 shrink-0 lg:ml-0" />
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  )
}
