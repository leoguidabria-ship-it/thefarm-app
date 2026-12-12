import { describe, expect, it } from 'vitest'
import type { GeneralExpense, LeftoverResolution, Menu, Participant, Purchase, SplitAllocation, SplitMode } from '../types/domain'
import {
  assertCanAssign,
  computeAssignments,
  computeBalances,
  itemTotalPrice,
  LedgerError,
  simplifyDebts,
  splitAmount,
  whoPaysNow,
  type LedgerInput,
} from './ledger'

// ---- helpers -------------------------------------------------------------------------------

const eq = (...ids: string[]): SplitAllocation[] => ids.map((participantId) => ({ participantId, value: 1 }))
const vals = (o: Record<string, number>): SplitAllocation[] => Object.entries(o).map(([participantId, value]) => ({ participantId, value }))
const exact = (o: Record<string, number>): SplitAllocation[] =>
  Object.entries(o).map(([participantId, v]) => ({ participantId, value: 0, exactAmount: String(v) }))
const asObj = (shares: { participantId: string; amount: string }[]) => Object.fromEntries(shares.map((s) => [s.participantId, s.amount]))
const bals = (input: LedgerInput) => asObj(computeBalances(input).balances.map((b) => ({ participantId: b.participantId, amount: b.balance })))
const sum = (xs: string[]) => xs.reduce((s, x) => s + BigInt(x), 0n)
const sumBalances = (input: LedgerInput) => sum(computeBalances(input).balances.map((b) => b.balance))

const people = (...ids: string[]): Participant[] => ids.map((id) => ({ id, name: id, defaultWeight: 1, active: true }))

function purchase(over: Partial<Purchase> & { id: string; paidBy: string }, qty: number, total: number, itemId = 'i1'): Purchase {
  const unit = String((total * 1000) / qty)
  return {
    title: 'Compra',
    date: '2026-12-29',
    createdAt: 1,
    totalAmount: String(total),
    items: [{ id: itemId, name: 'Carne', category: 'comida', unit: 'kg', qtyPurchased: qty, unitPrice: unit, totalPrice: String(total) }],
    ...over,
  }
}

function menu(id: string, createdAt: number, dinerIds: string[], purchaseId: string, qty: number, itemId = 'i1'): Menu {
  return {
    id,
    date: '2026-12-30',
    mealType: 'cena',
    dinerIds,
    createdAt,
    consumptions: [{ purchaseId, purchaseItemId: itemId, qtyUsed: qty, allocatedCost: '0' }],
  }
}

function resolution(id: string, createdAt: number, mode: LeftoverResolution['mode'], participantIds: string[], qty: number): LeftoverResolution {
  return { id, purchaseId: 'P1', purchaseItemId: 'i1', qtyResolved: qty, allocatedCost: '0', mode, participantIds, createdAt }
}

function entry(over: Partial<GeneralExpense> & { id: string; paidBy: string; amount: string; splits: SplitAllocation[] }): GeneralExpense {
  return { type: 'expense', category: 'generales', title: 'Gasto', splitMode: 'equal', date: '2026-12-31', createdAt: 10, ...over }
}

const empty: LedgerInput = { participants: people('a', 'b', 'c'), purchases: [], menus: [], leftoverResolutions: [], generalExpenses: [] }

// Escenario base de la spec: a compra 2 kg de carne; cena con a, b, c usa 1,5 kg.
const base: LedgerInput = {
  ...empty,
  purchases: [purchase({ id: 'P1', paidBy: 'a' }, 2000, 2000000)],
  menus: [menu('M1', 2, ['a', 'b', 'c'], 'P1', 1500)],
}
const a12: LedgerInput = { ...base, leftoverResolutions: [resolution('R1', 3, 'split_participants', ['b', 'c'], 500)] }
const nafta = entry({ id: 'E1', paidBy: 'b', amount: '900000', splits: eq('a', 'b', 'c') })
const a14: LedgerInput = { ...a12, generalExpenses: [nafta] }

// ---- A01-A06 repartos ------------------------------------------------------------------------

