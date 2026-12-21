// Cómo se llama cada cosa en las listas y en los avisos.
import type { GeneralExpense, Menu } from '../types/domain'

export const menuTitle = (m: Menu) => `${m.mealType === 'cena' ? 'Cena' : 'Almuerzo'}${m.title ? ` · ${m.title}` : ''}`

export const entryTitle = (e: GeneralExpense, nameOf: (id: string) => string) =>
  e.type === 'transfer' ? `${nameOf(e.paidBy)} → ${nameOf(e.splits[0]?.participantId ?? '')}` : e.title
