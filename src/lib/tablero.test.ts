// Lo que calcula el tablero y la invitación (spec 007).
import { describe, expect, test } from 'vitest'
import type { GeneralExpense, Menu, Purchase } from '../types/domain'
import { adminActivity, activitySentence } from './activity'
import { shortDate } from './dates'
import { inviteMessage, whatsappUrl } from './invite'
import { hasMovements, latestSpending, nextMenu } from './sorting'
import { byBalance } from './summary'

const purchase = (id: string, date: string, createdAt: number, deletedAt: number | null = null): Purchase => ({ id, title: id, paidBy: 'a', date, items: [], totalAmount: '100', deletedAt, createdAt })
const entry = (id: string, type: GeneralExpense['type'], date: string, createdAt: number): GeneralExpense => ({
  id, type, category: 'generales', title: id, amount: '100', paidBy: 'a', splitMode: 'equal', splits: [], date, createdAt,
})
const menu = (id: string, date: string, mealType: Menu['mealType'], deletedAt: number | null = null): Menu => ({ id, date, mealType, dinerIds: ['a'], consumptions: [], deletedAt, createdAt: 1 })

describe('tablero', () => {
  test('Q01 los saldos van de quien más tiene a favor a quien más debe', () => {
    const rows = ['-300', '0', '12000000000000000001', '-5', '12000000000000000000'].map((balance) => ({ balance }))
    expect(byBalance(rows).map((r) => r.balance)).toEqual(['12000000000000000001', '12000000000000000000', '0', '-5', '-300'])
  })

  test('Q02 las últimas compras son compras y gastos, las 3 más nuevas, sin la papelera', () => {
    const out = latestSpending(
      [purchase('vieja', '2026-12-01', 1), purchase('super', '2026-12-29', 2), purchase('borrada', '2026-12-31', 3, 5)],
      [entry('nafta', 'expense', '2026-12-30', 4), entry('pase', 'transfer', '2026-12-31', 5), entry('vuelto', 'income', '2026-12-31', 6), entry('hielo', 'expense', '2026-12-29', 7)],
    )
    expect(out.map((f) => (f.kind === 'purchase' ? f.purchase.id : f.entry.id))).toEqual(['nafta', 'hielo', 'super'])
  })

  test('Q03 el próximo menú es el primero de hoy en adelante, sin la papelera', () => {
    const menus = [menu('ayer', '2026-12-29', 'cena'), menu('borrado', '2026-12-30', 'almuerzo', 2), menu('cena', '2026-12-30', 'cena'), menu('despues', '2026-12-31', 'almuerzo')]
    expect(nextMenu(menus, '2026-12-30')?.id).toBe('cena')
    expect(nextMenu(menus, '2027-01-01')).toBeNull()
  })

  test('Q04 un grupo sin nada vivo no tiene movimientos', () => {
    expect(hasMovements({ purchases: [purchase('x', '2026-12-01', 1, 9)], menus: [], generalExpenses: [] })).toBe(false)
    expect(hasMovements({ purchases: [], menus: [menu('m', '2026-12-30', 'cena')], generalExpenses: [] })).toBe(true)
  })

  test('Q05 la invitación lleva el mensaje de la spec y un solo enlace', () => {
    const message = inviteMessage('Finde & asado', 'https://ejemplo.test/g/abc')
    expect(message).toBe('Te sumo a «Finde & asado» en La Granja 🌞\nAcá cargamos las compras y vemos quién le paga a quién. Tocá el enlace y elegí tu nombre:\nhttps://ejemplo.test/g/abc')
    const url = new URL(whatsappUrl(message))
    expect(url.origin + url.pathname).toBe('https://wa.me/')
    expect([...url.searchParams]).toEqual([['text', message]])
  })

  test('Q06 la línea de Actividad del administrador se entiende, la tome él o se la pasen', () => {
    const line = { id: 'l', at: 1, ...adminActivity({ id: 'b', name: 'Beto' }) }
    expect([line.action, line.subject]).toEqual(['edit', 'participant'])
    expect(activitySentence({ ...line, actorId: 'b' }, () => 'Beto')).toBe('Beto tomó la administración del grupo')
    expect(activitySentence({ ...line, actorId: 'a' }, () => 'Ana')).toBe('Ana le pasó la administración del grupo a Beto')
  })

  test('Q07 la fecha corta es día/mes', () => {
    expect(shortDate('2026-12-30')).toBe('30/12')
  })
})
