import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { AmountField } from '@/components/AmountField'
import { ChoiceButtons } from '@/components/ChoiceButtons'
import { DateField } from '@/components/DateField'
import { DinerPicker } from '@/components/DinerPicker'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/input'
import { todayISO } from '@/lib/dates'
import { blankExpense, buildExpense, expenseRemaining, expenseToDraft, type ExpenseDraft } from '@/lib/forms'
import { cn } from '@/lib/utils'
import type { GeneralEntryType, GeneralExpense, SplitMode } from '@/types/domain'
import { useGroup } from '../GroupContext'
import { entryTitle } from '@/lib/titles'
import { useGuardedSave } from './useGuardedSave'
import { RestoredNote, useUnfinished } from './useUnfinished'

interface Props {
  type: GeneralEntryType
  onClose: () => void
  editing?: GeneralExpense
}

const TITLES: Record<GeneralEntryType, [string, string]> = {
  expense: ['Gasto', 'Editar gasto'],
  transfer: ['Transferencia', 'Editar transferencia'],
  income: ['Ingreso', 'Editar ingreso'],
}

const SAVED: Record<GeneralEntryType, string> = { expense: 'Gasto guardado', transfer: 'Transferencia guardada', income: 'Ingreso guardado' }

const MODES: { value: SplitMode; label: string }[] = [
  { value: 'equal', label: 'Igual' },
  { value: 'shares', label: 'Partes' },
  { value: 'percentage', label: 'Porcentaje' },
  { value: 'exact', label: 'Exacto' },
]

const VALUE_LABEL: Record<SplitMode, string> = { equal: '', shares: 'partes', percentage: '%', exact: '$' }

export function ExpenseForm({ type, onClose, editing }: Props) {
  const { data, store, token, meId, active, nameOf } = useGroup()
  const { draft, setDraft, opened, restored, restart, forget } = useUnfinished<GeneralExpense, ExpenseDraft>({
    form: editing ? `${type}-${editing.id}` : type,
    editing,
    toDraft: expenseToDraft,
    blank: () => blankExpense(type, todayISO(), meId, type === 'transfer' ? [] : active.map((p) => p.id)),
  })
  // Terminado o cancelado: no queda nada a medias. Cerrar de otra forma (tocar afuera, Esc, atrás) lo conserva.
  const finish = () => {
    forget()
    onClose()
  }
  const [error, setError] = useState<string | null>(null)
  const guarded = useGuardedSave<GeneralExpense>({
    write: (next, base) => store.saveGeneralExpense(token, next, base),
    titleOf: (e) => entryTitle(e, nameOf),
    saved: SAVED[type],
    onClose: finish,
    onReload: (current) => {
      restart(current)
      setError(null)
    },
  })
  const isTransfer = type === 'transfer'
  const remaining = expenseRemaining(draft)
  const pool = data.participants.filter((p) => p.active || draft.selected.includes(p.id) || p.id === draft.paidBy)
  const paidByLabel = type === 'transfer' ? 'De quién' : type === 'income' ? 'Quién recibió' : 'Quién pagó'

  const select = (ids: string[]) => {
    const values = { ...draft.values }
    if (draft.splitMode === 'shares') for (const id of ids) values[id] ??= '1'
    setDraft({ ...draft, selected: ids, values })
  }
  const setMode = (splitMode: SplitMode) => {
    const values: Record<string, string> = {}
    if (splitMode === 'shares') for (const id of draft.selected) values[id] = '1'
    setDraft({ ...draft, splitMode, values })
  }

  const save = async () => {
    const built = buildExpense(draft, opened)
    if (!built.ok) return setError(built.message)
    await guarded.save(built.value, opened)
  }
  const trash = async () => {
    if (!opened) return
    await store.remove(token, 'expense', opened.id)
    finish()
  }

  const blocked = remaining !== null && !remaining.zero

  return (
    <>
      <FormDrawer
        open
        onClose={() => (guarded.isClashing() ? guarded.dismiss() : onClose())}
        title={TITLES[type][editing ? 1 : 0]}
        footer={
          <div className="w-full min-w-0 space-y-2">
            {remaining ? (
              <p role="status" className={cn('rounded-lg px-3 py-2 text-sm font-medium', remaining.zero ? 'bg-secondary text-secondary-foreground' : 'bg-warn text-warn-foreground')}>
                {remaining.label}
              </p>
            ) : null}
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
              <Button className="flex-1" onClick={save} disabled={blocked}>
                Guardar
              </Button>
            </div>
          </div>
        }
      >
        {restored ? <RestoredNote editing={Boolean(editing)} onDiscard={() => { restart(editing); setError(null) }} /> : null}
        <Field label={isTransfer ? 'Título (opcional)' : 'Título'} hint={type === 'income' ? 'Ej.: Devolución.' : isTransfer ? 'Ej.: Pago del asado.' : 'Ej.: Nafta.'}>
          <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} autoComplete="off" />
        </Field>
        <AmountField label="Monto" value={draft.amount} onChange={(amount) => setDraft({ ...draft, amount })} help="En pesos, sin centavos. Podés sumar con +, − o ×." />
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-3">
          <Field label={paidByLabel}>
            <Select value={draft.paidBy} onChange={(e) => setDraft({ ...draft, paidBy: e.target.value })}>
              {pool.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === meId ? `${p.name} (vos)` : p.name}
                </option>
              ))}
            </Select>
          </Field>
          <DateField label="Fecha" value={draft.date} onChange={(date) => setDraft({ ...draft, date })} />
        </div>

        {isTransfer ? (
          <Field label="Para quién">
            <Select value={draft.selected[0] ?? ''} onChange={(e) => setDraft({ ...draft, selected: e.target.value === '' ? [] : [e.target.value] })}>
              <option value="">Elegí una persona</option>
              {pool
                .filter((p) => p.id !== draft.paidBy)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </Select>
          </Field>
        ) : (
          <section className="space-y-3" aria-label="Reparto">
            <ChoiceButtons
              compact
              label={type === 'income' ? 'Entre quiénes se reparte' : 'Cómo se reparte'}
              name="Modo de reparto"
              value={draft.splitMode}
              onChange={setMode}
              options={MODES}
            />
            <DinerPicker label="Entre quiénes" participants={pool} selected={draft.selected} onChange={select} />
            {draft.splitMode === 'equal' ? null : (
              <div className="space-y-2">
                {draft.selected.map((id) => {
                  const name = pool.find((p) => p.id === id)?.name ?? ''
                  const set = (v: string) => setDraft({ ...draft, values: { ...draft.values, [id]: v } })
                  return draft.splitMode === 'exact' ? (
                    <AmountField key={id} label={name} value={draft.values[id] ?? ''} onChange={set} />
                  ) : (
                    <div key={id} className="flex items-center gap-3">
                      <span className="w-24 shrink-0 truncate text-sm font-medium">{name}</span>
                      <Input
                        aria-label={`${name}: ${VALUE_LABEL[draft.splitMode]}`}
                        value={draft.values[id] ?? ''}
                        onChange={(ev) => set(ev.target.value)}
                        inputMode="decimal"
                        autoComplete="off"
                      />
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </FormDrawer>
      {guarded.notice}
    </>
  )
}
