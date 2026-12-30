// Lecturas derivadas para las pantallas: desglose de un saldo (D4), totales de la cabecera (D9),
// validación de edición de una compra (D12) y bandeja de sobrantes. Funciones puras; la plata se
// opera acá con bigint y llega a las pantallas como MoneyString o ya formateada.
import type { GeneralExpense, ItemUnit, LeftoverResolution, Menu, MilliQty, MoneyString, Purchase } from '../types/domain'
import { computeAssignments, computeBalances, LedgerError, splitAmount, type Debt, type LedgerInput, type Share } from './ledger'
import { formatQty } from './money'

// ---------------------------------------------------------------------------------------------
// Desglose de un saldo (D4)
// ---------------------------------------------------------------------------------------------

export interface BalanceBreakdown {
  /** Todos los componentes llevan signo: lo que suma el saldo es positivo. */
  purchasesPaid: MoneyString
  expensesPaid: MoneyString
  transfersSent: MoneyString
  menus: MoneyString
  expenseShare: MoneyString
  transfersReceived: MoneyString
  /** Lo que recibió (negativo) más su parte (positiva). */
  income: MoneyString
  leftovers: MoneyString
  unassigned: MoneyString
  /** Suma de los componentes: es igual al saldo del motor. */
  total: MoneyString
}

type Acc = { [K in keyof Omit<BalanceBreakdown, 'total'>]: bigint }

function liveEntries(input: LedgerInput): { e: GeneralExpense; amount: bigint; shares: { participantId: string; amount: bigint }[] }[] {
  const out: { e: GeneralExpense; amount: bigint; shares: { participantId: string; amount: bigint }[] }[] = []
  for (const e of input.generalExpenses) {
    if (e.deletedAt) continue
    try {
      const shares = splitAmount(e.amount, e.splitMode, e.splits).map((s) => ({ participantId: s.participantId, amount: BigInt(s.amount) }))
      out.push({ e, amount: BigInt(e.amount), shares })
    } catch (err) {
      if (!(err instanceof LedgerError)) throw err
    }
  }
  return out
}

/** Los gastos, transferencias e ingresos que cuentan: ni borrados ni con un reparto inválido (que el motor ignora). */
export function countedEntries(input: LedgerInput): GeneralExpense[] {
  return liveEntries(input).map((x) => x.e)
}

function purchaseSum(p: Purchase): bigint {
  return p.items.reduce((s, it) => s + BigInt(it.totalPrice), 0n)
}

/** Parte de cada participante en lo consumido (menús + sobrantes), y lo que absorbe cada comprador. */
function consumptionShares(input: LedgerInput): { menus: Map<string, bigint>; leftovers: Map<string, bigint> } {
  const a = computeAssignments(input)
  const menus = new Map<string, bigint>()
  const leftovers = new Map<string, bigint>()
  const add = (m: Map<string, bigint>, id: string, v: bigint) => m.set(id, (m.get(id) ?? 0n) + v)

  const menuCost = new Map<string, bigint>()
  for (const c of a.consumptions) menuCost.set(c.menuId, (menuCost.get(c.menuId) ?? 0n) + BigInt(c.cost))
  for (const menu of input.menus) {
    if (menu.deletedAt) continue
    const diners = [...new Set(menu.dinerIds)]
    if (diners.length === 0) continue
    const shares = splitAmount((menuCost.get(menu.id) ?? 0n).toString(), 'equal', diners.map((participantId) => ({ participantId, value: 1 })))
    for (const s of shares) add(menus, s.participantId, BigInt(s.amount))
  }

  const cost = new Map(a.resolutions.map((r) => [r.resolutionId, BigInt(r.cost)]))
  const buyer = new Map(input.purchases.map((p) => [p.id, p.paidBy]))
  for (const res of input.leftoverResolutions) {
    const c = cost.get(res.id)
    if (c === undefined) continue
    if (res.mode === 'kept_by_buyer') {
      add(leftovers, buyer.get(res.purchaseId) as string, c)
    } else {
      const ids = [...new Set(res.participantIds)]
      for (const s of splitAmount(c.toString(), 'equal', ids.map((participantId) => ({ participantId, value: 1 })))) {
        add(leftovers, s.participantId, BigInt(s.amount))
      }
    }
  }
  return { menus, leftovers }
}

