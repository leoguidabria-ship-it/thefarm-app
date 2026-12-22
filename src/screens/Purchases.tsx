import { Plus } from 'lucide-react'
import { DetailColumnContext } from '@/components/FormDrawer'
import { useIsDesktop } from '@/components/useIsDesktop'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { formatMoney } from '@/lib/money'
import { purchasesFeed, type FeedEntry } from '@/lib/sorting'
import type { GeneralEntryType } from '@/types/domain'
import { useGroup } from './GroupContext'
import { NotUploaded } from './NotUploaded'
import { entryTitle } from '@/lib/titles'
import { useLoadFlow } from './useLoadFlow'

export const ENTRY_LABEL: Record<GeneralEntryType, string> = { expense: 'Gasto', transfer: 'Transferencia', income: 'Ingreso' }

export function Purchases() {
  const { data, pending, nameOf } = useGroup()
  const desktop = useIsDesktop()
  const { form, open, startChoosing, chooser, purchaseForm, expenseForm } = useLoadFlow()
  const feed = purchasesFeed(data.purchases, data.generalExpenses)
  const selectedId = form?.editing?.id ?? null

  const list = (
    <div className="space-y-4">
      <h2 className="text-xl font-bold lg:text-2xl">Compras</h2>
      <Button className="w-full" onClick={startChoosing}>
        <Plus /> Cargar
      </Button>
      {feed.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Todavía no cargaste nada. Tocá «Cargar» para sumar un ticket de despensa, un gasto, una transferencia o un ingreso.
        </p>
      ) : null}
      <ul className="space-y-2">
        {feed.map((f) => {
          const id = f.kind === 'purchase' ? f.purchase.id : f.entry.id
          return (
            <li key={id}>
              <FeedRow f={f} nameOf={nameOf} pending={pending.has(id)} selected={id === selectedId} onOpen={() => open(f.kind === 'purchase' ? { kind: 'purchase', editing: f.purchase } : { kind: f.entry.type, editing: f.entry })} />
            </li>
          )
        })}
      </ul>
    </div>
  )

  if (!desktop) {
    return (
      <div>
        {list}
        {chooser}
        {purchaseForm}
        {expenseForm}
      </div>
    )
  }

  // Computadora (D2): la lista a la izquierda y el ticket abierto a la derecha.
  return (
    <div className="grid grid-cols-[clamp(17rem,calc(43.75vw-11rem),24rem)_minmax(0,44rem)] items-start gap-8">
      {list}
      <div className="sticky top-8 h-[calc(100dvh-4rem)] min-h-[28rem]">
        <DetailColumnContext.Provider value={true}>{chooser ?? purchaseForm ?? <EmptyDetail>Elegí un ticket o cargá uno nuevo</EmptyDetail>}</DetailColumnContext.Provider>
        {expenseForm}
      </div>
    </div>
  )
}

/** La columna derecha sin nada abierto: dice qué hacer. */
export function EmptyDetail({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid h-full place-items-center rounded-xl border border-dashed p-8 text-center">
      <p className="max-w-xs text-lg font-semibold text-muted-foreground">{children}</p>
    </div>
  )
}

export function FeedRow({ f, nameOf, onOpen, action, selected, pending }: { f: FeedEntry; nameOf: (id: string) => string; onOpen?: () => void; action?: React.ReactNode; selected?: boolean; pending?: boolean }) {
  let title: string
  let kind: string
  let who: string
  let amount: string
  let date: string
  if (f.kind === 'purchase') {
    title = f.purchase.title
    kind = `Compra · ${f.purchase.items.length} ${f.purchase.items.length === 1 ? 'ítem' : 'ítems'}`
    who = `Pagó ${nameOf(f.purchase.paidBy)}`
    amount = f.purchase.totalAmount
    date = f.purchase.date
  } else {
    const e = f.entry
    title = entryTitle(e, nameOf)
    kind = ENTRY_LABEL[e.type]
    who = e.type === 'transfer' ? '' : e.type === 'income' ? `Recibió ${nameOf(e.paidBy)}` : `Pagó ${nameOf(e.paidBy)}`
    amount = e.amount
    date = e.date
  }
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-2">
        <span className="min-w-0 font-semibold">{title}</span>
        <span className="shrink-0 font-semibold">{formatMoney(amount)}</span>
      </span>
      <span className="block text-sm text-muted-foreground">
        {[kind, who, formatDate(date)].filter((x) => x !== '').join(' · ')}
      </span>
      {pending ? <NotUploaded /> : null}
    </>
  )
  return (
    <div className={cn('surface', selected && 'bg-accent outline-2 outline-offset-2 outline-selected outline-solid')}>
      {onOpen ? (
        <button type="button" onClick={onOpen} aria-current={selected ? 'true' : undefined} className="block min-h-14 w-full space-y-0.5 rounded-xl p-3 text-left hover:bg-accent/60">
          {body}
        </button>
      ) : (
        <div className="space-y-0.5 p-3">{body}</div>
      )}
      {action ? <div className="border-t p-2">{action}</div> : null}
    </div>
  )
}
