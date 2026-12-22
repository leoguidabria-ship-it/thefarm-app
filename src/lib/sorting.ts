// Orden de las listas (D15) y qué va a la papelera.
import type { GeneralExpense, Menu, Purchase } from '../types/domain'

export type FeedEntry = { kind: 'purchase'; purchase: Purchase } | { kind: 'entry'; entry: GeneralExpense }

const dateOf = (f: FeedEntry) => (f.kind === 'purchase' ? f.purchase.date : f.entry.date)
const createdOf = (f: FeedEntry) => (f.kind === 'purchase' ? f.purchase.createdAt : f.entry.createdAt)

/** Por fecha descendente y, en la misma fecha, el último cargado primero. */
function byRecent(a: FeedEntry, b: FeedEntry): number {
  const da = dateOf(a)
  const db = dateOf(b)
  if (da !== db) return da < db ? 1 : -1
  return createdOf(b) - createdOf(a)
}

export function purchasesFeed(purchases: Purchase[], entries: GeneralExpense[]): FeedEntry[] {
  const all: FeedEntry[] = [
    ...purchases.filter((p) => !p.deletedAt).map((purchase): FeedEntry => ({ kind: 'purchase', purchase })),
    ...entries.filter((e) => !e.deletedAt).map((entry): FeedEntry => ({ kind: 'entry', entry })),
  ]
  return all.sort(byRecent)
}

/** Las últimas compras del tablero (spec 007, punto 10): compras y gastos, sin transferencias ni ingresos. */
export function latestSpending(purchases: Purchase[], entries: GeneralExpense[], count = 3): FeedEntry[] {
  return purchasesFeed(
    purchases,
    entries.filter((e) => e.type === 'expense'),
  ).slice(0, count)
}

/** El primer menú de hoy en adelante (spec 007, punto 11). `today` como `YYYY-MM-DD`. */
export function nextMenu(menus: Menu[], today: string): Menu | null {
  return sortMenus(menus).find((m) => m.date >= today) ?? null
}

/** Hay algo cargado y fuera de la papelera: si no, Balances invita a cargar la primera compra. */
export function hasMovements(data: { purchases: Purchase[]; menus: Menu[]; generalExpenses: GeneralExpense[] }): boolean {
  return [...data.purchases, ...data.menus, ...data.generalExpenses].some((x) => !x.deletedAt)
}

/** Lo borrado de compras, gastos, transferencias e ingresos, lo más reciente arriba. */
export function trashFeed(purchases: Purchase[], entries: GeneralExpense[]): FeedEntry[] {
  const all: FeedEntry[] = [
    ...purchases.filter((p) => p.deletedAt).map((purchase): FeedEntry => ({ kind: 'purchase', purchase })),
    ...entries.filter((e) => e.deletedAt).map((entry): FeedEntry => ({ kind: 'entry', entry })),
  ]
  return all.sort(byRecent)
}

/** Por fecha ascendente, almuerzo antes que cena y, si empatan, el primero cargado. */
export function sortMenus(menus: Menu[]): Menu[] {
  return menus
    .filter((m) => !m.deletedAt)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1
      if (a.mealType !== b.mealType) return a.mealType === 'almuerzo' ? -1 : 1
      return a.createdAt - b.createdAt
    })
}

export function trashedMenus(menus: Menu[]): Menu[] {
  return menus.filter((m) => m.deletedAt).sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))
}
