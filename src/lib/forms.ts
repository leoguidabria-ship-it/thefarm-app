// Lo que arman los formularios: borradores de texto → documentos del contrato, con vista previa en
// vivo y mensajes de error en español. Funciones puras: las pantallas no hacen cuentas de plata.
import type {
  GeneralEntryType,
  GeneralExpense,
  ItemUnit,
  LeftoverResolution,
  MealType,
  Menu,
  MilliQty,
  MoneyString,
  PantryCategory,
  Purchase,
  PurchaseItem,
  SplitAllocation,
  SplitMode,
} from '../types/domain'
import { isValidDate } from './dates'
import { newId, nextTimestamp } from './ids'
import {
  assertCanAssign,
  computeAssignments,
  itemTotalPrice,
  LedgerError,
  splitAmount,
  type Debt,
  type LedgerInput,
  type Share,
} from './ledger'
import {
  evalAmount,
  formatMoney,
  formatPercent,
  formatQty,
  parseAmount,
  parseAmountOrZero,
  parsePercent,
  parseQuantity,
  parseWholeNumber,
  toInputAmount,
  toInputQty,
  unitPriceFromTotal,
  type ParseResult,
} from './money'

const fail = (message: string): { ok: false; message: string } => ({ ok: false, message })

// ---------------------------------------------------------------------------------------------
// Compra de despensa
// ---------------------------------------------------------------------------------------------

export interface ItemDraft {
  id?: string
  name: string
  /** Vacía hasta que se elige: un ítem sin categoría no se guarda (G1). */
  category: PantryCategory | ''
  unit: ItemUnit
  /** Qué significa `price`: el precio de 1 unidad o el total pagado por el ítem (G2). */
  priceMode: PriceMode
  qty: string
  price: string
}

export type PriceMode = 'unit' | 'total'

export interface PurchaseDraft {
  title: string
  date: string
  paidBy: string
  items: ItemDraft[]
  /** Un ítem nuevo a medio cargar: todavía no es parte del ticket. */
  item?: ItemDraft
}

/** El ejemplo debajo de una cantidad, según la unidad. */
export const QTY_HINT: Record<ItemUnit, string> = { u: 'Ej.: 2', kg: 'Ej.: 0,45 son 450 g', l: 'Ej.: 0,75 son 750 ml' }

export const blankItem = (): ItemDraft => ({ name: '', category: '', unit: 'u', priceMode: 'unit', qty: '', price: '' })

export const isBlankItem = (i: ItemDraft) => i.name.trim() === '' && i.qty.trim() === '' && i.price.trim() === ''

export function blankPurchase(date: string, paidBy: string): PurchaseDraft {
  return { title: '', date, paidBy, items: [] }
}

export function purchaseToDraft(p: Purchase): PurchaseDraft {
  return {
    title: p.title,
    date: p.date,
    paidBy: p.paidBy,
    items: p.items.map((i) => {
      // Si el precio por unidad no se puede escribir en pesos enteros o no reproduce el total, se vuelve a cargar como total pagado.
      const exact = BigInt(i.unitPrice) % 100n === 0n && itemTotalPrice(i.qtyPurchased, i.unitPrice) === i.totalPrice
      return {
        id: i.id,
        name: i.name,
        category: i.category,
        unit: i.unit,
        priceMode: exact ? 'unit' : 'total',
        qty: toInputQty(i.qtyPurchased),
        price: toInputAmount(exact ? i.unitPrice : i.totalPrice),
      } satisfies ItemDraft
    }),
  }
}

export interface LinePreview {
  total: MoneyString
  unitPrice: MoneyString
}

export interface PurchasePreview {
  /** Total y precio por unidad de cada línea, o null si todavía falta cantidad o precio. */
  lines: (LinePreview | null)[]
  total: MoneyString
}

function lineOf(i: ItemDraft): ParseResult<LinePreview & { qty: MilliQty }> {
  const qty = parseQuantity(i.qty)
  if (!qty.ok) return qty
  const price = parseAmount(i.price)
  if (!price.ok) return price
  if (i.priceMode === 'total') return { ok: true, value: { qty: qty.value, total: price.value, unitPrice: unitPriceFromTotal(qty.value, price.value) } }
  return { ok: true, value: { qty: qty.value, total: itemTotalPrice(qty.value, price.value), unitPrice: price.value } }
}

