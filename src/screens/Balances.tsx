import { AlertTriangle, ChevronDown, Crown, Undo2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useIsDesktop } from '@/components/useIsDesktop'
import { todayISO } from '@/lib/dates'
import { buildResolution, qtyForInput, transferFromDebt } from '@/lib/forms'
import type { MenuDraft } from '@/lib/forms'
import { computeBalances, simplifyDebts, whoPaysNow } from '@/lib/ledger'
import { formatMoney, formatQty, formatSigned } from '@/lib/money'
import { balanceBreakdown, headerTotals, resolvedLeftovers, unassignedItems, type BalanceBreakdown, type UnassignedItem } from '@/lib/summary'
import { cn } from '@/lib/utils'
import { useGroup } from './GroupContext'
import { AssignToMenuDrawer, SplitLeftoverDrawer } from './forms/LeftoverDrawers'
import { MenuForm } from './forms/MenuForm'
import { describeWarning } from './warnings'

const BREAKDOWN_ROWS: { key: keyof Omit<BalanceBreakdown, 'total'>; label: string }[] = [
  { key: 'purchasesPaid', label: 'Pagó en compras' },
  { key: 'expensesPaid', label: 'Pagó en gastos' },
  { key: 'transfersSent', label: 'Transferencias enviadas' },
  { key: 'menus', label: 'Consumo en menús' },
  { key: 'expenseShare', label: 'Su parte de gastos' },
  { key: 'transfersReceived', label: 'Transferencias recibidas' },
  { key: 'income', label: 'Ingresos' },
  { key: 'leftovers', label: 'Sobrantes asignados' },
  { key: 'unassigned', label: 'Sin asignar que absorbe como comprador' },
]

type View = { kind: 'assign'; item: UnassignedItem } | { kind: 'split'; item: UnassignedItem } | { kind: 'newMenu'; draft: MenuDraft } | null