/** Cada componente del saldo de un participante; la suma de los componentes da su saldo. */
export function balanceBreakdown(input: LedgerInput, participantId: string): BalanceBreakdown {
  const acc: Acc = {
    purchasesPaid: 0n,
    expensesPaid: 0n,
    transfersSent: 0n,
    menus: 0n,
    expenseShare: 0n,
    transfersReceived: 0n,
    income: 0n,
    leftovers: 0n,
    unassigned: 0n,
  }
  for (const p of input.purchases) {
    if (!p.deletedAt && p.paidBy === participantId) acc.purchasesPaid += purchaseSum(p)
  }
  for (const s of computeAssignments(input).stock) {
    const buyer = input.purchases.find((p) => p.id === s.purchaseId)?.paidBy
    if (buyer === participantId) acc.unassigned -= BigInt(s.remainingCost)
  }
  const shares = consumptionShares(input)
  acc.menus = -(shares.menus.get(participantId) ?? 0n)
  acc.leftovers = -(shares.leftovers.get(participantId) ?? 0n)
  for (const { e, amount, shares: parts } of liveEntries(input)) {
    const mine = parts.find((s) => s.participantId === participantId)?.amount ?? 0n
    if (e.type === 'expense') {
      if (e.paidBy === participantId) acc.expensesPaid += amount
      acc.expenseShare -= mine
    } else if (e.type === 'transfer') {
      if (e.paidBy === participantId) acc.transfersSent += amount
      acc.transfersReceived -= mine
    } else {
      if (e.paidBy === participantId) acc.income -= amount
      acc.income += mine
    }
  }
  const total = Object.values(acc).reduce((s, v) => s + v, 0n)
  return {
    purchasesPaid: acc.purchasesPaid.toString(),
    expensesPaid: acc.expensesPaid.toString(),
    transfersSent: acc.transfersSent.toString(),
    menus: acc.menus.toString(),
    expenseShare: acc.expenseShare.toString(),
    transfersReceived: acc.transfersReceived.toString(),
    income: acc.income.toString(),
    leftovers: acc.leftovers.toString(),
    unassigned: acc.unassigned.toString(),
    total: total.toString(),
  }
}

/** Saldos del tablero (spec 007, punto 8): de quien más tiene a favor a quien más debe; en un empate, como venían. */
export function byBalance<T extends { balance: MoneyString }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const x = BigInt(a.balance)
    const y = BigInt(b.balance)
    return x === y ? 0 : x > y ? -1 : 1
  })
}

// ---------------------------------------------------------------------------------------------
// Totales de la cabecera de Balances (D9)
// ---------------------------------------------------------------------------------------------

export interface HeaderTotals {
  /** Compras + gastos (sin transferencias ni ingresos). */
  groupTotal: MoneyString
  /** Lo que consumiste o se te asignó: menús, sobrantes y tu parte de los gastos. Lo sin asignar no cuenta. */
  yourSpend: MoneyString
  /** Tu saldo del motor. */
  netBalance: MoneyString
  unassigned: MoneyString
}

export function headerTotals(input: LedgerInput, participantId: string): HeaderTotals {
  let groupTotal = 0n
  for (const p of input.purchases) if (!p.deletedAt) groupTotal += purchaseSum(p)
  for (const { e, amount } of liveEntries(input)) if (e.type === 'expense') groupTotal += amount
  const b = balanceBreakdown(input, participantId)
  const balances = computeBalances(input)
  return {
    groupTotal: groupTotal.toString(),
    yourSpend: (-(BigInt(b.menus) + BigInt(b.leftovers) + BigInt(b.expenseShare))).toString(),
    netBalance: balances.balances.find((x) => x.participantId === participantId)?.balance ?? '0',
    unassigned: balances.unassignedTotal,
  }
}

// ---------------------------------------------------------------------------------------------
// Editar una compra (D12)
// ---------------------------------------------------------------------------------------------

export type EditCheck = { ok: true } | { ok: false; message: string }

interface Usage {
  menus: { menu: Menu; qty: MilliQty }[]
  leftovers: LeftoverResolution[]
}

function usageOf(input: LedgerInput, purchaseId: string, itemId: string): Usage {
  const menus: Usage['menus'] = []
  for (const menu of input.menus) {
    if (menu.deletedAt || new Set(menu.dinerIds).size === 0) continue
    for (const c of menu.consumptions) {
      if (c.purchaseId === purchaseId && c.purchaseItemId === itemId) menus.push({ menu, qty: c.qtyUsed })
    }
  }
  const leftovers = input.leftoverResolutions.filter((r) => !r.deletedAt && r.purchaseId === purchaseId && r.purchaseItemId === itemId)
  return { menus, leftovers }
}