/** Qué le falta a un ítem para poder guardarse, o null si está completo (G7). */
export function checkItem(d: ItemDraft): string | null {
  const name = d.name.trim()
  if (name === '') return 'Escribí el producto'
  if (d.category === '') return `Elegí la categoría de ${name}`
  const line = lineOf(d)
  return line.ok ? null : `${name}: ${line.message}`
}

export function previewPurchase(items: ItemDraft[]): PurchasePreview {
  let total = 0n
  const lines = items.map((i) => {
    const line = lineOf(i)
    if (!line.ok) return null
    total += BigInt(line.value.total)
    return { total: line.value.total, unitPrice: line.value.unitPrice }
  })
  return { lines, total: total.toString() }
}

export function buildPurchase(draft: PurchaseDraft, existing?: Purchase): ParseResult<Purchase> {
  if (draft.title.trim() === '') return fail('Poné dónde compraste, por ejemplo «Coto»')
  if (!isValidDate(draft.date)) return fail('Elegí la fecha de la compra')
  if (draft.paidBy === '') return fail('Elegí quién pagó')
  const filled = draft.items.filter((i) => !isBlankItem(i))
  if (filled.length === 0) return fail('Sumá al menos un ítem')
  const items: PurchaseItem[] = []
  let total = 0n
  for (const [index, d] of filled.entries()) {
    const label = `Ítem ${index + 1}`
    if (d.name.trim() === '') return fail(`${label}: falta el nombre`)
    if (d.category === '') return fail(`Elegí la categoría de ${d.name.trim()}`)
    const line = lineOf(d)
    if (!line.ok) return fail(`${label} (${d.name.trim()}): ${line.message}`)
    const { qty, unitPrice, total: totalPrice } = line.value
    total += BigInt(totalPrice)
    items.push({
      id: d.id ?? newId(),
      name: d.name.trim(),
      category: d.category,
      unit: d.unit,
      qtyPurchased: qty,
      unitPrice,
      totalPrice,
    })
  }
  return {
    ok: true,
    value: {
      id: existing?.id ?? newId(),
      title: draft.title.trim(),
      paidBy: draft.paidBy,
      date: draft.date,
      items,
      totalAmount: total.toString(),
      deletedAt: existing?.deletedAt ?? null,
      createdAt: existing?.createdAt ?? nextTimestamp(),
    },
  }
}

// ---------------------------------------------------------------------------------------------
// Gasto, transferencia e ingreso
// ---------------------------------------------------------------------------------------------

export interface ExpenseDraft {
  type: GeneralEntryType
  title: string
  amount: string
  /** Gasto: quién pagó. Transferencia: de quién. Ingreso: quién recibió. */
  paidBy: string
  date: string
  splitMode: SplitMode
  /** Entre quiénes se reparte. En una transferencia es una sola persona: para quién. */
  selected: string[]
  /** Texto por participante: partes, porcentaje o monto exacto, según el modo. */
  values: Record<string, string>
}

export function blankExpense(type: GeneralEntryType, date: string, paidBy: string, selected: string[]): ExpenseDraft {
  return { type, title: '', amount: '', paidBy, date, splitMode: 'equal', selected, values: {} }
}

export function expenseToDraft(e: GeneralExpense): ExpenseDraft {
  const values: Record<string, string> = {}
  for (const s of e.splits) {
    if (e.splitMode === 'shares') values[s.participantId] = String(s.value)
    else if (e.splitMode === 'percentage') values[s.participantId] = formatPercent(s.value)
    else if (e.splitMode === 'exact') values[s.participantId] = toInputAmount(s.exactAmount ?? '0')
  }
  return {
    type: e.type,
    title: e.title,
    amount: toInputAmount(e.amount),
    paidBy: e.paidBy,
    date: e.date,
    splitMode: e.splitMode,
    selected: e.splits.map((s) => s.participantId),
    values,
  }
}

export interface Remaining {
  label: string
  zero: boolean
}

