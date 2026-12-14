// Motor de cuentas: funciones puras. Dinero y cantidades se operan con bigint; MoneyString solo en
// los bordes. Sin Firebase, React ni red. Las reglas viven en specs/done/001-*.md (D1-D10).
import type {
  GeneralExpense,
  LeftoverResolution,
  MilliQty,
  Menu,
  MoneyString,
  Participant,
  Purchase,
  SplitAllocation,
  SplitMode,
} from '../types/domain'

// ---------------------------------------------------------------------------------------------
// Errores y avisos
// ---------------------------------------------------------------------------------------------

export type LedgerErrorCode =
  | 'INVALID_AMOUNT'
  | 'INVALID_QUANTITY'
  | 'EMPTY_SPLIT'
  | 'DUPLICATE_PARTICIPANT'
  | 'INVALID_SPLIT_VALUE'
  | 'PERCENTAGE_SUM'
  | 'EXACT_SUM'
  | 'ITEM_NOT_FOUND'
  | 'INSUFFICIENT_STOCK'

export class LedgerError extends Error {
  readonly code: LedgerErrorCode
  /** Solo en INSUFFICIENT_STOCK: lo pedido y lo disponible, en milésimas. */
  readonly requested?: MilliQty
  readonly available?: MilliQty

  constructor(code: LedgerErrorCode, message: string, extra?: { requested?: MilliQty; available?: MilliQty }) {
    super(message)
    this.name = 'LedgerError'
    this.code = code
    this.requested = extra?.requested
    this.available = extra?.available
  }
}

export type LedgerWarningCode =
  | 'item_oversubscribed' // se consumió o resolvió más de lo comprado
  | 'item_missing' // un consumo o sobrante apunta a una compra o ítem que no existe
  | 'invalid_quantity' // cantidad negativa o no entera
  | 'resolution_without_participants'
  | 'invalid_entry' // gasto general con reparto o monto inválido: se ignora entero
  | 'purchase_total_mismatch' // totalAmount distinto de la suma de los ítems
  | 'unknown_participant'

export interface LedgerWarning {
  code: LedgerWarningCode
  purchaseId?: string
  purchaseItemId?: string
  menuId?: string
  resolutionId?: string
  entryId?: string
  participantId?: string
}

// ---------------------------------------------------------------------------------------------
// Entrada, salida y utilidades chicas
// ---------------------------------------------------------------------------------------------

export interface LedgerInput {
  participants: Participant[]
  purchases: Purchase[]
  menus: Menu[]
  leftoverResolutions: LeftoverResolution[]
  generalExpenses: GeneralExpense[]
}

export interface Share {
  participantId: string
  amount: MoneyString
}

export interface ParticipantBalance {
  participantId: string
  balance: MoneyString
}

export interface Debt {
  from: string
  to: string
  amount: MoneyString
}

function parseMoney(value: MoneyString): bigint {
  if (typeof value !== 'string' || !/^-?\d+$/.test(value)) {
    throw new LedgerError('INVALID_AMOUNT', `Monto inválido: ${String(value)}`)
  }
  return BigInt(value)
}

function parseNonNegativeMoney(value: MoneyString): bigint {
  const n = parseMoney(value)
  if (n < 0n) throw new LedgerError('INVALID_AMOUNT', `Monto negativo: ${value}`)
  return n
}

function checkQty(qty: MilliQty): bigint {
  if (!Number.isSafeInteger(qty) || qty < 0) {
    throw new LedgerError('INVALID_QUANTITY', `Cantidad inválida: ${String(qty)}`)
  }
  return BigInt(qty)
}

function cmpId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Cociente redondeado al entero más cercano, el medio hacia arriba. Solo para num >= 0, den > 0. */
function divRoundHalfUp(num: bigint, den: bigint): bigint {
  return (2n * num + den) / (2n * den)
}

// ---------------------------------------------------------------------------------------------
// Precio total del ítem (D3)
// ---------------------------------------------------------------------------------------------

/** cantidad (milésimas) × precio por unidad entera, redondeado al centavo; medio centavo hacia arriba. */
export function itemTotalPrice(qty: MilliQty, unitPrice: MoneyString): MoneyString {
  return divRoundHalfUp(checkQty(qty) * parseNonNegativeMoney(unitPrice), 1000n).toString()
}

// ---------------------------------------------------------------------------------------------
// Repartos (D8, D9)
// ---------------------------------------------------------------------------------------------

