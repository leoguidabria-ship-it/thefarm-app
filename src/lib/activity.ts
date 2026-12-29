// Actividad (spec 006): qué dice cada línea del registro y cómo se agrupan por día. Funciones puras.
// El registro lo escribe src/data/ en el mismo lote que el cambio; acá solo se arma lo que la línea guarda
// (título y monto tal como quedaron) y el texto que se lee.
import type { ActivityAction, ActivityEntry, ActivitySubject, GeneralEntryType, GeneralExpense, LeftoverResolution, Menu, MoneyString, Participant, Purchase } from '../types/domain'
import type { LedgerInput } from './ledger'
import { formatDate } from './dates'
import { formatMoney } from './money'
import { menuDetails } from './summary'
import { ALL_DAY, entryTitle, menuTitle } from './titles'

/** Lo que cambia de una línea a otra; `id`, `at` y `actorId` los pone quien escribe. */
export type ActivityFields = Pick<ActivityEntry, 'action' | 'subject' | 'subjectId' | 'label' | 'amount'>

const SUBJECT_OF_ENTRY: Record<GeneralEntryType, ActivitySubject> = { expense: 'expense', transfer: 'transfer', income: 'income' }

const nameIn = (input: LedgerInput) => (id: string) => input.participants.find((p) => p.id === id)?.name ?? 'Alguien'

export function purchaseActivity(action: ActivityAction, p: Purchase): ActivityFields {
  return { action, subject: 'purchase', subjectId: p.id, label: p.title, amount: p.totalAmount }
}

/** El costo del menú con lo que se guardó: se calcula con el menú nuevo en lugar del viejo. */
export function menuActivity(action: ActivityAction, input: LedgerInput, m: Menu): ActivityFields {
  const withIt = { ...input, menus: [...input.menus.filter((x) => x.id !== m.id), m] }
  return { action, subject: 'menu', subjectId: m.id, label: menuTitle(m), amount: m.consumptions.length === 0 ? null : menuDetails(withIt, m).total }
}

export function entryActivity(action: ActivityAction, input: LedgerInput, e: GeneralExpense): ActivityFields {
  return { action, subject: SUBJECT_OF_ENTRY[e.type], subjectId: e.id, label: entryTitle(e, nameIn(input)), amount: e.amount }
}

export function leftoverActivity(action: ActivityAction, input: LedgerInput, r: LeftoverResolution): ActivityFields {
  const item = input.purchases.find((p) => p.id === r.purchaseId)?.items.find((i) => i.id === r.purchaseItemId)
  return { action, subject: 'leftover', subjectId: r.id, label: item?.name ?? 'Ítem que ya no existe', amount: r.allocatedCost }
}

export function participantActivity(action: ActivityAction, p: Pick<Participant, 'id' | 'name'>): ActivityFields {
  return { action, subject: 'participant', subjectId: p.id, label: p.name, amount: null }
}

/** Quién quedó a cargo del grupo (spec 007). Va como `edit` de participante, que las reglas de antes ya aceptan. */
export function adminActivity(p: Pick<Participant, 'id' | 'name'>): ActivityFields {
  return participantActivity('edit', p)
}

export function groupActivity(id: string, name: string): ActivityFields {
  return { action: 'rename', subject: 'group', subjectId: id, label: name, amount: null }
}

// ---------------------------------------------------------------------------------------------
// El texto de cada línea
// ---------------------------------------------------------------------------------------------

const NOUN: Record<Exclude<ActivitySubject, 'participant' | 'group'>, string> = {
  purchase: 'la compra',
  menu: 'el menú',
  expense: 'el gasto',
  transfer: 'la transferencia',
  income: 'el ingreso',
  leftover: 'el sobrante de',
}

const VERB: Record<ActivityAction, string> = {
  create: 'cargó',
  edit: 'editó',
  delete: 'borró',
  restore: 'restauró',
  rename: 'renombró',
  deactivate: 'desactivó',
  reactivate: 'reactivó',
  mark_paid: 'marcó como pagada',
}

/** Qué pasó, sin el monto ni la hora: «Ana editó la compra «Súper Día»». Si no se sabe quién fue, «Alguien». */
export function activitySentence(e: ActivityEntry, nameOf: (id: string) => string | undefined): string {
  const who = (e.actorId && nameOf(e.actorId)) || 'Alguien'
  const what = `«${e.label}»`
  if (e.subject === 'group') return `${who} le cambió el nombre al grupo: ahora es ${what}`
  if (e.subject === 'participant') {
    if (e.action === 'edit') return e.actorId === e.subjectId ? `${e.label} tomó la administración del grupo` : `${who} le pasó la administración del grupo a ${e.label}`
    if (e.action === 'create') return e.actorId === e.subjectId ? `${e.label} se sumó al grupo` : `${who} sumó a ${e.label} al grupo`
    if (e.action === 'delete') return `${who} eliminó a ${e.label} del grupo`
    if (e.action === 'rename') return `${who} le cambió el nombre a alguien del grupo: ahora es ${what}`
    return `${who} ${VERB[e.action]} a ${e.label}`
  }
  if (e.subject === 'leftover') {
    if (e.action === 'create') return `${who} asignó el sobrante de ${what}`
    if (e.action === 'delete') return `${who} deshizo el sobrante de ${what}`
  }
  // Lo que está todo el día se anota como menú, que es lo que aceptan las reglas: lo distingue cómo empieza su nombre.
  const allDay = `${ALL_DAY} · `
  if (e.subject === 'menu' && e.label.startsWith(allDay)) return `${who} ${VERB[e.action]} «${e.label.slice(allDay.length)}», para todo el día`
  return `${who} ${VERB[e.action]} ${NOUN[e.subject]} ${what}`
}

const pad = (n: number) => String(n).padStart(2, '0')

/** `14:32`, en el reloj de este equipo. */
export function activityTime(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** «Ana editó la compra «Súper Día» · $ 12.500 · 14:32». */
export function activityLine(e: ActivityEntry, nameOf: (id: string) => string | undefined): string {
  return [activitySentence(e, nameOf), e.amount === null ? null : formatMoney(e.amount as MoneyString), activityTime(e.at)].filter((x) => x !== null).join(' · ')
}

const dayKey = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export interface ActivityDay {
  /** `YYYY-MM-DD`, en el reloj de este equipo. */
  day: string
  /** «Hoy», «Ayer» o `30/12/2026`. */
  title: string
  entries: ActivityEntry[]
}

/** Lo más nuevo arriba, agrupado por día. `now` es para las pruebas. */
export function groupActivityByDay(entries: ActivityEntry[], now = Date.now()): ActivityDay[] {
  const today = dayKey(now)
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const ayer = dayKey(yesterday.getTime())
  const sorted = [...entries].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
  const days: ActivityDay[] = []
  for (const e of sorted) {
    const day = dayKey(e.at)
    let last = days[days.length - 1]
    if (!last || last.day !== day) {
      last = { day, title: day === today ? 'Hoy' : day === ayer ? 'Ayer' : formatDate(day), entries: [] }
      days.push(last)
    }
    last.entries.push(e)
  }
  return days
}
