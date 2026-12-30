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
| `npm test` | `vitest` (excluye `e2e/`). Sin emulador, saltea las pruebas de las reglas |
| `npm run test:e2e` | Levanta el emulador, compila para él, sirve `dist-emulator/` en el puerto 4173, corre los flujos de Playwright y apaga todo |
| `npm run test:rules` | Las pruebas de `firestore.rules`, con el emulador |
| `npm run review` | La app contra el emulador en `http://localhost:4173`. Al cerrarla guarda los datos en `.emulator-data/` y la próxima vez los carga |
| `npm run build:vercel` | La compilación de Vercel: `npm run build` y después la puerta de `scripts/check-publishable.mjs`. En una computadora se niega |
| `npm run check:rules` | Prueba las reglas puestas en el proyecto real (C45) |

`tsconfig.app.json` cubre `src/` (alias `@/` = `src/`); `tsconfig.node.json` cubre `vite.config.ts`,
`pwa/plugin.ts`, `pwa/preview.ts`, `playwright.config.ts`, `e2e/` y `rules-test/`. La configuración de Vitest vive en `vite.config.ts`.

La app está publicada en Vercel desde el 2026-12-21. Se instala como app y abre sin señal desde la spec 006, parte B («La app guardada en el equipo»).

## Capas

| Capa | Carpeta | Regla |
|---|---|---|
| Cuentas y formularios puros | `src/lib/` | Única que hace cuentas de plata y cantidades (BigInt). Sin React, red ni almacenamiento |
| Datos | `src/data/` | Única que toca Firebase y el almacenamiento del navegador. Las pantallas hablan con la interfaz `GroupStore` |
| Pantallas | `src/screens/` | Piden a `src/lib/` lo que muestran y lo que guardan; no calculan |
| Piezas reutilizables | `src/components/` (`ui/` = shadcn/UI) | Sin lógica de plata |

## Contrato de datos — `src/types/domain.ts`

Copia de la sección 5 de `docs/research/2026-12-12-plan-de-desarrollo.md` más una línea: `deletedAt?: number | null` en
`LeftoverResolution` (spec 002, D8), desde la spec 007, `adminId?: string` en `Group`, y desde la spec 009,
`avatar?: string | null`, `devices?: string[]` y `letIn?: boolean` en `Participant`, y `photo?: string | null` en `Menu`. Al final, después de la marca `// --- Spec 006`, `ActivityEntry` (una línea de
Actividad) con `ActivityAction` y `ActivitySubject`; los tipos de antes no cambian (C17). Plata:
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

Firestore detrás de la interfaz `GroupStore`. Las pantallas no importan nada de Firebase (C38).

| Archivo | Qué hace |
|---|---|
| `GroupStore.ts` | La interfaz, `GroupSnapshot` (el grupo con sus participantes, compras, menús, sobrantes y gastos), `GroupState`, `SaveResult`, `ActivityFeed` y `ACTIVITY_PAGE` (50) |
| `firebase.ts` | A qué proyecto habla la app (se decide al compilar), caché persistente para varias pestañas y acceso anónimo |
| `firestoreGroupStore.ts` | La implementación: oyentes, escrituras con su línea de Actividad, choque, `watchActivity` |
| `copy.ts` | Tira la copia de Firestore del equipo y recarga para bajarla entera (`rebuildCopy`). Guarda en `lagranja/copia` cuándo y si se pudo |
| `outbox.ts` | Anota cada escritura en el acto, por si se cierra la página antes de que Firestore la tenga |
| `device.ts` | Lo de este equipo: `lagranja/me/{token}` (quién sos), `lagranja/recent` (el primero es el grupo que abre `/`), `lagranja/instalar` (`vista` o `pendiente`: «Instalarla en el celular»), `lagranja/entrada` (el último día, `YYYY-MM-DD`, en que se tocó la flecha de la bienvenida) `lagranja/borrador/{token}/{quién}/{formulario}` (lo que quedó a medio cargar; ver «Formularios a medio cargar») y `lagranja/device` (el código al azar de este equipo, uno para todos los grupos). Las claves `thefarm/…` no se leen ni se tocan |
| `savedApp.ts` | Pide que la app se guarde en el equipo y decide cuándo pasar a una versión nueva («La app guardada en el equipo») |
| `installPrompt.ts` | Guarda el aviso de instalación del navegador desde el arranque: `useInstallOffer`, `useInstall` (qué ofrecer en este equipo) e `isStandalone` (abierta desde su ícono) |
| `same.ts` | Igualdad de contenido entre dos documentos |
| `StoreContext.tsx`, `openStore.ts` | `StoreProvider`, `useStore`, `useGroupState(token)`, `useRecent`; abrir los datos al arrancar |

- **Forma**: `groups/{token}` y las subcolecciones `participants`, `purchases`, `menus`, `general_expenses` y
  `leftover_resolutions`. Un oyente por cada una, mientras el grupo está abierto y 1 s más.
- **Orden**: por `createdAt` e `id`. Los participantes no tienen fecha: su `id` empieza con la hora.
- **Estados del grupo** (`GroupState.status`): `loading`, `ready`, `missing` (el servidor contestó que no está),
  `damaged` (existe, pero la copia del equipo quedó a medias y no se pudo rehacer) y
  `offline` (nunca se abrió en este equipo y no se llega al servidor; entra solo al volver). `ready` espera a
  que hablen los seis oyentes, desde el equipo o desde el servidor.
- **La copia se comprueba al abrir** (`inspect`): la copia del equipo puede creerse al día y tener documentos de menos; el
  servidor no los vuelve a mandar. Una vez por grupo abierto se le pide al servidor cuántos hay en cada colección
  (`getCountFromServer`, que no pasa por la copia: cinco lecturas). Si al equipo le faltan, espera a que suba lo
  pendiente, borra la copia y recarga; las otras pestañas también recargan. Con cambios sin subir no toca nada. No se
  repite antes de 10 minutos, salvo con «Volver a probar». `missing` sale recién después de esta comprobación.