function splitBig(total: bigint, mode: SplitMode, allocations: SplitAllocation[]): { participantId: string; amount: bigint }[] {
  if (total < 0n) throw new LedgerError('INVALID_AMOUNT', `Monto negativo: ${total.toString()}`)
  if (allocations.length === 0) throw new LedgerError('EMPTY_SPLIT', 'No hay nadie entre quien repartir')
  const ids = new Set<string>()
  for (const a of allocations) {
    if (ids.has(a.participantId)) {
      throw new LedgerError('DUPLICATE_PARTICIPANT', `Participante repetido: ${a.participantId}`)
    }
    ids.add(a.participantId)
  }
  const sorted = [...allocations].sort((x, y) => cmpId(x.participantId, y.participantId))

  if (mode === 'exact') {
    const out = sorted.map((a) => {
      if (a.exactAmount === undefined) {
        throw new LedgerError('INVALID_AMOUNT', `Falta el monto exacto de ${a.participantId}`)
      }
      return { participantId: a.participantId, amount: parseNonNegativeMoney(a.exactAmount) }
    })
    if (out.reduce((s, x) => s + x.amount, 0n) !== total) {
      throw new LedgerError('EXACT_SUM', 'Los montos exactos no suman el total')
    }
    return out
  }

  let weights: bigint[]
  let denominator: bigint
  if (mode === 'equal') {
    weights = sorted.map(() => 1n)
    denominator = BigInt(sorted.length)
  } else if (mode === 'shares') {
    weights = sorted.map((a) => {
      if (!Number.isSafeInteger(a.value) || a.value <= 0) {
        throw new LedgerError('INVALID_SPLIT_VALUE', `Las partes deben ser enteros mayores que cero (${a.participantId})`)
      }
      return BigInt(a.value)
    })
    denominator = weights.reduce((s, w) => s + w, 0n)
  } else {
    weights = sorted.map((a) => {
      if (!Number.isSafeInteger(a.value) || a.value < 0) {
        throw new LedgerError('INVALID_SPLIT_VALUE', `Porcentaje inválido (${a.participantId})`)
      }
      return BigInt(a.value)
    })
    denominator = 10000n
    if (weights.reduce((s, w) => s + w, 0n) !== denominator) {
      throw new LedgerError('PERCENTAGE_SUM', 'Los porcentajes deben sumar exactamente 10000')
    }
  }

  // Resto mayor: cada cuota es el piso de total*peso/denominador; los centavos que faltan van a
  // quienes tienen el resto más grande, y a igual resto, al identificador que va primero.
  const rows = sorted.map((a, i) => {
    const num = total * weights[i]
    return { participantId: a.participantId, amount: num / denominator, rest: num % denominator }
  })
  const assigned = rows.reduce((s, r) => s + r.amount, 0n)
  let leftover = total - assigned
  const byRest = [...rows].sort((x, y) => (x.rest === y.rest ? cmpId(x.participantId, y.participantId) : x.rest > y.rest ? -1 : 1))
  for (const r of byRest) {
    if (leftover === 0n) break
    r.amount += 1n
    leftover -= 1n
  }
  return rows
}

/** Reparte `total` según el modo. La suma de las cuotas es exactamente `total`. Ordenado por participante. */
export function splitAmount(total: MoneyString, mode: SplitMode, allocations: SplitAllocation[]): Share[] {
  return splitBig(parseNonNegativeMoney(total), mode, allocations).map((r) => ({
    participantId: r.participantId,
    amount: r.amount.toString(),
  }))
}

// ---------------------------------------------------------------------------------------------
// Costo de consumos y sobrantes, stock (D4, D6, D7)
// ---------------------------------------------------------------------------------------------

export interface ConsumptionCost {
  menuId: string
  /** Posición del consumo dentro de `menu.consumptions`. */
  index: number
  purchaseId: string
  purchaseItemId: string
  qtyUsed: MilliQty
  cost: MoneyString
}

export interface ResolutionCost {
  resolutionId: string
  cost: MoneyString
}

export interface ItemStock {
  purchaseId: string
  purchaseItemId: string
  qtyPurchased: MilliQty
  /** Suma de lo consumido en menús y resuelto como sobrante (puede pasar de lo comprado si los datos vienen cruzados). */
  qtyAssigned: MilliQty
  /** Lo que todavía se puede asignar: nunca negativo. */
  qtyAvailable: MilliQty
  totalPrice: MoneyString
  allocatedCost: MoneyString
  /** Costo de lo que queda sin asignar. */
  remainingCost: MoneyString
}

