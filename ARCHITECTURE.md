# thefarm-app — Arquitectura (as-built)

> Describe lo construido, nunca lo planeado — lo que falta vive en `specs/`.

## Proyecto base

Vite + React + TypeScript + Vitest. Scripts de `package.json`:

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo de Vite |
| `npm run build` | `tsc -b` (tipos) y `vite build` (salida en `dist/`) |
| `npm test` | `vitest` |

`src/main.tsx` y `src/App.tsx` son un esqueleto sin pantallas. `tsconfig.app.json` cubre `src/`;
`tsconfig.node.json` cubre `vite.config.ts`. La configuración de Vitest vive en `vite.config.ts`.

No hay todavía: Tailwind, shadcn/UI, router, Firebase, PWA ni Playwright (cada uno entra con la
spec que lo usa por primera vez).

## Contrato de datos — `src/types/domain.ts`

Copia exacta de la sección 5 de `docs/research/2026-12-12-plan-de-desarrollo.md`. Plata:
`MoneyString` (entero en la unidad mínima, serializado). Cantidades: `MilliQty` (entero en
milésimas; 1000 = 1).

## Motor de cuentas — `src/lib/ledger.ts`

Funciones puras. `bigint` adentro, `MoneyString` en los bordes. Sin Firebase, React ni red.
Los saldos se derivan al vuelo de `LedgerInput` (`participants`, `purchases`, `menus`,
`leftoverResolutions`, `generalExpenses`); nada se guarda.

| Función | Qué entrega |
|---|---|
| `itemTotalPrice(qty, unitPrice)` | Precio total del ítem, medio centavo hacia arriba (D3) |
| `splitAmount(total, mode, allocations)` | Reparto `equal`/`shares`/`percentage`/`exact`; resto mayor, empate alfabético; suma exacta (D8, D9) |
| `computeAssignments(input)` | Costo de cada consumo de menú y de cada sobrante resuelto, stock por ítem, avisos (D4, D6, D7) |
| `assertCanAssign(input, purchaseId, itemId, qty)` | Lanza `LedgerError` `INSUFFICIENT_STOCK` si se pasa del stock disponible |
| `computeBalances(input)` | Saldo neto por participante (suman 0), `unassignedTotal`, avisos (D2, D5, D10) |
| `whoPaysNow(balances)` | Id con el saldo más negativo, o `null` |
| `simplifyDebts(balances)` | Transferencias greedy: mayor deudor → mayor acreedor |

Reglas de implementación que no se deducen de la firma:

- Costo de consumos: por ítem se ordenan consumos de menú y sobrantes resueltos juntos por
  `createdAt` e `id`. El costo acumulado tras usar `q` es `round(total × q / comprado)` (medio hacia
  arriba, `q` tope en lo comprado); el de cada consumo es la diferencia con el acumulado anterior.
- Un menú sin comensales, un menú o compra borrados (`deletedAt`) y un sobrante `split_participants`
  sin participantes no entran en esa secuencia.
- El saldo usa `totalPrice` guardado en cada ítem como verdad; `allocatedCost` guardado nunca se lee.
- Un gasto general con monto o reparto inválido se ignora entero y deja un aviso `invalid_entry`.
- Los avisos son `LedgerWarning` con `code`: `item_oversubscribed`, `item_missing`,
  `invalid_quantity`, `resolution_without_participants`, `invalid_entry`,
  `purchase_total_mismatch`, `unknown_participant`.
- Errores de validación: `LedgerError` con `code` (`EMPTY_SPLIT`, `PERCENTAGE_SUM`, `EXACT_SUM`,
  `INSUFFICIENT_STOCK`, ...).

## Pruebas

`src/lib/ledger.test.ts`: casos `A01`–`A22` de la spec 001 y extras `B01`–`B06`. El título de cada
prueba empieza con su identificador. `evals/run.sh` corre los chequeos C1–C10.