- **Guardar no espera a internet**: termina cuando el cambio está en la copia del equipo. Si después el
  servidor lo rechaza, `GroupState.rejected` muestra un aviso.
- **Sesión**: nada se lee ni se escribe en Firestore antes de tener usuario, porque lo pendiente se guarda
  por usuario. Si el equipo ya tuvo sesión, alcanza con lo guardado: no necesita internet.
- **Sin subir**: `GroupState.pending` son los ids con cambios que no llegaron al servidor. Va en la tarjeta de
  Compras y Menús (`screens/NotUploaded.tsx`); con señal, recién si pasa 1 s.
- **Sin conexión** (`GroupState.online`): el navegador dice que no hay red, o el servidor lleva 3 s sin confirmar.
- **Aviso de choque**: `savePurchase`, `saveMenu` y `saveGeneralExpense` reciben el documento tal como se abrió y
  no guardan si ya no es igual a lo último que conoce el equipo. `screens/forms/useGuardedSave.tsx` muestra «Ver lo
  nuevo» y «Guardar lo mío».
- **Borrar y restaurar** cambian solo `deletedAt`.
- **Actividad** (`groups/{token}/activity_log/{id}`, spec 006): cada escritura de la interfaz lleva su línea en el
  mismo `writeBatch` (D5), armada con `src/lib/activity.ts`: cuándo (`at`, reloj del equipo, `nextTimestamp`), quién
  (`getMe` de este equipo, o `null`), qué acción, qué clase de cosa, su id, el título y el monto tal como quedaron. El
  choque devuelve antes de escribir, así que no deja línea; sin señal, la línea queda pendiente con el cambio y viaja
  con él en `outbox.ts`. Crear el grupo no deja línea. `setAdmin` cambia solo `adminId` y anota un `edit` de
  participante: «Ana tomó la administración del grupo» si quien actúa es esa persona, y si no, «Ana le pasó la
  administración del grupo a Beto». «Marcar pagado» es `markPaid`; quien se suma desde «¿Quién
  sos?» usa `addParticipant(…, { joining: true })` y la línea es suya. Borrar y restaurar anotan el monto que tenía en
  la lista. Desactivar y reactivar también dejan línea.
- **Leer la Actividad** (`watchActivity`, D7): ningún oyente del registro mientras no está abierta. Abierta, escucha
  las últimas 50 por `at` descendente; «Ver más» trae las 50 anteriores una vez (`getDocs` con `startAfter`), sin
  escucharlas. Usa el índice de un solo campo: no hace falta crear índices en Firebase.

### La foto y el «en uso» (spec 009)

Tres campos opcionales de `participants`, sin archivos aparte y con las mismas reglas.

| Campo | Qué guarda | Quién lo escribe |
|---|---|---|
| `avatar` | La foto como `data:image/jpeg;base64,…` de 192 × 192 y menos de 20.000 caracteres, o `null` | `updateParticipant`, desde Ajustes, quien puede renombrar |
| `devices` | Un código al azar (24 hexadecimales) por cada equipo que usa ese nombre | El almacén solo, con `arrayUnion` y `arrayRemove` |
| `letIn` | `true` mientras puede entrar un equipo más con un nombre en uso | `updateParticipant`, desde Ajustes, quien tiene `canManage`; el almacén lo apaga en el mismo lote en que marca al equipo que entra |

- **Ninguno deja línea de Actividad.** Renombrar y desactivar cambian solo sus campos (también en la versión anterior): no los borran.
- **Qué se dibuja**: `shownPhoto` (`src/lib/avatar.ts`) acepta solo `data:image/jpeg` y `data:image/webp`; cualquier otra cosa muestra la inicial. El color de la inicial sale del `id` (`colorIndex`), de seis pares de la paleta.
- **Achicar** (`components/shrinkPhoto.ts`): el navegador abre el archivo en un `<img>` (aplica la orientación), se recorta el cuadrado del medio en un lienzo de 192 y se exporta JPEG bajando la calidad hasta que entra. El lienzo no conserva EXIF. El original no se sube.
- **La marca**: el almacén la revisa al tener el grupo listo, una vez por grupo abierto y persona elegida (`markChanges`): pone el código en quien es este equipo y lo saca de los demás, y escribe solo lo que falta. Sirve igual para quien crea, quien se suma, quien cambia de nombre y quien había elegido antes de esta versión. Sin señal queda pendiente como cualquier cambio; `outbox.ts` tiene para esto las operaciones `union` y `remove`.
- **«En uso»** (`nameStatus`): la persona tiene códigos y ninguno es el de este equipo. Con `letIn` está «habilitado».
- **«¿Quién sos?»** es una sola lista, `components/PeoplePicker.tsx`, en la entrada y en «Cambiar quién sos». Tocar un nombre en uso que no es el propio cambia la lista por «Ya lo está usando otro equipo» y cómo entrar si es el propio (`letInHelp`), sin forma de elegirlo. Si lo habilitan mientras se mira, aparece «Entrar».
- **«Habilitar otro equipo»** (`components/LetInPanel.tsx`), en Ajustes, debajo de la lista, para quien tiene `canManage` y si hay algún nombre en uso. No va en cada fila: la lista es compacta (C84).
- **Es un candado de las pantallas, no del servidor**: no hay cuentas, así que las reglas aceptan la marca de cualquiera con el enlace. Dos equipos que eligen a la vez un nombre libre, o sin señal, entran los dos. La app instalada en iPhone entra con `soy` aunque el nombre esté en uso: guarda sus datos aparte de Safari.
- En Ajustes, el círculo de cada fila abre `components/PhotoPanel.tsx` para quien tiene `canManage`; para los demás es solo la imagen.

