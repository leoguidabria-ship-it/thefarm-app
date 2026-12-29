// «Exportar movimientos» (spec 006, D3 y D8): un archivo para Excel o Google Sheets en español, con una fila por
// compra, menú, gasto, transferencia, ingreso y sobrante. Lo que está en la Papelera no va, ni lo que el motor ignora.
// Función pura.
import type { GeneralEntryType, MoneyString } from '../types/domain'
import type { LedgerInput } from './ledger'
import { formatDate } from './dates'
import { countedEntries, menuDetails, resolvedLeftovers } from './summary'
import { ALL_DAY, menuTitle } from './titles'

/**
 * Una columna de plata por clase de movimiento, para que se puedan sumar sin mezclar: la suma de «Pagado» es el
 * «Total del grupo» de Balances (C69). Un menú no es plata que salió sino lo consumido: va en «Consumido».
 */
export const CSV_COLUMNS = ['Fecha', 'Tipo', 'Descripción', 'Quién', 'Para quiénes', 'Pagado', 'Transferido', 'Recibido', 'Consumido'] as const

type MoneyColumn = 'Pagado' | 'Transferido' | 'Recibido' | 'Consumido'

interface Row {
  date: string
  order: number
  type: string
  description: string
  who: string
  forWhom: string
  column: MoneyColumn
  cents: bigint
}

const ENTRY: Record<GeneralEntryType, { type: string; column: MoneyColumn }> = {
  expense: { type: 'Gasto', column: 'Pagado' },
  transfer: { type: 'Transferencia', column: 'Transferido' },
  income: { type: 'Ingreso', column: 'Recibido' },
}

const pad = (n: number) => String(n).padStart(2, '0')
const localDay = (ms: number) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Pesos enteros, medio hacia arriba, como `formatMoney` pero sin `$` ni puntos de miles. */
function pesos(cents: bigint): bigint {
  const abs = cents < 0n ? -cents : cents
  const rounded = (abs + 50n) / 100n
  return cents < 0n ? -rounded : rounded
}

/**
 * Los montos de «Pagado» redondeados de modo que sumen el total redondeado: cada fila va al peso de abajo y los
 * pesos que faltan van a las filas con más centavos (resto mayor, empate en el orden de las filas). Con montos sin
 * centavos, cada fila es igual a lo que muestra la app.
 */
function roundPaid(cents: bigint[]): bigint[] {
  const total = pesos(cents.reduce((s, c) => s + c, 0n))
  const floors = cents.map((c) => c / 100n)
  let missing = total - floors.reduce((s, f) => s + f, 0n)
  const byRest = cents.map((c, i) => ({ i, rest: c % 100n })).sort((a, b) => (a.rest === b.rest ? a.i - b.i : a.rest > b.rest ? -1 : 1))
  for (const { i } of byRest) {
    if (missing <= 0n) break
    floors[i] += 1n
    missing -= 1n
  }
  return floors
}

/** Una celda que empieza con `=`, `+`, `-`, `@`, tabulación o retorno de carro va con un apóstrofo adelante (D8). */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** El archivo entero: UTF-8 con BOM, `;` entre columnas y `CRLF` entre filas. */
export function movementsCsv(input: LedgerInput): string {
  const name = (id: string) => input.participants.find((p) => p.id === id)?.name ?? 'Alguien'
  const names = (ids: string[]) => [...new Set(ids)].map(name).join(', ')
  const rows: Row[] = []

  for (const p of input.purchases) {
    if (p.deletedAt) continue
    const cents = p.items.reduce((s, it) => s + BigInt(it.totalPrice), 0n)
    rows.push({ date: p.date, order: p.createdAt, type: 'Compra', description: p.title, who: name(p.paidBy), forWhom: '', column: 'Pagado', cents })
  }
  // Como en Balances: un movimiento con un reparto inválido no cuenta (spec 001, `invalid_entry`).
  for (const e of countedEntries(input)) {
    const { type, column } = ENTRY[e.type]
    rows.push({ date: e.date, order: e.createdAt, type, description: e.title, who: name(e.paidBy), forWhom: names(e.splits.map((s) => s.participantId)), column, cents: BigInt(e.amount) })
  }
  for (const m of input.menus) {
    if (m.deletedAt) continue
    rows.push({ date: m.date, order: m.createdAt, type: m.allDay ? ALL_DAY : 'Menú', description: m.allDay ? (m.title ?? '') : menuTitle(m), who: '', forWhom: names(m.dinerIds), column: 'Consumido', cents: BigInt(menuDetails(input, m).total) })
  }
  for (const r of resolvedLeftovers(input)) {
    const res = r.resolution
    const buyer = input.purchases.find((p) => p.id === res.purchaseId)?.paidBy ?? ''
    const forWhom = res.mode === 'kept_by_buyer' ? name(buyer) : names(res.participantIds)
    rows.push({ date: localDay(res.createdAt), order: res.createdAt, type: 'Sobrante', description: r.name, who: '', forWhom, column: 'Consumido', cents: BigInt(r.cost as MoneyString) })
  }

  rows.sort((a, b) => (a.date === b.date ? a.order - b.order : a.date < b.date ? -1 : 1))
  const paidIndexes = rows.flatMap((r, i) => (r.column === 'Pagado' ? [i] : []))
  const paid = roundPaid(paidIndexes.map((i) => rows[i].cents))
  const amounts = rows.map((r) => pesos(r.cents))
  paidIndexes.forEach((rowIndex, k) => (amounts[rowIndex] = paid[k]))

  const lines = [CSV_COLUMNS.join(';')]
  rows.forEach((r, i) => {
    const money = (c: MoneyColumn) => (r.column === c ? amounts[i].toString() : '')
    const cells = [formatDate(r.date), r.type, r.description, r.who, r.forWhom, money('Pagado'), money('Transferido'), money('Recibido'), money('Consumido')]
    lines.push(cells.map(csvCell).join(';'))
  })
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

/** `la-granja-finde-en-la-chacra-2026-12-21.csv`: el nombre del grupo sin tildes ni signos, y el día de hoy. */
export function csvFileName(groupName: string, today: string): string {
  const slug = groupName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')
  return `la-granja-${slug || 'grupo'}-${today}.csv`
}