describe('repartos', () => {
  it('A01 partes iguales: 100 entre [c, a, b]', () => {
    expect(asObj(splitAmount('100', 'equal', eq('c', 'a', 'b')))).toEqual({ a: '34', b: '33', c: '33' })
  })

  it('A02 partes iguales de 0 da 0; entre nadie es error', () => {
    expect(asObj(splitAmount('0', 'equal', eq('a', 'b')))).toEqual({ a: '0', b: '0' })
    expect(() => splitAmount('100', 'equal', [])).toThrow(LedgerError)
  })

  it('A03 por partes: 1000 con a=1, b=2', () => {
    expect(asObj(splitAmount('1000', 'shares', vals({ a: 1, b: 2 })))).toEqual({ a: '333', b: '667' })
  })

  it('A04 por porcentaje: 1000 con 3333, 3333, 3334', () => {
    expect(asObj(splitAmount('1000', 'percentage', vals({ a: 3333, b: 3333, c: 3334 })))).toEqual({ a: '333', b: '333', c: '334' })
  })

  it('A05 porcentajes que suman 9999 y partes con 0 o negativo son error', () => {
    expect(() => splitAmount('1000', 'percentage', vals({ a: 5000, b: 4999 }))).toThrow(LedgerError)
    expect(() => splitAmount('1000', 'shares', vals({ a: 1, b: 0 }))).toThrow(LedgerError)
    expect(() => splitAmount('1000', 'shares', vals({ a: 1, b: -2 }))).toThrow(LedgerError)
  })

  it('A06 exacto: suma justa pasa, suma distinta es error', () => {
    expect(asObj(splitAmount('1000', 'exact', exact({ a: 400, b: 600 })))).toEqual({ a: '400', b: '600' })
    expect(() => splitAmount('1000', 'exact', exact({ a: 400, b: 500 }))).toThrow(LedgerError)
  })
})

// ---- A07-A10 compras, consumos y stock -------------------------------------------------------

describe('compras, consumos y stock', () => {
  it('A07 precio total: 1500 a 999 y 1500 a 1000000', () => {
    expect(itemTotalPrice(1500, '999')).toBe('1499')
    expect(itemTotalPrice(1500, '1000000')).toBe('1500000')
  })

  it('A08 consumo parcial en milésimas', () => {
    const input: LedgerInput = { ...empty, purchases: [purchase({ id: 'P1', paidBy: 'a' }, 1500, 1500000)], menus: [menu('M1', 2, ['a'], 'P1', 500)] }
    const r = computeAssignments(input)
    expect(r.consumptions[0].cost).toBe('500000')
    expect(r.stock[0].qtyAvailable).toBe(1000)
    expect(r.stock[0].remainingCost).toBe('1000000')
  })

  it('A09 centavos sueltos: tres consumos de un ítem de 3 u a 1000', () => {
    const input: LedgerInput = {
      ...empty,
      purchases: [purchase({ id: 'P1', paidBy: 'a' }, 3000, 1000)],
      menus: [menu('M1', 2, ['a'], 'P1', 1000), menu('M2', 3, ['a'], 'P1', 1000), menu('M3', 4, ['a'], 'P1', 1000)],
    }
    const r = computeAssignments(input)
    const costs = r.consumptions.map((c) => c.cost)
    expect(costs.every((c) => c === '333' || c === '334')).toBe(true)
    expect(sum(costs)).toBe(1000n)
    expect(r.stock[0].qtyAvailable).toBe(0)
  })

  it('A10 no se puede pasar el stock disponible', () => {
    const input: LedgerInput = {
      ...empty,
      purchases: [purchase({ id: 'P1', paidBy: 'a' }, 1500, 1500000)],
      menus: [menu('M1', 2, ['a'], 'P1', 1000)],
      leftoverResolutions: [resolution('R1', 3, 'kept_by_buyer', [], 400)],
    }
    expect(computeAssignments(input).stock[0].qtyAvailable).toBe(100)
    expect(() => assertCanAssign(input, 'P1', 'i1', 200)).toThrow(LedgerError)
    expect(() => assertCanAssign(input, 'P1', 'i1', 100)).not.toThrow()
  })
})

// ---- A11-A22 escenario completo --------------------------------------------------------------