### La app guardada en el equipo — `pwa/`

La página, el código, los estilos, la letra y los logos quedan guardados después de la primera visita (1,5 MB; el video de
la entrada no). `/` y `/g/<token>` abren sin señal; los datos los pone la copia de Firestore.

| Pieza | Qué hace |
|---|---|
| `pwa/plugin.ts` | En la compilación: `manifest.webmanifest`, los `<meta name="theme-color">` y `sw.js`, que es `pwa/sw.js` con `VERSION` y `ARCHIVOS` (ruta → SHA-256) arriba. `VERSION` sale del contenido: sin cambios, `sw.js` es idéntico |
| `pwa/sw.js` | Guarda cada versión en `caches` como `lagranja-app-<versión>`, entera y comprobada, o no la usa. Contesta toda dirección de la app con la página guardada como `/`. No toca otros sitios (Firebase) ni guarda direcciones de grupos |
| `src/data/savedApp.ts` | `saveApp()` lo registra cuando la entrada ya no baja el video. `watchVersions()` mira si entró una versión nueva |
| `pwa/salida.js` | La salida de emergencia: con `SALIDA_DE_EMERGENCIA=1` reemplaza a `sw.js`, borra lo guardado y se da de baja, sin tocar datos (`docs/publicacion.md`) |
| `pwa/theme.mjs` | Lee `--background` de `src/index.css` para el manifiesto, la barra y los íconos |
| `scripts/icons.mjs` | Genera los PNG de `public/` a partir de `icon.svg` |

- **Versión nueva**: la apertura que la encuentra la baja y sigue con la de antes; la siguiente, o recargar, la usa. Entra
  sin esperar (`skipWaiting`); se guardan también las dos versiones anteriores, para las pantallas que las usan.
- **Volver a la app** después de 10 s o más: busca una versión nueva; si ya entró, se recarga, salvo con un formulario abierto
  (`[role="dialog"]`, `dialog[open]`, `[data-form-panel]`) o un campo escrito.
- En desarrollo (`npm run dev`) no se guarda nada. `npm run review` y `npm run preview` sí: un cambio se ve en la segunda carga.

### Proyecto real y emulador

| Compilación | Salida | Proyecto |
|---|---|---|
| `vite`, `npm run build` | `dist/` | El de `VITE_FIREBASE_*` (`.env.local`; nombres en `.env.example`) |
| `--mode emulator`, `npm run build:emulator` | `dist-emulator/` | Siempre `demo-lagranja` en el emulador (datos `127.0.0.1:8080`, sesiones `:9099`) |

`firebase.json` configura el emulador, que necesita Java 21 o más nuevo.

### Reglas — `firestore.rules`

Con sesión y el token: leer, crear y editar. Nunca listar grupos ni borrar. Validan la forma básica de cada
documento, sin leer otros. No miran los montos que van adentro de listas. `activity_log` se lee y se crea con todos
sus campos y ninguno más; nunca se edita ni se borra. Publicarlas en el proyecto real es un paso manual, y desde la
spec 006 va antes de publicar la app (`docs/publicacion.md`, «Las reglas de Firebase»).

## Publicación

Vercel, plan Hobby, con archivos estáticos y sin código de servidor. Vercel compila `main` en cada subida y publica lo
que deja la compilación; las otras ramas no se compilan. Los pasos y los valores del panel: `docs/publicacion.md`.

| Pieza | Qué hace |
|---|---|
| `vercel.json` | Preset `vite`, compila con `npm run build:vercel` y publica `dist/`. Una ruta que no es un archivo devuelve `index.html` con 200, salvo bajo `/assets/`, que da 404. `noindex`, `no-referrer`, no incrustable y `nosniff` en todas las rutas. Solo `main` compila (`git.deploymentEnabled`). Sin `Cache-Control` propio |
| `vite.config.ts`, `publishableOnly` | Con `VERCEL=1`, corta la compilación si falta una `VITE_FIREBASE_*` o si el modo es `emulator` |
| `scripts/check-publishable.mjs` | Al final de la compilación mira `dist/`: que esté en Vercel, en producción y en `main`, que tenga los cuatro valores, que no nombre al emulador, que exista `vercel.json` y que estén el manifiesto, `sw.js` y todo lo que `sw.js` guarda, sin diferencias. Si falla, no se publica |
| `engines.node`, `packageManager` | Node 24 en Vercel (`24.x`), que trae npm 11. `packageManager` documenta npm 11.17.0; Vercel no lo lee sin Corepack |

## Lógica de apoyo — `src/lib/` (además del motor)

