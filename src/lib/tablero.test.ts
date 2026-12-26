// Lo que calcula el tablero y la invitación (spec 007).
import { describe, expect, test } from 'vitest'
import type { GeneralExpense, Menu, Purchase } from '../types/domain'
import { adminActivity, activitySentence } from './activity'
import { shortDate } from './dates'
import { inviteMessage, whatsappUrl } from './invite'
import { currentMenu, eaters, longDay, mealHeadline, mealSlot, mealWhen } from './meals'
import { fitInside, stockPhoto } from './menuPhoto'
import { hasMovements, latestSpending } from './sorting'
import { byBalance, ownFirst } from './summary'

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

  test('Q03 hasta las 15 toca el almuerzo y después la cena; si no hay, el primero que viene, sin la papelera', () => {
    const menus = [
      menu('cena29', '2026-12-29', 'cena'),
      menu('borrado', '2026-12-30', 'almuerzo', 2),
      menu('cena30', '2026-12-30', 'cena'),
      menu('almuerzo31', '2026-12-31', 'almuerzo'),
      menu('cena31', '2026-12-31', 'cena'),
    ]
    const at = (today: string, hour: number) => {
      const c = currentMenu(menus, mealSlot(today, hour))
      return c && [c.menu.id, c.then?.id ?? null]
    }
    expect(at('2026-12-20', 12)).toEqual(['cena29', 'cena30'])
    for (const hour of [0, 9, 14]) expect(at('2026-12-31', hour), `${hour} h`).toEqual(['almuerzo31', 'cena31'])
    for (const hour of [15, 20, 23]) expect(at('2026-12-31', hour), `${hour} h`).toEqual(['cena31', null])
    expect(at('2026-12-30', 12)).toEqual(['cena30', 'almuerzo31'])
    expect(at('2027-01-01', 0)).toBeNull()
  })

  test('Q08 el día y la comida se nombran como se dicen', () => {
    const today = '2026-12-31'
    const on = (date: string, mealType: Menu['mealType']) => ({ date, mealType })
    expect([on('2026-12-31', 'almuerzo'), on('2026-12-31', 'cena'), on('2027-01-01', 'almuerzo'), on('2027-01-02', 'cena')].map((m) => mealHeadline(m, today))).toEqual(['Hoy almorzamos', 'Esta noche cenamos', 'Mañana almorzamos', 'El sábado 02/01 cenamos'])
    expect([on('2026-12-31', 'cena'), on('2027-01-01', 'almuerzo'), on('2027-01-02', 'cena')].map((m) => mealWhen(m, today))).toEqual(['A la noche', 'Mañana al mediodía', 'Sábado 02/01 a la noche'])
    expect(['2026-12-31', '2027-01-01', '2026-12-30', '2027-01-03'].map((d) => longDay(d, today))).toEqual(['Hoy, jueves 31/12', 'Mañana, viernes 01/01', 'Ayer, miércoles 30/12', 'Domingo 03/01'])
    expect([eaters(['a'], ['a']), eaters(['a', 'b'], ['a', 'b', 'c']), eaters(['b', 'a', 'a'], ['a', 'b'])]).toEqual(['come 1', 'comen 2', 'comen los 2'])
  })

  test('Q09 la foto de un menú sale de la primera comida que nombra el título', () => {
    const cases = {
      'Bife de chorizo en costra de panko': 'milanesa',
      'Frankfurter artesanal a las brasas': 'salchichas',
      'Costillar en cocción lenta al fuego': 'costillar',
      'Selección de pizzas a la parrilla': 'pizza',
      'Cortes nobles de ternera, embutido y papas': 'asado',
      'Vacío y ensalada': 'asado',
      'Empanadas criollas de asado a cuchillo': 'empanadas',
      'Salame de chacra, quesos y empanadas': 'picada',
      'ÑOQUIS caseros': 'pastas',
      'Sorrentinos de carne braseada': 'pastas',
    }
    for (const [title, photo] of Object.entries(cases)) expect(stockPhoto(title), title).toBe(photo)
    for (const title of ['Pollo al horno', 'Bife de chorizo', '', undefined]) expect(stockPhoto(title), String(title)).toBeNull()
  })

  test('Q10 la foto propia se achica entera, sin deformarla ni agrandarla', () => {
    expect(fitInside(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 })
    expect(fitInside(1500, 4500, 1000)).toEqual({ width: 333, height: 1000 })
    expect(fitInside(640, 480, 1000)).toEqual({ width: 640, height: 480 })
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

  test('Q11 las deudas propias van primero, pague o cobre, sin cambiar el orden del resto', () => {
    const d = (from: string, to: string) => ({ from, to, amount: '100' })
    const debts = [d('b', 'a'), d('c', 'a'), d('d', 'a'), d('d', 'e')]
    expect(ownFirst(debts, 'd')).toEqual([d('d', 'a'), d('d', 'e'), d('b', 'a'), d('c', 'a')])
    expect(ownFirst(debts, 'e')).toEqual([d('d', 'e'), d('b', 'a'), d('c', 'a'), d('d', 'a')])
    expect(ownFirst(debts, 'a')).toEqual(debts)
    expect(ownFirst(debts, 'z')).toEqual(debts)
  })
})
