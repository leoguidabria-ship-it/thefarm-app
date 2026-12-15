# thefarm-app — Arquitectura (as-built)

> Describe lo construido, nunca lo planeado — lo que falta vive en `specs/`.

## Proyecto base

Vite + React + TypeScript + Vitest, con Tailwind CSS 4 (plugin de Vite), componentes de shadcn/UI
copiados en `src/components/ui/` (button, input, label, drawer sobre `vaul`), React Router, Lucide y
Playwright. Scripts de `package.json`:

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo de Vite |
| `npm run build` | `tsc -b` (tipos) y `vite build` (salida en `dist/`) |
| `npm run preview` | Sirve `dist/` (por defecto en `http://localhost:4173`) |
| `npm test` | `vitest` (excluye `e2e/`) |
| `npm run test:e2e` | `playwright test`: compila, levanta `vite preview` en el puerto 4173 y corre los flujos |

`tsconfig.app.json` cubre `src/` (alias `@/` = `src/`); `tsconfig.node.json` cubre `vite.config.ts`,
`playwright.config.ts` y `e2e/`. La configuración de Vitest vive en `vite.config.ts`.

No hay todavía: Firebase ni PWA (entran con las specs 003 y 004).

## Capas

| Capa | Carpeta | Regla |
|---|---|---|
| Cuentas y formularios puros | `src/lib/` | Única que hace cuentas de plata y cantidades (BigInt). Sin React, red ni almacenamiento |
| Datos | `src/data/` | Única que toca el almacenamiento del navegador. Las pantallas hablan con la interfaz `GroupStore` |
| Pantallas | `src/screens/` | Piden a `src/lib/` lo que muestran y lo que guardan; no calculan |
| Piezas reutilizables | `src/components/` (`ui/` = shadcn/UI) | Sin lógica de plata |

## Contrato de datos — `src/types/domain.ts`

Copia de la sección 5 de `docs/research/2026-12-12-plan-de-desarrollo.md` más una línea: `deletedAt?: number | null` en
`LeftoverResolution` (spec 002, D8). Plata:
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

## Datos — `src/data/`

- `GroupStore.ts`: la interfaz `GroupStore` y `GroupSnapshot` (el grupo con sus participantes, compras,
  menús, sobrantes resueltos y gastos). Lectura por `getSnapshot(token)` (misma referencia mientras no
  cambie) y `subscribe`; escrituras asíncronas (`savePurchase`, `saveMenu`, `saveGeneralExpense`,
  `saveLeftoverResolution`, `addParticipant`, `updateParticipant`, `renameGroup`, `createGroup`) y
  `remove`/`restore` (marcan `deletedAt`; nunca borran de verdad). También `getMe`/`setMe` (quién sos en
  cada grupo) y los grupos recientes del equipo.
- `localGroupStore.ts`: implementación sobre el almacenamiento local del navegador. Claves con la forma
  de Firestore: `thefarm/groups/{token}` (documento) y `thefarm/groups/{token}/{participants|purchases|menus|general_expenses|leftover_resolutions}`
  (subcolecciones, un objeto `{ id: documento }`), más `thefarm/me/{token}` y `thefarm/recent`. Escucha el
  evento `storage` para otras pestañas.
- `StoreContext.tsx`: `StoreProvider`, `useStore`, `useSnapshot(token)` y `useRecent` (ambos con
  `useSyncExternalStore`). La spec 003 cambia solo la implementación de `GroupStore`.

## Lógica de apoyo — `src/lib/` (además del motor)

| Archivo | Qué entrega |
|---|---|
| `money.ts` | Leer montos (pesos enteros, calculadora `+ - ×`), cantidades y porcentajes; `unitPriceFromTotal` (precio por unidad a partir del total pagado); mostrar `$ 12.500`, `+$ 17.500`, `1,5 kg`. ARS sin centavos; los centavos de un reparto se muestran redondeados al peso (medio hacia arriba, sobre el valor absoluto) |
| `ids.ts` | Token del grupo (16 bytes, base64url, 22 caracteres), ids de documentos y `nextTimestamp` (estrictamente creciente) |
| `dates.ts` | `todayISO`, validación y formato de fechas: se guardan `YYYY-MM-DD` y se muestran siempre `30/12/2026` |
| `summary.ts` | `balanceBreakdown` (desglose de un saldo, D4), `headerTotals` (D9), `validatePurchaseEdit` (D12), `unassignedItems`, `resolvedLeftovers`, `menuDetails` |
| `forms.ts` | Borradores de texto → documentos del contrato, con vista previa en vivo: compra (por ítem: precio por unidad o total pagado, y categoría obligatoria), gasto/transferencia/ingreso (con el contador de lo que falta), menú (stock disponible y costo), sobrante, transferencia desde una deuda |
| `sorting.ts` | Orden de las listas (D15) y qué va a la papelera |

El motor respeta `deletedAt` en `LeftoverResolution` (D8): un sobrante marcado no entra en `computeAssignments` ni en
los saldos.

## Pantallas — `src/screens/`

Rutas (`src/App.tsx`): `/` Inicio; `/g/:token` es Balances (índice) y de ahí cuelgan `menus`, `compras` y
`ajustes`. `GroupLayout` carga el grupo, muestra «¿Quién sos?» si este equipo no sabe quién sos y dibuja la
barra inferior. Los formularios (`src/screens/forms/`) se abren como panel desde abajo
(`components/FormDrawer.tsx`: el cuerpo se desplaza y el pie con totales y botones queda fijo, `shrink-0`; el contenedor del panel es `overflow-clip` y nunca se desplaza).
Papelera: sección de Ajustes. Texto en español rioplatense.

El ticket de compra (`forms/PurchaseForm.tsx`) muestra una línea por ítem (56 px) y "Sumar ítem" abre `forms/ItemPanel.tsx`, un panel por ítem ("Listo" / "Listo y otro", que conserva categoría, unidad y forma de precio; al tocar una línea se edita y aparece "Quitar ítem", que respeta D12). El panel del ítem es un segundo `FormDrawer` hermano del ticket, que sigue montado debajo.

Piezas de formulario en `src/components/`: `AmountField` (monto con botones + − × y resultado en vivo), `DateField`
(la fecha se dibuja día/mes/año y encima va un `input type="date"` transparente: en el celular abre el selector
del sistema), `ChoiceButtons` (categoría, unidad, modo de precio), `DinerPicker`. Ningún campo usa
`placeholder`: la orientación va como ayuda en letra chica debajo del campo (C20).

## Pruebas

- `src/lib/ledger.test.ts`: casos `A01`–`A22` de la spec 001 y extras `B01`–`B06`.
- `src/lib/lib.test.ts`: casos `U01`–`U14` de la spec 002.
- `e2e/flujos.spec.ts`: flujos `F01`–`F24` de Playwright (Chromium, 375 × 812; F20 y F22–F24 usan 360 × 740) y el flujo extra `G01` (el panel no se corre al escribir), un solo escenario encadenado
  sobre el mismo navegador; verifican mirando la pantalla. Configuración en `playwright.config.ts`.
- El título de cada prueba empieza con su identificador.
- `evals/run.sh` corre los chequeos C1–C10 (spec 001) y C11–C18 y C20 (spec 002).