| Archivo | Qué entrega |
|---|---|
| `money.ts` | Leer montos (pesos enteros, calculadora `+ - ×`), cantidades y porcentajes; `unitPriceFromTotal` (precio por unidad a partir del total pagado); mostrar `$ 12.500`, `+$ 17.500`, `1,5 kg`. ARS sin centavos; los centavos de un reparto se muestran redondeados al peso (medio hacia arriba, sobre el valor absoluto) |
| `ids.ts` | Token del grupo (16 bytes, base64url, 22 caracteres), ids de documentos y `nextTimestamp` (estrictamente creciente) |
| `dates.ts` | `todayISO`, validación y formato de fechas: se guardan `YYYY-MM-DD` y se muestran `30/12/2026`; en los renglones del tablero, `30/12` (`shortDate`) |
| `summary.ts` | `balanceBreakdown` (desglose de un saldo, D4), `headerTotals` (D9), `validatePurchaseEdit` (D12), `unassignedItems`, `resolvedLeftovers`, `byBalance` (saldos de más a favor a más en contra), `menuDetails`, `daySummary` (lo que le toca a cada uno por día, lo de todo el día y lo que no es de un día; el total es «Tu gasto»), `countedEntries` (los movimientos que el motor cuenta) |
| `titles.ts` | Cómo se llama cada cosa en las listas, los avisos y la Actividad: `menuTitle`, `entryTitle` (una transferencia es `Ana → Beto`) |
| `people.ts` | `removalOf`: de qué menús y sobrantes sale alguien al eliminarlo, o por qué no se puede |
| `activity.ts` | Actividad: lo que guarda cada línea (`purchaseActivity`, `menuActivity`, …), su texto (`activitySentence`, `activityLine`: «Ana editó la compra «Súper Día» · $ 12.500 · 14:32»; sin quién, «Alguien») y `groupActivityByDay` («Hoy», «Ayer», `30/12/2026`) |
| `export.ts` | «Exportar movimientos»: `movementsCsv` y `csvFileName` (abajo) |
| `forms.ts` | Borradores de texto → documentos del contrato, con vista previa en vivo: compra (por ítem: precio por unidad o total pagado, y categoría obligatoria), gasto/transferencia/ingreso (con el contador de lo que falta), menú (stock disponible y costo), sobrante, transferencia desde una deuda |
| `groupLink.ts` | `groupTokenFrom`: el token que hay en un enlace, en un mensaje o suelto |
| `install.ts` | `installMode`: qué muestra «Instalar la app» en cada equipo; `isIOS`, `isPhone`, `canOfferScreen` (cuándo se puede mostrar la pantalla de instalar) e `installPath` |
| `sorting.ts` | Orden de las listas (D15), qué va a la papelera y lo que muestra el tablero: `latestSpending` (3 compras o gastos) y `hasMovements` |
| `meals.ts` | Qué se come y cómo se nombra el día: `mealSlot` (almuerzo hasta las 15, después cena), `currentMenu` (el que toca, o el primero que viene, y el que le sigue), `mealHeadline`, `mealWhen`, `longDay` y `eaters` |
| `menuPhoto.ts` | `stockPhoto`: qué foto de la app le toca a un título, por la primera comida que nombra; `fitInside`, las medidas de la foto propia |
| `invite.ts` | La invitación: el mensaje y la dirección `https://wa.me/?text=` |

### El archivo de movimientos — `src/lib/export.ts`

Una fila por compra, menú, gasto, transferencia, ingreso y sobrante, ordenadas por fecha y carga. No va lo de la
Papelera ni un movimiento con un reparto que el motor ignora.

| Columna | Qué lleva |
|---|---|
| Fecha | `dd/mm/aaaa`. Un sobrante no tiene fecha: va el día en que se resolvió |
| Tipo | Compra, Menú, Gasto, Transferencia, Ingreso o Sobrante |
| Descripción | El título; en un menú, `Cena · Asado`; en un sobrante, el ítem |
| Quién | Quién pagó, mandó o recibió la plata. Vacío en menús y sobrantes |
| Para quiénes | Entre quiénes se reparte, quién recibe la transferencia, los comensales o a quién se asigna el sobrante |
| Pagado | Compras y gastos. Su suma es el «Total del grupo» (C69) |
| Transferido · Recibido · Consumido | Transferencias · ingresos · menús y sobrantes |

- Formato (spec 006, D8): `;`, UTF-8 con BOM, `CRLF`, pesos enteros sin `$` ni puntos. Una celda que empieza con `=`,
  `+`, `-`, `@`, tabulación o retorno de carro lleva `'` adelante; con `;`, comillas o saltos va entre comillas.
- Redondeo: cada monto al peso, medio hacia arriba, como `formatMoney`. En «Pagado», los pesos que se pierden al
  redondear fila por fila van a las filas con más centavos (resto mayor), para que la suma dé el total redondeado.
- Nombre: `la-granja-<grupo sin tildes ni signos>-<aaaa-mm-dd>.csv`. Ajustes lo baja con un `Blob` y un enlace con
  `download`, sin el menú de compartir.

El motor respeta `deletedAt` en `LeftoverResolution` (D8): un sobrante marcado no entra en `computeAssignments` ni en
los saldos.

## Tema y marca — `src/index.css`

Único lugar con colores, letra, radios, bordes y sombras; ninguna pantalla escribe un color literal (C24).

- **Colores** (paleta Sol): un bloque `:root` claro y el mismo bloque, con las mismas variables, dentro de
  `@media (prefers-color-scheme: dark)`. La app sigue al sistema, sin interruptor.
- **Forma**: un bloque `html` (letra Figtree empaquetada con `@fontsource-variable/figtree`, radios y borde
  de 1 px, sin sombras). No cambia entre claro y oscuro. `surface` es la tarjeta; `control`, el borde de
  lo que se toca. `--border` es el borde de las tarjetas (suave) y `--input`, el de lo que se toca (3:1).
  `--whatsapp` es el botón que invita y `--bubble`, el globo del mensaje.
- **Listas**: una sola tarjeta con `divide-y`; un renglón mide 44 px y uno de dos líneas, hasta 60. Los títulos
  de sección van en minúscula normal.
- **Variables con un uso que no se deduce del nombre**: `--primary-text` es el naranja legible como texto o
  ícono (`--primary` nunca va como texto sobre fondo claro); `--primary-border`, el borde del botón
  principal y de la opción elegida; `--selected`, el contorno del ticket o menú abierto; `--positive`, la
  plata a favor; `--sidebar-ring`, el foco dentro de la barra lateral.
