// «Cargar»: la elección y los formularios. Es la misma en Compras y en Balances (spec 007, punto 12).
import { ArrowRightLeft, HandCoins, Receipt, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import type { GeneralEntryType, GeneralExpense, Purchase } from '@/types/domain'
import { ExpenseForm } from './forms/ExpenseForm'
import { PurchaseForm } from './forms/PurchaseForm'

export type FormState = { kind: 'purchase'; editing?: Purchase } | { kind: GeneralEntryType; editing?: GeneralExpense } | null

/** Las piezas van sueltas porque Compras, en la computadora, pone cada una en su lugar. */
export function useLoadFlow() {
  const [choosing, setChoosing] = useState(false)
  const [form, setForm] = useState<FormState>(null)

  const open = (f: FormState) => {
    setChoosing(false)
    setForm(f)
  }
  const startChoosing = () => {
    setForm(null)
    setChoosing(true)
  }

  const chooser = choosing ? (
    <FormDrawer open main onClose={() => setChoosing(false)} title="¿Qué querés cargar?">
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
  ) : null
  const purchaseForm = form?.kind === 'purchase' ? <PurchaseForm key={form.editing?.id ?? 'new'} editing={form.editing} onClose={() => setForm(null)} /> : null
  const expenseForm = form && form.kind !== 'purchase' ? <ExpenseForm key={form.editing?.id ?? form.kind} type={form.kind} editing={form.editing} onClose={() => setForm(null)} /> : null

  return { form, open, startChoosing, chooser, purchaseForm, expenseForm }
}
