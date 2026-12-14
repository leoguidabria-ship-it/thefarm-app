import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { todayISO } from '@/lib/dates'
import { blankItem, blankPurchase, buildPurchase, previewPurchase, purchaseToDraft, type ItemDraft } from '@/lib/forms'
import { formatMoney } from '@/lib/money'
import { validatePurchaseEdit } from '@/lib/summary'
import type { ItemUnit, PantryCategory, Purchase } from '@/types/domain'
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
        <div className="w-full space-y-2">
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
      <Field label="Título">
        <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Súper" autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Fecha">
          <Input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
        </Field>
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
        {draft.items.map((it, i) => (
          <div key={i} role="group" aria-label={`Ítem ${i + 1}`} className="space-y-3 rounded-xl border bg-card p-3">
            <Field label="Nombre del ítem">
              <Input value={it.name} onChange={(e) => setItem(i, { name: e.target.value })} placeholder="Carne" autoComplete="off" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Categoría">
                <Select value={it.category} onChange={(e) => setItem(i, { category: e.target.value as PantryCategory })}>
                  <option value="comida">Comida</option>
                  <option value="bebida">Bebida</option>
                  <option value="supermercado">Supermercado</option>
                </Select>
              </Field>
              <Field label="Unidad">
                <Select value={it.unit} onChange={(e) => setItem(i, { unit: e.target.value as ItemUnit })}>
                  <option value="u">u</option>
                  <option value="kg">kg</option>
                  <option value="l">l</option>
                </Select>
              </Field>
              <Field label="Cantidad">
                <Input value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} inputMode="decimal" placeholder="1,5" autoComplete="off" />
              </Field>
              <Field label="Precio por unidad">
                <Input value={it.price} onChange={(e) => setItem(i, { price: e.target.value })} inputMode="text" placeholder="10.000" autoComplete="off" />
              </Field>
            </div>
            <div className="flex items-center justify-between">
              <p className="text-sm">
                Total de la línea: <strong>{preview.lines[i] === null ? '—' : formatMoney(preview.lines[i] as string)}</strong>
              </p>
              {draft.items.length > 1 ? (
                <Button variant="ghost" size="sm" aria-label={`Quitar ítem ${i + 1}`} onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) })}>
                  <Trash2 /> Quitar
                </Button>
              ) : null}
            </div>
          </div>
        ))}
        <Button variant="outline" className="w-full" onClick={() => setDraft({ ...draft, items: [...draft.items, blankItem()] })}>
          <Plus /> Sumar otro ítem
        </Button>
      </div>
    </FormDrawer>
  )
}