- **Foco del teclado**: una sola regla `:focus-visible` que usa `--ring`. La barra lateral redefine `--ring`.
- **Marca**: el nombre que se ve es «La Granja», con la frase «new year weekend» (texto alternativo «La Granja, new year weekend»). `src/assets/logo.webp` (fondo claro) y
  `logo-fondo-oscuro.webp` (letras blancas) miden 996 × 728 y salen de `docs/design/2026-12-19-entrada/logo-A-claro.svg` y `logo-A-oscuro.svg` con `node scripts/logos.mjs`. «Entrá a tu grupo» elige
  según el tema con `<picture>`; la barra lateral usa siempre el de letras blancas (160 px de ancho). `public/icon.svg` es el
  sol con la hoja. El repositorio y `package.json` conservan el nombre viejo.
- **Vista previa del enlace** (spec 007): `index.html` lleva `og:title` y `og:description`, iguales para todos
  los grupos. `pwa/preview.ts` suma `og:image` al compilar solo si está `VERCEL_PROJECT_PRODUCTION_URL`, así la
  dirección publicada no se escribe en el repositorio. La imagen es `public/og.png` (1200 × 630, `node scripts/og.mjs`).

## La entrada — `src/screens/Entrada.tsx`

Una capa por encima de la app (`role="dialog"`, `aria-modal`) con dos momentos: la animación (`src/assets/entrada.mp4`) y la bienvenida (fondo azul, logo con la frase en el centro y un botón redondo con una flecha, «Ingresar» para lectores de pantalla). `main.tsx` la pone alrededor del router: la app de atrás sigue cargando pero va con `inert`.

- **Cuándo**: `planDeEntrada` (`src/lib/entrada.ts`, pura) decide una sola vez, al abrir: `ninguna` (computadora, desde 1024 px, o ya vista hoy), `bienvenida` (celular acostado, «reducir movimiento» o ahorro de datos) o `video`. «Vista» es tocar la flecha, que guarda la fecha en `lagranja/entrada`; una fecha de hoy o futura cuenta como vista. Nunca se vuelve a decidir con la app abierta.
- **El video**: se baja entero con `fetch` (3 s como máximo), se reproduce desde la memoria (`Blob` + `URL.createObjectURL`), sin sonido. Un toque, el final, un error, `play()` rechazado o pasar los 3 s llevan a la bienvenida. Mientras baja se ve solo el azul.
- **Medidas**: en `src/index.css` (`.entrada`), todas en `--u`, lo que mide 1 px del video con `object-fit: cover`, para que el logo no salte entre el último cuadro y la bienvenida. Los colores son `--entrada-*`.
- **Teclado**: Tab da la vuelta dentro de la capa. Durante la animación hay un botón «Saltar la animación» que ocupa la pantalla. Al llegar a la bienvenida, por cualquier camino, el foco queda en «Ingresar»; el anillo del foco solo se dibuja después de la primera tecla (`data-teclado` en la capa). Un Enter repetido sobre la flecha no entra.
- **Cambiar las fotos**: `docs/entrada.md`.

## Pantallas — `src/screens/`

Rutas (`src/App.tsx`): `/`, `/crear` y `/g/:token`, que es Balances (índice) y de ahí cuelgan `compras`, `menus`,
`actividad`, `ajustes`, `invitar` e `instalar`.

| Ruta | Qué muestra |
|---|---|
| `/` (`Home.tsx`) | Con un grupo en el equipo, lo abre (el último). Sin ninguno, «Entrá a tu grupo»: pegar el enlace. Nunca ofrece crear |
| `/crear` (`CreateGroup.tsx`) | «Tu nombre», el grupo y los demás. Nada en la app lleva ahí |
| `/g/:token/invitar` (`Invite.tsx`) | Al terminar de crear. Sin navegación; quien no administra vuelve a Balances |
| `/g/<token>/instalar?soy=<id>` (`Install.tsx`) | «Poné La Granja en tu celular». Sin navegación. «Instalarla en el celular», abajo |

Un grupo de los recientes que ya no existe se saca de la lista y se pasa a «Entrá a tu grupo» con un aviso.

Las secciones son seis: Balances, Compras, Menús, Actividad, Ajustes y Resumen; en la barra de abajo van en seis columnas
iguales. `GroupLayout` abre el grupo (y muestra su estado o el aviso sin conexión), pregunta «¿Quién sos?» si este
equipo no lo sabe y dibuja la navegación. El corte es 1024 px (`lg:` y `useIsDesktop`): debajo, columna y barra
inferior, con una cabecera (nombre del grupo, el botón de la sección y WhatsApp, que en Ajustes no va); desde ahí, barra lateral fija
(logo, nombre del grupo en hasta dos renglones, secciones y WhatsApp abajo), Compras y Menús con la lista a la
izquierda y el detalle a la derecha (`DetailColumnContext`), y Ajustes en dos columnas.

La página ocupa toda la pantalla del iPhone (`viewport-fit=cover` en `index.html`), así que lo que va pegado abajo tiene que
sumar `env(safe-area-inset-bottom)`: la barra, el final de cada sección, los paneles, el aviso de guardado y la flecha de la entrada.

### Balances, el tablero

| Ancho | Orden |
|---|---|
| Celular | Resumen (tu saldo, tu gasto, total del grupo), avisos, «Sin asignar» (plegado en un renglón con cuántos productos son y el total; «Ver» lo despliega), deudas (3 y «Ver las N»), saldos (con más de tres personas, el propio y «Ver los N»), últimas compras, sobrantes resueltos |
| Computadora | Los tres montos en una fila; los saldos en una franja de fichas, con el desglose flotando; debajo, columnas: deudas, «Sin asignar» con sobrantes (si hay) y últimas compras. Mide lo que la ventana: lo que no entra se desplaza adentro de su columna. Los avisos van arriba |

