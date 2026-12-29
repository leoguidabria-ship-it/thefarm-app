import { useState } from 'react'
import { DinerPicker } from '@/components/DinerPicker'
import { ErrorNote, Field } from '@/components/Field'
import { FormDrawer } from '@/components/FormDrawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate, todayISO } from '@/lib/dates'
import { addLineToMenuDraft, blankAllDay, blankMenu, buildMenu, buildResolution, menuToDraft, qtyForInput, withEveryone, type MenuDraft } from '@/lib/forms'
import { formatQty, parseQuantity } from '@/lib/money'
import { dayRange } from '@/lib/meals'
import { sortMenus } from '@/lib/sorting'
import type { UnassignedItem } from '@/lib/summary'
import { menuTitle } from '@/lib/titles'
import { useGroup } from '../GroupContext'

interface Props {
  item: UnassignedItem
  onClose: () => void
}

const itemLabel = (item: UnassignedItem) => `${item.name} · quedan ${formatQty(item.qtyAvailable, item.unit)}`

/** «Repartir entre…»: se reparte lo que queda entre las personas elegidas. */
export function SplitLeftoverDrawer({ item, onClose }: Props) {
  const { data, store, token, active } = useGroup()
  const [qty, setQty] = useState(qtyForInput(item.qtyAvailable))
  const [chosen, setChosen] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    const built = buildResolution(data, item, qty, 'split_participants', chosen)
    if (!built.ok) return setError(built.message)
    await store.saveLeftoverResolution(token, built.value)
    onClose()
  }

  return (
    <FormDrawer
      open
      onClose={onClose}
      title="Repartir entre…"
      description={itemLabel(item)}
      footer={
        <div className="w-full min-w-0 space-y-2">
          <ErrorNote message={error} />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={save}>
              Repartir
            </Button>
          </div>
        </div>
      }
    >
      <Field label={`Cantidad a repartir (${item.unit})`}>
        <Input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" autoComplete="off" />
      </Field>
      <DinerPicker label="Entre quiénes" participants={active} selected={chosen} onChange={setChosen} />
    </FormDrawer>
  )
}

/** «Asignar a un menú»: a uno existente, o a uno nuevo con el ítem y la cantidad ya cargados. */
export function AssignToMenuDrawer({ item, onClose, onNewMenu }: Props & { onNewMenu: (draft: MenuDraft) => void }) {
  const { data, store, token, active, nameOf } = useGroup()
  const [qty, setQty] = useState(qtyForInput(item.qtyAvailable))
  const [error, setError] = useState<string | null>(null)
  const menus = sortMenus(data.menus)

  const parsed = parseQuantity(qty)

  const assign = async (menuId: string) => {
    const menu = data.menus.find((m) => m.id === menuId)
    if (!menu) return
    if (!parsed.ok) return setError(parsed.message)
    const draft = addLineToMenuDraft(withEveryone(menuToDraft(menu), active.map((p) => p.id)), item.purchaseId, item.purchaseItemId, parsed.value)
    const built = buildMenu(data, draft, menu)
    if (!built.ok) return setError(built.message)
    await store.saveMenu(token, built.value)
    onClose()
  }

  const createNew = (blank: typeof blankMenu) => {
    if (!parsed.ok) return setError(parsed.message)
    onNewMenu(blank(todayISO(), active.map((p) => p.id), [{ purchaseId: item.purchaseId, purchaseItemId: item.purchaseItemId, qty }]))
  }

  return (
    <FormDrawer
      open
      onClose={onClose}
      title="Asignar a un menú"
      description={itemLabel(item)}
      footer={
        <div className="w-full min-w-0 space-y-2">
          <ErrorNote message={error} />
          <Button variant="outline" className="w-full" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      }
    >
      <Field label={`Cantidad a asignar (${item.unit})`}>
        <Input value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" autoComplete="off" />
      </Field>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">Elegí adónde va</h3>
        {menus.map((m) => (
          <Button key={m.id} variant="outline" className="h-auto min-h-14 w-full justify-between py-2 text-left" onClick={() => assign(m.id)}>
            <span>
              {menuTitle(m)}
              <span className="block text-xs font-normal text-muted-foreground">
                {m.allDay ? `${dayRange(m)} · para todos` : `${formatDate(m.date)} · ${m.dinerIds.map(nameOf).join(', ')}`}
              </span>
            </span>
          </Button>
        ))}
        <Button className="w-full" onClick={() => createNew(blankMenu)}>
          Armar un menú nuevo con esto
        </Button>
        <Button variant="outline" className="w-full" onClick={() => createNew(blankAllDay)}>
          Dejarlo para todo el día
        </Button>
      </div>
    </FormDrawer>
  )
}