function describeUsage(u: Usage, unit: ItemUnit): string {
  const parts: string[] = []
  const inMenus = u.menus.reduce((s, m) => s + m.qty, 0)
  const inLeftovers = u.leftovers.reduce((s, r) => s + r.qtyResolved, 0)
  if (inMenus > 0) parts.push(`${formatQty(inMenus, unit)} en menús`)
  if (inLeftovers > 0) parts.push(`${formatQty(inLeftovers, unit)} en sobrantes`)
  return parts.join(' y ')
}

/** Rechaza bajar la cantidad de un ítem por debajo de lo usado, o sacar un ítem con consumos. */
export function validatePurchaseEdit(input: LedgerInput, edited: Purchase): EditCheck {
  const original = input.purchases.find((p) => p.id === edited.id)
  if (!original) return { ok: true }
  const stock = computeAssignments(input).stock
  for (const item of original.items) {
    const used = stock.find((s) => s.purchaseId === original.id && s.purchaseItemId === item.id)?.qtyAssigned ?? 0
    if (used === 0) continue
    const usage = describeUsage(usageOf(input, original.id, item.id), item.unit)
    const next = edited.items.find((i) => i.id === item.id)
    if (!next) {
      return { ok: false, message: `No podés sacar ${item.name}: ya se usaron ${formatQty(used, item.unit)} (${usage}). Primero editá o borrá lo que lo usa.` }
    }
    if (next.qtyPurchased < used) {
      return {
        ok: false,
        message: `No podés bajar ${item.name} a ${formatQty(next.qtyPurchased, item.unit)}: ya se usaron ${formatQty(used, item.unit)} (${usage}). Dejá al menos ${formatQty(used, item.unit)}.`,
      }
    }
  }
  return { ok: true }
}

// ---------------------------------------------------------------------------------------------
// Bandeja «Sin asignar» y sobrantes resueltos
// ---------------------------------------------------------------------------------------------

export interface UnassignedItem {
  purchaseId: string
  purchaseItemId: string
  name: string
  unit: ItemUnit
  qtyAvailable: MilliQty
  cost: MoneyString
  buyerId: string
  purchaseTitle: string
}

export function unassignedItems(input: LedgerInput): UnassignedItem[] {
  const out: UnassignedItem[] = []
  for (const s of computeAssignments(input).stock) {
    if (s.qtyAvailable <= 0) continue
    const purchase = input.purchases.find((p) => p.id === s.purchaseId)
    const item = purchase?.items.find((i) => i.id === s.purchaseItemId)
    if (!purchase || !item) continue
    out.push({
      purchaseId: purchase.id,
      purchaseItemId: item.id,
      name: item.name,
      unit: item.unit,
      qtyAvailable: s.qtyAvailable,
      cost: s.remainingCost,
      buyerId: purchase.paidBy,
      purchaseTitle: purchase.title,
    })
  }
  return out.sort((a, b) => (a.purchaseId === b.purchaseId ? 0 : a.purchaseId < b.purchaseId ? -1 : 1))
}

export interface ResolvedLeftover {
  resolution: LeftoverResolution
  name: string
  unit: ItemUnit
  cost: MoneyString
}

export function resolvedLeftovers(input: LedgerInput): ResolvedLeftover[] {
  const costs = new Map(computeAssignments(input).resolutions.map((r) => [r.resolutionId, r.cost]))
  const out: ResolvedLeftover[] = []
  for (const resolution of input.leftoverResolutions) {
    if (resolution.deletedAt) continue
    const item = input.purchases.find((p) => p.id === resolution.purchaseId)?.items.find((i) => i.id === resolution.purchaseItemId)
    const cost = costs.get(resolution.id)
    if (!item || cost === undefined) continue
    out.push({ resolution, name: item.name, unit: item.unit, cost })
  }
  return out.sort((a, b) => b.resolution.createdAt - a.resolution.createdAt)
}

/** Las deudas de esta persona van primero, pague o cobre; adentro de cada parte queda el orden que traían. */
export function ownFirst(debts: Debt[], meId: string): Debt[] {
  const mine = (d: Debt) => d.from === meId || d.to === meId
  return [...debts.filter(mine), ...debts.filter((d) => !mine(d))]
}

