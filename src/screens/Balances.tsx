import { AlertTriangle, Crown, Plus, Undo2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useIsDesktop } from '@/components/useIsDesktop'
import { shortDate, todayISO } from '@/lib/dates'
import { buildResolution, qtyForInput, transferFromDebt } from '@/lib/forms'
import type { MenuDraft } from '@/lib/forms'
import { computeBalances, simplifyDebts, whoPaysNow } from '@/lib/ledger'
import { formatMoney, formatQty, formatSigned } from '@/lib/money'
import { hasMovements, latestSpending, nextMenu } from '@/lib/sorting'
import { balanceBreakdown, byBalance, headerTotals, resolvedLeftovers, unassignedItems, type BalanceBreakdown, type UnassignedItem } from '@/lib/summary'
import { menuTitle } from '@/lib/titles'
import { cn } from '@/lib/utils'
import { useGroup } from './GroupContext'
import { AssignToMenuDrawer, SplitLeftoverDrawer } from './forms/LeftoverDrawers'
import { MenuForm } from './forms/MenuForm'
import { useLoadFlow } from './useLoadFlow'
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

/** Cuántas deudas se ven en el celular antes de «Ver las N» (spec 007, punto 9). */
const DEBTS_SHOWN = 3

type View = { kind: 'assign'; item: UnassignedItem } | { kind: 'split'; item: UnassignedItem } | { kind: 'newMenu'; draft: MenuDraft } | null