export interface AssignmentResult {
  consumptions: ConsumptionCost[]
  resolutions: ResolutionCost[]
  stock: ItemStock[]
  warnings: LedgerWarning[]
}

interface Entry {
  createdAt: number
  id: string
  order: number
  qty: number
  menuId?: string
  index?: number
  resolutionId?: string
  cost: bigint
}

interface ItemState {
  purchase: Purchase
  itemId: string
  qtyPurchased: number
  total: bigint
  entries: Entry[]
}

interface Assigned {
  consumptions: (ConsumptionCost & { costBig: bigint })[]
  resolutions: (ResolutionCost & { costBig: bigint })[]
  items: ItemState[]
  itemSummary: Map<ItemState, { raw: number; allocated: bigint; remaining: bigint }>
  warnings: LedgerWarning[]
}

function assign(input: LedgerInput): Assigned {
  const warnings: LedgerWarning[] = []
  const purchaseById = new Map(input.purchases.map((p) => [p.id, p]))
  const itemKey = (purchaseId: string, itemId: string) => `${purchaseId}\u0000${itemId}`
  const items = new Map<string, ItemState>()
  for (const p of input.purchases) {
    if (p.deletedAt) continue
    for (const it of p.items) {
      items.set(itemKey(p.id, it.id), {
        purchase: p,
        itemId: it.id,
        qtyPurchased: it.qtyPurchased,
        total: parseNonNegativeMoney(it.totalPrice),
        entries: [],
      })
    }
  }

  // Devuelve el ítem vivo al que apunta una referencia, o null si no cuenta (borrado o inexistente).
  const lookup = (purchaseId: string, itemId: string, warn: LedgerWarning): ItemState | null => {
    const purchase = purchaseById.get(purchaseId)
    if (purchase?.deletedAt) return null
    const state = items.get(itemKey(purchaseId, itemId))
    if (!state) {
      warnings.push({ ...warn, code: 'item_missing', purchaseId, purchaseItemId: itemId })
      return null
    }
    return state
  }

  for (const menu of input.menus) {
    if (menu.deletedAt) continue
    if (new Set(menu.dinerIds).size === 0) continue
    menu.consumptions.forEach((c, index) => {
      const state = lookup(c.purchaseId, c.purchaseItemId, { code: 'item_missing', menuId: menu.id })
      if (!state) return
      if (!Number.isSafeInteger(c.qtyUsed) || c.qtyUsed < 0) {
        warnings.push({ code: 'invalid_quantity', menuId: menu.id, purchaseId: c.purchaseId, purchaseItemId: c.purchaseItemId })
        return
      }
      state.entries.push({ createdAt: menu.createdAt, id: menu.id, order: index, qty: c.qtyUsed, menuId: menu.id, index, cost: 0n })
    })
  }
  for (const res of input.leftoverResolutions) {
    if (res.deletedAt) continue
    const state = lookup(res.purchaseId, res.purchaseItemId, { code: 'item_missing', resolutionId: res.id })
    if (!state) continue
    if (!Number.isSafeInteger(res.qtyResolved) || res.qtyResolved < 0) {
      warnings.push({ code: 'invalid_quantity', resolutionId: res.id, purchaseId: res.purchaseId, purchaseItemId: res.purchaseItemId })
      continue
    }
    if (res.mode === 'split_participants' && new Set(res.participantIds).size === 0) {
      warnings.push({ code: 'resolution_without_participants', resolutionId: res.id })
      continue
    }
    state.entries.push({ createdAt: res.createdAt, id: res.id, order: 0, qty: res.qtyResolved, resolutionId: res.id, cost: 0n })
  }

  const itemSummary = new Map<ItemState, { raw: number; allocated: bigint; remaining: bigint }>()
  const consumptions: Assigned['consumptions'] = []
  const resolutions: Assigned['resolutions'] = []
  const itemList = [...items.values()]
  for (const state of itemList) {
    const purchased = BigInt(Math.max(state.qtyPurchased, 0))
    // Costo acumulado después de usar q: total*q/comprado, redondeado. Lo de cada consumo es la
    // diferencia con el acumulado anterior: nunca pasa del total y cierra exacto al terminar el ítem.
    const cumulative = (q: bigint) => (purchased === 0n ? 0n : divRoundHalfUp(state.total * q, purchased))
    state.entries.sort((a, b) => a.createdAt - b.createdAt || cmpId(a.id, b.id) || a.order - b.order)
    let used = 0n
    let raw = 0
    for (const e of state.entries) {
      const next = used + BigInt(e.qty) > purchased ? purchased : used + BigInt(e.qty)
      e.cost = cumulative(next) - cumulative(used)
      used = next
      raw += e.qty
    }
    if (BigInt(raw) > purchased) {
      warnings.push({ code: 'item_oversubscribed', purchaseId: state.purchase.id, purchaseItemId: state.itemId })
    }
    const allocated = cumulative(used)
    itemSummary.set(state, { raw, allocated, remaining: state.total - allocated })
    for (const e of state.entries) {
      if (e.menuId !== undefined) {
        consumptions.push({
          menuId: e.menuId,
          index: e.index as number,
          purchaseId: state.purchase.id,
          purchaseItemId: state.itemId,
          qtyUsed: e.qty,
          cost: e.cost.toString(),
          costBig: e.cost,
        })
      } else {
        resolutions.push({ resolutionId: e.resolutionId as string, cost: e.cost.toString(), costBig: e.cost })
      }
    }
  }
  return { consumptions, resolutions, items: itemList, itemSummary, warnings }
}