export function Balances() {
  const { data, store, token, meId, nameOf } = useGroup()
  const desktop = useIsDesktop()
  const [view, setView] = useState<View>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const result = useMemo(() => computeBalances(data), [data])
  const totals = useMemo(() => headerTotals(data, meId), [data, meId])
  const payer = whoPaysNow(result.balances)
  const payerBalance = result.balances.find((b) => b.participantId === payer)?.balance
  const debts = useMemo(() => simplifyDebts(result.balances), [result])
  const leftovers = useMemo(() => unassignedItems(data), [data])
  const resolved = useMemo(() => resolvedLeftovers(data), [data])
  const hasUnassigned = leftovers.length > 0

  const keepByBuyer = async (item: UnassignedItem) => {
    const built = buildResolution(data, item, qtyForInput(item.qtyAvailable), 'kept_by_buyer', [])
    if (!built.ok) return setError(built.message)
    setError(null)
    await store.saveLeftoverResolution(token, built.value)
  }

  const resumen = (
    <section aria-label="Resumen" className="grid grid-cols-3 gap-2">
      <Stat label="Tu gasto" value={formatMoney(totals.yourSpend)} />
      <Stat label="Total del grupo" value={formatMoney(totals.groupTotal)} />
      <Stat label="Tu saldo neto" value={formatSigned(totals.netBalance)} tone={signOf(totals.netBalance)} />
    </section>
  )
  const quienPaga = (
    <section aria-label="Quién paga ahora" className="rounded-xl border-2 border-primary bg-secondary p-4 text-secondary-foreground lg:p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-secondary-foreground">
        <Crown className="size-4" /> Quién paga ahora
      </p>
      {payer ? (
        <>
          <p className="font-display text-2xl font-bold lg:text-3xl" data-testid="who-pays">
            {nameOf(payer)}
          </p>
          <p className="text-sm">
            Es quien más debe: <span className="font-num font-semibold">{formatSigned(payerBalance ?? '0')}</span>
          </p>
        </>
      ) : (
        <p className="text-lg font-semibold">Nadie debe plata: están a mano</p>
      )}
    </section>
  )
  const avisos =
    result.warnings.length > 0 ? (
      <section aria-label="Avisos" className="flex gap-2 rounded-lg bg-warn px-3 py-2 text-[13px] text-warn-foreground">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <div>
          <p className="font-medium">Hay datos inconsistentes</p>
          <ul className="list-disc pl-4">
            {result.warnings.map((w, i) => (
              <li key={i}>{describeWarning(w, data)}</li>
            ))}
          </ul>
        </div>
      </section>
    ) : null
  const sinAsignar = hasUnassigned ? (
    <section aria-label="Sin asignar" className="space-y-3 rounded-xl border border-warn-border bg-warn p-4">
      <div>
        <h3 className="text-lg font-bold text-warn-foreground">Sin asignar</h3>
        <p className="font-num text-2xl font-bold text-warn-foreground" data-testid="unassigned-total">
          {formatMoney(result.unassignedTotal)}
        </p>
        <p className="text-[13px] text-warn-foreground">Mientras no se asigne, lo absorbe quien lo compró.</p>
      </div>
      <ul className="space-y-3">
        {leftovers.map((item) => (
          <li key={`${item.purchaseId}-${item.purchaseItemId}`} aria-label={item.name} className="surface space-y-2 p-3">
            <p className="font-semibold">
              {item.name}{' '}
              <span className="font-normal text-muted-foreground">
                · {formatQty(item.qtyAvailable, item.unit)} · {formatMoney(item.cost)}
              </span>
            </p>
            <p className="text-[13px] text-muted-foreground">
              Lo compró {nameOf(item.buyerId)} ({item.purchaseTitle})
            </p>
            <div className="grid gap-2">
              <Button variant="outline" onClick={() => setView({ kind: 'assign', item })}>
                Asignar a un menú
              </Button>
              <Button variant="outline" onClick={() => setView({ kind: 'split', item })}>
                Repartir entre…
              </Button>
              <Button variant="outline" onClick={() => keepByBuyer(item)}>
                Se lo queda quien lo compró
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  ) : null
  const resueltos =
    resolved.length > 0 ? (
      <section aria-label="Sobrantes resueltos" className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Sobrantes resueltos</h3>
        <ul className="space-y-2">
          {resolved.map((r) => (
            <li key={r.resolution.id} aria-label={r.name} className="flex items-center justify-between gap-2 surface p-3">
              <div className="text-sm">
                <p className="font-semibold">
                  {r.name} · {formatQty(r.resolution.qtyResolved, r.unit)} · {formatMoney(r.cost)}
                </p>
                <p className="text-muted-foreground">
                  {r.resolution.mode === 'kept_by_buyer'
                    ? `Se lo quedó ${nameOf(data.purchases.find((p) => p.id === r.resolution.purchaseId)?.paidBy ?? '')}`
                    : `Repartido entre ${r.resolution.participantIds.map(nameOf).join(', ')}`}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => store.remove(token, 'resolution', r.resolution.id)}>
                <Undo2 /> Deshacer
              </Button>
            </li>
          ))}
        </ul>
      </section>
    ) : null
  const saldos = (
    <section aria-label="Saldos" className="space-y-2">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Saldos</h3>
      <ul className="space-y-2">
        {data.participants.map((p) => {
          const balance = result.balances.find((b) => b.participantId === p.id)?.balance ?? '0'
          const open = openId === p.id
          return (
            <li key={p.id} className="surface">
              <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : p.id)} className="flex min-h-14 w-full items-center justify-between gap-2 px-3 text-left">
                <span className="font-medium">
                  {p.name}
                  {p.id === meId ? ' (vos)' : ''}
                  {p.active ? '' : ' · inactivo'}
                </span>
                <span className="flex items-center gap-2">
                  <strong className={cn('font-num', toneClass(signOf(balance)))}>{formatSigned(balance)}</strong>
                  <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
                </span>
              </button>
              {open ? <Breakdown id={p.id} /> : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
  const deudas = (
    <section aria-label="Deudas" className="space-y-2">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Quién le paga a quién</h3>
      {debts.length === 0 ? (
        <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">No hay deudas pendientes.</p>
      ) : (
        <ul className="space-y-2">
          {debts.map((d) => (
            <li key={`${d.from}-${d.to}`} aria-label={`${nameOf(d.from)} le paga a ${nameOf(d.to)}`} className="space-y-2 surface p-3">
              <p>
                <strong>{nameOf(d.from)}</strong> le paga a <strong>{nameOf(d.to)}</strong> <strong className="ml-1 font-num">{formatMoney(d.amount)}</strong>
              </p>
              <Button variant="secondary" className="w-full" onClick={() => store.saveGeneralExpense(token, transferFromDebt(d, todayISO()))}>
                Marcar como pagado
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
  const paneles = (
    <>
      {view?.kind === 'assign' ? <AssignToMenuDrawer item={view.item} onClose={() => setView(null)} onNewMenu={(draft) => setView({ kind: 'newMenu', draft })} /> : null}
      {view?.kind === 'split' ? <SplitLeftoverDrawer item={view.item} onClose={() => setView(null)} /> : null}
      {view?.kind === 'newMenu' ? <MenuForm initial={view.draft} onClose={() => setView(null)} /> : null}
    </>
  )

  if (!desktop) {
    return (
      <div className="space-y-6">
        <h2 className="sr-only">Balances</h2>
        {resumen}
        {quienPaga}
        {avisos}
        {sinAsignar}
        {resueltos}
        {saldos}
        {deudas}
        {paneles}
      </div>
    )
  }

  // Computadora: «Quién paga ahora» y las deudas a la izquierda, sin desplazar; lo demás a la derecha.
  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-bold">Balances</h2>
      {resumen}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-8">
        <div className="space-y-6">
          {quienPaga}
          {deudas}
        </div>
        <div className="space-y-6">
          {avisos}
          {sinAsignar}
          {saldos}
          {resueltos}
        </div>
      </div>
      {paneles}
    </div>
  )
}

function Breakdown({ id }: { id: string }) {
  const { data } = useGroup()
  const b = balanceBreakdown(data, id)
  const rows = BREAKDOWN_ROWS.filter((r) => b[r.key] !== '0')
  return (
    <dl className="space-y-1 border-t px-3 py-2 text-sm" aria-label="Desglose del saldo">
      {rows.length === 0 ? <p className="text-muted-foreground">Todavía no hay movimientos.</p> : null}
      {rows.map((r) => (
        <div key={r.key} className="flex justify-between gap-2">
          <dt>{r.label}</dt>
          <dd className="font-num font-medium">{formatSigned(b[r.key])}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-2 border-t pt-1 font-semibold">
        <dt>Total</dt>
        <dd className="font-num">{formatSigned(b.total)}</dd>
      </div>
    </dl>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'pos' | 'neg' | 'zero' }) {
  return (
    <div className="surface p-2.5 lg:p-4">
      <p className="text-[11px] font-medium leading-tight text-muted-foreground lg:text-sm">{label}</p>
      <p className={cn('mt-1 font-num text-[15px] font-bold leading-tight lg:text-2xl', tone && toneClass(tone))}>{value}</p>
    </div>
  )
}

function signOf(cents: string): 'pos' | 'neg' | 'zero' {
  return formatSigned(cents).startsWith('+') ? 'pos' : formatSigned(cents).startsWith('-') ? 'neg' : 'zero'
}

function toneClass(tone: 'pos' | 'neg' | 'zero'): string {
  return tone === 'pos' ? 'text-positive' : tone === 'neg' ? 'text-destructive' : ''
}