describe('escenario completo', () => {
  it('A11 la base', () => {
    expect(bals(base)).toEqual({ a: '1000000', b: '-500000', c: '-500000' })
    expect(sumBalances(base)).toBe(0n)
    expect(computeBalances(base).unassignedTotal).toBe('500000')
  })

  it('A12 el sobrante se reparte entre b y c', () => {
    const r = computeBalances(a12)
    expect(bals(a12)).toEqual({ a: '1500000', b: '-750000', c: '-750000' })
    expect(r.unassignedTotal).toBe('0')
    expect(whoPaysNow(r.balances)).toBe('b')
  })

  it('A13 el sobrante se adjudica a quien compró', () => {
    const input: LedgerInput = { ...base, leftoverResolutions: [resolution('R1', 3, 'kept_by_buyer', [], 500)] }
    expect(bals(input)).toEqual({ a: '1000000', b: '-500000', c: '-500000' })
    expect(computeBalances(input).unassignedTotal).toBe('0')
  })

  it('A14 nafta de b en partes iguales: saldos, quién paga y deudas simplificadas', () => {
    const r = computeBalances(a14)
    expect(bals(a14)).toEqual({ a: '1200000', b: '-150000', c: '-1050000' })
    expect(whoPaysNow(r.balances)).toBe('c')
    expect(simplifyDebts(r.balances)).toEqual([
      { from: 'c', to: 'a', amount: '1050000' },
      { from: 'b', to: 'a', amount: '150000' },
    ])
  })

  it('A15 las dos transferencias saldan todo', () => {
    const t1 = entry({ id: 'T1', type: 'transfer', paidBy: 'c', amount: '1050000', splits: eq('a') })
    const t2 = entry({ id: 'T2', type: 'transfer', paidBy: 'b', amount: '150000', splits: eq('a') })
    const input: LedgerInput = { ...a14, generalExpenses: [nafta, t1, t2] }
    const r = computeBalances(input)
    expect(bals(input)).toEqual({ a: '0', b: '0', c: '0' })
    expect(whoPaysNow(r.balances)).toBeNull()
  })

  it('A16 borrar y restaurar la nafta', () => {
    const deleted: LedgerInput = { ...a14, generalExpenses: [{ ...nafta, deletedAt: 99 }] }
    expect(bals(deleted)).toEqual(bals(a12))
    const restored: LedgerInput = { ...a14, generalExpenses: [{ ...nafta, deletedAt: null }] }
    expect(bals(restored)).toEqual({ a: '1200000', b: '-150000', c: '-1050000' })
  })

  it('A17 borrar la compra de carne deja todo en cero', () => {
    const input: LedgerInput = { ...a12, purchases: [{ ...a12.purchases[0], deletedAt: 99 }] }
    expect(bals(input)).toEqual({ a: '0', b: '0', c: '0' })
    expect(computeBalances(input).unassignedTotal).toBe('0')
  })

  it('A18 ingreso de a, repartido en partes iguales', () => {
    const input: LedgerInput = { ...empty, generalExpenses: [entry({ id: 'E1', type: 'income', paidBy: 'a', amount: '300000', splits: eq('a', 'b', 'c') })] }
    expect(bals(input)).toEqual({ a: '-200000', b: '100000', c: '100000' })
  })

  it('A19 menú sin comensales no consume nada', () => {
    const input: LedgerInput = { ...empty, purchases: [purchase({ id: 'P1', paidBy: 'a' }, 1500, 1500000)], menus: [menu('M1', 2, [], 'P1', 1000)] }
    const stock = computeAssignments(input).stock[0]
    expect(stock.qtyAvailable).toBe(1500)
    expect(sumBalances(input)).toBe(0n)
  })

  it('A20 datos cruzados: se cobra hasta el total y se avisa', () => {
    const input: LedgerInput = {
      ...empty,
      purchases: [purchase({ id: 'P1', paidBy: 'a' }, 1500, 1500000)],
      menus: [menu('M1', 2, ['b'], 'P1', 1000), menu('M2', 3, ['c'], 'P1', 1000)],
    }
    const costs = computeAssignments(input).consumptions
    expect(costs.map((c) => c.cost)).toEqual(['1000000', '500000'])
    expect(sum(costs.map((c) => c.cost))).toBeLessThanOrEqual(1500000n)
    expect(sumBalances(input)).toBe(0n)
    expect(computeBalances(input).warnings).toContainEqual({ code: 'item_oversubscribed', purchaseId: 'P1', purchaseItemId: 'i1' })
  })

  it('A21 desactivar a c no cambia los saldos', () => {
    const input: LedgerInput = { ...a12, participants: a12.participants.map((p) => (p.id === 'c' ? { ...p, active: false } : p)) }
    expect(bals(input)).toEqual(bals(a12))
  })

  it('A22 200 casos al azar con semilla fija', () => {
    let seed = 20261212
    const rnd = (n: number) => {
      seed = (seed + 0x6d2b79f5) | 0
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
      return (((t ^ (t >>> 14)) >>> 0) % n)
    }
    const ids = ['a', 'b', 'c', 'd', 'e']
    const modes: SplitMode[] = ['equal', 'shares', 'percentage', 'exact']
    const pick = () => ids.filter(() => rnd(2) === 0).concat(ids[rnd(ids.length)]).filter((x, i, arr) => arr.indexOf(x) === i)

    const makeSplit = (mode: SplitMode, who: string[], total: number): SplitAllocation[] => {
      if (mode === 'equal') return eq(...who)
      if (mode === 'shares') return who.map((participantId) => ({ participantId, value: 1 + rnd(5) }))
      if (mode === 'percentage') {
        let left = 10000
        return who.map((participantId, i) => {
          const v = i === who.length - 1 ? left : rnd(left + 1)
          left -= v
          return { participantId, value: v }
        })
      }
      let left = total
      return who.map((participantId, i) => {
        const v = i === who.length - 1 ? left : rnd(left + 1)
        left -= v
        return { participantId, value: 0, exactAmount: String(v) }
      })
    }

    for (let n = 0; n < 200; n++) {
      // Repartos sueltos: la suma de las cuotas es exactamente el total.
      const total = rnd(5_000_000)
      const mode = modes[rnd(4)]
      const shares = splitAmount(String(total), mode, makeSplit(mode, pick(), total))
      expect(sum(shares.map((s) => s.amount))).toBe(BigInt(total))

      // Escenarios: los saldos suman cero.
      const qty = 1000 + rnd(9000)
      const price = 100 + rnd(100000)
      const input: LedgerInput = {
        participants: people(...ids),
        purchases: [purchase({ id: 'P1', paidBy: ids[rnd(5)] }, qty, Math.floor((qty * price) / 1000) + 1)],
        menus: [menu('M1', 2, pick(), 'P1', rnd(qty)), menu('M2', 3, pick(), 'P1', rnd(qty))],
        leftoverResolutions: rnd(2) === 0 ? [resolution('R1', 4, rnd(2) === 0 ? 'kept_by_buyer' : 'split_participants', pick(), rnd(qty))] : [],
        generalExpenses: [],
      }
      for (let k = 0; k < 3; k++) {
        const amount = rnd(1_000_000)
        const m = modes[rnd(4)]
        input.generalExpenses.push(
          entry({ id: `E${k}`, type: (['expense', 'transfer', 'income'] as const)[rnd(3)], paidBy: ids[rnd(5)], amount: String(amount), splitMode: m, splits: makeSplit(m, pick(), amount) }),
        )
      }
      expect(sumBalances(input)).toBe(0n)
    }
  })
})