/** Costo de cada consumo de menú y de cada sobrante resuelto, y el stock por ítem. */
export function computeAssignments(input: LedgerInput): AssignmentResult {
  const a = assign(input)
  return {
    consumptions: a.consumptions.map(({ costBig, ...rest }) => (void costBig, rest)),
    resolutions: a.resolutions.map(({ costBig, ...rest }) => (void costBig, rest)),
    stock: a.items.map((state) => {
      const s = a.itemSummary.get(state) as { raw: number; allocated: bigint; remaining: bigint }
      return {
        purchaseId: state.purchase.id,
        purchaseItemId: state.itemId,
        qtyPurchased: state.qtyPurchased,
        qtyAssigned: s.raw,
        qtyAvailable: Math.max(state.qtyPurchased - s.raw, 0),
        totalPrice: state.total.toString(),
        allocatedCost: s.allocated.toString(),
        remainingCost: s.remaining.toString(),
      }
    }),
    warnings: a.warnings,
  }
}

/** Rechaza (LedgerError) un consumo o sobrante nuevo que pase el stock disponible del ítem. */
export function assertCanAssign(input: LedgerInput, purchaseId: string, purchaseItemId: string, qty: MilliQty): void {
  checkQty(qty)
  const stock = computeAssignments(input).stock.find((s) => s.purchaseId === purchaseId && s.purchaseItemId === purchaseItemId)
  if (!stock) throw new LedgerError('ITEM_NOT_FOUND', `No existe el ítem ${purchaseItemId} de la compra ${purchaseId}`)
  if (qty > stock.qtyAvailable) {
    throw new LedgerError('INSUFFICIENT_STOCK', `Se piden ${qty} y quedan ${stock.qtyAvailable}`, {
      requested: qty,
      available: stock.qtyAvailable,
    })
  }
}

// ---------------------------------------------------------------------------------------------
// Saldos (D2, D5, D6, D10)
// ---------------------------------------------------------------------------------------------

export interface BalanceResult {
  /** Un saldo por participante conocido o mencionado, activo o no, ordenado por identificador. Suman 0. */
  balances: ParticipantBalance[]
  /** Costo del stock que nadie asignó todavía; por ahora lo absorbe quien lo compró. */
  unassignedTotal: MoneyString
  warnings: LedgerWarning[]
}

