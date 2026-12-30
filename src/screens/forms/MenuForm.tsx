import { Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { ChoiceButtons } from '@/components/ChoiceButtons'
import { DateField } from '@/components/DateField'
import { DinerPicker } from '@/components/DinerPicker'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { MenuPhoto, photoOf } from '@/components/MenuPhoto'
import { shrinkMenuPhoto } from '@/components/shrinkPhoto'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { todayISO } from '@/lib/dates'
import { blankAllDay, blankMenu, buildMenu, menuStockOptions, menuToDraft, previewMenu, QTY_HINT, withEveryone, type MenuDraft } from '@/lib/forms'
import { formatMoney, formatQty, toInputQty } from '@/lib/money'
import type { MealType, Menu, PantryCategory } from '@/types/domain'
import { useGroup } from '../GroupContext'
import { menuTitle } from '@/lib/titles'
import { useGuardedSave } from './useGuardedSave'
import { RestoredNote, useUnfinished } from './useUnfinished'

interface Props {
  onClose: () => void
  editing?: Menu
  /** Lo nuevo es para todo el día (budín, salame, pan): sin tipo de comida ni comensales, porque es para todos. */
  allDay?: boolean
  /** Un menú nuevo que ya arranca con estas líneas (por ejemplo, desde «Sin asignar»). */
  initial?: MenuDraft
}

const CATEGORY_LABEL: Record<PantryCategory, string> = { comida: 'Comida', bebida: 'Bebida', supermercado: 'Supermercado' }
const MEALS: { value: MealType; label: string }[] = [
  { value: 'almuerzo', label: 'Almuerzo' },
  { value: 'cena', label: 'Cena' },
]

export function MenuForm({ onClose, editing, initial, allDay = (editing ?? initial)?.allDay ?? false }: Props) {
  const { data, store, token, active } = useGroup()
  const { draft: written, setDraft, opened, restored, restart, forget } = useUnfinished<Menu, MenuDraft>({
    // El que sale de un sobrante va aparte: no pisa a otro menú que haya quedado a medias.
    form: editing ? `menu-${editing.id}` : initial ? `menu-con-${initial.lines.map((l) => l.purchaseItemId).join('-')}` : allDay ? 'allDay' : 'menu',
    editing,
    toDraft: menuToDraft,
    blank: () => initial ?? (allDay ? blankAllDay : blankMenu)(todayISO(), active.map((p) => p.id)),
  })
  const draft = useMemo(() => withEveryone(written, active.map((p) => p.id)), [written, active])
  // Terminado o cancelado: no queda nada a medias. Cerrar de otra forma (tocar afuera, Esc, atrás) lo conserva.
  const finish = () => {
    forget()
    onClose()
  }
  const [picking, setPicking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const guarded = useGuardedSave<Menu>({
    write: (next, base) => store.saveMenu(token, next, base),
    titleOf: menuTitle,
    saved: allDay ? 'Guardado para todo el día' : 'Menú guardado',
    onClose: finish,
    onReload: (current) => {
      restart(current)
      setPicking(false)
      setError(null)
    },
  })

  const options = useMemo(() => menuStockOptions(data, opened), [data, opened])
  const preview = useMemo(() => previewMenu(data, draft, opened), [data, draft, opened])
  const pool = data.participants.filter((p) => p.active || draft.dinerIds.includes(p.id))
  const pickable = options.filter((o) => o.available > 0 && !draft.lines.some((l) => l.purchaseId === o.purchaseId && l.purchaseItemId === o.purchaseItemId))

  const setQty = (i: number, qty: string) => setDraft({ ...draft, lines: draft.lines.map((l, j) => (j === i ? { ...l, qty } : l)) })

  const save = async () => {
    const built = buildMenu(data, draft, opened)
    if (!built.ok) return setError(built.message)
    await guarded.save(built.value, opened)
  }
  const trash = async () => {
    if (!opened) return
    await store.remove(token, 'menu', opened.id)
    finish()
  }

  return (
    <>
      <FormDrawer
        open
        onClose={() => (guarded.isClashing() ? guarded.dismiss() : onClose())}
        main
        title={allDay ? (editing ? 'Editar lo de todo el día' : 'Para todo el día') : editing ? 'Editar menú' : 'Menú nuevo'}
        footer={
          <div className="w-full min-w-0 space-y-2">
            <div className="space-y-0.5 text-sm">
              <p className="flex flex-wrap items-baseline justify-between gap-x-2">
                <span className="font-medium">{allDay ? 'Total' : 'Total del menú'}</span>
                <strong className="text-lg" data-testid="menu-total">{formatMoney(preview.total)}</strong>
              </p>
              {!allDay && preview.perDiner.length > 0 ? (
                <p className="flex items-baseline justify-between text-muted-foreground">
                  <span>Por persona</span>
                  <span data-testid="menu-per-diner">{preview.perDiner.map((s) => formatMoney(s.amount)).filter((v, i, a) => a.indexOf(v) === i).join(' a ')}</span>
                </p>
              ) : null}
            </div>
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
        {restored ? <RestoredNote editing={Boolean(editing)} onDiscard={() => { restart(editing); setPicking(false); setError(null) }} /> : null}
        {allDay ? (
          <>
            <Field label="¿Qué es?" hint={draft.lines.length > 0 ? 'Si no escribís nada, lleva el nombre de lo que agregaste.' : 'Ej.: Budín de limón, salame o pan.'}>
              <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} autoComplete="off" />
            </Field>
            <Field label="¿Cuánto salió? (opcional)" hint="Ej.: 24 muffins.">
              <Input value={draft.yields ?? ''} onChange={(e) => setDraft({ ...draft, yields: e.target.value })} autoComplete="off" />
            </Field>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))] gap-3">
              <DateField label="Desde" value={draft.date} onChange={(date) => setDraft({ ...draft, date })} />
              <DateField label="Hasta" value={draft.until ?? ''} onChange={(until) => setDraft({ ...draft, until })} />
            </div>
            <p className="rounded-lg bg-secondary px-3 py-2 text-sm text-secondary-foreground">Está todo el día, esos días, y es para todos: el costo se reparte entre {draft.dinerIds.length}.</p>
          </>
        ) : (
          <>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(9.75rem,1fr))] gap-3">
              <DateField label="Fecha" value={draft.date} onChange={(date) => setDraft({ ...draft, date })} />
              <ChoiceButtons compact label="Tipo" name="Tipo de comida" value={draft.mealType} onChange={(mealType) => setDraft({ ...draft, mealType })} options={MEALS} />
            </div>
            <Field label="Título (opcional)" hint="Ej.: Asado.">
              <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} autoComplete="off" />
            </Field>
            <DinerPicker label="Comensales" participants={pool} selected={draft.dinerIds} onChange={(dinerIds) => setDraft({ ...draft, dinerIds })} />
          </>
        )}

        <section className="space-y-3" aria-label={allDay ? 'Qué lleva' : 'Ítems del menú'}>
          <h3 className="text-base font-bold">{allDay ? 'Qué lleva' : 'Ítems del menú'}</h3>
          {draft.lines.length === 0 && !picking ? <p className="text-sm text-muted-foreground">{allDay ? 'Elegí los ingredientes o el producto. También podés sumarlos después.' : 'Podés guardarlo sin ítems y asignarle las compras después.'}</p> : null}
          {draft.lines.map((l, i) => {
            const row = preview.lines[i]
            const { available } = row
            const usesAll = available !== null && row.qty === available
            return (
              <div key={`${l.purchaseId}-${l.purchaseItemId}`} role="group" aria-label={row.name} className="space-y-2 surface p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{row.name}</p>
                    {available !== null ? (
                      <p className="text-[13px] text-muted-foreground">
                        Disponible: {formatQty(available, row.unit)}
                        {usesAll ? ' · usás todo' : ''}
                      </p>
                    ) : null}
                  </div>
                  {available !== null && available > 0 && !usesAll ? (
                    <Button variant="ghost" className="shrink-0 px-2 text-primary-text" aria-label={`Usar todo: ${row.name}`} onClick={() => setQty(i, toInputQty(available))}>
                      Usar todo
                    </Button>
                  ) : null}
                  <Button variant="ghost" size="icon" aria-label={`Sacar ${row.name}`} onClick={() => setDraft({ ...draft, lines: draft.lines.filter((_, j) => j !== i) })}>
                    <Trash2 />
                  </Button>
                </div>
                <div className="flex items-end gap-3">
                  <div className="flex-1">
                    <Field label={`Cantidad usada (${row.unit})`} hint={QTY_HINT[row.unit]}>
                      <Input value={l.qty} onChange={(e) => setQty(i, e.target.value)} onFocus={(e) => e.target.select()} inputMode="decimal" autoComplete="off" />
                    </Field>
                  </div>
                  {row.cost === null ? null : (
                    <p className="pb-7 text-sm">
                      Costo: <strong>{formatMoney(row.cost)}</strong>
                    </p>
                  )}
                </div>
                {row.error ? <p className="text-sm text-destructive">{row.error}</p> : null}
              </div>
            )
          })}

          {picking ? (
            <div className="space-y-3 rounded-xl border border-dashed p-3" role="group" aria-label={allDay ? 'Elegir producto' : 'Elegir ítem'}>
              {pickable.length === 0 ? (
                <p className="text-sm text-muted-foreground">No quedan productos sin asignar. {allDay ? 'Guardalo' : 'Guardá el menú'} igual y sumalos cuando cargues la compra.</p>
              ) : (
                (['comida', 'bebida', 'supermercado'] as const).map((cat) => {
                  const rows = pickable.filter((o) => o.category === cat)
                  if (rows.length === 0) return null
                  return (
                    <div key={cat} className="space-y-1">
                      <h4 className="text-xs font-semibold text-muted-foreground">{CATEGORY_LABEL[cat]}</h4>
                      {rows.map((o) => (
                        <button
                          key={`${o.purchaseId}-${o.purchaseItemId}`}
                          type="button"
                          className="flex min-h-11 w-full items-center justify-between gap-2 control rounded-lg border-input bg-card px-3 text-left hover:bg-accent"
                          onClick={() => {
                            // Entra con todo lo que queda, que es lo más común; si se usó menos, se corrige (Leo, 2026-12-24).
                            setDraft({ ...draft, lines: [...draft.lines, { purchaseId: o.purchaseId, purchaseItemId: o.purchaseItemId, qty: toInputQty(o.available) }] })
                            setPicking(false)
                          }}
                        >
                          <span className="font-medium">
                            {o.name} <span className="text-xs font-normal text-muted-foreground">· {o.purchaseTitle}</span>
                          </span>
                          <span className="shrink-0 text-sm text-muted-foreground">{formatQty(o.available, o.unit)} disponible</span>
                        </button>
                      ))}
                    </div>
                  )
                })
              )}
              <Button variant="ghost" className="w-full" onClick={() => setPicking(false)}>
                Cerrar lista
              </Button>
            </div>
          ) : (
            <Button variant="outline" className="w-full" onClick={() => setPicking(true)}>
              <Plus /> {allDay ? 'Agregar ingrediente o producto' : 'Agregar ítem'}
            </Button>
          )}
        </section>
        <PhotoField label={allDay ? 'Foto de lo de todo el día' : 'Foto del menú'} title={draft.title} photo={draft.photo} onChange={(photo) => setDraft((d) => ({ ...d, photo }))} />
      </FormDrawer>
      {guarded.notice}
    </>
  )
}

