import { describe, expect, it } from 'vitest'
import type { GeneralExpense, LeftoverResolution, Menu, Participant, Purchase, SplitAllocation } from '../types/domain'
import { generateGroupToken } from './ids'
import { computeBalances, type LedgerInput } from './ledger'
import { formatDate } from './dates'
import { evalAmount, formatMoney, formatQty, formatSigned, parseAmount, parsePercent, parseQuantity, unitPriceFromTotal } from './money'
import { balanceBreakdown, headerTotals, validatePurchaseEdit } from './summary'

// Los escenarios de la spec 001 (A11, A12, A13, A14, A18, A20), armados igual que en ledger.test.ts.

const eq = (...ids: string[]): SplitAllocation[] => ids.map((participantId) => ({ participantId, value: 1 }))
const people = (...ids: string[]): Participant[] => ids.map((id) => ({ id, name: id, defaultWeight: 1, active: true }))

function purchase(over: Partial<Purchase> & { id: string; paidBy: string }, qty: number, total: number): Purchase {
  return {
    title: 'Compra',
    date: '2026-12-29',
    createdAt: 1,
    totalAmount: String(total),
    items: [{ id: 'i1', name: 'Carne', category: 'comida', unit: 'kg', qtyPurchased: qty, unitPrice: String((total * 1000) / qty), totalPrice: String(total) }],
    ...over,
  }
}
function menu(id: string, createdAt: number, dinerIds: string[], qty: number): Menu {
  return { id, date: '2026-12-30', mealType: 'cena', dinerIds, createdAt, consumptions: [{ purchaseId: 'P1', purchaseItemId: 'i1', qtyUsed: qty, allocatedCost: '0' }] }
}
const resolution = (id: string, mode: LeftoverResolution['mode'], participantIds: string[], qty: number): LeftoverResolution => ({
  id,
  purchaseId: 'P1',
  purchaseItemId: 'i1',
  qtyResolved: qty,
  allocatedCost: '0',
  mode,
  participantIds,
  createdAt: 3,
})
function entry(over: Partial<GeneralExpense> & { id: string; paidBy: string; amount: string; splits: SplitAllocation[] }): GeneralExpense {
  return { type: 'expense', category: 'generales', title: 'Gasto', splitMode: 'equal', date: '2026-12-31', createdAt: 10, ...over }
}

const empty: LedgerInput = { participants: people('a', 'b', 'c'), purchases: [], menus: [], leftoverResolutions: [], generalExpenses: [] }
const base: LedgerInput = { ...empty, purchases: [purchase({ id: 'P1', paidBy: 'a' }, 2000, 2000000)], menus: [menu('M1', 2, ['a', 'b', 'c'], 1500)] }
const a12: LedgerInput = { ...base, leftoverResolutions: [resolution('R1', 'split_participants', ['b', 'c'], 500)] }
const nafta = entry({ id: 'E1', paidBy: 'b', amount: '900000', splits: eq('a', 'b', 'c') })
const a14: LedgerInput = { ...a12, generalExpenses: [nafta] }
const a13: LedgerInput = { ...base, leftoverResolutions: [resolution('R1', 'kept_by_buyer', [], 500)] }
const a18: LedgerInput = { ...empty, generalExpenses: [entry({ id: 'E1', type: 'income', paidBy: 'a', amount: '300000', splits: eq('a', 'b', 'c') })] }
const a20: LedgerInput = {
  ...empty,
  purchases: [purchase({ id: 'P1', paidBy: 'a' }, 1500, 1500000)],
  menus: [menu('M1', 2, ['b'], 1000), menu('M2', 3, ['c'], 1000)],
}