**Qué se come** (`screens/MealHero.tsx`, lo pone `GroupLayout`): arriba de todo y a todo el ancho, el menú que toca con su
foto y el que le sigue; los dos abren ese menú en Menús (`state.ver`). `useMealSlot` mira el reloj del equipo cada 30 s y
al volver a la app. Sin menús por venir no se muestra. En el celular pasa por debajo de la cabecera, que es transparente
solo con la pantalla arriba de todo (`useScrolled`): así el nombre del grupo no se encima con el plato; con un aviso de conexión arriba, la cabecera queda con su fondo. En la computadora la
foto cede alto (`.comida`) para que el tablero entre entero, y «Cargar compra o gasto» va encima de ella (`heroSlot`).

**Fotos de los menús** (`components/MenuPhoto.tsx`): la propia (`Menu.photo`) o, si no tiene, la de la app para ese título
(`src/assets/menus/`, origen y licencias en `docs/fotos-menus.md`; el crédito que pide una va al final de Ajustes); sin ninguna, queda el fondo azul. La propia se elige en
el formulario del menú, se achica en el equipo a 1000 px de lado y menos de 120.000 caracteres (`shrinkMenuPhoto`) y viaja
adentro del menú: no hay almacenamiento aparte ni cambian las reglas. Un equipo con una versión anterior de la app que
edite ese menú le borra la foto.

**Menús**: la lista empieza por hoy; lo que pasó queda en «Ya pasaron», salvo que no haya nada por venir. Tocar un menú lo
abre para leer (`MenuView.tsx`); «Editar» lleva al formulario.

**Para todo el día** (budín, muffins, salame, queso, pan): se suman en Menús con «Sumar algo para todo el día», o desde «Sin
asignar» con «Dejarlo para todo el día». Llevan ingredientes o un producto solo, que les da el nombre si no se escribe otro.
Por dentro son un `Menu` con `allDay: true` y `until` (el último día, inclusive), así que costos, sobrantes, papelera y avisos
son los mismos y no cambian las reglas de Firestore; `mealType` va en `almuerzo`, que es lo que ellas exigen, y no se mira.
Arrancan con los días del finde (`WEEKEND` en `src/lib/forms.ts`: 30/12 al 3/1), que se pueden cambiar en cada uno. Son para
todos: al guardar, los comensales son todos los activos (`withEveryone`). En Menús van juntos, después de los
almuerzos y las cenas, sin tarjeta y con el nombre en un renglón: acompañan, no compiten. Se anota cuánto salió (`yields`,
texto libre: «24 muffins») y se ve lo que costó en total, no por persona. En Balances
acompañan al menú en un renglón («Todo el día: Budín, Salame») y ocupan la foto solo si no queda ningún menú por venir. Un
equipo con una versión anterior los muestra como un almuerzo del primer día y, si los edita, los vuelve un almuerzo.

Sin nada cargado muestra solo «Cargar la primera compra». «Cargar» es el mismo de Compras (`useLoadFlow.tsx`).

«Marcar pagado» guarda la transferencia y muestra arriba de las deudas «X le pagó $ N a Y» con «Deshacer», que la manda a
la papelera. El aviso es del último pago y dura hasta salir de Balances; después se borra desde Compras. Dos toques en
menos de 600 ms cuentan como uno: la lista se corre y el segundo caería en otra deuda.

«Quién le paga a quién» pone primero las deudas de quien mira (`ownFirst`), pague o cobre; el resto sigue en el orden del
motor. En el celular se ven tres: sin esto, la propia podía quedar detrás de «Ver las N».

**Aviso al guardar** (`components/SavedNotice.tsx`): lo pide `useGuardedSave` con `announce` del contexto cuando el
documento quedó guardado («Compra guardada»; sin señal, «… en este equipo»). Vive en `GroupLayout`, así sigue a la vista
al cerrarse el formulario o cambiar de sección. Se va a los 4 s, no mueve nada y deja pasar los toques.

### Formularios a medio cargar

- `screens/forms/useUnfinished.tsx`: compra, gasto, transferencia y menú, nuevos o en edición, guardan lo escrito en `localStorage` con cada cambio. No se comparte: es de este equipo y de quien lo usa.
- Lo conservan tocar afuera, Esc, atrás, cambiar de sección y cerrar la app. Lo borran guardar, «Cancelar», «Empezar de cero» o «Descartarlos», y mandar el documento a la papelera.
- Se anuncia en «¿Qué querés cargar?» («Sin terminar: Coto del 30 · 2 ítems»), en el botón de Menús («Seguir con el menú sin terminar») y arriba del formulario.
- En edición se guarda también el documento tal como se abrió: si otra persona lo cambió, al guardar sigue apareciendo el aviso de `useGuardedSave`.
- Un ítem nuevo a medias va en `PurchaseDraft.item` y no cuenta en el ticket.

### Instalarla en el celular

Un celular es un iPhone, un iPad (`isIOS`: uno que se presenta como Mac se reconoce por la pantalla táctil) o un Android.

| Pieza | Qué hace |
|---|---|
| `screens/useInstallEntry.ts` | Se ofrece sola una vez por celular: al entrar al grupo en Balances, ya sabiendo quién sos, pasa a `instalar`. Se decide al entrar y no se vuelve a decidir con el grupo abierto. «Invitá al grupo» va antes y no cuenta; entrar por otra sección, sí. La entrada animada la tapa hasta que se pasa |
| El aviso de Android que llega tarde | No interrumpe: queda `pendiente`, y la próxima apertura lo espera hasta 2 s antes de mostrar Balances. Si no llega, se borra |
| `screens/Install.tsx` | En Android, «Instalar»; en iPhone y iPad, tres pasos con su dibujo; «Ahora no» (o «Volver» desde Ajustes). Al mostrarse queda `vista`. En la computadora, instalada o sin instalador, pasa a Balances. La dirección lleva siempre el `soy` de este equipo |
| Ajustes, «Instalar la app» | En Android y computadora, el botón del navegador; en iPhone y iPad, «Ver los tres pasos», que abre `instalar`: ahí no se muestran pasos |
| `soy` (`GroupLayout`) | Vale solo en la app instalada (`isStandalone`), para una persona activa y si el equipo no eligió a nadie. Desde ahí pasa a Balances reemplazando la entrada del historial. En el navegador se ignora |
| `pwa/plugin.ts` | Un script en el `<head>` agrega `<link rel="manifest">` en todos lados menos en iPhone y iPad (copia `isIOS`): el ícono de iPhone guarda la dirección en la que se está. `index.html` lleva `apple-mobile-web-app-capable` para iOS anteriores a 26 |

