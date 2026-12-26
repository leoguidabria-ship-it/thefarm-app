import { Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { DateField } from '@/components/DateField'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { todayISO } from '@/lib/dates'
import { blankPurchase, buildPurchase, isBlankItem, previewPurchase, purchaseToDraft, type ItemDraft, type PurchaseDraft } from '@/lib/forms'
import { formatMoney, formatQty, parseQuantity } from '@/lib/money'
import { validatePurchaseEdit } from '@/lib/summary'
import type { Purchase } from '@/types/domain'
import { useGroup } from '../GroupContext'
import { CATEGORY_ICONS } from './categoryIcons'
import { ItemPanel } from './ItemPanel'
import { useGuardedSave } from './useGuardedSave'
import { RestoredNote, useUnfinished } from './useUnfinished'

interface Props {
  onClose: () => void
  editing?: Purchase
}

/** `index` null = ítem nuevo. */
type Panel = { index: number | null } | null

export function PurchaseForm({ onClose, editing }: Props) {
  const { data, store, token, meId, nameOf } = useGroup()
  const { draft, setDraft, opened, restored, restart, forget } = useUnfinished<Purchase, PurchaseDraft>({
    form: editing ? `purchase-${editing.id}` : 'purchase',
    editing,
    toDraft: purchaseToDraft,
    blank: () => blankPurchase(todayISO(), meId),
  })
  // Terminado o cancelado: no queda nada a medias. Cerrar de otra forma (tocar afuera, Esc, atrás) lo conserva.
  const finish = () => {
    forget()
    onClose()
  }
  const [error, setError] = useState<string | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  // Se marca en el momento del toque, antes de que React redibuje: ver el `onClose` del ticket.
  const panelOpen = useRef(false)
  const showPanel = (next: Panel) => {
    panelOpen.current = next !== null
    setPanel(next)
  }
  const guarded = useGuardedSave<Purchase>({
    write: (next, base) => store.savePurchase(token, next, base),
    titleOf: (p) => p.title,
    saved: 'Compra guardada',
    onClose: finish,
    onReload: (current) => {
      restart(current)
      setError(null)
    },
  })
  const preview = previewPurchase(draft.items)
  const payers = data.participants.filter((p) => p.active || p.id === draft.paidBy)

  const addItem = (item: ItemDraft) => {
    setDraft((d) => ({ ...d, items: [...d.items, item], item: undefined }))
    setError(null)
  }
  const replaceItem = (index: number, item: ItemDraft) => setDraft((d) => ({ ...d, items: d.items.map((it, j) => (j === index ? item : it)) }))

  const removeItem = (index: number): string | null => {
    const item = draft.items[index]
    if (opened && item.id) {
      const check = validatePurchaseEdit(data, { ...opened, items: opened.items.filter((i) => i.id !== item.id) })
      if (!check.ok) return check.message
    }
    setDraft((d) => ({ ...d, items: d.items.filter((_, j) => j !== index) }))
    showPanel(null)
    return null
  }

  const save = async () => {
    const built = buildPurchase(draft, opened)
    if (!built.ok) return setError(built.message)
    if (opened) {
      const check = validatePurchaseEdit(data, built.value)
      if (!check.ok) return setError(check.message)
    }
    await guarded.save(built.value, opened)
  }

  const trash = async () => {
    if (!opened) return
    await store.remove(token, 'purchase', opened.id)
    finish()
  }

  return (
    <>
      <FormDrawer
        open
        // Con un ítem abierto, Esc nunca cierra el ticket: recién abierto, el panel del ítem todavía no
        // registró su propio Esc y el pedido le llega al ticket.
        onClose={() => (guarded.isClashing() ? guarded.dismiss() : panelOpen.current ? showPanel(null) : onClose())}
        main
        title={editing ? 'Editar compra' : 'Compra de despensa'}
        footer={
          <div className="w-full min-w-0 space-y-2">
            <p className="flex items-baseline justify-between text-base">
              <span className="font-medium">Total del ticket</span>
              <strong className="text-lg" data-testid="ticket-total">{formatMoney(preview.total)}</strong>
            </p>
            <ErrorNote message={error} />
            <div className="flex gap-2">
              {editing ? (
                <Button variant="outline" className="text-destructive" onClick={trash}>
                  <Trash2 /> Borrar
                </Button>
              ) : null}
              <Button variant="outline" className="flex-1" onClick={finish}>
                Cancelar
              </Button>
              <Button className="flex-1" onClick={save}>
                Guardar
              </Button>
            </div>
          </div>
        }
      >
        {restored ? <RestoredNote editing={Boolean(editing)} onDiscard={() => { restart(editing); setError(null) }} /> : null}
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

        <section className="space-y-2" aria-label="Ítems del ticket">
          <h3 className="text-sm font-semibold">Ítems del ticket</h3>
          {draft.items.length === 0 ? (
            <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Todavía no sumaste ítems. Tocá «Sumar ítem».</p>
          ) : (
            <ul aria-label="Ítems cargados" className="divide-y overflow-hidden surface">
              {draft.items.map((it, i) => {
                const line = preview.lines[i]
                const qty = parseQuantity(it.qty)
                const Icon = it.category === '' ? null : CATEGORY_ICONS[it.category]
                return (
                  <li key={it.id ?? i}>
                    <button type="button" onClick={() => showPanel({ index: i })} className="flex h-14 w-full items-center gap-3 px-3 text-left hover:bg-accent/60 focus-visible:-outline-offset-4">
                      {Icon ? <Icon className="size-5 shrink-0 text-primary-text" aria-hidden="true" /> : null}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          <span className="sr-only">Editar </span>
                          {it.name}
                        </span>
                        <span className="block text-[13px] text-muted-foreground">{qty.ok ? formatQty(qty.value, it.unit) : ''}</span>
                      </span>
                      <strong className="shrink-0">{line === null ? '—' : formatMoney(line.total)}</strong>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <Button variant="outline" className="w-full" onClick={() => showPanel({ index: null })}>
            <Plus /> Sumar ítem
          </Button>
        </section>
      </FormDrawer>

      {guarded.notice}
      {panel && panel.index === null ? (
        <ItemPanel
          unfinished={draft.item}
          onChange={(item) => setDraft((d) => ({ ...d, item: isBlankItem(item) ? undefined : item }))}
          onClose={() => showPanel(null)}
          onDone={(it) => {
            addItem(it)
            showPanel(null)
          }}
          onDoneAndOther={addItem}
        />
      ) : null}
      {panel && panel.index !== null ? (
        <ItemPanel
          key={panel.index}
          editing={draft.items[panel.index]}
          onClose={() => showPanel(null)}
          onDone={(it) => {
            replaceItem(panel.index as number, it)
            showPanel(null)
          }}
          onRemove={() => removeItem(panel.index as number)}
        />
      ) : null}
    </>
  )
}
