// «Cargar»: la elección y los formularios. Es la misma en Compras y en Balances (spec 007, punto 12).
import { ArrowRightLeft, Receipt, ShoppingBasket } from 'lucide-react'
import { useState } from 'react'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { readUnfinished } from '@/data/device'
import type { ExpenseDraft, PurchaseDraft } from '@/lib/forms'
import type { GeneralEntryType, GeneralExpense, Purchase } from '@/types/domain'
import { useGroup } from './GroupContext'
import { ExpenseForm } from './forms/ExpenseForm'
import { PurchaseForm } from './forms/PurchaseForm'

export type FormState = { kind: 'purchase'; editing?: Purchase } | { kind: GeneralEntryType; editing?: GeneralExpense } | null

/**
 * Las tres opciones, cada una con para qué sirve. «Ingreso» salió el 2026-12-24: los que ya están cargados se siguen
 * viendo, editando y contando.
 */
const CHOICES = [
  { kind: 'purchase', label: 'Compra de despensa', help: 'Comida y bebida para los menús. El costo se divide entre quienes comen.', icon: ShoppingBasket },
  { kind: 'expense', label: 'Gasto', help: 'Lo que no va a un menú, como la leña, el hielo o el pan. Elegís entre quiénes se divide.', icon: Receipt },
  { kind: 'transfer', label: 'Transferencia', help: 'Plata que una persona le pasa a otra para saldar lo que debe.', icon: ArrowRightLeft },
] as const

/** «Sin terminar: Coto del 30 · 3 ítems», o null si no quedó nada a medias. */
function unfinished(token: string, meId: string, kind: (typeof CHOICES)[number]['kind']): string | null {
  const draft = readUnfinished<unknown, PurchaseDraft | ExpenseDraft>(token, meId, kind)?.draft
  if (!draft) return null
  const items = 'items' in draft ? draft.items.length : 0
  const what = [draft.title.trim(), items === 0 ? '' : items === 1 ? '1 ítem' : `${items} ítems`].filter((x) => x !== '').join(' · ')
  return what === '' ? 'Quedó sin terminar' : `Sin terminar: ${what}`
}

/** Las piezas van sueltas porque Compras, en la computadora, pone cada una en su lugar. */
export function useLoadFlow() {
  const { token, meId } = useGroup()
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
            className="min-h-16 justify-start gap-3 whitespace-normal rounded-xl py-2.5 text-left [&_svg]:size-5"
            onClick={() => open({ kind })}
          >
            <Icon aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-[15px]">{label}</span>{' '}
              <span className="block text-[13px] leading-snug font-normal text-muted-foreground">
                {help}
              </span>
              {unfinished(token, meId, kind) ? (
                <span className="mt-1 block text-[13px] leading-snug text-primary-text">{unfinished(token, meId, kind)}</span>
              ) : null}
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