❓ Que el iPhone guarde `/g/<token>/instalar?soy=<id>` no está probado en un iPhone: lo cierra R27 (spec 008). Si guardara `/`, el ícono abre «Entrá a tu grupo», donde se pega el enlace.

### El administrador

`Group.adminId` es quien creó el grupo, o quien tocó «Ser administrador». `GroupContext` entrega `admin` (si ese
participante está activo; si no, el grupo cuenta como sin administrador), `isAdmin` y `canManage`.

| Grupo | Quién comparte, cambia el nombre del grupo y suma, renombra o desactiva gente |
|---|---|
| Con administrador | Solo él. «¿Quién sos?» no ofrece sumarse |
| Sin administrador | Cualquiera, como antes |

A quien está desactivado se lo puede **eliminar** (`removeParticipant`): queda con `deletedAt`, no llega a ninguna pantalla
y sale de `dinerIds` en sus menús y de los sobrantes repartidos, en el mismo lote. `removalOf` (`src/lib/people.ts`) dice
de dónde sale y cuándo no se puede: con compras, gastos o pagos suyos, o si es la única persona de un menú.

No es un candado (spec 007, D6): la pantalla esconde, las reglas no lo impiden. Cargar, editar y borrar es de todos.

Los formularios (`src/screens/forms/`) usan todos `components/FormDrawer.tsx`, que elige su forma: panel desde
abajo (menos de 1024 px), columna derecha (formulario `main` dentro de `DetailColumnContext`) o ventana
centrada (`<dialog>` nativo). En el panel desde abajo (el cuerpo se desplaza y el pie con totales y botones queda fijo, `shrink-0`; el contenedor del panel es `overflow-clip` y nunca se desplaza).
Papelera, «Invitar al grupo» (WhatsApp o copiar el enlace, `Share.tsx`; el enlace escrito está a la vista en la computadora, y en el celular solo si no se pudo copiar), «Administrador», «Exportar movimientos» e «Instalar la app» («Instalarla en el celular»; nada si ya está instalada): secciones de Ajustes.
«Entrá a tu grupo» deja pegar un enlace: la app instalada en un iPhone no comparte la memoria de Safari y los enlaces se abren en Safari.
`screens/Activity.tsx` muestra la Actividad agrupada por día, lo más nuevo arriba, con «Ver más». Texto en español rioplatense.
`screens/Summary.tsx` («Resumen», `/g/:token/resumen`) muestra lo que le toca a cada uno por día con `daySummary`: en la computadora, una tabla de personas por días con el total siempre a la vista; en el celular, un renglón por persona, con lo propio abierto. No guarda nada.

El ticket de compra (`forms/PurchaseForm.tsx`) muestra una línea por ítem (56 px) y "Sumar ítem" abre `forms/ItemPanel.tsx`, un panel por ítem ("Listo" / "Listo y otro", que conserva categoría, unidad y forma de precio; al tocar una línea se edita y aparece "Quitar ítem", que respeta D12). El panel del ítem es un segundo `FormDrawer` hermano del ticket, que sigue montado debajo.

Piezas de formulario en `src/components/`: `AmountField` (monto con botones + − × y resultado en vivo), `DateField`
(la fecha se dibuja día/mes/año y encima va un `input type="date"` transparente: en el celular abre el selector
del sistema), `ChoiceButtons` (categoría, unidad, modo de precio, tipo de comida y modo de reparto), `DinerPicker`. Ningún campo usa
`placeholder`: la orientación va como ayuda en letra chica debajo del campo (C20).

## Pruebas

- `src/lib/ledger.test.ts`: casos `A01`–`A22` de la spec 001 y extras `B01`–`B06`.
- `src/lib/lib.test.ts`: casos `U01`–`U14` de la spec 002.
- `src/lib/tablero.test.ts`: `Q01`–`Q15`, lo que calculan el tablero, la invitación (spec 007) y lo que se come.
- `e2e/tablero.spec.ts`: flujos `T11`–`T18` y `T20`–`T22` de la spec 007, `T23` (menús antes que las compras) `T24`–`T26` (lo que se come, Menús para leer y la foto propia), `T27`–`T29` (formularios a medio cargar) y `T30` (marcar y deshacer un pago); `T42`, «Resumen»; `T19` (sin señal) está en `instalar.spec.ts`. `e2e/crear.ts` crea grupos desde `/crear` para todos los archivos.
- `src/lib/activity.test.ts`: `T01`–`T04` (texto de cada línea y días). `src/lib/export.test.ts`: `H01`–`H06` (cómo se
  arma el archivo, C68) y `H07`–`H08` (cuadra con el «Total del grupo», C69).
