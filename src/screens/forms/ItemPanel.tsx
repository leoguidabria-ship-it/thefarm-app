import { Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { AmountField } from '@/components/AmountField'
import { ChoiceButtons } from '@/components/ChoiceButtons'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { blankItem, checkItem, QTY_HINT, previewPurchase, type ItemDraft } from '@/lib/forms'
import { formatMoney } from '@/lib/money'
import { CATEGORY_ICONS } from './categoryIcons'
import { RestoredNote } from './useUnfinished'

interface Props {
  /** El ítem a editar; sin él, es un ítem nuevo. */
  editing?: ItemDraft
  /** Un ítem nuevo que quedó a medio cargar. */
  unfinished?: ItemDraft
  /** Avisa cada cambio de un ítem nuevo, para que cerrar el panel no lo pierda. */
  onChange?: (item: ItemDraft) => void
  onClose: () => void
  /** Devuelve el ítem cargado. En edición, un mensaje de error cierra nada: se muestra en el panel. */
  onDone: (item: ItemDraft) => void
  onDoneAndOther?: (item: ItemDraft) => void
  /** Solo en edición. Devuelve un mensaje si no se puede quitar. */
  onRemove?: () => string | null
}

/** Panel de un solo ítem del ticket (G7). */
export function ItemPanel({ editing, unfinished, onChange, onClose, onDone, onDoneAndOther, onRemove }: Props) {
  const [draft, setDraft] = useState<ItemDraft>(() => editing ?? unfinished ?? blankItem())
  const [restored, setRestored] = useState(unfinished !== undefined)
  const [error, setError] = useState<string | null>(null)
  // Cambia en cada «Listo y otro»: remonta el campo Producto y le devuelve el cursor.
  const [round, setRound] = useState(0)
  const preview = previewPurchase([draft]).lines[0]
  const change = (next: ItemDraft) => {
    setDraft(next)
    onChange?.(next)
  }
  const set = (patch: Partial<ItemDraft>) => change({ ...draft, ...patch })
  const productId = useId()

  const finish = (next: (item: ItemDraft) => void) => {
    const problem = checkItem(draft)
    if (problem) return setError(problem)
    next({ ...draft, name: draft.name.trim() })
  }

  const another = () =>
    finish((item) => {
      onDoneAndOther?.(item)
      // Conserva categoría, unidad y forma de precio; el resto queda vacío.
      setDraft({ ...blankItem(), category: item.category, unit: item.unit, priceMode: item.priceMode })
      setError(null)
      setRestored(false)
      setRound(round + 1)
    })

  return (
    <FormDrawer
      open
      onClose={onClose}
      title={editing ? 'Editar ítem' : 'Sumar ítem'}
      footer={
        <div className="w-full min-w-0 space-y-2">
          <div className="text-sm">
            <p className="flex items-baseline justify-between gap-2">
              <span>Total de la línea</span>
              <strong>{preview === null ? '—' : formatMoney(preview.total)}</strong>
            </p>
            {preview !== null ? (
              <p className="text-right text-[13px] text-muted-foreground">
                {formatMoney(preview.unitPrice)} por {draft.unit}
              </p>
            ) : null}
          </div>
          <ErrorNote message={error} />
          <div className="flex gap-2">
            {editing ? null : (
              <Button variant="outline" className="flex-1" onClick={another}>
                Listo y otro
              </Button>
            )}
            <Button className="flex-1" onClick={() => finish(onDone)}>
              Listo
            </Button>
          </div>
        </div>
      }
    >
      {restored ? (
        <RestoredNote
          onDiscard={() => {
            change(blankItem())
            setError(null)
            setRestored(false)
            setRound(round + 1)
          }}
        />
      ) : null}
      <div className="space-y-1.5" key={round}>
        <label htmlFor={productId} className="text-sm font-medium leading-none">
          Producto
        </label>
        <Input id={productId} autoFocus data-autofocus value={draft.name} onChange={(e) => set({ name: e.target.value })} autoComplete="off" />
        <p className="text-[13px] text-muted-foreground">Un renglón del ticket. Ej.: Vacío.</p>
      </div>
      <ChoiceButtons
        label="Categoría"
        value={draft.category}
        onChange={(category) => set({ category })}
        options={[
          { value: 'comida', label: 'Comida', icon: CATEGORY_ICONS.comida },
          { value: 'bebida', label: 'Bebida', icon: CATEGORY_ICONS.bebida },
          { value: 'supermercado', label: 'Súper', icon: CATEGORY_ICONS.supermercado },
        ]}
      />
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-3">
        <Field label="Cantidad" hint={QTY_HINT[draft.unit]}>
          <Input value={draft.qty} onChange={(e) => set({ qty: e.target.value })} inputMode="decimal" autoComplete="off" />
        </Field>
        <ChoiceButtons
          label="Unidad"
          value={draft.unit}
          onChange={(unit) => set({ unit })}
          options={[
            { value: 'u', label: 'u' },
            { value: 'kg', label: 'kg' },
            { value: 'l', label: 'l' },
          ]}
        />
      </div>
      <ChoiceButtons
        label="Cómo cargás el precio"
        value={draft.priceMode}
        onChange={(priceMode) => set({ priceMode })}
        options={[
          { value: 'unit', label: 'Por unidad' },
          { value: 'total', label: 'Total pagado' },
        ]}
      />
      <AmountField
        label={draft.priceMode === 'total' ? 'Total pagado por este ítem' : 'Precio por unidad'}
        value={draft.price}
        onChange={(price) => set({ price })}
        help={draft.priceMode === 'total' ? 'Lo que dice el ticket para este renglón.' : 'Lo que cuesta 1 unidad (1 kg, 1 l o 1 u).'}
      />
      {editing && onRemove ? (
        <Button
          variant="outline"
          className="w-full text-destructive"
          onClick={() => {
            const problem = onRemove()
            if (problem) setError(problem)
          }}
        >
          <Trash2 /> Quitar ítem
        </Button>
      ) : null}
    </FormDrawer>
  )
}
