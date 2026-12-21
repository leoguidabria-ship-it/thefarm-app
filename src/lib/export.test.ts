// «Exportar movimientos» (spec 006): H01–H06 miran cómo se arma el archivo (C68); H07–H08, que cuadra con la app
// (C69), con los escenarios de la spec 001 armados igual que en ledger.test.ts y con escenarios al azar.
import { describe, expect, it } from 'vitest'
import type { GeneralExpense, LeftoverResolution, Menu, Participant, Purchase, SplitAllocation } from '../types/domain'
import type { LedgerInput } from './ledger'
import { CSV_COLUMNS, csvCell, csvFileName, movementsCsv } from './export'
import { headerTotals } from './summary'

const eq = (...ids: string[]): SplitAllocation[] => ids.map((participantId) => ({ participantId, value: 1 }))
const people = (...ids: string[]): Participant[] => ids.map((id) => ({ id, name: id.toUpperCase(), defaultWeight: 1, active: true }))

function purchase(over: Partial<Purchase> & { id: string; paidBy: string }, qty: number, total: number): Purchase {
  return {
    title: 'Compra',
    date: '2026-12-29',
    createdAt: 1,
    totalAmount: String(total),
    items: [{ id: 'i1', name: 'Carne', category: 'comida', unit: 'kg', qtyPurchased: qty, unitPrice: String(Math.round((total * 1000) / qty)), totalPrice: String(total) }],
    ...over,
  }
}
function menu(id: string, createdAt: number, dinerIds: string[], qty: number, purchaseId = 'P1'): Menu {
  return { id, date: '2026-12-30', mealType: 'cena', dinerIds, createdAt, consumptions: [{ purchaseId, purchaseItemId: 'i1', qtyUsed: qty, allocatedCost: '0' }] }
}
const resolution = (id: string, mode: LeftoverResolution['mode'], participantIds: string[], qty: number): LeftoverResolution => ({
  id,
  purchaseId: 'P1',
  purchaseItemId: 'i1',
  qtyResolved: qty,
  allocatedCost: '0',
  mode,
  participantIds,
  createdAt: new Date(2026, 11, 31, 12).getTime(),
})
function entry(over: Partial<GeneralExpense> & { id: string; paidBy: string; amount: string; splits: SplitAllocation[] }): GeneralExpense {
  return { type: 'expense', category: 'generales', title: 'Gasto', splitMode: 'equal', date: '2026-12-31', createdAt: 10, ...over }
}

const empty: LedgerInput = { participants: people('a', 'b', 'c'), purchases: [], menus: [], leftoverResolutions: [], generalExpenses: [] }
// A14 de la spec 001: a compra 2 kg de carne; cena con a, b, c usa 1,5 kg; b y c se reparten el resto; b paga la nafta.
const a14: LedgerInput = {
  ...empty,
  purchases: [purchase({ id: 'P1', paidBy: 'a' }, 2000, 2000000)],
  menus: [menu('M1', 2, ['a', 'b', 'c'], 1500)],
  leftoverResolutions: [resolution('R1', 'split_participants', ['b', 'c'], 500)],
  generalExpenses: [entry({ id: 'E1', paidBy: 'b', amount: '900000', splits: eq('a', 'b', 'c') })],
}

/** El archivo como tabla: sin el BOM, una lista de celdas por fila. Solo sirve para celdas sin `;` adentro. */
const table = (csv: string) => csv.slice(1).split('\r\n').slice(0, -1).map((l) => l.split(';'))
const col = (name: (typeof CSV_COLUMNS)[number]) => CSV_COLUMNS.indexOf(name)
const paidSum = (csv: string) => table(csv).slice(1).filter((r) => r[col('Tipo')] === 'Compra' || r[col('Tipo')] === 'Gasto').reduce((s, r) => s + BigInt(r[col('Pagado')] || '0'), 0n)

