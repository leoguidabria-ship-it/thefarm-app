import type { GroupSnapshot } from '@/data/GroupStore'
import type { LedgerWarning } from '@/lib/ledger'

/** Qué le decimos a la persona de cada aviso del motor. */
export function describeWarning(w: LedgerWarning, data: GroupSnapshot): string {
  const item = data.purchases.find((p) => p.id === w.purchaseId)?.items.find((i) => i.id === w.purchaseItemId)
  const purchase = data.purchases.find((p) => p.id === w.purchaseId)
  switch (w.code) {
    case 'item_oversubscribed':
      return `Se usó más de lo comprado${item ? `: ${item.name}` : ''}`
    case 'item_missing':
      return 'Un menú o un sobrante usa un ítem que ya no existe'
    case 'invalid_quantity':
      return `Hay una cantidad inválida${item ? ` en ${item.name}` : ''}`
    case 'resolution_without_participants':
      return 'Un sobrante repartido no tiene personas'
    case 'invalid_entry':
      return `Se ignoró un movimiento con datos inválidos${w.entryId ? `: ${data.generalExpenses.find((e) => e.id === w.entryId)?.title ?? ''}` : ''}`
    case 'purchase_total_mismatch':
      return `El total de la compra «${purchase?.title ?? ''}» no coincide con sus ítems`
    case 'unknown_participant':
      return 'Hay un movimiento de alguien que no está en el grupo'
  }
}
