import { AlertTriangle, ChevronDown, Plus, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useIsDesktop } from '@/components/useIsDesktop'
import { shortDate, todayISO } from '@/lib/dates'
import { buildResolution, qtyForInput, transferFromDebt } from '@/lib/forms'
import type { MenuDraft } from '@/lib/forms'
import { computeBalances, simplifyDebts, type Debt } from '@/lib/ledger'
import { formatMoney, formatQty, formatSigned } from '@/lib/money'
import { hasMovements, latestSpending } from '@/lib/sorting'
import { balanceBreakdown, byBalance, headerTotals, ownFirst, resolvedLeftovers, unassignedItems, type BalanceBreakdown, type UnassignedItem } from '@/lib/summary'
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

/** Hasta cuántas personas se ven todos los saldos en el celular. Con más, el propio y «Ver los N». */
const BALANCES_SHOWN = 3

/** El renglón que despliega el resto de una lista. */
const MORE = 'min-h-11 w-full border-t text-sm font-bold text-primary-text hover:bg-accent/60 focus-visible:-outline-offset-2'

/** Dentro de este rato, dos toques en «Marcar pagado» son uno. */
const DOUBLE_TAP_MS = 600

type View = { kind: 'assign'; item: UnassignedItem } | { kind: 'split'; item: UnassignedItem } | { kind: 'newMenu'; draft: MenuDraft } | null

