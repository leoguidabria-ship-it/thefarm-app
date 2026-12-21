// Actividad (spec 006): T01–T04, el texto de cada línea y cómo se agrupan por día.
import { describe, expect, it } from 'vitest'
import type { ActivityEntry, GeneralExpense, Menu, Purchase } from '../types/domain'
import { activityLine, activitySentence, entryActivity, groupActivityByDay, menuActivity, purchaseActivity } from './activity'
import type { LedgerInput } from './ledger'

const at = (d: number, h: number, m: number) => new Date(2026, 11, d, h, m).getTime()
const names: Record<string, string> = { a: 'Ana', b: 'Beto' }
const nameOf = (id: string) => names[id]
const line = (over: Partial<ActivityEntry>): ActivityEntry => ({ id: 'x', at: at(21, 14, 32), actorId: 'a', action: 'edit', subject: 'purchase', subjectId: 'p', label: 'Súper Día', amount: '1250000', ...over })

const coto: Purchase = {
  id: 'P1', title: 'Coto', paidBy: 'a', date: '2026-12-29', createdAt: 1, totalAmount: '2000000',
  items: [{ id: 'i1', name: 'Vacío', category: 'comida', unit: 'kg', qtyPurchased: 2000, unitPrice: '1000000', totalPrice: '2000000' }],
}
const input: LedgerInput = {
  participants: [{ id: 'a', name: 'Ana', defaultWeight: 1, active: true }, { id: 'b', name: 'Beto', defaultWeight: 1, active: true }],
  purchases: [coto],
  menus: [],
  leftoverResolutions: [],
  generalExpenses: [],
}

describe('Actividad', () => {
  it('T01 cada línea dice quién, qué, el monto y la hora; si no se sabe quién, «Alguien»', () => {
    expect(activityLine(line({}), nameOf)).toBe('Ana editó la compra «Súper Día» · $ 12.500 · 14:32')
    expect(activityLine(line({ actorId: null }), nameOf)).toBe('Alguien editó la compra «Súper Día» · $ 12.500 · 14:32')
    expect(activityLine(line({ actorId: 'zz' }), nameOf)).toBe('Alguien editó la compra «Súper Día» · $ 12.500 · 14:32')
    expect(activityLine(line({ subject: 'group', action: 'rename', label: 'Finde largo', amount: null }), nameOf)).toBe('Ana le cambió el nombre al grupo: ahora es «Finde largo» · 14:32')
  })

  it('T02 cada acción y cada clase de cosa tiene su frase', () => {
    const s = (over: Partial<ActivityEntry>) => activitySentence(line(over), nameOf)
    expect(s({ action: 'create', subject: 'menu', label: 'Cena · Asado' })).toBe('Ana cargó el menú «Cena · Asado»')
    expect(s({ action: 'delete', subject: 'expense', label: 'Nafta' })).toBe('Ana borró el gasto «Nafta»')
    expect(s({ action: 'restore', subject: 'income', label: 'Devolución' })).toBe('Ana restauró el ingreso «Devolución»')
    expect(s({ action: 'mark_paid', subject: 'transfer', label: 'Beto → Ana' })).toBe('Ana marcó como pagada la transferencia «Beto → Ana»')
    expect(s({ action: 'create', subject: 'leftover', label: 'Vacío' })).toBe('Ana asignó el sobrante de «Vacío»')
    expect(s({ action: 'delete', subject: 'leftover', label: 'Vacío' })).toBe('Ana deshizo el sobrante de «Vacío»')
    expect(s({ action: 'create', subject: 'participant', subjectId: 'c', label: 'Caro' })).toBe('Ana sumó a Caro al grupo')
    expect(s({ action: 'create', subject: 'participant', actorId: 'c', subjectId: 'c', label: 'Caro' })).toBe('Caro se sumó al grupo')
    expect(s({ action: 'rename', subject: 'participant', label: 'Betito' })).toBe('Ana le cambió el nombre a alguien del grupo: ahora es «Betito»')
    expect(s({ action: 'deactivate', subject: 'participant', label: 'Beto' })).toBe('Ana desactivó a Beto')
    expect(s({ action: 'reactivate', subject: 'participant', label: 'Beto' })).toBe('Ana reactivó a Beto')
  })

  it('T03 lo que guarda la línea: el título y el monto tal como quedaron', () => {
    expect(purchaseActivity('create', coto)).toEqual({ action: 'create', subject: 'purchase', subjectId: 'P1', label: 'Coto', amount: '2000000' })
    const cena: Menu = { id: 'M1', date: '2026-12-30', mealType: 'cena', title: 'Asado', dinerIds: ['a', 'b'], createdAt: 2, consumptions: [{ purchaseId: 'P1', purchaseItemId: 'i1', qtyUsed: 1500, allocatedCost: '0' }] }
    expect(menuActivity('edit', input, cena)).toMatchObject({ subject: 'menu', label: 'Cena · Asado', amount: '1500000' })
    const t: GeneralExpense = { id: 'T1', type: 'transfer', category: 'generales', title: 'Transferencia', amount: '500000', paidBy: 'b', splitMode: 'equal', splits: [{ participantId: 'a', value: 1 }], date: '2026-12-31', createdAt: 3 }
    expect(entryActivity('mark_paid', input, t)).toEqual({ action: 'mark_paid', subject: 'transfer', subjectId: 'T1', label: 'Beto → Ana', amount: '500000' })
  })

  it('T04 lo más nuevo arriba, agrupado por día: «Hoy», «Ayer» y después la fecha', () => {
    const now = at(21, 20, 0)
    const days = groupActivityByDay(
      [line({ id: '1', at: at(19, 9, 0) }), line({ id: '2', at: at(21, 8, 0) }), line({ id: '3', at: at(20, 23, 59) }), line({ id: '4', at: at(21, 9, 0) })],
      now,
    )
    expect(days.map((d) => [d.title, d.entries.map((e) => e.id)])).toEqual([
      ['Hoy', ['4', '2']],
      ['Ayer', ['3']],
      ['19/12/2026', ['1']],
    ])
  })
})