export function computeBalances(input: LedgerInput): BalanceResult {
  const a = assign(input)
  const warnings = [...a.warnings]
  const bal = new Map<string, bigint>()
  const add = (id: string, delta: bigint) => bal.set(id, (bal.get(id) ?? 0n) + delta)
  for (const p of input.participants) add(p.id, 0n)

  // Compras: acreditan a quien pagó; lo que nadie asignó lo absorbe quien pagó (D2).
  let unassigned = 0n
  for (const p of input.purchases) {
    if (p.deletedAt) continue
    const sum = p.items.reduce((s, it) => s + parseNonNegativeMoney(it.totalPrice), 0n)
    if (sum.toString() !== p.totalAmount) warnings.push({ code: 'purchase_total_mismatch', purchaseId: p.id })
    add(p.paidBy, sum)
  }
  for (const state of a.items) {
    const remaining = (a.itemSummary.get(state) as { remaining: bigint }).remaining
    unassigned += remaining
    add(state.purchase.paidBy, -remaining)
  }

  // Menús: el costo total se divide en partes iguales entre los comensales.
  const menuCost = new Map<string, bigint>()
  for (const c of a.consumptions) menuCost.set(c.menuId, (menuCost.get(c.menuId) ?? 0n) + c.costBig)
  for (const menu of input.menus) {
    if (menu.deletedAt) continue
    const diners = [...new Set(menu.dinerIds)]
    if (diners.length === 0) continue
    const total = menuCost.get(menu.id) ?? 0n
    for (const s of splitBig(total, 'equal', diners.map((id) => ({ participantId: id, value: 1 })))) add(s.participantId, -s.amount)
  }

  // Sobrantes resueltos.
  const resolutionCost = new Map(a.resolutions.map((r) => [r.resolutionId, r.costBig]))
  const purchaseById = new Map(input.purchases.map((p) => [p.id, p]))
  for (const res of input.leftoverResolutions) {
    const cost = resolutionCost.get(res.id)
    if (cost === undefined) continue
    if (res.mode === 'kept_by_buyer') {
      add((purchaseById.get(res.purchaseId) as Purchase).paidBy, -cost)
    } else {
      const ids = [...new Set(res.participantIds)]
      for (const s of splitBig(cost, 'equal', ids.map((id) => ({ participantId: id, value: 1 })))) add(s.participantId, -s.amount)
    }
  }

  // Gastos generales, transferencias e ingresos (D5).
  for (const e of input.generalExpenses) {
    if (e.deletedAt) continue
    let amount: bigint
    let shares: { participantId: string; amount: bigint }[]
    try {
      amount = parseNonNegativeMoney(e.amount)
      shares = splitBig(amount, e.splitMode, e.splits)
    } catch (err) {
      if (!(err instanceof LedgerError)) throw err
      warnings.push({ code: 'invalid_entry', entryId: e.id })
      continue
    }
    const sign = e.type === 'income' ? -1n : 1n
    add(e.paidBy, sign * amount)
    for (const s of shares) add(s.participantId, -sign * s.amount)
  }

  const known = new Set(input.participants.map((p) => p.id))
  const unknown = [...bal.keys()].filter((id) => !known.has(id)).sort(cmpId)
  for (const id of unknown) warnings.push({ code: 'unknown_participant', participantId: id })

  return {
    balances: [...bal.entries()].sort((x, y) => cmpId(x[0], y[0])).map(([participantId, v]) => ({ participantId, balance: v.toString() })),
    unassignedTotal: unassigned.toString(),
    warnings,
  }
}

/** «Quién paga ahora»: el de saldo más negativo (empate: el primero alfabéticamente), o null si nadie debe. */
export function whoPaysNow(balances: ParticipantBalance[]): string | null {
  let best: { id: string; v: bigint } | null = null
  for (const b of balances) {
    const v = parseMoney(b.balance)
    if (v >= 0n) continue
    if (best === null || v < best.v || (v === best.v && cmpId(b.participantId, best.id) < 0)) best = { id: b.participantId, v }
  }
  return best === null ? null : best.id
}

/** Deudas simplificadas, greedy: el que más debe le paga al que más se le debe, hasta saldar. */
export function simplifyDebts(balances: ParticipantBalance[]): Debt[] {
  const debtors: { id: string; v: bigint }[] = []
  const creditors: { id: string; v: bigint }[] = []
  for (const b of balances) {
    const v = parseMoney(b.balance)
    if (v < 0n) debtors.push({ id: b.participantId, v: -v })
    else if (v > 0n) creditors.push({ id: b.participantId, v })
  }
  const largest = (list: { id: string; v: bigint }[]) =>
    list.reduce((best, x) => (x.v > best.v || (x.v === best.v && cmpId(x.id, best.id) < 0) ? x : best))
  const debts: Debt[] = []
  while (debtors.length > 0 && creditors.length > 0) {
    const d = largest(debtors)
    const c = largest(creditors)
    const amount = d.v < c.v ? d.v : c.v
    debts.push({ from: d.id, to: c.id, amount: amount.toString() })
    d.v -= amount
    c.v -= amount
    if (d.v === 0n) debtors.splice(debtors.indexOf(d), 1)
    if (c.v === 0n) creditors.splice(creditors.indexOf(c), 1)
  }
  return debts
}