export function Balances() {
  const { data, store, token, meId, nameOf, headerSlot, heroSlot } = useGroup()
  const desktop = useIsDesktop()
  const load = useLoadFlow()
  const [allDebts, setAllDebts] = useState(false)
  const [allBalances, setAllBalances] = useState(false)
  const [view, setView] = useState<View>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // El último pago marcado en esta visita: mientras siga guardado, se puede deshacer.
  const [paid, setPaid] = useState<{ id: string; text: string } | null>(null)
  const paidAt = useRef(-Infinity)
  const paidRef = useRef<HTMLDivElement>(null)
  const paidShown = paid !== null && data.generalExpenses.some((e) => e.id === paid.id && !e.deletedAt)
  // El botón tocado desaparece con su deuda: el foco pasa al aviso, que queda a la vista y a un Tab de «Deshacer».
  useEffect(() => {
    if (paidShown) paidRef.current?.focus()
  }, [paidShown, paid?.id])

  const result = useMemo(() => computeBalances(data), [data])
  const totals = useMemo(() => headerTotals(data, meId), [data, meId])
  const debts = useMemo(() => ownFirst(simplifyDebts(result.balances), meId), [result, meId])
  const leftovers = useMemo(() => unassignedItems(data), [data])
  const resolved = useMemo(() => resolvedLeftovers(data), [data])
  const hasUnassigned = leftovers.length > 0
  const latest = latestSpending(data.purchases, data.generalExpenses)
  const empty = !hasMovements(data)
  const saldoRows = byBalance(data.participants.map((p) => ({ p, balance: result.balances.find((b) => b.participantId === p.id)?.balance ?? '0' })))

  // En la computadora el desglose flota sobre el tablero: se cierra con Escape o tocando afuera.
  const saldosRef = useRef<HTMLUListElement>(null)
  const floating = desktop && openId !== null
  useEffect(() => {
    if (!floating) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenId(null)
    const onPointer = (e: PointerEvent) => !saldosRef.current?.contains(e.target as Node) && setOpenId(null)
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [floating])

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
  const options = (item: UnassignedItem) => (
    <div className="grid gap-2">
      <Button onClick={() => setView({ kind: 'assign', item })}>
        Asignar a un menú
      </Button>
      <Button variant="outline" onClick={() => setView({ kind: 'split', item })}>
        Repartir entre…
      </Button>
      <Button variant="outline" onClick={() => keepByBuyer(item)}>
        Se lo queda quien lo compró
      </Button>
    </div>
  )
  const sinAsignar = !hasUnassigned ? null : desktop ? (
    <UnassignedColumn items={leftovers} total={formatMoney(result.unassignedTotal)} error={error} nameOf={nameOf} options={options} />
  ) : (
    <Unassigned count={leftovers.length} total={formatMoney(result.unassignedTotal)} error={error}>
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
            {options(item)}
          </li>
        ))}
      </ul>
    </Unassigned>
  )
  const resueltos =
    resolved.length > 0 ? (
      <section aria-label="Sobrantes resueltos" className="space-y-2">
        <h3 className="text-base font-bold">Sobrantes resueltos</h3>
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
  // En el celular casi repiten «Quién le paga a quién»: con muchas personas se ve el propio, y los demás al desplegar.
  const foldBalances = !desktop && saldoRows.length > BALANCES_SHOWN
  const shownBalances = foldBalances && !allBalances ? saldoRows.filter(({ p }) => p.id === meId) : saldoRows
  // En la computadora, una franja de fichas a lo ancho: una lista de siete renglones empujaba lo demás fuera de la pantalla.
  const saldos = desktop ? (
    <Section label="Saldos" title="Saldos">
      <ul ref={saldosRef} className="grid grid-cols-[repeat(auto-fit,minmax(7.75rem,1fr))] gap-2">
        {saldoRows.map(({ p, balance }) => (
          <SaldoTile key={p.id} id={p.id} name={`${p.name}${p.id === meId ? ' (vos)' : ''}${p.active ? '' : ' · inactivo'}`} balance={balance} open={openId === p.id} onToggle={() => setOpenId(openId === p.id ? null : p.id)} />
        ))}
      </ul>
    </Section>
  ) : (
    <Section label="Saldos" title="Saldos">
      <div className="surface overflow-clip">
        <ul className="divide-y">
          {shownBalances.map(({ p, balance }) => {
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
        {foldBalances ? (
          <button type="button" aria-expanded={allBalances} onClick={() => setAllBalances(!allBalances)} className={MORE}>
            {allBalances ? 'Ver menos' : `Ver los ${saldoRows.length}`}
          </button>
        ) : null}
      </div>
    </Section>
  )
  // Al marcar una deuda la lista se corre: el segundo toque de un doble toque caería en otra fila o en «Deshacer».
  const tooSoon = (e: MouseEvent) => e.timeStamp - paidAt.current < DOUBLE_TAP_MS
  const markPaid = (e: MouseEvent, d: Debt) => {
    if (tooSoon(e)) return
    paidAt.current = e.timeStamp
    const transfer = transferFromDebt(d, todayISO())
    setPaid({ id: transfer.id, text: `${nameOf(d.from)} le pagó ${formatMoney(d.amount)} a ${nameOf(d.to)}` })
    void store.markPaid(token, transfer)
  }
  const undoPaid = (e: MouseEvent) => {
    if (!paid || tooSoon(e)) return
    paidAt.current = e.timeStamp
    setPaid(null)
    void store.remove(token, 'expense', paid.id)
  }
  const shownDebts = desktop || allDebts ? debts : debts.slice(0, DEBTS_SHOWN)
  const deudas = (
    <Section label="Deudas" title="Quién le paga a quién">
      <div>
        {/* La región está siempre, para que el aviso se anuncie; vacía no ocupa lugar. */}
        <div role="status">
          {paidShown ? (
            <div ref={paidRef} tabIndex={-1} className="mb-2 flex min-h-11 scroll-mt-20 items-center justify-between gap-2 rounded-xl bg-secondary py-0.5 pl-3.5 pr-1 text-secondary-foreground outline-none">
              <span className="min-w-0 py-1 text-[15px] leading-tight font-medium">{paid.text}</span>
              <Button variant="ghost" size="sm" className="shrink-0 hover:bg-transparent" onClick={undoPaid}>
                <Undo2 /> Deshacer
              </Button>
            </div>
          ) : null}
        </div>
        <div className="surface overflow-clip">
          {debts.length === 0 ? (
            <p className="px-3.5 py-3 text-sm text-muted-foreground">No hay deudas pendientes.</p>
          ) : (
            <ul className="divide-y">
              {shownDebts.map((d) => {
                const who = `${nameOf(d.from)} le paga a ${nameOf(d.to)}`
                return (
                  <li key={`${d.from}-${d.to}`} aria-label={who} className="flex min-h-11 items-center gap-1.5 pl-3.5 pr-1">
                    {/* Con `py-0.5`, los nombres en dos renglones no agrandan la fila: en la computadora tienen que entrar seis. */}
                    <p className="min-w-0 flex-1 py-0.5 text-[15px] leading-tight">
                      <strong>{nameOf(d.from)}</strong> <span className="text-muted-foreground">le paga a</span> <strong>{nameOf(d.to)}</strong>
                    </p>
                    <strong className="whitespace-nowrap text-[15px]">{formatMoney(d.amount)}</strong>
                    {/* El botón se ve chico; lo que se toca mide 44 px. */}
                    <button type="button" aria-label={`Marcar pagado: ${who}`} onClick={(e) => markPaid(e, d)} className="group grid min-h-11 min-w-11 shrink-0 place-items-center rounded-btn px-1.5 focus-visible:-outline-offset-2">
                      <span className="rounded-btn border border-input px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap group-hover:bg-accent">Marcar pagado</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {!desktop && debts.length > DEBTS_SHOWN ? (
            <button type="button" aria-expanded={allDebts} onClick={() => setAllDebts(!allDebts)} className={MORE}>
              {allDebts ? 'Ver menos' : `Ver las ${debts.length}`}
            </button>
          ) : null}
        </div>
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
  // Un grupo recién creado: se invita a cargar la primera compra, sin tarjetas vacías.
  const empezar = (
    <section aria-label="Empezar" className="space-y-3 rounded-xl border border-dashed p-6 text-center lg:mx-auto lg:max-w-lg">
      <p className="text-lg font-bold">Todavía no hay nada cargado</p>
      <p className="text-sm text-muted-foreground">Cargá la primera compra y acá vas a ver quién le paga a quién, los saldos y las últimas compras.</p>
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
            {avisos}
            {sinAsignar}
            {deudas}
            {saldos}
            {ultimas}
            {resueltos}
          </>
        )}
        {paneles}
      </div>
    )
  }

  // Computadora: los tres montos, la franja de saldos y las columnas entran en la ventana (Leo, 2026-12-24). Lo que no
  // entra se desplaza adentro de su columna; el `p-1 -m-1` deja lugar al borde del foco.
  const column = 'min-h-0 space-y-4 overflow-y-auto p-1 -m-1'
  const hasMiddle = sinAsignar !== null || resueltos !== null
  return (
    <div className={cn(!empty && 'flex h-full flex-col gap-4', empty && 'space-y-5')}>
      {/* Con la foto de lo que se come, el botón va encima de ella y el título no hace falta a la vista. */}
      {heroSlot ? (
        <>
          <h2 className="sr-only">Balances</h2>
          {createPortal(cargar('Cargar compra o gasto'), heroSlot)}
        </>
      ) : (
        <div className="flex min-h-11 items-center justify-between gap-4">
          <h2 className="text-[28px] font-bold leading-tight">Balances</h2>
          {cargar('Cargar compra o gasto')}
        </div>
      )}
      {empty ? (
        empezar
      ) : (
        <>
          {avisos}
          {resumen}
          {saldos}
          <div className={cn('grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-5', hasMiddle ? 'grid-cols-[minmax(0,1.4fr)_minmax(0,1.1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1.15fr)_minmax(0,1fr)]' : 'grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]')}>
            <div className={column}>{deudas}</div>
            {hasMiddle ? (
              <div className={column}>
                {sinAsignar}
                {resueltos}
              </div>
            ) : null}
            <div className={column}>
              {ultimas}
            </div>
          </div>
        </>
      )}
      {paneles}
    </div>
  )
}

/**
 * «Sin asignar» en el celular: arranca plegado, en un renglón. Una compra de súper deja muchos productos hasta que se
 * cargan los menús, y desplegados taparían el tablero. El estado vive acá: resolver uno no lo pliega.
 */
function Unassigned({ count, total, error, children }: { count: number; total: string; error: string | null; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <section aria-label="Sin asignar" className="control rounded-xl border-warn-border bg-warn px-3.5 py-2">
      <div className="flex items-center justify-between gap-2 text-warn-foreground">
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-tight">Sin asignar</h3>
          <p className="text-[13px] leading-tight">
            {count === 1 ? '1 producto' : `${count} productos`} · <strong data-testid="unassigned-total">{total}</strong>
          </p>
        </div>
        <Button variant="outline" size="sm" aria-expanded={open} aria-label={`${open ? 'Ocultar' : 'Ver'} lo que está sin asignar`} onClick={() => setOpen(!open)}>
          {open ? 'Ocultar' : 'Ver'}
        </Button>
      </div>
      {open ? (
        <>
          <p className="mb-3 mt-2 text-[13px] text-warn-foreground">{ABSORBS}</p>
          {children}
        </>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  )
}

const ABSORBS = 'Mientras no se asigne, lo absorbe quien lo compró.'

/** Al abrir un producto de abajo, sus opciones quedan a la vista. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })

/** «Sin asignar» en la computadora: un renglón por producto; al tocarlo muestra qué hacer con él. Si hay uno solo, ya viene abierto. */
function UnassignedColumn({ items, total, error, nameOf, options }: { items: UnassignedItem[]; total: string; error: string | null; nameOf: (id: string) => string; options: (item: UnassignedItem) => ReactNode }) {
  const [openKey, setOpenKey] = useState<string | null>(null)
  const only = items.length === 1
  return (
    <section aria-label="Sin asignar" className="control flex max-h-full min-h-44 flex-col gap-2.5 rounded-xl border-warn-border bg-warn p-3">
      <div className="text-warn-foreground">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="text-base font-bold">Sin asignar</h3>
          <strong className="whitespace-nowrap text-lg leading-tight" data-testid="unassigned-total">
            {total}
          </strong>
        </div>
        <p className="text-[13px] leading-snug">{ABSORBS}</p>
      </div>
      <ul className="surface min-h-0 divide-y overflow-y-auto">
        {items.map((item) => {
          const key = `${item.purchaseId}-${item.purchaseItemId}`
          const open = only || openKey === key
          const text = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium leading-tight">
                  {item.name} <span className="font-normal text-muted-foreground">· {formatQty(item.qtyAvailable, item.unit)}</span>
                </span>
                <span className="block truncate text-[13px] leading-tight text-muted-foreground">
                  {nameOf(item.buyerId)} · {item.purchaseTitle}
                </span>
              </span>
              <strong className="whitespace-nowrap text-[15px]">{formatMoney(item.cost)}</strong>
            </>
          )
          return (
            <li key={key} aria-label={item.name}>
              {only ? (
                <div className="flex min-h-11 items-center gap-2 px-3 py-1.5">{text}</div>
              ) : (
                <button type="button" aria-expanded={open} onClick={() => setOpenKey(open ? null : key)} className="flex min-h-11 w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-accent/60 focus-visible:-outline-offset-2">
                  {text}
                  <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground', open && 'rotate-180')} />
                </button>
              )}
              {open ? (
                <div ref={only ? undefined : reveal} className="px-3 pb-3 pt-1">
                  {options(item)}
                </div>
              ) : null}
            </li>
          )
        })}
      </ul>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  )
}

/** Ancho del desglose que flota debajo de una ficha de saldo (`w-72`). */
const BREAKDOWN_WIDTH = 288

/** Una persona en la franja de saldos de la computadora. El desglose flota: abrirlo no mueve lo demás. */
function SaldoTile({ id, name, balance, open, onToggle }: { id: string; name: string; balance: string; open: boolean; onToggle: () => void }) {
  const ref = useRef<HTMLLIElement>(null)
  const [toLeft, setToLeft] = useState(false)
  const toggle = () => {
    const left = ref.current?.getBoundingClientRect().left ?? 0
    setToLeft(left + BREAKDOWN_WIDTH > document.documentElement.clientWidth - 24)
    onToggle()
  }
  return (
    <li ref={ref} className="relative">
      <button type="button" title={name} aria-expanded={open} onClick={toggle} className={cn('surface block min-h-13 w-full px-3 py-1.5 text-left hover:bg-accent/60', open && 'bg-accent')}>
        <span className="block truncate text-[13px] leading-tight text-muted-foreground">{name}</span>
        <strong className={cn('block whitespace-nowrap text-[15px] leading-snug', toneClass(signOf(balance)))}>{formatSigned(balance)}</strong>
      </button>
      {open ? (
        <div className={cn('control absolute top-full z-20 mt-1 w-72 overflow-clip rounded-xl border-input bg-card', toLeft ? 'right-0' : 'left-0')}>
          <p className="px-3.5 py-2 text-sm font-semibold">{name}</p>
          <Breakdown id={id} />
        </div>
      ) : null}
    </li>
  )
}

/** Una sección del tablero: su título en minúscula normal y su tarjeta. */
function Section({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="space-y-2">
      {/* `lg:leading-5`: en una ventana baja de computadora, cada píxel de alto cuenta para que entren seis deudas. */}
      <h3 className="text-base font-bold lg:leading-5">{title}</h3>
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
    <div className="surface px-2 py-2 lg:flex lg:flex-col lg:justify-center lg:px-3 xl:px-4">
      <p className="text-xs font-medium leading-tight text-muted-foreground lg:text-sm">{label}</p>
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