/** Lo que falta asignar en un reparto exacto o por porcentaje; null en los otros modos. */
export function expenseRemaining(d: ExpenseDraft): Remaining | null {
  if (d.type === 'transfer') return null
  if (d.splitMode === 'exact') {
    const total = evalAmount(d.amount)
    if (!total.ok) return null
    let assigned = 0n
    for (const id of d.selected) {
      const v = evalAmount(d.values[id] ?? '')
      if (v.ok) assigned += v.value
    }
    const left = total.value - assigned
    return left >= 0n
      ? { label: `Faltan ${formatMoney(left.toString())}`, zero: left === 0n }
      : { label: `Te pasaste por ${formatMoney((-left).toString())}`, zero: false }
  }
  if (d.splitMode === 'percentage') {
    let assigned = 0
    for (const id of d.selected) {
      const v = parsePercent(d.values[id] ?? '')
      if (v.ok) assigned += v.value
    }
    const left = 10000 - assigned
    return left >= 0
      ? { label: `Faltan ${formatPercent(left)} %`, zero: left === 0 }
      : { label: `Te pasaste por ${formatPercent(-left)} %`, zero: false }
  }
  return null
}

function buildSplits(d: ExpenseDraft, amount: MoneyString): ParseResult<SplitAllocation[]> {
  if (d.selected.length === 0) return fail('Elegí al menos una persona entre quienes se reparte')
  const splits: SplitAllocation[] = []
  for (const id of d.selected) {
    const text = d.values[id] ?? ''
    if (d.splitMode === 'equal') {
      splits.push({ participantId: id, value: 1 })
    } else if (d.splitMode === 'shares') {
      const v = parseWholeNumber(text)
      if (!v.ok) return fail(`Las partes: ${v.message}`)
      splits.push({ participantId: id, value: v.value })
    } else if (d.splitMode === 'percentage') {
      const v = parsePercent(text)
      if (!v.ok) return fail(v.message)
      splits.push({ participantId: id, value: v.value })
    } else {
      const v = parseAmountOrZero(text)
      if (!v.ok) return fail(v.message)
      splits.push({ participantId: id, value: 0, exactAmount: v.value })
    }
  }
  const remaining = expenseRemaining({ ...d, amount: toInputAmount(amount) })
  if (remaining && !remaining.zero) return fail(`${remaining.label}: el reparto tiene que dar justo el total`)
  try {
    splitAmount(amount, d.splitMode, splits)
  } catch (e) {
    if (e instanceof LedgerError) return fail(e.message)
    throw e
  }
  return { ok: true, value: splits }
}

export function buildExpense(draft: ExpenseDraft, existing?: GeneralExpense): ParseResult<GeneralExpense> {
  const isTransfer = draft.type === 'transfer'
  const title = draft.title.trim() === '' && isTransfer ? 'Transferencia' : draft.title.trim()
  if (title === '') return fail(draft.type === 'income' ? 'Poné un título para el ingreso, por ejemplo «Devolución»' : 'Poné un título para el gasto, por ejemplo «Nafta»')
  const amount = parseAmount(draft.amount)
  if (!amount.ok) return fail(amount.message)
  if (!isValidDate(draft.date)) return fail('Elegí la fecha')
  if (draft.paidBy === '') return fail(isTransfer ? 'Elegí de quién sale la plata' : draft.type === 'income' ? 'Elegí quién recibió' : 'Elegí quién pagó')
  let splitMode = draft.splitMode
  let splits: SplitAllocation[]
  if (isTransfer) {
    if (draft.selected.length !== 1) return fail('Elegí para quién es la transferencia')
    if (draft.selected[0] === draft.paidBy) return fail('No podés transferirte a vos mismo')
    splitMode = 'equal'
    splits = [{ participantId: draft.selected[0], value: 1 }]
  } else {
    const built = buildSplits(draft, amount.value)
    if (!built.ok) return built
    splits = built.value
  }
  return {
    ok: true,
    value: {
      id: existing?.id ?? newId(),
      type: draft.type,
      category: 'generales',
      title,
      amount: amount.value,
      paidBy: draft.paidBy,
      splitMode,
      splits,
      date: draft.date,
      deletedAt: existing?.deletedAt ?? null,
      createdAt: existing?.createdAt ?? nextTimestamp(),
    },
  }
}

