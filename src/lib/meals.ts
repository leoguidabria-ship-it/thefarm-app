// Qué se come, y cómo se nombra el día. Puro: el reloj entra como dato.
import type { MealType, Menu } from '../types/domain'
import { isValidDate, shortDate } from './dates'
import { sortMenus } from './sorting'

/** Desde esta hora se muestra la cena. Antes, también de madrugada, el almuerzo de ese día. */
export const DINNER_HOUR = 15

/** El día y la comida que tocan. */
export interface MealSlot {
  today: string
  meal: MealType
}

export function mealSlot(today: string, hour: number): MealSlot {
  return { today, meal: hour < DINNER_HOUR ? 'almuerzo' : 'cena' }
}

/** `24 muffins · Del 30/12 al 03/01`; los días solos si no se anotó cuánto salió. */
export const allDayLine = (m: Menu) => [m.yields, dayRange(m)].filter(Boolean).join(' · ')
/** El último día en que está: el suyo, salvo lo que dura varios días. */
export const lastDay = (m: Menu) => (m.allDay && m.until ? m.until : m.date)

/**
 * El menú que toca ahora, o el primero que viene, y el que le sigue. Con él, lo que hoy está todo el día o, si hoy no hay
 * nada, lo que va a estar en su día. Sin menús por venir, lo primero de todo el día. Null si ya pasó todo.
 */
export function currentMenu(menus: Menu[], { today, meal }: MealSlot): { menu: Menu; then: Menu | null; allDay: Menu[] } | null {
  const live = sortMenus(menus).filter((m) => lastDay(m) >= today)
  const allDay = live.filter((m) => m.allDay)
  const coming = live.filter((m) => !m.allDay && (m.date > today || meal === 'almuerzo' || m.mealType === 'cena'))
  const menu = coming[0] ?? allDay[0]
  if (!menu) return null
  const on = (day: string) => allDay.filter((m) => m.date <= day && lastDay(m) >= day)
  const now = on(today)
  return { menu, then: coming[1] ?? null, allDay: (now.length > 0 ? now : on(menu.date)).filter((m) => m.id !== menu.id) }
}

const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MS_PER_DAY = 86_400_000
const utc = (date: string) => Date.parse(`${date}T00:00:00Z`)
const daysBetween = (from: string, to: string) => (utc(to) - utc(from)) / MS_PER_DAY
const weekday = (date: string) => DAYS[new Date(utc(date)).getUTCDay()]

/** `Hoy, viernes 25/12`, `Mañana, sábado 26/12`, `Ayer, jueves 24/12` o `Domingo 27/12`. */
export function longDay(date: string, today: string): string {
  if (!isValidDate(date)) return date
  const day = `${weekday(date)} ${shortDate(date)}`
  const near = { 0: 'Hoy', 1: 'Mañana', [-1]: 'Ayer' }[daysBetween(today, date)]
  return near ? `${near}, ${day}` : day[0].toUpperCase() + day.slice(1)
}

/** Los días que está: `30/12` o `Del 30/12 al 03/01`. */
export function dayRange(m: Menu): string {
  return lastDay(m) === m.date ? shortDate(m.date) : `Del ${shortDate(m.date)} al ${shortDate(lastDay(m))}`
}

/** `Hoy almorzamos`, `Esta noche cenamos`, `Mañana cenamos` o `El miércoles 30/12 cenamos`; lo que está todo el día, `Hoy, todo el día`. */
export function mealHeadline(m: Pick<Menu, 'date' | 'mealType' | 'allDay'>, today: string): string {
  const verb = m.mealType === 'cena' ? 'cenamos' : 'almorzamos'
  const away = daysBetween(today, m.date)
  // Si ya empezó, hoy también está.
  if (m.allDay) return `${away <= 0 ? 'Hoy' : away === 1 ? 'Mañana' : `El ${weekday(m.date)} ${shortDate(m.date)}`}, todo el día`
  if (away === 0) return m.mealType === 'cena' ? `Esta noche ${verb}` : `Hoy ${verb}`
  return away === 1 ? `Mañana ${verb}` : `El ${weekday(m.date)} ${shortDate(m.date)} ${verb}`
}

/** Cuándo es el que sigue: `A la noche`, `Mañana al mediodía` o `Miércoles 30/12 a la noche`. */
export function mealWhen(m: Pick<Menu, 'date' | 'mealType'>, today: string): string {
  const moment = m.mealType === 'cena' ? 'a la noche' : 'al mediodía'
  const away = daysBetween(today, m.date)
  if (away === 0) return moment[0].toUpperCase() + moment.slice(1)
  return `${away === 1 ? 'Mañana' : longDay(m.date, today)} ${moment}`
}

/** `come 1`, `comen 4` o, si están todos los activos, `comen los 7`. */
export function eaters(dinerIds: string[], activeIds: string[]): string {
  const diners = new Set(dinerIds)
  if (diners.size === 1) return 'come 1'
  const all = activeIds.length === diners.size && activeIds.every((id) => diners.has(id))
  return `comen ${all ? 'los ' : ''}${diners.size}`
}