// ---------------------------------------------------------------------------------------------
// Detalle de un menú ya guardado
// ---------------------------------------------------------------------------------------------

export interface MenuDetails {
  total: MoneyString
  /** Lo que le toca a cada comensal; el reparto es exacto y puede diferir en un centavo. */
  perDiner: Share[]
  items: { name: string; qty: string }[]
}

export function menuDetails(input: LedgerInput, menu: Menu): MenuDetails {
  const costs = computeAssignments(input).consumptions.filter((c) => c.menuId === menu.id)
  const total = costs.reduce((s, c) => s + BigInt(c.cost), 0n)
  const diners = [...new Set(menu.dinerIds)]
  const perDiner = diners.length > 0 ? splitAmount(total.toString(), 'equal', diners.map((participantId) => ({ participantId, value: 1 }))) : []
  const items = menu.consumptions.map((c) => {
    const item = input.purchases.find((p) => p.id === c.purchaseId)?.items.find((i) => i.id === c.purchaseItemId)
    return { name: item?.name ?? 'Ítem que ya no existe', qty: item ? formatQty(c.qtyUsed, item.unit) : '' }
  })
  return { total: total.toString(), perDiner, items }
}

// ---------------------------------------------------------------------------------------------
// Lo que le toca a cada uno, día por día
// ---------------------------------------------------------------------------------------------

/** Una comida de una persona. Sin compras asignadas todavía no cuesta nada, y se dice. */
export interface PersonMeal {
  menu: Menu
  amount: MoneyString
  waiting: boolean
}

export interface PersonDays {
  participantId: string
  /** Por fecha, solo los días en que está anotado en alguna comida. */
  byDay: Map<string, { amount: MoneyString; meals: PersonMeal[] }>
  allDay: { amount: MoneyString; meals: PersonMeal[] }
  /** Su parte de los gastos y de los sobrantes repartidos: no son de un día. */
  other: MoneyString
  /** Igual a «Tu gasto» de Balances. */
  total: MoneyString
}

export interface DaySummary {
  /** Los días con almuerzos o cenas, en orden. */
  days: string[]
  people: PersonDays[]
  dayTotals: Map<string, MoneyString>
  allDayTotal: MoneyString
  otherTotal: MoneyString
  total: MoneyString
}

/** `menus`, en el orden en que se muestran. Cada menú se reparte igual que en su detalle: nada se vuelve a calcular distinto. */
export function daySummary(input: LedgerInput, menus: Menu[], participantIds: string[]): DaySummary {
  const parts = menus.map((menu) => ({ menu, shares: new Map(menuDetails(input, menu).perDiner.map((s) => [s.participantId, s.amount])) }))
  const sum = (list: MoneyString[]) => list.reduce((s, v) => s + BigInt(v), 0n).toString()
  const people = participantIds.map((participantId): PersonDays => {
    const mine = parts
      .filter((p) => p.shares.has(participantId))
      .map(({ menu, shares }): PersonMeal => ({ menu, amount: shares.get(participantId)!, waiting: menu.consumptions.length === 0 }))
    const byDay: PersonDays['byDay'] = new Map()
    for (const meal of mine.filter((m) => !m.menu.allDay)) {
      const meals = [...(byDay.get(meal.menu.date)?.meals ?? []), meal]
      byDay.set(meal.menu.date, { amount: sum(meals.map((m) => m.amount)), meals })
    }
    const allDay = mine.filter((m) => m.menu.allDay)
    const b = balanceBreakdown(input, participantId)
    const other = (-(BigInt(b.leftovers) + BigInt(b.expenseShare))).toString()
    return { participantId, byDay, allDay: { amount: sum(allDay.map((m) => m.amount)), meals: allDay }, other, total: sum([...mine.map((m) => m.amount), other]) }
  })
  const days = [...new Set(menus.filter((m) => !m.allDay).map((m) => m.date))].sort()
  return {
    days,
    people,
    dayTotals: new Map(days.map((d) => [d, sum(people.map((p) => p.byDay.get(d)?.amount ?? '0'))])),
    allDayTotal: sum(people.map((p) => p.allDay.amount)),
    otherTotal: sum(people.map((p) => p.other)),
    total: sum(people.map((p) => p.total)),
  }
}