/** La transferencia que salda una deuda simplificada: «Marcar pagado». */
export function transferFromDebt(debt: Debt, date: string): GeneralExpense {
  return {
    id: newId(),
    type: 'transfer',
    category: 'generales',
    title: 'Transferencia',
    amount: debt.amount,
    paidBy: debt.from,
    splitMode: 'equal',
    splits: [{ participantId: debt.to, value: 1 }],
    date,
    deletedAt: null,
    createdAt: nextTimestamp(),
  }
}

// ---------------------------------------------------------------------------------------------
// Menús
// ---------------------------------------------------------------------------------------------

export interface MenuLineDraft {
  purchaseId: string
  purchaseItemId: string
  qty: string
}

export interface MenuDraft {
  date: string
  mealType: MealType
  /** Está todo el día, para todos, desde `date` hasta `until`. */
  allDay?: boolean
  until?: string
  /** Cuánto salió, como lo escriban: `24 muffins`. Solo de lo que está todo el día. */
  yields?: string
  title: string
  /** La foto propia, o null si va la de la app. */
  photo: string | null
  dinerIds: string[]
  lines: MenuLineDraft[]
}

export function blankMenu(date: string, dinerIds: string[], lines: MenuLineDraft[] = []): MenuDraft {
  return { date, mealType: 'almuerzo', title: '', photo: null, dinerIds, lines }
}

/** Los días del finde: no se sabe cuándo se termina un budín o un salame, así que arrancan estando todos (Leo, 2026-12-28). */
export const WEEKEND = { from: '2026-12-30', until: '2027-01-03' }

/** Desde el primer día del finde o, si ya empezó, desde hoy. Pasado el finde, solo hoy. */
export function blankAllDay(today: string, everyone: string[], lines: MenuLineDraft[] = []): MenuDraft {
  const over = today > WEEKEND.until
  return { ...blankMenu(over || today > WEEKEND.from ? today : WEEKEND.from, everyone, lines), allDay: true, until: over ? today : WEEKEND.until }
}

/** Lo que está todo el día es para todos los que están ahora, y para quien ya lo compartía aunque después se haya ido. */
export function withEveryone(draft: MenuDraft, activeIds: string[]): MenuDraft {
  return draft.allDay ? { ...draft, dinerIds: [...activeIds, ...draft.dinerIds.filter((id) => !activeIds.includes(id))] } : draft
}

export function menuToDraft(m: Menu): MenuDraft {
  return {
    date: m.date,
    mealType: m.mealType,
    ...(m.allDay ? { allDay: true, until: m.until ?? m.date, yields: m.yields ?? '' } : {}),
    title: m.title ?? '',
    photo: m.photo ?? null,
    dinerIds: [...m.dinerIds],
    lines: m.consumptions.map((c) => ({ purchaseId: c.purchaseId, purchaseItemId: c.purchaseItemId, qty: toInputQty(c.qtyUsed) })),
  }
}

/** Suma `qtyText` a la línea del ítem, o agrega la línea si el menú todavía no lo usa. */
export function addLineToMenuDraft(draft: MenuDraft, purchaseId: string, purchaseItemId: string, qty: MilliQty): MenuDraft {
  const idx = draft.lines.findIndex((l) => l.purchaseId === purchaseId && l.purchaseItemId === purchaseItemId)
  if (idx === -1) return { ...draft, lines: [...draft.lines, { purchaseId, purchaseItemId, qty: toInputQty(qty) }] }
  const current = parseQuantity(draft.lines[idx].qty)
  const next = (current.ok ? current.value : 0) + qty
  return { ...draft, lines: draft.lines.map((l, i) => (i === idx ? { ...l, qty: toInputQty(next) } : l)) }
}

export interface StockOption {
  purchaseId: string
  purchaseItemId: string
  name: string
  category: PantryCategory
  unit: ItemUnit
  purchaseTitle: string
  /** Lo que queda para este menú (si se está editando, sin contar lo que ya usa el propio menú). */
  available: MilliQty
}