export function Balances() {
  const { data, store, token, meId, nameOf, headerSlot } = useGroup()
  const desktop = useIsDesktop()
  const load = useLoadFlow()
  const [allDebts, setAllDebts] = useState(false)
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
  const latest = latestSpending(data.purchases, data.generalExpenses)
  const next = nextMenu(data.menus, todayISO())
  const empty = !hasMovements(data)
  const saldoRows = byBalance(data.participants.map((p) => ({ p, balance: result.balances.find((b) => b.participantId === p.id)?.balance ?? '0' })))

  const keepByBuyer = async (item: UnassignedItem) => {
    const built = buildResolution(data, item, qtyForInput(item.qtyAvailable), 'kept_by_buyer', [])
    if (!built.ok) return setError(built.message)
    setError(null)
    await store.saveLeftoverResolution(token, built.value)
  }

  const resumen = (
    <section aria-label="Resumen" className="grid grid-cols-3 gap-2 lg:gap-3.5">
      <Stat label="Tu saldo" value={formatSigned(totals.netBalance)} tone={signOf(totals.netBalance)} />
      <Stat label="Tu gasto" value={formatMoney(totals.yourSpend)} />
      <Stat label="Total del grupo" value={formatMoney(totals.groupTotal)} />
    </section>
  )
  const quienPaga = (
    <section aria-label="Quién paga ahora" className="rounded-xl border border-primary bg-secondary px-3.5 py-3 text-secondary-foreground lg:px-4">
      <p className="flex items-center gap-2 text-[13px] font-semibold">
        <Crown className="size-4" /> Quién paga ahora
      </p>
      {payer ? (
        <>
          <p className="text-2xl font-bold leading-tight lg:text-[28px]" data-testid="who-pays">
            {nameOf(payer)}
          </p>
          <p className="text-[13px]">Es quien más debe: {formatSigned(payerBalance ?? '0').replace('-', '')}</p>
        </>
      ) : (
        <p className="text-base font-semibold">Nadie debe plata: están a mano</p>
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
    <Unassigned collapsible={!desktop} count={leftovers.length} total={formatMoney(result.unassignedTotal)} error={error}>
      <ul className="space-y-3 lg:grid lg:grid-cols-3 lg:gap-3 lg:space-y-0">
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
    </Unassigned>
  ) : null
  const resueltos =
    resolved.length > 0 ? (
      <section aria-label="Sobrantes resueltos" className="space-y-2">
        <h3 className="text-sm font-semibold">Sobrantes resueltos</h3>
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
    <Section label="Saldos" title="Saldos">
      <ul className="surface divide-y overflow-clip">
        {saldoRows.map(({ p, balance }) => {
          const open = openId === p.id
          return (
            <li key={p.id}>
              <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : p.id)} className="flex min-h-11 w-full items-center justify-between gap-2 px-3.5 py-1 text-left text-[15px] leading-tight hover:bg-accent/60 focus-visible:-outline-offset-2">
                <span className="min-w-0 font-medium">
                  {p.name}
                  {p.id === meId ? ' (vos)' : ''}
                  {p.active ? '' : ' · inactivo'}
                </span>
                <strong className={cn('whitespace-nowrap', toneClass(signOf(balance)))}>{formatSigned(balance)}</strong>
              </button>
              {open ? <Breakdown id={p.id} /> : null}
            </li>
          )
        })}
      </ul>
    </Section>
  )
  const shownDebts = desktop || allDebts ? debts : debts.slice(0, DEBTS_SHOWN)
  const deudas = (
    <Section label="Deudas" title="Quién le paga a quién">
      <div className="surface overflow-clip">
        {debts.length === 0 ? (
          <p className="px-3.5 py-3 text-sm text-muted-foreground">No hay deudas pendientes.</p>
        ) : (
          <ul className="divide-y">
            {shownDebts.map((d) => {
              const who = `${nameOf(d.from)} le paga a ${nameOf(d.to)}`
              return (
                <li key={`${d.from}-${d.to}`} aria-label={who} className="flex min-h-11 items-center gap-1.5 pl-3.5 pr-1">
                  <p className="min-w-0 flex-1 py-1 text-[15px] leading-tight">
                    <strong>{nameOf(d.from)}</strong> <span className="text-muted-foreground">le paga a</span> <strong>{nameOf(d.to)}</strong>
                  </p>
                  <strong className="whitespace-nowrap text-[15px]">{formatMoney(d.amount)}</strong>
                  {/* El botón se ve chico; lo que se toca mide 44 px. */}
                  <button type="button" aria-label={`Marcar como pagado: ${who}`} onClick={() => store.markPaid(token, transferFromDebt(d, todayISO()))} className="group grid min-h-11 min-w-11 shrink-0 place-items-center rounded-btn px-1.5 focus-visible:-outline-offset-2">
                    <span className="rounded-btn border border-input px-2.5 py-1 text-[13px] font-semibold group-hover:bg-accent">Pagado</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {!desktop && debts.length > DEBTS_SHOWN ? (
          <button type="button" aria-expanded={allDebts} onClick={() => setAllDebts(!allDebts)} className="min-h-11 w-full border-t text-sm font-bold text-primary-text hover:bg-accent/60 focus-visible:-outline-offset-2">
            {allDebts ? 'Ver menos' : `Ver las ${debts.length}`}
          </button>
        ) : null}
      </div>
    </Section>
  )
  const ultimas =
    latest.length > 0 ? (
      <Section label="Últimas compras" title="Últimas compras">
        <ul className="surface divide-y overflow-clip">
          {latest.map((f) => {
            const x = f.kind === 'purchase' ? { id: f.purchase.id, title: f.purchase.title, by: f.purchase.paidBy, date: f.purchase.date, amount: f.purchase.totalAmount } : { id: f.entry.id, title: f.entry.title, by: f.entry.paidBy, date: f.entry.date, amount: f.entry.amount }
            return (
              <li key={x.id}>
                <Link to="compras" className="flex min-h-11 items-center gap-2 px-3.5 py-1.5 hover:bg-accent/60 focus-visible:-outline-offset-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] leading-tight">{x.title}</span>
                    <span className="block truncate text-[13px] leading-tight text-muted-foreground">
                      {nameOf(x.by)} · {shortDate(x.date)}
                    </span>
                  </span>
                  <strong className="whitespace-nowrap text-[15px]">{formatMoney(x.amount)}</strong>
                </Link>
              </li>
            )
          })}
        </ul>
      </Section>
    ) : null
  const proximo = next ? (
    <Section label="Próximo menú" title="Próximo menú">
      <Link to="menus" className="surface block min-h-11 px-3.5 py-1.5 hover:bg-accent/60">
        <span className="block truncate text-[15px] leading-tight">{menuTitle(next)}</span>
        <span className="block text-[13px] leading-tight text-muted-foreground">
          {shortDate(next.date)} · {new Set(next.dinerIds).size === 1 ? 'come 1' : `comen ${new Set(next.dinerIds).size}`}
        </span>
      </Link>
    </Section>
  ) : null
  // Un grupo recién creado: se invita a cargar la primera compra, sin tarjetas vacías.
  const empezar = (
    <section aria-label="Empezar" className="space-y-3 rounded-xl border border-dashed p-6 text-center lg:mx-auto lg:max-w-lg">
      <p className="text-lg font-bold">Todavía no hay nada cargado</p>
      <p className="text-sm text-muted-foreground">Cargá la primera compra y acá vas a ver quién paga, los saldos y las últimas compras.</p>
      <Button className="w-full" onClick={load.startChoosing}>
        <Plus /> Cargar la primera compra
      </Button>
    </section>
  )
  const paneles = (
    <>
      {view?.kind === 'assign' ? <AssignToMenuDrawer item={view.item} onClose={() => setView(null)} onNewMenu={(draft) => setView({ kind: 'newMenu', draft })} /> : null}
      {view?.kind === 'split' ? <SplitLeftoverDrawer item={view.item} onClose={() => setView(null)} /> : null}
      {view?.kind === 'newMenu' ? <MenuForm initial={view.draft} onClose={() => setView(null)} /> : null}
      {load.chooser}
      {load.purchaseForm}
      {load.expenseForm}
    </>
  )

  const cargar = (label: string) =>
    empty ? null : (
      <Button onClick={load.startChoosing}>
        <Plus /> {label}
      </Button>
    )

  if (!desktop) {
    return (
      <div className="space-y-4">
        <h2 className="sr-only">Balances</h2>
        {headerSlot ? createPortal(cargar('Cargar'), headerSlot) : null}
        {empty ? (
          empezar
        ) : (
          <>
            {resumen}
            {quienPaga}
            {avisos}
            {sinAsignar}
            {deudas}
            {saldos}
            {ultimas}
            {proximo}
            {resueltos}
          </>
        )}
        {paneles}
      </div>
    )
  }

  // Computadora (spec 007, punto 7): quién paga y los tres montos en una fila; abajo, tres columnas. «Sin asignar» y
  // los sobrantes van después, para que el tablero entre sin desplazar.
  return (
    <div className="space-y-5">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 className="text-[28px] font-bold leading-tight">Balances</h2>
        {cargar('Cargar compra o gasto')}
      </div>
      {empty ? (
        empezar
      ) : (
        <>
          {avisos}
          <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,3fr)] items-stretch gap-3.5">
            {quienPaga}
            {resumen}
          </div>
          <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)] items-start gap-5">
            {deudas}
            {saldos}
            <div className="space-y-5">
              {ultimas}
              {proximo}
            </div>
          </div>
          {sinAsignar}
          {resueltos}
        </>
      )}
      {paneles}
    </div>
  )
}

/**
 * «Sin asignar». En el celular arranca plegado, en un renglón: una compra de súper deja muchos productos hasta que se
 * cargan los menús, y desplegados taparían el tablero. El estado vive acá: resolver uno no lo pliega.
 */
function Unassigned({ collapsible, count, total, error, children }: { collapsible: boolean; count: number; total: string; error: string | null; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const shown = !collapsible || open
  const hint = <p className="text-[13px] text-warn-foreground">Mientras no se asigne, lo absorbe quien lo compró.</p>
  return (
    <section aria-label="Sin asignar" className={cn('control rounded-xl border-warn-border bg-warn', collapsible ? 'px-3.5 py-2' : 'space-y-3 p-4')}>
      {collapsible ? (
        <div className="flex items-center justify-between gap-2 text-warn-foreground">
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold leading-tight">Sin asignar</h3>
            <p className="text-[13px] leading-tight">
              {count === 1 ? '1 producto' : `${count} productos`} · <strong data-testid="unassigned-total">{total}</strong>
            </p>
          </div>
          <Button variant="outline" size="sm" aria-expanded={open} aria-label={`${open ? 'Ocultar' : 'Ver'} lo que está sin asignar`} onClick={() => setOpen(!open)}>
            {open ? 'Ocultar' : 'Ver'}
          </Button>
        </div>
      ) : (
        <div>
          <h3 className="text-lg font-bold text-warn-foreground">Sin asignar</h3>
          <p className="text-2xl font-bold text-warn-foreground" data-testid="unassigned-total">
            {total}
          </p>
          {hint}
        </div>
      )}
      {collapsible && shown ? <div className="mt-2 mb-3">{hint}</div> : null}
      {shown ? children : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  )
}

/** Una sección del tablero: su título en minúscula normal y su tarjeta. */
function Section({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function Breakdown({ id }: { id: string }) {
  const { data } = useGroup()
  const b = balanceBreakdown(data, id)
  const rows = BREAKDOWN_ROWS.filter((r) => b[r.key] !== '0')
  return (
    <dl className="space-y-1 border-t px-3.5 py-2 text-sm" aria-label="Desglose del saldo">
      {rows.length === 0 ? <p className="text-muted-foreground">Todavía no hay movimientos.</p> : null}
      {rows.map((r) => (
        <div key={r.key} className="flex justify-between gap-2">
          <dt>{r.label}</dt>
          <dd className="shrink-0 whitespace-nowrap font-medium">{formatSigned(b[r.key])}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-2 border-t pt-1 font-semibold">
        <dt>Total</dt>
        <dd>{formatSigned(b.total)}</dd>
      </div>
    </dl>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'pos' | 'neg' | 'zero' }) {
  return (
    <div className="surface px-2.5 py-2 lg:flex lg:flex-col lg:justify-center lg:px-3 xl:px-4">
      <p className="text-[11px] font-medium leading-tight text-muted-foreground lg:text-sm">{label}</p>
      <p className={cn('mt-0.5 text-sm font-bold leading-tight min-[375px]:text-[15px] lg:mt-1 lg:text-lg xl:text-2xl', tone && toneClass(tone))}>{value}</p>
    </div>
  )
}

function signOf(cents: string): 'pos' | 'neg' | 'zero' {
  return formatSigned(cents).startsWith('+') ? 'pos' : formatSigned(cents).startsWith('-') ? 'neg' : 'zero'
}

function toneClass(tone: 'pos' | 'neg' | 'zero'): string {
  return tone === 'pos' ? 'text-positive' : tone === 'neg' ? 'text-destructive' : ''
}
