// Cómo se llama cada cosa en las listas y en los avisos.
import type { GeneralExpense, Menu } from '../types/domain'

/** Cómo empieza el nombre de lo que está todo el día (budín, salame, pan), también en Actividad. */
export const ALL_DAY = 'Todo el día'
export const menuTitle = (m: Menu) => `${m.allDay ? ALL_DAY : m.mealType === 'cena' ? 'Cena' : 'Almuerzo'}${m.title ? ` · ${m.title}` : ''}`

export const entryTitle = (e: GeneralExpense, nameOf: (id: string) => string) =>
  e.type === 'transfer' ? `${nameOf(e.paidBy)} → ${nameOf(e.splits[0]?.participantId ?? '')}` : e.title
