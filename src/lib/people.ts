// Sacar del grupo a alguien que ya no viene.
import type { LedgerInput } from './ledger'
import { menuTitle } from './titles'

export interface Removal {
  /** Los menús y sobrantes de los que sale, los de la papelera incluidos: si vuelven, vuelven sin esa persona. */
  menuIds: string[]
  resolutionIds: string[]
  /** Lo que se ve de eso, para avisarlo antes: su parte pasa a los demás. */
  titles: string[]
  /** Por qué no se puede, o null. */
  blocked: string | null
}

/**
 * Sacar a alguien de un menú reparte su parte entre los que quedan. La plata que puso, debe o cobró no se puede repartir
 * así: con compras, gastos o pagos suyos las cuentas no cerrarían, y se queda como desactivado.
 */
export function removalOf(input: LedgerInput, id: string): Removal {
  const menus = input.menus.filter((m) => m.dinerIds.includes(id))
  const resolutions = input.leftoverResolutions.filter((r) => r.participantIds.includes(id))
  const shown = menus.filter((m) => !m.deletedAt)
  const name = input.participants.find((p) => p.id === id)?.name ?? ''
  const alone = shown.find((m) => m.dinerIds.every((d) => d === id))
  const money = input.purchases.some((p) => p.paidBy === id) || input.generalExpenses.some((e) => e.paidBy === id || e.splits.some((s) => s.participantId === id))
  const onlyLeftover = resolutions.some((r) => !r.deletedAt && r.participantIds.every((x) => x === id))
  return {
    menuIds: menus.map((m) => m.id),
    resolutionIds: resolutions.map((r) => r.id),
    titles: [...shown.map(menuTitle), ...resolutions.filter((r) => !r.deletedAt).map(() => 'Un sobrante repartido')],
    blocked: money
      ? `${name} tiene compras, gastos o pagos cargados (puede haber alguno en la papelera). Sin esa persona las cuentas no cerrarían, así que queda desactivada.`
      : alone
        ? `${name} es la única persona en «${menuTitle(alone)}». Sumá a alguien más a ese menú, o borralo, y volvé a probar.`
        : onlyLeftover
          ? `${name} es la única persona en un sobrante repartido. Deshacelo y volvé a probar.`
          : null,
  }
}
