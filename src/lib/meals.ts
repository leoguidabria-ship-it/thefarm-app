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

/**
 * El menú que toca ahora, o el primero que viene, y el que le sigue. Con él, los panificados de hoy o, si hoy no hay,
 * los de su día. Sin menús por venir, el primer panificado. Null si ya pasó todo.
 */
export function currentMenu(menus: Menu[], { today, meal }: MealSlot): { menu: Menu; then: Menu | null; baked: Menu[] } | null {
  const live = sortMenus(menus).filter((m) => m.date >= today)
  const baked = live.filter((m) => m.allDay)
  const coming = live.filter((m) => !m.allDay && (m.date > today || meal === 'almuerzo' || m.mealType === 'cena'))
  const menu = coming[0] ?? baked[0]
  if (!menu) return null
  const day = baked.some((m) => m.date === today) ? today : menu.date
  return { menu, then: coming[1] ?? null, baked: baked.filter((m) => m.date === day && m.id !== menu.id) }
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

/** `Hoy almorzamos`, `Esta noche cenamos`, `Mañana cenamos` o `El miércoles 30/12 cenamos`; un panificado, `Hoy, todo el día`. */
export function mealHeadline(m: Pick<Menu, 'date' | 'mealType' | 'allDay'>, today: string): string {
  const verb = m.mealType === 'cena' ? 'cenamos' : 'almorzamos'
  const away = daysBetween(today, m.date)
  if (m.allDay) return `${away === 0 ? 'Hoy' : away === 1 ? 'Mañana' : `El ${weekday(m.date)} ${shortDate(m.date)}`}, todo el día`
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