// ---- pruebas extra ---------------------------------------------------------------------------

describe('extra', () => {
  it('B01 un reparto inválido en un gasto general se ignora entero y se avisa', () => {
    const bad = entry({ id: 'E1', paidBy: 'a', amount: '100', splitMode: 'percentage', splits: vals({ a: 1, b: 1 }) })
    const r = computeBalances({ ...empty, generalExpenses: [bad] })
    expect(r.warnings).toContainEqual({ code: 'invalid_entry', entryId: 'E1' })
    expect(sum(r.balances.map((b) => b.balance))).toBe(0n)
  })

  it('B02 participantes repetidos en un reparto son error', () => {
    expect(() => splitAmount('100', 'equal', eq('a', 'a'))).toThrow(LedgerError)
  })

  it('B03 el error de stock es tipado y trae lo disponible', () => {
    try {
      assertCanAssign(a12, 'P1', 'i1', 1)
      expect.unreachable()
    } catch (e) {
      expect(e).toBeInstanceOf(LedgerError)
      expect((e as LedgerError).code).toBe('INSUFFICIENT_STOCK')
      expect((e as LedgerError).available).toBe(0)
    }
  })

  it('B04 restaurar una compra borrada devuelve sus consumos y sobrantes', () => {
    const deleted: LedgerInput = { ...a12, purchases: [{ ...a12.purchases[0], deletedAt: 99 }] }
    const restored: LedgerInput = { ...deleted, purchases: [{ ...deleted.purchases[0], deletedAt: null }] }
    expect(bals(restored)).toEqual(bals(a12))
  })

  it('B05 un consumo que apunta a un ítem inexistente se avisa y no cobra', () => {
    const input: LedgerInput = { ...base, menus: [menu('M1', 2, ['a', 'b', 'c'], 'P1', 1000, 'nope')] }
    expect(computeBalances(input).warnings).toContainEqual({ code: 'item_missing', menuId: 'M1', purchaseId: 'P1', purchaseItemId: 'nope' })
    expect(sumBalances(input)).toBe(0n)
  })

  it('B06 simplifyDebts empata por identificador alfabético', () => {
    const debts = simplifyDebts([
      { participantId: 'z', balance: '-100' },
      { participantId: 'y', balance: '-100' },
      { participantId: 'a', balance: '200' },
    ])
    expect(debts).toEqual([
      { from: 'y', to: 'a', amount: '100' },
      { from: 'z', to: 'a', amount: '100' },
    ])
  })
})
