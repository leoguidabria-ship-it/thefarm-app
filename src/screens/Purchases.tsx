import { ArrowRightLeft, HandCoins, Plus, Receipt, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import { purchasesFeed, type FeedEntry } from '@/lib/sorting'
import type { GeneralEntryType, GeneralExpense, Purchase } from '@/types/domain'
import { useGroup } from './GroupContext'
import { ExpenseForm } from './forms/ExpenseForm'
import { PurchaseForm } from './forms/PurchaseForm'

type FormState = { kind: 'purchase'; editing?: Purchase } | { kind: GeneralEntryType; editing?: GeneralExpense } | null

export const ENTRY_LABEL: Record<GeneralEntryType, string> = { expense: 'Gasto', transfer: 'Transferencia', income: 'Ingreso' }

export function Purchases() {
  const { data, nameOf } = useGroup()
  const [choosing, setChoosing] = useState(false)
  const [form, setForm] = useState<FormState>(null)
  const feed = purchasesFeed(data.purchases, data.generalExpenses)

  const open = (f: FormState) => {
    setChoosing(false)
    setForm(f)
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Compras</h2>
      <Button className="w-full" onClick={() => setChoosing(true)}>
        <Plus /> Cargar
      </Button>
      {feed.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          Todavía no cargaste nada. Tocá «Cargar» para sumar un ticket de despensa, un gasto, una transferencia o un ingreso.
        </p>
      ) : null}
      <ul className="space-y-2">
        {feed.map((f) => (
          <li key={f.kind === 'purchase' ? f.purchase.id : f.entry.id}>
            <FeedRow f={f} nameOf={nameOf} onOpen={() => open(f.kind === 'purchase' ? { kind: 'purchase', editing: f.purchase } : { kind: f.entry.type, editing: f.entry })} />
          </li>
        ))}
      </ul>

      {choosing ? (
        <FormDrawer open onClose={() => setChoosing(false)} title="¿Qué querés cargar?">
          <div className="grid gap-2 pb-2">
            <Button variant="outline" className="h-14 justify-start" onClick={() => open({ kind: 'purchase' })}>
              <ShoppingBasket /> Compra de despensa
            </Button>
            <Button variant="outline" className="h-14 justify-start" onClick={() => open({ kind: 'expense' })}>
              <Receipt /> Gasto
            </Button>
            <Button variant="outline" className="h-14 justify-start" onClick={() => open({ kind: 'transfer' })}>
              <ArrowRightLeft /> Transferencia
            </Button>
            <Button variant="outline" className="h-14 justify-start" onClick={() => open({ kind: 'income' })}>
              <HandCoins /> Ingreso
            </Button>
          </div>
        </FormDrawer>
      ) : null}
      {form?.kind === 'purchase' ? <PurchaseForm key={form.editing?.id ?? 'new'} editing={form.editing} onClose={() => setForm(null)} /> : null}
      {form && form.kind !== 'purchase' ? <ExpenseForm key={form.editing?.id ?? form.kind} type={form.kind} editing={form.editing} onClose={() => setForm(null)} /> : null}
    </div>
  )
}

export function FeedRow({ f, nameOf, onOpen, action }: { f: FeedEntry; nameOf: (id: string) => string; onOpen?: () => void; action?: React.ReactNode }) {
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
    title = e.type === 'transfer' ? `${nameOf(e.paidBy)} → ${nameOf(e.splits[0]?.participantId ?? '')}` : e.title
    kind = ENTRY_LABEL[e.type]
    who = e.type === 'transfer' ? '' : e.type === 'income' ? `Recibió ${nameOf(e.paidBy)}` : `Pagó ${nameOf(e.paidBy)}`
    amount = e.amount
    date = e.date
  }
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-semibold">{title}</span>
        <span className="font-semibold">{formatMoney(amount)}</span>
      </span>
      <span className="block text-sm text-muted-foreground">
        {[kind, who, formatDate(date)].filter((x) => x !== '').join(' · ')}
      </span>
    </>
  )
  return (
    <div className="rounded-xl border bg-card">
      {onOpen ? (
        <button type="button" onClick={onOpen} className="block min-h-14 w-full space-y-0.5 p-3 text-left">
          {body}
        </button>
      ) : (
        <div className="space-y-0.5 p-3">{body}</div>
      )}
      {action ? <div className="border-t p-2">{action}</div> : null}
    </div>
  )
}