/** La foto del menú: la propia o, si no eligieron ninguna, la de la app para ese título. */
function PhotoField({ label, title, photo, onChange }: { label: string; title: string; photo: string | null; onChange: (photo: string | null) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const menu = { title, photo }
  const shown = photoOf(menu) !== null

  const choose = async (chosen: File | undefined) => {
    if (!chosen) return
    setError(null)
    try {
      onChange(await shrinkMenuPhoto(chosen))
    } catch {
      setError('No se pudo abrir ese archivo como imagen. Elegí una foto.')
    }
  }

  return (
    <section aria-label={label} className="space-y-2">
      <h3 className="text-base font-bold">Foto (opcional)</h3>
      <MenuPhoto menu={menu} className="h-36 w-full rounded-xl" />
      <p className="text-[13px] text-muted-foreground">{photo ? 'Es la que eligieron ustedes.' : shown ? 'La puso la app por el título.' : 'La app no tiene una para este título.'}</p>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void choose(e.target.files?.[0])
          // Así elegir otra vez el mismo archivo vuelve a avisar.
          e.target.value = ''
        }}
      />
      <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={() => file.current?.click()}>
          {shown ? 'Cambiar foto' : 'Elegir foto'}
        </Button>
        {photo ? (
          <Button variant="outline" className="flex-1" onClick={() => onChange(null)}>
            Quitar la nuestra
          </Button>
        ) : null}
      </div>
      <ErrorNote message={error} />
    </section>
  )
}
