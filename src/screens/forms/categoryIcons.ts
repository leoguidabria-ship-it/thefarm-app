import { CupSoda, ShoppingBasket, Utensils, type LucideIcon } from 'lucide-react'
import type { PantryCategory } from '@/types/domain'

export const CATEGORY_ICONS: Record<PantryCategory, LucideIcon> = {
  comida: Utensils,
  bebida: CupSoda,
  supermercado: ShoppingBasket,
}
