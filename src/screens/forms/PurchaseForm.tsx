import { CupSoda, Plus, ShoppingBasket, Trash2, Utensils } from 'lucide-react'
import { useState } from 'react'
import { AmountField } from '@/components/AmountField'
import { ChoiceButtons } from '@/components/ChoiceButtons'
import { DateField } from '@/components/DateField'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { todayISO } from '@/lib/dates'
import { blankItem, blankPurchase, buildPurchase, previewPurchase, purchaseToDraft, type ItemDraft } from '@/lib/forms'
import { formatMoney } from '@/lib/money'
import { validatePurchaseEdit } from '@/lib/summary'
import type { Purchase } from '@/types/domain'
import { useGroup } from '../GroupContext'

interface Props {
  onClose: () => void
  editing?: Purchase
}

export function PurchaseForm({ onClose, editing }: Props) {
  const { data, store, token, meId, nameOf } = useGroup()
  const [draft, setDraft] = useState(() => (editing ? purchaseToDraft(editing) : blankPurchase(todayISO(), meId)))
  const [error, setError] = useState<string | null>(null)
  const preview = previewPurchase(draft.items)
  const payers = data.participants.filter((p) => p.active || p.id === draft.paidBy)

  const setItem = (i: number, patch: Partial<ItemDraft>) => setDraft({ ...draft, items: draft.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) })

  const save = async () => {
    const built = buildPurchase(draft, editing)
    if (!built.ok) return setError(built.message)
    if (editing) {
      const check = validatePurchaseEdit(data, built.value)
      if (!check.ok) return setError(check.message)
    }
    await store.savePurchase(token, built.value)
    onClose()
  }

  const trash = async () => {
    if (!editing) return
    await store.remove(token, 'purchase', editing.id)
    onClose()
  }

  return (
    <FormDrawer
      open
      onClose={onClose}
      title={editing ? 'Editar compra' : 'Compra de despensa'}
      footer={
        <div className="w-full min-w-0 space-y-2">
          <p className="flex items-baseline justify-between text-base">
            <span className="font-medium">Total del ticket</span>
            <strong data-testid="ticket-total">{formatMoney(preview.total)}</strong>
          </p>
          <ErrorNote message={error} />
          <div className="flex gap-2">
            {editing ? (
              <Button variant="outline" className="text-destructive" onClick={trash}>
                <Trash2 /> Borrar
              </Button>
            ) : null}
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={save}>
              Guardar
            </Button>
          </div>
        </div>
      }
    >
      <Field label="¿Dónde compraste?" hint="Para reconocer el ticket en la lista. Ej.: Coto del 30.">
        <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} autoComplete="off" />
      </Field>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
        <DateField label="Fecha" value={draft.date} onChange={(date) => setDraft({ ...draft, date })} />
        <Field label="Quién pagó">
          <Select value={draft.paidBy} onChange={(e) => setDraft({ ...draft, paidBy: e.target.value })}>
            {payers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id === meId ? `${nameOf(p.id)} (vos)` : p.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="space-y-3">
        <h3 className="text-sm font-semibold">Ítems del ticket</h3>
        {draft.items.map((it, i) => {
          const line = preview.lines[i]
          return (
            <div key={i} role="group" aria-label={`Ítem ${i + 1}`} className="space-y-3 rounded-xl border bg-card p-3">
              <Field label="Producto" hint="Un renglón del ticket. Ej.: Vacío.">
                <Input value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} autoComplete="off" />
              </Field>
              <ChoiceButtons
                label="Categoría"
                value={it.category}
                onChange={(category) => setItem(i, { category })}
                options={[
                  { value: 'comida', label: 'Comida', icon: Utensils },
                  { value: 'bebida', label: 'Bebida', icon: CupSoda },
                  { value: 'supermercado', label: 'Súper', icon: ShoppingBasket },
                ]}
              />
              <ChoiceButtons
                label="Unidad"
                value={it.unit}
                onChange={(unit) => setItem(i, { unit })}
                options={[
                  { value: 'u', label: 'u' },
                  { value: 'kg', label: 'kg' },
                  { value: 'l', label: 'l' },
                ]}
              />
              <Field label="Cantidad" hint="Ej.: 1,5">
                <Input value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} inputMode="decimal" autoComplete="off" />
              </Field>
              <ChoiceButtons
                label="Cómo cargás el precio"
                value={it.priceMode}
                onChange={(priceMode) => setItem(i, { priceMode })}
                options={[
                  { value: 'unit', label: 'Por unidad' },
                  { value: 'total', label: 'Total pagado' },
                ]}
              />
              <AmountField
                label={it.priceMode === 'total' ? 'Total pagado por este ítem' : 'Precio por unidad'}
                value={it.price}
                onChange={(price) => setItem(i, { price })}
                help={it.priceMode === 'total' ? 'Lo que dice el ticket para este renglón.' : 'Lo que cuesta 1 unidad (1 kg, 1 l o 1 u).'}
              />
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm">
                  <p>
                    Total de la línea: <strong>{line === null ? '—' : formatMoney(line.total)}</strong>
                  </p>
                  {line !== null && it.priceMode === 'total' ? (
                    <p className="text-[13px] text-muted-foreground">
                      {formatMoney(line.unitPrice)} por {it.unit}
                    </p>
                  ) : null}
                </div>
                {draft.items.length > 1 ? (
                  <Button variant="ghost" size="sm" aria-label={`Quitar ítem ${i + 1}`} onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) })}>
                    <Trash2 /> Quitar
                  </Button>
                ) : null}
              </div>
            </div>
          )
        })}
        <Button variant="outline" className="w-full" onClick={() => setDraft({ ...draft, items: [...draft.items, blankItem()] })}>
          <Plus /> Sumar otro ítem
        </Button>
      </div>
    </FormDrawer>
  )
}