- `src/lib/avatar.test.ts`: `L01`–`L04`, qué se dibuja, el color y la marca; `src/data/device.test.ts`: `L05`, el código del equipo (spec 009).
- `e2e/fotos.spec.ts`: flujos `J01`–`J11` de la spec 009, con dos o más navegadores. Las imágenes se dibujan en `e2e/dibujos.ts`: ninguna foto entra al repositorio. Antes de abrir en otro equipo un grupo recién creado, espera a que esté en el emulador.
- `e2e/flujos.spec.ts`: flujos `F01`–`F24` de Playwright (Chromium, 375 × 812; F20 y F22–F24 usan 360 × 740) y el flujo extra `G01` (el panel no se corre al escribir), un solo escenario encadenado
  sobre el mismo navegador; verifican mirando la pantalla. Configuración en `playwright.config.ts`.
- El título de cada prueba empieza con su identificador.
- `e2e/computadora.spec.ts`: flujos `K01`–`K10` de la spec 003 y extras `G02` (nada se pide afuera), `G04` (foco
  visible en la barra lateral), `G05` (nombre de grupo largo), `G08` (los rótulos de opción entran en su botón), `G09` (a 1024, los botones del detalle entran enteros), `G10` (Esc con un ítem abierto no cierra el ticket) y `G11` (tras un signo de la calculadora, el cursor queda al final).
- `e2e/accesibilidad.spec.ts`: axe en claro y oscuro, a 375 y 1280: `G03` (las seis pantallas de C23), `G06`
  (formularios y paneles) y `G07` («¿Quién sos?» y papelera con cosas).
- `e2e/seed.ts` carga por la interfaz el grupo de muestra que usan esos dos archivos.
- `e2e/compartido.spec.ts`: flujos `S01`–`S09` de la spec 004, con dos navegadores, y extras `G12` (claves viejas intactas),
  `G13` (abrir y guardar sin llegar al servidor), `G14` (choque en gastos y menús) y `G15` (accesibilidad de lo nuevo).
- `e2e/entrada.spec.ts`: flujos `W01`–`W11` y el extra `G18` (el logo no salta del video a la bienvenida). `G17` (el logo lleva la frase) y `G20` (la fecha abre el calendario tocando cualquier parte) están en `computadora.spec.ts`. `src/lib/entrada.test.ts`: `V01`–`V04`, la regla de cuándo se muestra.
- Todas las pruebas, salvo las de `entrada.spec.ts`, arrancan con la entrada ya vista: `playwright.config.ts` guarda `lagranja/entrada` con la fecha de mañana en el `storageState`. Es el único lugar; la app no tiene ningún atajo.
- `rules-test/firestore.rules.test.ts`: `X01`–`X08`, `X09`–`X12` del registro de Actividad, `X13` del administrador y `X14`–`X15` de la foto y la marca, con `@firebase/rules-unit-testing` y el proyecto `demo-reglas`.
- `e2e/actividad.spec.ts`: flujos `N01`–`N11` de la spec 006 y el extra `G19` (accesibilidad de Actividad y Ajustes). Mira el servidor con la API del emulador como administrador (`Bearer owner`). `N08` pone en el emulador las reglas de `c878f7d` (las de antes) y las restaura. `N09` cuenta las consultas que viajan en el canal `Listen` de Firestore.
- `e2e/instalar.spec.ts`: flujos `P01`–`P15` de la spec 006, parte B, y `P16`–`P23` de la spec 008 (`P19` usa el Chrome instalado en la máquina: el navegador sin ventana de Playwright no informa si una página se puede instalar). Compila cinco versiones (`e2e/build-version.mjs`) en `node_modules/.tmp/instalar/` y las sirve con `evals/vercel-server.mjs`; publicar es cambiar la carpeta. `src/lib/install.test.ts`: `I01`–`I04`.
- Playwright tiene ocho proyectos: `celular` (`flujos.spec.ts`), `computadora` (`computadora` y `accesibilidad`), `compartido`, `actividad`, `tablero`, `entrada` (parte de un navegador vacío), `instalar` y `fotos`. Solo `entrada` e `instalar` dejan guardar la app (`serviceWorkers`).
- `evals/run.sh` corre C1–C10 (spec 001), C11–C18 y C20 (spec 002) y C21–C34 (spec 003) y C35–C45 (spec 004), C47–C55 (la entrada), C56–C62 (la publicación en Vercel) C63–C82 (spec 006), C83–C97 (spec 007), C98–C105 (spec 008) y C106–C118 (spec 009). Se relanza solo dentro del emulador. `theme-pairs.mjs`
  compara las variables claras y oscuras; `theme-contrast.mjs` calcula el contraste de lo que se toca. `entrada-video.mjs` mide el video de la entrada (C51–C53) con `ffmpeg` y `ffprobe`, que tienen que estar en el PATH.
- `evals/published-app.mjs <dirección>` repite C75 y C76 contra lo publicado, con Firebase cortado. `evals/pwa-dist.mjs` (C74) mira `dist/`.
- `evals/link-preview.mjs` (C93) compila con y sin la variable de Vercel y mira las etiquetas y la imagen.
- `evals/published.mjs <dirección>` (C43, C44, C58, C77, C93) se corre contra lo publicado. En esta máquina lo corre
  `evals/vercel-local.mjs`, con `evals/vercel-server.mjs`: un servidor en Node puro, en un puerto libre, que sirve `dist/` aplicando lo que usa
  `vercel.json` (primero los archivos, después las redirecciones; falla si `vercel.json` usa algo que no imita). Ahí no
  se mira el caché. `evals/vercel-config.mjs` (C57) lee `vercel.json`: rutas, encabezados y qué ramas publican, con el
  minimatch de Node. `evals/publicacion-doc.mjs` (C62) revisa `docs/publicacion.md`. `evals/published-rules.mjs` (C45 y C71) recibe
  `--emulator` o `--real`; un error que no sea un rechazo de las reglas no cuenta como pase. C71 exige además que con
  sesión se pueda leer el registro: con las reglas de antes de la spec 006, falla.