const withoutMenu = (input: LedgerInput, menuId?: string): LedgerInput =>
  menuId === undefined ? input : { ...input, menus: input.menus.filter((m) => m.id !== menuId) }

export function menuStockOptions(input: LedgerInput, editing?: Menu): StockOption[] {
  const base = withoutMenu(input, editing?.id)
  const stock = computeAssignments(base).stock
  const out: StockOption[] = []
  for (const p of base.purchases) {
    if (p.deletedAt) continue
    for (const item of p.items) {
      const s = stock.find((x) => x.purchaseId === p.id && x.purchaseItemId === item.id)
      out.push({
        purchaseId: p.id,
        purchaseItemId: item.id,
        name: item.name,
        category: item.category,
        unit: item.unit,
        purchaseTitle: p.title,
        available: s?.qtyAvailable ?? 0,
      })
    }
  }
  return out
}

export interface MenuLinePreview {
  name: string
  unit: ItemUnit
  available: MilliQty | null
  cost: MoneyString | null
  qty: MilliQty | null
  error?: string
}

export interface MenuPreview {
  lines: MenuLinePreview[]
  total: MoneyString
  perDiner: Share[]
}

const PREVIEW_ID = '__preview__'

export function previewMenu(input: LedgerInput, draft: MenuDraft, editing?: Menu): MenuPreview {
  const base = withoutMenu(input, editing?.id)
  const options = menuStockOptions(input, editing)
  const valid: { index: number; qty: MilliQty }[] = []
  const lines: MenuLinePreview[] = draft.lines.map((l, index) => {
    const opt = options.find((o) => o.purchaseId === l.purchaseId && o.purchaseItemId === l.purchaseItemId)
    if (!opt) return { name: 'Ítem que ya no existe', unit: 'u', available: null, cost: null, qty: null, error: `Este ítem ya no está disponible. Sacalo ${draft.allDay ? 'de la lista' : 'del menú'}.` }
    const row: MenuLinePreview = { name: opt.name, unit: opt.unit, available: opt.available, cost: null, qty: null }
    if (l.qty.trim() === '') return row
    const qty = parseQuantity(l.qty)
    if (!qty.ok) return { ...row, error: qty.message }
    if (qty.value > opt.available) {
      return {
        ...row,
        qty: qty.value,
        error:
          opt.available === 0
            ? `No queda ${opt.name} para ${draft.allDay ? 'esto' : 'este menú'}`
            : `No alcanza ${opt.name}: quedan ${formatQty(opt.available, opt.unit)}, pediste ${formatQty(qty.value, opt.unit)}. Bajá la cantidad.`,
      }
    }
    valid.push({ index, qty: qty.value })
    return { ...row, qty: qty.value }
  })

  let total = 0n
  if (valid.length > 0) {
    const hypothetical: Menu = {
      id: PREVIEW_ID,
      date: draft.date,
      mealType: draft.mealType,
      dinerIds: draft.dinerIds,
      consumptions: valid.map((v) => ({ purchaseId: draft.lines[v.index].purchaseId, purchaseItemId: draft.lines[v.index].purchaseItemId, qtyUsed: v.qty, allocatedCost: '0' })),
      createdAt: editing?.createdAt ?? Number.MAX_SAFE_INTEGER,
    }
    // Sin comensales el motor no cuenta el menú; se calcula igual con uno de mentira para mostrar el costo.
    const costed = draft.dinerIds.length > 0 ? hypothetical : { ...hypothetical, dinerIds: ['__nadie__'] }
    const result = computeAssignments({ ...base, menus: [...base.menus, costed] })
    for (const c of result.consumptions) {
      if (c.menuId !== PREVIEW_ID) continue
      const v = valid[c.index]
      lines[v.index] = { ...lines[v.index], cost: c.cost }
      total += BigInt(c.cost)
    }
  }
  const perDiner =
    draft.dinerIds.length > 0 ? splitAmount(total.toString(), 'equal', draft.dinerIds.map((participantId) => ({ participantId, value: 1 }))) : []
  return { lines, total: total.toString(), perDiner }
}

/** Un menú puede guardarse sin ítems: se arma primero y las compras se le asignan después (Leo, 2026-12-24). */
/** `Salame`, `Salame y Queso` o `Salame, Queso y Pan`. */
const listed = (names: string[]) => [names.slice(0, -1).join(', '), names[names.length - 1]].filter(Boolean).join(' y ')

