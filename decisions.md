# thefarm-app — Decisiones

> Append-only: acá no se corrige nada. Cuatro campos por decisión — el formato está en
> `CLAUDE.md`.
>
> Nace sin entradas.

## 2026-12-12 · [ledger] Un gasto general inválido se ignora entero y se avisa

**Qué se decide**: en `computeBalances`, un gasto, transferencia o ingreso con monto o reparto inválido no suma ni resta a nadie y deja el aviso `invalid_entry`; no lanza.
**Por qué**: un solo registro corrupto no puede dejar sin saldos a toda la pantalla de Balances, y ignorar el registro completo (crédito y débito juntos) mantiene la suma de saldos en cero. La validación estricta, con error, ocurre al guardar mediante `splitAmount`.
**La invalidaría**: que la interfaz necesite distinguir un registro inválido de uno inexistente más allá del aviso.

## 2026-12-12 · [ledger] El costo de consumos y sobrantes se calcula con una sola secuencia por ítem

**Qué se decide**: consumos de menú y sobrantes resueltos de un mismo ítem comparten una secuencia ordenada por `createdAt` e `id`; el costo de cada uno es la diferencia de costo acumulado redondeado.
**Por qué**: la spec 001 (D4) fija el orden de creación y exige que lo cobrado nunca pase el total y cierre exacto; los sobrantes consumen el mismo stock que los menús, así que tienen que estar en la misma secuencia.
**La invalidaría**: que los sobrantes dejen de consumir stock del ítem.

## 2026-12-14 · [pantallas] Las pantallas leen el grupo con useSyncExternalStore sobre GroupStore

**Qué se decide**: `useSnapshot(token)` se suscribe a `GroupStore.subscribe` y lee `getSnapshot`, que devuelve la misma referencia mientras no haya cambios. Sin contexto de estado propio ni copia del grupo en componentes.
**Por qué**: es lo más simple que deja a la spec 003 cambiar la implementación (Firestore con `onSnapshot`) sin tocar pantallas: solo tiene que respetar el contrato de referencia estable.
**La invalidaría**: que la implementación de Firestore no pueda ofrecer lectura síncrona del último valor.

## 2026-12-14 · [pantallas] Balances es la ruta del índice del grupo y las otras pestañas cuelgan de ella

**Qué se decide**: `/g/:token` abre Balances (D5) y las demás pestañas son `/g/:token/menus`, `/compras` y `/ajustes`. La dirección que se comparte sigue siendo `/g/` + token.
**Por qué**: F01 pide que la dirección del grupo sea `/g/` + 22 caracteres y que se abra Balances; así las dos cosas valen a la vez.
**La invalidaría**: que se quiera compartir un enlace directo a otra pestaña con el mismo formato.

## 2026-12-14 · [pantallas] Los componentes de shadcn/UI se copian a mano y los selectores son nativos

**Qué se decide**: `src/components/ui/` tiene solo button, input (con su select nativo), label y drawer (sobre `vaul`), escritos con el mismo patrón que genera shadcn/UI. Las listas desplegables son `<select>` del sistema.
**Por qué**: se instala solo lo que se usa; el selector nativo da el mejor teclado y selector en el celular y no suma una dependencia.
**La invalidaría**: que haga falta un componente de shadcn/UI con comportamiento propio (combobox, calendario) que no se pueda copiar sin su CLI.

## 2026-12-14 · [pruebas] Los flujos F01–F15 se encadenan en un solo navegador

**Qué se decide**: `e2e/flujos.spec.ts` corre en serie sobre una sola página, siguiendo el escenario de la spec; cada flujo parte del estado que dejó el anterior y verifica mirando la pantalla.
**Por qué**: el escenario de la spec ya es una secuencia (cada flujo dice «sobre F…»); preparar el estado por separado obligaría a duplicar cargas o a escribir en el almacenamiento.
**La invalidaría**: que un flujo fallido tape a los siguientes y haga falta correrlos aislados.

## 2026-12-14 · [lib] Los formularios arman sus documentos en src/lib/forms.ts

**Qué se decide**: la lectura de campos, la vista previa en vivo y la construcción de compras, gastos, menús y sobrantes viven en `src/lib/forms.ts` y `summary.ts`; las pantallas pasan texto y reciben documentos o mensajes.
**Por qué**: la plata y las cantidades se calculan solo en `src/lib/` (C15) y esas funciones quedan probables sin navegador.
**La invalidaría**: que `forms.ts` crezca hasta mezclar reglas de dominio que deban estar en el motor.

## 2026-12-14 · [pantallas] La fecha se dibuja día/mes/año sobre un input de fecha transparente

**Qué se decide**: `DateField` muestra el texto `dd/mm/aaaa` armado por la app y superpone un `input type="date"` con opacidad 0 que ocupa todo el campo. Se guarda `YYYY-MM-DD`.
**Por qué**: el formato del input nativo depende del idioma del navegador (G6); superponerlo conserva el selector del sistema en el celular.
**La invalidaría**: un navegador donde el input transparente no abra su selector al tocarlo.

## 2026-12-14 · [pantallas] El pie del panel no se achica y el panel no reposiciona campos

**Qué se decide**: en `FormDrawer` el pie es `shrink-0`, el cuerpo es `min-h-0` con scroll vertical y sin scroll lateral, y el panel se crea con `repositionInputs={false}`.
**Por qué**: con el pie achicable, en pantallas bajas los botones y totales quedaban cortados por el panel; el viewport ya se redimensiona con el teclado (`interactive-widget=resizes-content`).
**La invalidaría**: un teclado de celular que tape el campo enfocado aun con el viewport redimensionado.

## 2026-12-14 · [pantallas] El panel de un ítem es un segundo panel hermano del ticket, no uno anidado

**Qué se decide**: `PurchaseForm` dibuja dos `FormDrawer` en paralelo: el ticket, siempre montado, y el panel del ítem encima cuando hay uno abierto. El borrador del ticket vive en `PurchaseForm`; el panel solo devuelve el ítem.
**Por qué**: así el ticket conserva todo lo cargado y la posición de su lista al volver de «Listo», sin depender de paneles anidados de la biblioteca.
**La invalidaría**: que dos paneles modales apilados den problemas de foco o de pila en algún navegador de celular.

## 2026-12-14 · [pantallas] El contenedor del panel usa overflow-clip, nunca overflow-hidden

**Qué se decide**: `DrawerContent` lleva `overflow-clip`. Solo el cuerpo del panel se desplaza; el contenedor y el pie no.
**Por qué**: `vaul` agrega un `::after` de 200 % del alto debajo del panel, que infla el `scrollHeight` del contenedor (2036 contra 679 de alto). Con `overflow-hidden` el contenedor sigue siendo desplazable por programa, y al enfocar un campo el navegador lo corre hacia arriba y deja un hueco bajo el pie. `overflow-clip` no admite desplazamiento. `G01` lo fuerza con `scrollTop = 100` y exige que siga en 0.
**La invalidaría**: que el panel necesite mostrar contenido fuera de su caja, por ejemplo la extensión de `vaul` al arrastrarlo hacia arriba.