describe('pantallas · lógica de apoyo', () => {
  it('U01 token de grupo, 100 veces', () => {
    const tokens = Array.from({ length: 100 }, () => generateGroupToken())
    for (const t of tokens) expect(t).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(new Set(tokens).size).toBe(100)
  })

  it('U02 leer monto sin centavos', () => {
    const v = (t: string) => parseAmount(t)
    expect(v('12.500')).toEqual({ ok: true, value: '1250000' })
    expect(v('12500')).toEqual({ ok: true, value: '1250000' })
    const cents = v('12,50')
    expect(cents.ok).toBe(false)
    expect(!cents.ok && cents.message).toContain('Sin centavos')
    expect(v('').ok).toBe(false)
  })

  it('U03 calculadora de montos', () => {
    const v = (t: string) => evalAmount(t)
    expect(v('1500+2500')).toEqual({ ok: true, value: 400000n })
    expect(v('3×2500')).toEqual({ ok: true, value: 750000n })
    expect(v('3*2500')).toEqual({ ok: true, value: 750000n })
    expect(v('10000-2500')).toEqual({ ok: true, value: 750000n })
    expect(v('1500+').ok).toBe(false)
    expect(v('abc').ok).toBe(false)
    expect(v('10/2').ok).toBe(false)
  })

  it('U04 leer cantidad', () => {
    const q = (t: string) => parseQuantity(t)
    expect(q('1,5')).toEqual({ ok: true, value: 1500 })
    expect(q('2')).toEqual({ ok: true, value: 2000 })
    expect(q('0,25')).toEqual({ ok: true, value: 250 })
    // Con punto da lo mismo: 450 g son 0.450 kg.
    for (const t of ['0,45', '0.45', '0.450', '.45', ',45']) expect(q(t), t).toEqual({ ok: true, value: 450 })
    expect(q('1.5')).toEqual({ ok: true, value: 1500 })
    for (const t of ['.', ',', '1.2.3', '1.500,5', '1.2345']) expect(q(t).ok, t).toBe(false)
    expect(parsePercent('33.33')).toEqual(parsePercent('33,33'))
    expect(q('1,2345').ok).toBe(false)
    expect(q('0').ok).toBe(false)
    expect(q('-1').ok).toBe(false)
  })

  it('U05 mostrar monto', () => {
    expect(formatMoney('1250000')).toBe('$ 12.500')
    expect(formatMoney('1250050')).toBe('$ 12.501')
    expect(formatMoney('1250049')).toBe('$ 12.500')
    expect(formatSigned('1750000')).toBe('+$ 17.500')
    expect(formatSigned('-1250000')).toBe('-$ 12.500')
    expect(formatSigned('0')).toBe('$ 0')
  })

  it('U06 mostrar cantidad', () => {
    expect(formatQty(1500, 'kg')).toBe('1,5 kg')
    expect(formatQty(3000, 'u')).toBe('3 u')
    expect(formatQty(750, 'l')).toBe('0,75 l')
  })

  const none = { purchasesPaid: '0', expensesPaid: '0', transfersSent: '0', menus: '0', expenseShare: '0', transfersReceived: '0', income: '0', leftovers: '0', unassigned: '0' }

  it('U07 desglose de a en A14', () => {
    expect(balanceBreakdown(a14, 'a')).toEqual({ ...none, purchasesPaid: '2000000', menus: '-500000', expenseShare: '-300000', total: '1200000' })
  })

  it('U08 la suma de los componentes es el saldo, en A14, A11, A13, A18 y A20', () => {
    for (const input of [a14, base, a13, a18, a20]) {
      const balances = computeBalances(input).balances
      for (const b of balances) {
        const d = balanceBreakdown(input, b.participantId)
        const parts = [d.purchasesPaid, d.expensesPaid, d.transfersSent, d.menus, d.expenseShare, d.transfersReceived, d.income, d.leftovers, d.unassigned]
        expect(parts.reduce((s, x) => s + BigInt(x), 0n).toString()).toBe(b.balance)
        expect(d.total).toBe(b.balance)
      }
    }
  })

  it('U09 totales en A14', () => {
    expect(headerTotals(a14, 'a')).toMatchObject({ groupTotal: '2900000', yourSpend: '800000', netBalance: '1200000' })
    expect(headerTotals(a14, 'b').yourSpend).toBe('1050000')
    expect(headerTotals(a14, 'c').yourSpend).toBe('1050000')
  })

  it('U10 totales en A11: gastos + sin asignar = total', () => {
    const t = ['a', 'b', 'c'].map((id) => headerTotals(base, id))
    expect(t.map((x) => x.yourSpend)).toEqual(['500000', '500000', '500000'])
    expect(t[0].groupTotal).toBe('2000000')
    expect(t[0].unassigned).toBe('500000')
    expect(t.reduce((s, x) => s + BigInt(x.yourSpend), 0n) + BigInt(t[0].unassigned)).toBe(2000000n)
  })

  it('U11 un sobrante deshecho vuelve a los saldos y al sin asignar de A11', () => {
    const undone: LedgerInput = { ...a12, leftoverResolutions: [{ ...a12.leftoverResolutions[0], deletedAt: 99 }] }
    const r = computeBalances(undone)
    expect(r.balances).toEqual(computeBalances(base).balances)
    expect(r.unassignedTotal).toBe(computeBalances(base).unassignedTotal)
  })

  it('U12 editar una compra en A12', () => {
    const original = a12.purchases[0]
    const withQty = (qtyPurchased: number): Purchase => ({ ...original, items: [{ ...original.items[0], qtyPurchased }] })
    expect(validatePurchaseEdit(a12, withQty(1999)).ok).toBe(false)
    expect(validatePurchaseEdit(a12, withQty(2000)).ok).toBe(true)
    expect(validatePurchaseEdit(a12, { ...original, items: [] }).ok).toBe(false)
    const msg = validatePurchaseEdit(a12, withQty(1999))
    expect(!msg.ok && msg.message).toContain('2 kg')
  })

  it('U13 precio por unidad a partir del total pagado', () => {
    expect(unitPriceFromTotal(2500, '3000000')).toBe('1200000')
    expect(unitPriceFromTotal(3000, '100000')).toBe('33333')
    expect(unitPriceFromTotal(1500, '1000')).toBe('667')
  })

  it('U14 mostrar fecha en día/mes/año', () => {
    expect(formatDate('2026-12-30')).toBe('30/12/2026')
    expect(formatDate('2027-01-02')).toBe('02/01/2027')
  })
})