export function buildMenu(input: LedgerInput, typed: MenuDraft, editing?: Menu): ParseResult<Menu> {
  // Un borrador puede ser de antes de que se eliminara a alguien del grupo.
  const draft = { ...typed, dinerIds: typed.dinerIds.filter((id) => input.participants.some((p) => p.id === id)) }
  if (!isValidDate(draft.date)) return fail(draft.allDay ? 'Elegí desde qué día está' : 'Elegí la fecha del menú')
  if (draft.allDay && !isValidDate(draft.until ?? '')) return fail('Elegí hasta qué día está')
  if (draft.allDay && draft.until! < draft.date) return fail('«Hasta» no puede ser antes que «Desde»')
  if (draft.allDay && draft.title.trim() === '' && draft.lines.length === 0) return fail('Poné qué es')
  if (draft.dinerIds.length === 0) return fail('Elegí quiénes comen')
  const preview = previewMenu(input, draft, editing)
  for (const l of preview.lines) {
    if (l.error) return fail(l.error)
    if (l.qty === null) return fail(`Escribí la cantidad de ${l.name}`)
  }
  return {
    ok: true,
    value: {
      id: editing?.id ?? newId(),
      date: draft.date,
      mealType: draft.mealType,
      ...(draft.allDay ? { allDay: true, until: draft.until } : {}),
      ...(draft.allDay && draft.yields?.trim() ? { yields: draft.yields.trim() } : {}),
      // Un salame solo no necesita que le escriban «Salame».
      title: draft.title.trim() || (draft.allDay ? listed(preview.lines.map((l) => l.name)) : undefined),
      ...(draft.photo ? { photo: draft.photo } : {}),
      dinerIds: [...draft.dinerIds],
      consumptions: draft.lines.map((l, i) => ({
        purchaseId: l.purchaseId,
        purchaseItemId: l.purchaseItemId,
        qtyUsed: preview.lines[i].qty as MilliQty,
        allocatedCost: preview.lines[i].cost ?? '0',
      })),
      deletedAt: editing?.deletedAt ?? null,
      createdAt: editing?.createdAt ?? nextTimestamp(),
    },
  }
}

// ---------------------------------------------------------------------------------------------
// Sobrantes
// ---------------------------------------------------------------------------------------------

export function buildResolution(
  input: LedgerInput,
  target: { purchaseId: string; purchaseItemId: string },
  qtyText: string,
  mode: LeftoverResolution['mode'],
  participantIds: string[],
): ParseResult<LeftoverResolution> {
  const qty = parseQuantity(qtyText)
  if (!qty.ok) return fail(qty.message)
  if (mode === 'split_participants' && participantIds.length === 0) return fail('Elegí al menos una persona para repartir')
  try {
    assertCanAssign(input, target.purchaseId, target.purchaseItemId, qty.value)
  } catch (e) {
    if (e instanceof LedgerError) {
      const item = input.purchases.find((p) => p.id === target.purchaseId)?.items.find((i) => i.id === target.purchaseItemId)
      if (e.code === 'INSUFFICIENT_STOCK' && item) return fail(`No alcanza: quedan ${formatQty(e.available ?? 0, item.unit)} de ${item.name}`)
      return fail(e.message)
    }
    throw e
  }
  const resolution: LeftoverResolution = {
    id: newId(),
    ...target,
    qtyResolved: qty.value,
    allocatedCost: '0',
    mode,
    participantIds: mode === 'kept_by_buyer' ? [] : [...participantIds],
    deletedAt: null,
    createdAt: nextTimestamp(),
  }
  const cost = computeAssignments({ ...input, leftoverResolutions: [...input.leftoverResolutions, resolution] }).resolutions.find((r) => r.resolutionId === resolution.id)
  return { ok: true, value: { ...resolution, allocatedCost: cost?.cost ?? '0' } }
}

/** Texto de cantidad lista para un campo, por ejemplo para precargar «todo lo que queda». */
export function qtyForInput(qty: MilliQty): string {
  return toInputQty(qty)
}