describe('el archivo de movimientos', () => {
  it('H01 empieza con el BOM, separa con «;» y termina cada fila con CRLF', () => {
    const csv = movementsCsv(a14)
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv.endsWith('\r\n')).toBe(true)
    expect(csv.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
    const rows = table(csv)
    expect(rows[0]).toEqual([...CSV_COLUMNS])
    for (const r of rows) expect(r).toHaveLength(CSV_COLUMNS.length)
  })

  it('H02 una fila por compra, menú, gasto y sobrante, con fecha dd/mm/aaaa y montos en pesos enteros', () => {
    expect(table(movementsCsv(a14)).slice(1)).toEqual([
      ['29/12/2026', 'Compra', 'Compra', 'A', '', '20000', '', '', ''],
      ['30/12/2026', 'Menú', 'Cena', '', 'A, B, C', '', '', '', '15000'],
      ['31/12/2026', 'Gasto', 'Gasto', 'B', 'A, B, C', '9000', '', '', ''],
      ['31/12/2026', 'Sobrante', 'Carne', '', 'B, C', '', '', '', '5000'],
    ])
  })

  it('H03 transferencias e ingresos van en su propia columna; lo que está en la Papelera no va', () => {
    const input: LedgerInput = {
      ...a14,
      purchases: [...a14.purchases, purchase({ id: 'P2', paidBy: 'b', title: 'Borrada', deletedAt: 5 }, 1000, 100000)],
      menus: [...a14.menus, { ...menu('M2', 3, ['a'], 100), deletedAt: 5 }],
      leftoverResolutions: [...a14.leftoverResolutions, { ...resolution('R2', 'kept_by_buyer', [], 100), deletedAt: 5 }],
      generalExpenses: [
        ...a14.generalExpenses,
        entry({ id: 'T1', type: 'transfer', title: 'Transferencia', paidBy: 'c', amount: '1050000', splits: eq('a') }),
        entry({ id: 'I1', type: 'income', title: 'Devolución', paidBy: 'a', amount: '300050', splits: eq('a', 'b') }),
        entry({ id: 'E2', title: 'Borrado', paidBy: 'a', amount: '100', splits: eq('a'), deletedAt: 5 }),
      ],
    }
    const rows = table(movementsCsv(input)).slice(1)
    expect(rows.map((r) => r[col('Tipo')])).toEqual(['Compra', 'Menú', 'Gasto', 'Transferencia', 'Ingreso', 'Sobrante'])
    expect(rows[3]).toEqual(['31/12/2026', 'Transferencia', 'Transferencia', 'C', 'A', '', '10500', '', ''])
    expect(rows[4]).toEqual(['31/12/2026', 'Ingreso', 'Devolución', 'A', 'A, B', '', '', '3001', ''])
    expect(movementsCsv(input)).not.toMatch(/Borrad/)
  })

  it('H04 comillas: una celda con «;», comillas o salto de línea va entre comillas, con las comillas duplicadas', () => {
    expect(csvCell('Súper; Día')).toBe('"Súper; Día"')
    expect(csvCell('El "chino"')).toBe('"El ""chino"""')
    expect(csvCell('dos\nrenglones')).toBe('"dos\nrenglones"')
    expect(csvCell('Coto')).toBe('Coto')
    const csv = movementsCsv({ ...a14, purchases: [purchase({ id: 'P1', paidBy: 'a', title: 'Súper; "Día"' }, 2000, 2000000)] })
    expect(csv).toContain(';"Súper; ""Día""";')
  })

  it('H05 una celda que empieza con =, +, -, @, tabulación o retorno de carro lleva un apóstrofo adelante', () => {
    for (const bad of ['=SUMA(A1)', '+54 11', '-2', '@hoy', '\tx', '\rx']) expect(csvCell(bad).replace(/^"/, '')).toMatch(/^'/)
    const nasty: LedgerInput = {
      ...a14,
      participants: [{ id: 'a', name: '=HYPERLINK("x")', defaultWeight: 1, active: true }, ...people('b', 'c')],
      purchases: [purchase({ id: 'P1', paidBy: 'a', title: '@SUM(1)' }, 2000, 2000000)],
    }
    const csv = movementsCsv(nasty)
    expect(csv).toContain(";'@SUM(1);")
    expect(csv).toContain(`;"'=HYPERLINK(""x"")";`)
    for (const cell of csv.slice(1).split(/;|\r\n/)) expect(cell).not.toMatch(/^"?[=+\-@\t\r]/)
  })

  it('H06 el nombre del archivo: la-granja-<grupo>-<aaaa-mm-dd>.csv, sin tildes ni signos', () => {
    expect(csvFileName('Finde en la Chacra', '2026-12-21')).toBe('la-granja-finde-en-la-chacra-2026-12-21.csv')
    expect(csvFileName('Año Nuevo ¡2027!', '2026-12-31')).toBe('la-granja-ano-nuevo-2027-2026-12-31.csv')
    expect(csvFileName('***', '2026-12-31')).toBe('la-granja-grupo-2026-12-31.csv')
  })

  it('H07 la suma de lo pagado en compras y gastos es el «Total del grupo» (escenarios de la spec 001)', () => {
    const cents = [
      a14,
      { ...a14, purchases: [purchase({ id: 'P1', paidBy: 'a' }, 1500, 49950), purchase({ id: 'P2', paidBy: 'b' }, 1500, 49950)] },
      { ...empty, generalExpenses: [entry({ id: 'E1', paidBy: 'a', amount: '100', splits: eq('a') })] },
      empty,
    ]
    for (const input of cents) expect(paidSum(movementsCsv(input)) * 100n).toBe(roundedTotal(input))
  })

  it('H08 cuadra también en 300 escenarios al azar, con centavos en las compras', () => {
    let seed = 7
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed % n
    }
    const ids = ['a', 'b', 'c', 'd', 'e']
    const pick = () => ids.filter(() => rnd(2) === 0).concat('a')
    for (let n = 0; n < 300; n++) {
      const purchases = Array.from({ length: 1 + rnd(4) }, (_, k) => {
        const qty = 1000 + rnd(9000)
        const price = 100 + rnd(100000)
        return purchase({ id: `P${k}`, paidBy: ids[rnd(5)], deletedAt: rnd(5) === 0 ? 9 : null }, qty, Math.floor((qty * price) / 1000) + 1)
      })
      const input: LedgerInput = {
        participants: people(...ids),
        purchases,
        menus: [menu('M1', 2, pick(), rnd(1000), 'P0')],
        leftoverResolutions: [],
        generalExpenses: Array.from({ length: rnd(4) }, (_, k) =>
          entry({ id: `E${k}`, type: (['expense', 'transfer', 'income'] as const)[rnd(3)], paidBy: ids[rnd(5)], amount: String(rnd(1_000_000)), splits: eq(...pick()) }),
        ),
      }
      expect(paidSum(movementsCsv(input)) * 100n).toBe(roundedTotal(input))
    }
  })
})

/** El «Total del grupo» como lo muestra Balances: pesos enteros, medio hacia arriba. */
function roundedTotal(input: LedgerInput): bigint {
  const total = BigInt(headerTotals(input, 'a').groupTotal)
  return ((total + 50n) / 100n) * 100n
}
