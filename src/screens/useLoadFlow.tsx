// «Cargar»: la elección y los formularios. Es la misma en Compras y en Balances (spec 007, punto 12).
import { ArrowRightLeft, HandCoins, Receipt, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import type { GeneralEntryType, GeneralExpense, Purchase } from '@/types/domain'
import { ExpenseForm } from './forms/ExpenseForm'
import { PurchaseForm } from './forms/PurchaseForm'

export type FormState = { kind: 'purchase'; editing?: Purchase } | { kind: GeneralEntryType; editing?: GeneralExpense } | null

/** Las cuatro opciones, cada una con para qué sirve y un ejemplo. */
const CHOICES = [
  { kind: 'purchase', label: 'Compra de despensa', help: 'Comida y bebida para los menús. El costo se divide entre quienes comen.', icon: ShoppingBasket },
  { kind: 'expense', label: 'Gasto', help: 'Lo que no va a un menú, como la nafta o el alquiler. Elegís entre quiénes se divide.', icon: Receipt },
  { kind: 'transfer', label: 'Transferencia', help: 'Plata que una persona le pasa a otra para saldar lo que debe.', icon: ArrowRightLeft },
  { kind: 'income', label: 'Ingreso', help: 'Plata que vuelve al grupo, como la devolución de una seña.', icon: HandCoins },
] as const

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
        {CHOICES.map(({ kind, label, help, icon: Icon }) => (
          <Button
            key={kind}
            variant="outline"
            aria-label={label}
            aria-describedby={`cargar-${kind}`}
            className="min-h-16 justify-start gap-3 whitespace-normal rounded-xl py-2.5 text-left [&_svg]:size-5"
            onClick={() => open({ kind })}
          >
            <Icon aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-[15px]">{label}</span>
              <span id={`cargar-${kind}`} className="block text-[13px] leading-snug font-normal text-muted-foreground">
                {help}
              </span>
            </span>
          </Button>
        ))}
      </div>
    </FormDrawer>
  ) : null
  const purchaseForm = form?.kind === 'purchase' ? <PurchaseForm key={form.editing?.id ?? 'new'} editing={form.editing} onClose={() => setForm(null)} /> : null
  const expenseForm = form && form.kind !== 'purchase' ? <ExpenseForm key={form.editing?.id ?? form.kind} type={form.kind} editing={form.editing} onClose={() => setForm(null)} /> : null

  return { form, open, startChoosing, chooser, purchaseForm, expenseForm }
}
