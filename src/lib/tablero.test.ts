// Lo que calcula el tablero y la invitación (spec 007).
import { describe, expect, test } from 'vitest'
import type { GeneralExpense, Menu, Purchase } from '../types/domain'
import { adminActivity, activitySentence } from './activity'
import { shortDate } from './dates'
import { inviteMessage, whatsappUrl } from './invite'
import { allDayLine, currentMenu, dayRange, eaters, longDay, mealHeadline, mealSlot, mealWhen } from './meals'
import { fitInside, stockPhoto } from './menuPhoto'
import { movementsCsv } from './export'
import { blankAllDay, buildMenu, menuToDraft, withEveryone } from './forms'
import { hasMovements, latestSpending, sortMenus } from './sorting'
import { byBalance, daySummary, headerTotals, ownFirst } from './summary'
import { removalOf } from './people'
import { menuTitle } from './titles'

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
      'Budín de vainilla con chips de chocolate': 'budin',
      'BUDINES caseros': 'budin',
      'Muffins de calabaza y chocolate': 'muffins',
      'Muffin y budín': 'muffins',
    }
    for (const [title, photo] of Object.entries(cases)) expect(stockPhoto(title), title).toBe(photo)
    for (const title of ['Pollo al horno', 'Bife de chorizo', 'Pan casero', '', undefined]) expect(stockPhoto(title), String(title)).toBeNull()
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

  test('Q12 lo que está todo el día se anuncia todos sus días sin ocupar el lugar de una comida, y va solo si no queda ninguna', () => {
    const lasts = (id: string, date: string, until?: string): Menu => ({ ...menu(id, date, 'almuerzo'), allDay: true, until })
    const at = (menus: Menu[], today: string, hour: number) => {
      const c = currentMenu(menus, mealSlot(today, hour))
      return c && [c.menu.id, c.then?.id ?? null, c.allDay.map((m) => m.id)]
    }
    const all = [lasts('budin', '2026-12-30', '2027-01-03'), menu('cena30', '2026-12-30', 'cena'), lasts('salame', '2026-12-31', '2027-01-01'), menu('almuerzo31', '2026-12-31', 'almuerzo')]
    expect(sortMenus(all).map((m) => m.id)).toEqual(['cena30', 'almuerzo31', 'budin', 'salame'])
    // Antes de que empiece, lo que va a estar el día del primer menú.
    expect(at(all, '2026-12-28', 12)).toEqual(['cena30', 'almuerzo31', ['budin']])
    expect(at(all, '2026-12-31', 12)).toEqual(['almuerzo31', null, ['budin', 'salame']])
    expect(at([...all, menu('cena03', '2027-01-03', 'cena')], '2027-01-02', 12)).toEqual(['cena03', null, ['budin']])
    // Terminados los menús sigue estando, hasta su último día inclusive.
    expect(at(all, '2027-01-01', 18)).toEqual(['budin', null, ['salame']])
    expect(at(all, '2027-01-03', 23)).toEqual(['budin', null, []])
    expect(at(all, '2027-01-04', 0)).toBeNull()
    expect(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map((d) => mealHeadline(lasts('b', d), '2026-12-31'))).toEqual(['Hoy, todo el día', 'Hoy, todo el día', 'Mañana, todo el día', 'El sábado 02/01, todo el día'])
    expect([lasts('b', '2026-12-30', '2027-01-03'), lasts('b', '2026-12-30', '2026-12-30'), lasts('b', '2026-12-30')].map(dayRange)).toEqual(['Del 30/12 al 03/01', '30/12', '30/12'])
  })

  test('Q14 eliminar a alguien lo saca de los menús, y con plata suya o solo en un menú no se puede', () => {
    const participants = ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase(), defaultWeight: 1, active: id !== 'c' }))
    const con = (id: string, dinerIds: string[], deletedAt: number | null = null) => ({ ...menu(id, '2026-12-31', 'cena', deletedAt), title: id, dinerIds })
    const base = { participants, purchases: [purchase('p', '2026-12-30', 1)], menus: [con('m1', ['a', 'c']), con('m2', ['a', 'b']), con('viejo', ['c'], 5)], generalExpenses: [], leftoverResolutions: [] }
    expect(removalOf(base, 'c')).toEqual({ menuIds: ['m1', 'viejo'], resolutionIds: [], titles: ['Cena · m1'], blocked: null })
    expect(removalOf(base, 'a').blocked).toContain('las cuentas no cerrarían')
    const gasto = { ...entry('g', 'expense', '2026-12-30', 1), splits: [{ participantId: 'c', value: 1 }] }
    expect(removalOf({ ...base, generalExpenses: [gasto] }, 'c').blocked).toContain('las cuentas no cerrarían')
    expect(removalOf({ ...base, menus: [con('sola', ['c'])] }, 'c').blocked).toContain('única persona en «Cena · sola»')
    // Un borrador de antes no la trae de vuelta.
    const draft = { ...menuToDraft(con('m1', ['a', 'c'])), dinerIds: ['a', 'c'] }
    const built = buildMenu({ ...base, participants: participants.slice(0, 2) }, draft)
    expect(built.ok && built.value.dinerIds).toEqual(['a'])
    expect(activitySentence({ id: 'x', at: 1, actorId: 'a', action: 'delete', subject: 'participant', subjectId: 'c', label: 'C', amount: null }, () => 'A')).toBe('A eliminó a C del grupo')
  })

  test('Q13 lo de todo el día arranca con los días del finde, es para todos y se nombra como tal en Actividad y en el archivo', () => {
    const days = (today: string) => [blankAllDay(today, []).date, blankAllDay(today, []).until]
    expect(['2026-12-28', '2026-12-31', '2027-01-03', '2027-01-04'].map(days)).toEqual([['2026-12-30', '2027-01-03'], ['2026-12-31', '2027-01-03'], ['2027-01-03', '2027-01-03'], ['2027-01-04', '2027-01-04']])
    const people = ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase(), defaultWeight: 1, active: id !== 'c' }))
    const input = { participants: people, purchases: [], menus: [], generalExpenses: [], leftoverResolutions: [] }
    const draft = withEveryone(blankAllDay('2026-12-31', ['a', 'b']), ['a', 'b'])
    expect(buildMenu(input, draft)).toEqual({ ok: false, message: 'Poné qué es' })
    expect(buildMenu(input, { ...draft, title: 'Budín', until: '2026-12-30' })).toEqual({ ok: false, message: '«Hasta» no puede ser antes que «Desde»' })
    expect(buildMenu(input, { ...draft, title: 'Budín', until: '' })).toEqual({ ok: false, message: 'Elegí hasta qué día está' })
    const built = buildMenu(input, { ...draft, title: ' Budín ' })
    if (!built.ok) throw new Error(built.message)
    expect(built.value).toMatchObject({ allDay: true, date: '2026-12-31', until: '2027-01-03', title: 'Budín', dinerIds: ['a', 'b'] })
    expect('yields' in built.value).toBe(false)
    const counted = buildMenu(input, { ...draft, title: 'Muffins', yields: ' 24 muffins ' })
    if (!counted.ok) throw new Error(counted.message)
    expect(allDayLine(counted.value)).toBe('24 muffins · Del 31/12 al 03/01')
    expect(menuToDraft(counted.value).yields).toBe('24 muffins')
    // Al editarlo entra quien se sumó después y sigue quien se fue; a un menú no le cambia los comensales.
    expect(withEveryone(menuToDraft({ ...built.value, dinerIds: ['a', 'c'] }), ['a', 'b']).dinerIds).toEqual(['a', 'b', 'c'])
    expect(withEveryone(menuToDraft(menu('m', '2026-12-31', 'cena')), ['a', 'b']).dinerIds).toEqual(['a'])
    const line = { id: 'l', at: 1, actorId: 'a', action: 'create' as const, subject: 'menu' as const, subjectId: 'x', label: menuTitle(built.value), amount: null }
    expect(activitySentence(line, () => 'Ana')).toBe('Ana cargó «Budín», para todo el día')
    expect(movementsCsv({ ...input, menus: [built.value] })).toContain('Todo el día;Budín;')
  })
  test('Q15 lo que le toca a cada uno por día suma lo mismo que «Tu gasto», con centavos, lo de todo el día, gastos, sobrantes y la papelera', () => {
    const item = (id: string, totalPrice: string) => ({ id, name: id, category: 'comida' as const, unit: 'u' as const, qtyPurchased: 1000, unitPrice: totalPrice, totalPrice })
    const use = (purchaseItemId: string, qtyUsed = 1000) => ({ purchaseId: 'p', purchaseItemId, qtyUsed, allocatedCost: '0' })
    const people = ['a', 'b', 'c'].map((id) => ({ id, name: id, defaultWeight: 1, active: true }))
    const menus: Menu[] = [
      { ...menu('almuerzo', '2026-12-31', 'almuerzo'), dinerIds: ['a', 'b', 'c'], consumptions: [use('fideos')] },
      { ...menu('cena', '2026-12-31', 'cena'), dinerIds: ['a', 'b'], consumptions: [use('lechon')] },
      { ...menu('sin', '2027-01-01', 'cena'), dinerIds: ['c'] },
      { ...menu('budin', '2026-12-30', 'almuerzo'), allDay: true, until: '2027-01-03', dinerIds: ['a', 'b', 'c'], consumptions: [use('harina')] },
      { ...menu('borrado', '2026-12-30', 'cena', 5), dinerIds: ['c'], consumptions: [use('hielo')] },
    ]
    const input = {
      participants: people,
      purchases: [{ ...purchase('p', '2026-12-30', 1), items: [item('fideos', '1000'), item('lechon', '7001'), item('harina', '500'), item('hielo', '900')], totalAmount: '9401' }],
      menus,
      generalExpenses: [{ ...entry('leña', 'expense', '2026-12-30', 2), amount: '3000', splits: ['a', 'b', 'c'].map((participantId) => ({ participantId, value: 1 })) }],
      leftoverResolutions: [{ id: 'r', purchaseId: 'p', purchaseItemId: 'hielo', qtyResolved: 500, allocatedCost: '450', mode: 'split_participants' as const, participantIds: ['c'], createdAt: 3 }],
    }
    const s = daySummary(input, sortMenus(menus), ['a', 'b', 'c'])
    expect(s.days).toEqual(['2026-12-31', '2027-01-01'])
    for (const p of s.people) expect(p.total).toBe(headerTotals(input, p.participantId).yourSpend)
    const [a, , c] = s.people
    expect(a.byDay.get('2026-12-31')?.meals.map((m) => m.menu.id)).toEqual(['almuerzo', 'cena'])
    expect(a.byDay.has('2027-01-01')).toBe(false)
    expect(c.byDay.get('2027-01-01')).toMatchObject({ amount: '0', meals: [{ waiting: true }] })
    expect(c.other).toBe('1450')
    // Entre todos, lo que costó cada día, sin perder ni un centavo.
    expect([s.dayTotals.get('2026-12-31'), s.dayTotals.get('2027-01-01'), s.allDayTotal, s.otherTotal, s.total]).toEqual(['8001', '0', '500', '3450', '11951'])
  })
})
