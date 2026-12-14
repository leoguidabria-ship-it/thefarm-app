---
status: implementada
depends_on: [001]
---

# Spec 002 · Pantallas: inicio, compras, menús, balances y papelera

Esta spec construye las pantallas de la app para el celular. Con ellas se crea un grupo, cada uno dice quién es, se cargan los tickets de despensa ítem por ítem y los gastos generales, se arman los menús con lo que se consumió, y se ven los saldos y quién le paga a quién, con una papelera para recuperar lo borrado. Por ahora los datos quedan guardados solo en el equipo donde se usa: sincronizarlos entre celulares es la spec siguiente.

**Tipo:** `feature` · **Flujo:** `requirements-first`

## Estado previo

Describe `main` en el commit `31acb49`. Quien implemente corre primero `git log 31acb49..main --stat`.

- `ARCHITECTURE.md` describe lo construido. Lo que importa para esta spec:
  - Vite + React + TypeScript + Vitest. `src/App.tsx` es un esqueleto sin pantallas.
  - `src/types/domain.ts`: el contrato de datos.
  - `src/lib/ledger.ts`: el motor de cuentas (`itemTotalPrice`, `splitAmount`, `computeAssignments`, `assertCanAssign`, `computeBalances`, `whoPaysNow`, `simplifyDebts`), con errores `LedgerError` y avisos `LedgerWarning`.
- `evals/run.sh`: chequeos C1–C10 de la spec 001, todos en verde.
- `docs/research/2026-12-12-plan-de-desarrollo.md`: el plan del MVP. Esta spec cubre la fase 4 del plan menos Actividad, CSV y PWA (ver D2).

## Qué se construye

1. **Herramientas:** Tailwind CSS, shadcn/UI (componentes copiados en `src/components/ui/`), React Router, Lucide y Playwright (pruebas de punta a punta con Chromium).
2. **Capa de datos `src/data/`:**
   - Una interfaz `GroupStore` con las operaciones que usan las pantallas: leer el grupo, suscribirse a cambios, alta y edición de participantes, compras, menús, gastos generales y sobrantes resueltos, borrar (marca `deletedAt`) y restaurar.
   - Una implementación sobre el almacenamiento local del navegador, un grupo por clave.
   - La forma de lo guardado copia la de Firestore en la sección 5 del plan (un documento de grupo y sus subcolecciones), para que la spec 003 cambie solo la implementación.
   - `src/data/` es el único lugar que toca el almacenamiento del navegador. Ahí también se guarda quién sos en cada grupo y la lista de grupos recientes del equipo.
3. **Agregados al motor (`src/lib/`), funciones puras y probadas:**
   - Plata y cantidades (`src/lib/money.ts`): leer un monto escrito (con la calculadora de D7), leer una cantidad («1,5»), y mostrar montos y cantidades en formato argentino (D6).
   - Token del grupo: 16 bytes al azar del generador criptográfico del navegador, en base64url (22 caracteres).
   - Desglose de un saldo por participante (D4) y los totales de la cabecera de Balances (D9).
   - Validación de edición de una compra (D12).
   - El motor respeta `deletedAt` en los sobrantes resueltos (D8).
4. **Pantallas** (texto en español rioplatense, D14):
   - **Inicio** (`/`): crear un grupo (nombre y nombres de los participantes, al menos 2) y lista de grupos recientes de este equipo.
   - **Grupo** (`/g/:token`): barra inferior con cuatro pestañas, **Menús**, **Compras**, **Balances** y **Ajustes** (D5).
   - **«¿Quién sos?»**: la primera vez que se abre un grupo en el equipo. Lista los participantes activos y permite sumarse con un nombre nuevo (D10).
   - **Compras**: lista de compras de despensa, gastos, transferencias e ingresos (D15). Un botón principal para cargar cualquiera de los cuatro.
     - **Compra de despensa:** título, fecha (hoy por defecto), quién pagó (vos por defecto) e ítems. Cada ítem lleva nombre, categoría (`comida`, `bebida`, `supermercado`), unidad (`u`, `kg`, `l`), cantidad y precio por unidad (D3). Se ven el total de cada línea y el total del ticket en vivo.
     - **Gasto:** título, monto, quién pagó, fecha y reparto en los cuatro modos (Igual, Partes, Porcentaje, Exacto). Trae el selector «Todos / Ninguno» y, en Exacto y Porcentaje, un contador en vivo de lo que falta asignar; no se puede guardar hasta que falte cero.
     - **Transferencia:** de quién, para quién y monto.
     - **Ingreso:** quién recibió, monto y entre quiénes se reparte.
     - Todo se puede editar (D12) y borrar (va a la papelera).
   - **Menús**: agrupados por fecha (D15), almuerzo y cena.
     - Al crear o editar un menú se cargan fecha, tipo, título opcional y comensales (con «Todos / Ninguno»).
     - Los ítems se eligen entre los que tienen stock disponible, agrupados por categoría y con lo disponible a la vista, indicando cuánto se usó.
     - Se ve en vivo el costo de cada ítem, el total del menú y cuánto le toca a cada comensal.
     - Si se pide más de lo disponible, no se guarda y se explica cuánto queda.
   - **Balances**:
     - Cabecera con *Tu gasto*, *Total del grupo* y *Tu saldo neto* (D9).
     - «Quién paga ahora», destacado.
     - Aviso **«Sin asignar»** con el monto total y la lista de ítems sobrantes (nombre, cantidad que queda, costo y quién lo compró). Cada ítem tiene tres acciones: *Asignar a un menú* (uno existente o uno nuevo, con el ítem y la cantidad ya cargados), *Repartir entre…* (participantes elegidos y cantidad, por defecto todo lo que queda) y *Se lo queda quien lo compró*.
     - Lista de sobrantes ya resueltos, cada uno con *Deshacer* (D8).
     - Saldos de todos. Al tocar a una persona se ve su desglose (D4).
     - Deudas simplificadas, cada una con **«Marcar como pagado»**: con un toque carga la transferencia.
     - Si el motor devuelve avisos, un cartel discreto dice que hay datos inconsistentes y cuáles.
   - **Ajustes**: nombre del grupo; participantes (sumar, renombrar, desactivar y reactivar, nunca borrar, D11); cambiar quién sos; y **Papelera**, con las compras, menús y gastos borrados, cada uno con *Restaurar*.
5. **Pruebas:**
   - Unitarias `U01`–`U12` (Vitest).
   - Flujos `F01`–`F15` (Playwright, pantalla de 375 × 812). El título de cada prueba empieza con su identificador.
6. **`evals/run.sh`:** chequeos C11–C18, sumados a los de la spec 001.
7. **Cierre:** `ARCHITECTURE.md` actualizado y la spec movida a `specs/done/` con `status: implementada`.

## Decisiones cerradas

**DECIDIDAS por Leo (2026-12-12, antes de escribir la spec):**

- **D1 · Datos solo en este equipo.** Las pantallas guardan en el navegador, detrás de la capa `src/data/`. Firebase entra en la spec 003 y reemplaza esa capa sin tocar las pantallas. Hasta entonces, abrir el enlace del grupo en otro celular no muestra los datos.
- **D2 · Alcance:** Inicio, «¿Quién sos?», Compras (con gastos, transferencias e ingresos), Menús, Balances, Ajustes y Papelera. Actividad, exportar a CSV e instalación como app van después.
- **D3 · Precio solo por unidad:** cantidad × precio por unidad, como dice el plan. No se carga el total de la línea.
- **D4 · Deudas siempre simplificadas, más desglose.** No hay interruptor de simplificar. El desglose de una persona muestra cada componente de su saldo, y la suma de los componentes da el saldo:
  - pagó en compras,
  - pagó en gastos,
  - transferencias enviadas,
  - consumo en menús,
  - su parte de gastos,
  - transferencias recibidas,
  - ingresos (lo que recibió y su parte),
  - sobrantes que se le asignaron,
  - lo sin asignar que absorbe provisoriamente como comprador.

**DECIDIDAS por Leo (Gate 1, 2026-12-14):** aprobó tal como estaban estas once, propuestas por Claude el 2026-12-12. No se vuelven a discutir en la implementación.

- **D5 · Pestañas:** Menús, Compras, Balances y Ajustes, en ese orden. Al entrar a un grupo se abre **Balances**, porque es el resumen de cómo vienen las cuentas.
- **D6 · Moneda y formato.** En esta entrega la moneda es ARS sin centavos, fija.
  - Los montos se escriben en pesos enteros y se guardan en centavos, como pide el contrato. Un monto con centavos se rechaza con el mensaje «Sin centavos: escribí pesos enteros».
  - Se muestran así: `$ 12.500`. Los saldos llevan signo: `+$ 17.500` y `-$ 12.500`.
  - Al mostrar, los centavos que salen de un reparto se redondean al peso (el medio, hacia arriba). El cálculo sigue exacto en centavos.
  - Cantidades: `1,5 kg`, `3 u`, `0,75 l`, con hasta 3 decimales.
- **D7 · Calculadora en los montos:** se puede escribir una cuenta con `+`, `-` y `×` (también `*` o `x`), por ejemplo `1500+2500`. No hay división, para no generar centavos. Una cuenta inválida no se guarda y se avisa.
- **D8 · Un sobrante resuelto se puede deshacer.** El contrato suma una sola línea, `deletedAt?: number | null`, en `LeftoverResolution`. El motor ignora los sobrantes con `deletedAt`, igual que las compras borradas. Sin esto, un sobrante resuelto por error no tendría vuelta.
- **D9 · Cabecera de Balances:**
  - *Total del grupo* = compras + gastos (sin transferencias ni ingresos).
  - *Tu gasto* = lo que consumiste o se te asignó: tu parte de los menús, los sobrantes repartidos o adjudicados a vos y tu parte de los gastos. Lo sin asignar no cuenta.
  - Así, la suma del gasto de todos más lo sin asignar da el total del grupo.
  - *Tu saldo neto* = tu saldo del motor.
- **D10 · «¿Quién sos?»:** se elige de la lista o se suma un nombre nuevo, que queda como participante. Se recuerda por grupo en este equipo y se cambia desde Ajustes.
- **D11 · Participantes:** no se borran, se desactivan.
  - Un desactivado no aparece para elegir en cargas nuevas, ni en «Todos».
  - Sigue apareciendo en saldos, deudas y cargas viejas, y se puede reactivar.
- **D12 · Editar:** compras, menús y gastos se pueden editar. En una compra:
  - No se puede bajar la cantidad de un ítem por debajo de lo ya usado en menús y sobrantes, ni sacar un ítem que tenga consumos.
  - El mensaje dice cuánto está usado y dónde.
- **D13 · Aspecto:** Tailwind + shadcn/UI, solo tema claro, pensado primero para 375 px de ancho. Los formularios se abren en un panel que sube desde abajo (*drawer*). Los botones y zonas táctiles miden al menos 44 px.
- **D14 · Idioma:** español rioplatense, con vos («¿Quién sos?», «Cargá», «Elegí»).
- **D15 · Orden de las listas:**
  - Menús: por fecha ascendente, almuerzo antes que cena.
  - Compras y gastos: por fecha descendente y, en la misma fecha, el último cargado primero.

## Decisiones delegadas al agente

- **Estructura de carpetas y componentes.** Criterio: pantallas en `src/screens/`, piezas reutilizables en `src/components/`. La plata y las cantidades se calculan solo en `src/lib/` (C15).
- **Cómo se sincronizan las pantallas con `GroupStore`** (hook propio, contexto, etc.). Criterio: lo más simple que permita que la spec 003 cambie la implementación sin tocar las pantallas.
- **Qué componentes de shadcn/UI instalar.** Criterio: solo los que se usan.
- **Cómo preparan su estado las pruebas de Playwright.** Criterio: pueden encadenarse (una sola serie que sigue el escenario de abajo) o preparar su estado por separado, pero lo que verifican lo verifican mirando la pantalla, no el almacenamiento.
- **Pruebas extra** además de U01–U12 y F01–F15: bienvenidas, con prefijo `V` (unitarias) o `G` (flujos).

## Condiciones de parada

El agente se detiene y pregunta, sin seguir por su cuenta, si:

- Algo de la spec necesita Firebase o red.
- Cumplir un criterio obliga a cambiar el contrato más allá de la línea de D8.
- Un número esperado de los flujos no da al calcularlo a mano con las reglas del motor.
- Una herramienta (Tailwind, shadcn/UI, React Router, Playwright o su navegador) no se puede instalar o ejecutar en la máquina. No cambia de herramienta ni de versión mayor por su cuenta.
- Un cambio rompe un chequeo de la spec 001 y la única salida es modificar una prueba de esa spec.

## Criterios de aceptación

| # | Criterio | Eval |
|---|---|---|
| C11 | Siguen en verde los chequeos de la spec 001 | `evals/run.sh` corre C1–C10 sin `FAIL` |
| C12 | Pasan las 12 pruebas unitarias nuevas | Eval E3 (abajo) sale con código 0 |
| C13 | Pasan los 15 flujos en pantalla de celular | Eval E4 (abajo) sale con código 0 |
| C14 | Solo `src/data/` toca el almacenamiento del navegador | `grep -rlE "localStorage\|indexedDB\|sessionStorage" src --include=*.ts --include=*.tsx \| grep -v "^src/data/"` no devuelve nada |
| C15 | Las pantallas no hacen cuentas de plata | `grep -rnE "BigInt\|Math\.(round\|floor\|ceil)\|parseFloat\|toFixed" src/screens src/components` no devuelve nada |
| C16 | La plata no usa punto flotante | `grep -nE "Math\.(round\|floor\|ceil)\|parseFloat\|toFixed" src/lib/money.ts src/lib/ledger.ts` no devuelve nada |
| C17 | El contrato cambió solo en la línea de D8 | `git diff --numstat 31acb49 -- src/types/domain.ts` da `1	0` y `git diff 31acb49 -- src/types/domain.ts \| grep -E "^\+ " ` muestra `deletedAt?: number \| null;` |
| C18 | `ARCHITECTURE.md` describe lo nuevo | `grep -q "src/data" ARCHITECTURE.md && grep -q "GroupStore" ARCHITECTURE.md && grep -qi "playwright" ARCHITECTURE.md` |
| C19 | La interfaz se entiende y se usa bien en el celular | Rúbrica R1–R6 (abajo): Leo marca las seis como «sí» en Gate 2 |

**E3 — pruebas unitarias:**

```
npx vitest run --reporter=json --outputFile=evals/vitest.json
node -e "const r=require('./evals/vitest.json');const t=r.testResults.flatMap(f=>f.assertionResults);const ids=Array.from({length:12},(_,i)=>'U'+String(i+1).padStart(2,'0'));const miss=ids.filter(id=>!t.some(x=>x.title.startsWith(id+' ')&&x.status==='passed'));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log('12/12')"
```

**E4 — flujos:** Playwright corre contra la app compilada (`vite preview`) con pantalla de 375 × 812.

```
npx playwright test --reporter=json > evals/playwright.json
node -e "const r=require('./evals/playwright.json');const all=[];const walk=s=>{(s.specs||[]).forEach(x=>all.push(x));(s.suites||[]).forEach(walk)};r.suites.forEach(walk);const ids=Array.from({length:15},(_,i)=>'F'+String(i+1).padStart(2,'0'));const miss=ids.filter(id=>!all.some(x=>x.title.startsWith(id+' ')&&x.ok));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log('15/15')"
```

Ni `evals/vitest.json` ni `evals/playwright.json` se commitean.

## Pruebas unitarias

| # | Caso | Resultado esperado |
|---|---|---|
| U01 | Token de grupo, 100 veces | Cada uno tiene 22 caracteres de `[A-Za-z0-9_-]`; los 100 son distintos |
| U02 | Leer monto (ARS sin centavos): `12.500` · `12500` · `12,50` · `` (vacío) | 1250000 · 1250000 · error «Sin centavos…» · error |
| U03 | Calculadora: `1500+2500` · `3×2500` · `3*2500` · `10000-2500` · `1500+` · `abc` · `10/2` | 400000 · 750000 · 750000 · 750000 · error · error · error |
| U04 | Leer cantidad: `1,5` · `2` · `0,25` · `1,2345` · `0` · `-1` | 1500 · 2000 · 250 · error · error · error |
| U05 | Mostrar monto: 1250000 · 1250050 · 1250049 · saldo 1750000 · saldo -1250000 · saldo 0 | `$ 12.500` · `$ 12.501` · `$ 12.500` · `+$ 17.500` · `-$ 12.500` · `$ 0` (comparando con espacios normales) |
| U06 | Mostrar cantidad: 1500 kg · 3000 u · 750 l | `1,5 kg` · `3 u` · `0,75 l` |
| U07 | Desglose en el escenario A14 de la spec 001, participante `a` | Pagó en compras +2000000; consumo en menús -500000; su parte de gastos -300000; el resto 0; suma +1200000 = su saldo |
| U08 | Desglose en A14 de `b` y `c`, y en A11, A13, A18 y A20 de todos | Para cada participante, la suma de los componentes es igual a su saldo |
| U09 | Totales en A14 | Total del grupo 2900000; tu gasto: a 800000 · b 1050000 · c 1050000 |
| U10 | Totales en A11 | Total del grupo 2000000; tu gasto: a 500000 · b 500000 · c 500000; sin asignar 500000 (suma de gastos + sin asignar = total) |
| U11 | Sobrante deshecho: A12 con el sobrante marcado `deletedAt` | Saldos y sin asignar de A11 |
| U12 | Editar compra: en A12, bajar la carne de 2000 a 1999 · dejarla en 2000 · sacar el ítem | Rechazado (usado 2000) · aceptado · rechazado |

## Flujos en pantalla

Un solo escenario, en orden. Participantes: Ana, Beto, Caro. Montos en pesos. Los flujos que dicen «sobre F…» parten del estado que dejó ese flujo.

| # | Flujo | Resultado esperado |
|---|---|---|
| F01 | En Inicio, crear el grupo «Finde de prueba» con Ana, Beto y Caro | La dirección es `/g/` + 22 caracteres base64url. Aparece «¿Quién sos?» con los tres. Se elige Ana y se abre Balances. Al recargar, «¿Quién sos?» no vuelve a aparecer |
| F02 | Volver a Inicio | «Finde de prueba» está en los recientes y abre el grupo |
| F03 | Compras: Ana carga «Súper» del 2026-12-30. Carne, comida, kg, `2`, `10000`; Coca, bebida, u, `3`, `2500` | Las líneas muestran `$ 20.000` y `$ 7.500`, y el total `$ 27.500`. La compra queda en la lista con `$ 27.500` |
| F04 | Menús: cena del 2026-12-30, comensales Ana, Beto y Caro, Carne `1,5` | Se ve costo `$ 15.000` y `$ 5.000` por persona. Al guardar, el menú aparece en esa fecha |
| F05 | Otro menú intenta usar Carne `1` | El selector muestra Carne con `0,5 kg` disponible; con `1` no se guarda y el mensaje dice cuánto queda |
| F06 | Balances, sobre F04 | Saldos: Ana `+$ 10.000`, Beto `-$ 5.000`, Caro `-$ 5.000`. «Sin asignar» muestra `$ 12.500` con Carne (0,5 kg, `$ 5.000`) y Coca (3 u, `$ 7.500`) |
| F07 | Coca → *Repartir entre…* solo Caro; Carne → *Se lo queda quien lo compró* | Ana `+$ 17.500`, Beto `-$ 5.000`, Caro `-$ 12.500`. «Sin asignar» desaparece. Quién paga ahora: Caro. Deudas: Caro → Ana `$ 12.500`; Beto → Ana `$ 5.000` |
| F08 | *Deshacer* el sobrante de Carne y volver a adjudicarlo a quien lo compró | Al deshacer: Carne vuelve a «Sin asignar» con `$ 5.000`. Al volver a adjudicar: los saldos de F07 |
| F09 | «Marcar como pagado» en Caro → Ana | En Compras aparece la transferencia de `$ 12.500`. Saldos: Ana `+$ 5.000`, Beto `-$ 5.000`, Caro `$ 0`. Deudas: Beto → Ana `$ 5.000` |
| F10 | Gasto: Beto paga «Nafta» `9000`, Igual entre todos | Ana `+$ 2.000`, Beto `+$ 1.000`, Caro `-$ 3.000` |
| F11 | Gasto nuevo en Exacto por `9000`: Ana `4000`, Beto `4000` | Dice que faltan `$ 1.000` y no deja guardar. Con Caro `1000` dice que faltan `$ 0` y deja. Se cancela sin guardar |
| F12 | Ingreso: Ana recibe «Devolución» `1000+2000`, entre todos | El ingreso queda con `$ 3.000`. Saldos: Ana `$ 0`, Beto `+$ 2.000`, Caro `-$ 2.000` |
| F13 | Borrar la Nafta; ir a Ajustes → Papelera; restaurarla | Sin la Nafta: Ana `+$ 3.000`, Beto `-$ 4.000`, Caro `+$ 1.000`. Restaurada: los saldos de F12 |
| F14 | Tocar a Beto en Balances | El desglose muestra pagó en gastos `+$ 9.000`, consumo en menús `-$ 5.000`, su parte de gastos `-$ 3.000`, ingresos `+$ 1.000`, y un total de `+$ 2.000` igual a su saldo |
| F15 | Ajustes: desactivar a Caro y sumar a Dani; después recargar la página | En un menú nuevo, los comensales y «Todos» no incluyen a Caro e incluyen a Dani. Caro sigue en Balances con `-$ 2.000`. Tras recargar, todo lo cargado sigue ahí |

## Rúbrica (C19)

Leo la evalúa en Gate 2 con la app abierta en el navegador en tamaño celular, o en su celular si la red lo permite. Claude la revisa antes con capturas a 375 px y 360 px y dice qué encontró. Cada punto se marca «sí» o «no»; pasa con seis «sí».

| # | Pregunta |
|---|---|
| R1 | ¿Se carga un ticket de 5 ítems sin perderse, sin zoom y sin que el teclado tape lo que se escribe? |
| R2 | En cada pantalla, ¿queda claro qué es lo primero que hay que tocar? |
| R3 | ¿Los montos se leen fácil y están en el formato de siempre (`$ 12.500`)? |
| R4 | Cuando algo no se puede guardar, ¿el mensaje dice qué pasó y cómo seguir, con vos? |
| R5 | En Balances, ¿se puede decir quién le paga a quién y cuánto en menos de 10 segundos, sin explicación? |
| R6 | A 360 px de ancho, ¿no hay nada cortado, encimado ni que obligue a desplazarse de costado? |

## Efectos que escapan del sistema

Ninguno sobre datos ni personas: no hay red, cuentas ni envíos. Instalar las herramientas baja paquetes de npm y el navegador Chromium de Playwright, que quedan en la máquina. El agente trabaja en una rama sin push.

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| Sincronizar entre celulares (Firebase), acceso anónimo y el distintivo ámbar de «pendiente de subir» | La spec 003, cuando Leo tenga creado el proyecto de Firebase |
| Pestaña Actividad y exportar a CSV | La spec 004, con Firebase ya andando (Actividad vive en Firestore) |
| Instalación como app (PWA), uso sin señal garantizado y publicación en Cloudflare | La spec 004, o antes si Leo quiere probarla en el celular durante un viaje |
| Cargar el total de la línea del ticket en vez del precio por unidad | Si a Leo le resulta incómodo al cargar un ticket real |
| Otras monedas y montos con centavos | El primer viaje fuera de Argentina |
| Interruptor de «Simplificar deudas» | Si alguien del grupo pide ver las deudas sin simplificar |
| Tema oscuro | Si Leo lo pide después de usarla |

## Evidencia (2026-12-14)

Salida de `bash evals/run.sh` sobre la rama `spec/002-pantallas-nucleo`:

```
PASS C1 el proyecto compila
PASS C2 los tipos no tienen errores
PASS C3 todas las pruebas pasan
PASS C4 los 22 casos de aceptación pasan (22/22)
PASS C5 el motor no depende de Firebase, React ni la red
PASS C6 el motor no usa punto flotante
PASS C7 el contrato está completo
PASS C8 CLAUDE.md tiene las reglas (4 líneas)
PASS C9 npm test existe
PASS C10 .env.local está ignorado
PASS C11 siguen en verde los chequeos de la spec 001 (C1-C10 sin FAIL)
PASS C12 pasan las 12 pruebas unitarias nuevas (12/12)
PASS C13 pasan los 15 flujos en pantalla de celular (15/15)
PASS C14 solo src/data/ toca el almacenamiento del navegador
PASS C15 las pantallas no hacen cuentas de plata
PASS C16 la plata no usa punto flotante
PASS C17 el contrato cambió solo en la línea de D8
PASS C18 ARCHITECTURE.md describe lo nuevo
18 pasan · 0 fallan
```

- `npx vitest run`: 2 archivos, 40 pruebas pasan (A01–A22, B01–B06 y U01–U12).
- `npx playwright test`: 15 flujos pasan (F01–F15), Chromium a 375 × 812, contra `vite preview`.
- Los números de F03–F15 coinciden con el cálculo a mano con las reglas del motor; ninguna condición de parada se activó.
- Revisión previa de C19: los 15 flujos corridos también a 360 px, sin desplazamiento horizontal en ninguna pantalla (se midió `scrollWidth` contra el ancho de la ventana) y con capturas a 360 y 375 px revisadas a ojo. R1–R6 las marca Leo en Gate 2.
- Decisiones nuevas registradas en `decisions.md` (cinco).

## Ajustes de Gate 2 (2026-12-14)

En la revisión de Gate 2, Leo encontró que el formulario del ticket confunde (título, nombre del ítem y categoría se mezclan), que los textos de ejemplo dentro de los campos parecen datos cargados, que falta poder cargar el total pagado de un ítem y que la calculadora del estudio (sección 6 del plan) no se ve. La rama **no** pasó Gate 2. Estos ajustes se hacen en la misma rama; la evidencia de arriba queda como historia de la primera entrega.

### Decisiones cerradas

**DECIDIDAS por Leo (Gate 2, 2026-12-14):**

- **G1 · Ticket más claro.**
  - «Título» pasa a llamarse **«¿Dónde compraste?»**, con la ayuda «Para reconocer el ticket en la lista. Ej.: Coto del 30.» debajo del campo.
  - El nombre del ítem pasa a llamarse **«Producto»**, con la ayuda «Un renglón del ticket. Ej.: Vacío.».
  - Cada ítem es una tarjeta con su producto arriba.
  - La **categoría** se elige con tres botones con ícono: *Comida*, *Bebida* y *Súper* (este último guarda `supermercado`). No tiene valor por defecto: sin categoría, el ítem no se guarda y el mensaje dice «Elegí la categoría de <producto>».
  - La **unidad** se elige con tres botones, *u*, *kg* y *l*, con *u* por defecto.
- **G2 · Precio por unidad o total pagado (reemplaza a D3).** Cada ítem tiene dos botones, *Por unidad* y *Total pagado*, con *Por unidad* por defecto.
  - Con *Total pagado*, lo escrito es el `totalPrice` del ítem, exacto. El `unitPrice` se calcula como total × 1000 / cantidad, redondeado al centavo (el medio, hacia arriba), y se muestra debajo, ej. «$ 12.000 por kg».
  - Con *Por unidad*, sigue como antes (D3 de la spec 001).
  - El total del ticket es la suma de los `totalPrice`. El contrato no cambia.
- **G3 · Sin textos de ejemplo dentro de los campos.** Ningún campo de la app usa `placeholder`. Donde haga falta orientar, va una ayuda en letra chica **debajo** del campo. Al sumar un ítem a un menú, la cantidad aparece vacía y el costo no se muestra hasta que haya una cantidad válida.
- **G4 · Calculadora visible.** Junto a cada campo de monto hay botones **+**, **−** y **×** (al menos 44 px) que agregan el signo al final de lo escrito. Debajo se sigue viendo el resultado («= $ 4.000») o por qué no se entiende la cuenta.
- **G5 · Nada se corta en los formularios.** Con un formulario abierto y con datos, a 360 px de ancho, el pie (totales y botones) entra completo y no hay desplazamiento de costado.
- **G6 · Fecha siempre en día/mes/año.** Toda fecha que se muestra, incluida la del campo de fecha de los formularios, se ve como `30/12/2026`, sin importar el idioma del navegador. En el celular se sigue eligiendo con el selector del sistema.

### Decisiones delegadas al agente

- **Cómo mostrar la fecha en día/mes/año sin perder el selector del sistema** (por ejemplo, un botón con la fecha que abre un `input type="date"` oculto). Criterio: en el celular se elige con el selector nativo y en pantalla siempre se lee día/mes/año.
- **Íconos de categoría.** Criterio: los de Lucide que mejor se entiendan sin leer el texto; el texto va igual al lado.
- **Ajustar F01–F15** a los nombres nuevos de los campos. Criterio: los números esperados no cambian.

### Criterios de aceptación nuevos

| # | Criterio | Eval |
|---|---|---|
| C20 | Ningún campo usa texto de ejemplo adentro | `grep -rn "placeholder" src/screens src/components --exclude-dir=ui` no devuelve nada |
| C12 (cambia) | Pasan las 14 pruebas unitarias | E3 con `U01`–`U14` |
| C13 (cambia) | Pasan los 21 flujos | E4 con `F01`–`F21` |

**Pruebas unitarias nuevas**

| # | Caso | Resultado esperado |
|---|---|---|
| U13 | Precio por unidad desde el total: 2500 (2,5 kg) con total 3000000 · 3000 (3 u) con total 100000 · 1500 con total 1000 | unitario 1200000 y total 3000000 · unitario 33333 y total 100000 · unitario 667 y total 1000 |
| U14 | Mostrar fecha: `2026-12-30` · `2027-01-02` | `30/12/2026` · `02/01/2027` |

**Flujos nuevos** (sobre un grupo nuevo; F19 con el navegador en `en-US`)

| # | Flujo | Resultado esperado |
|---|---|---|
| F16 | Ticket «Coto del 30» de Ana: Vacío, Comida, kg, `2,5`, *Total pagado* `30000` | La línea muestra `$ 30.000` y «$ 12.000 por kg»; el ticket, `$ 30.000`. Un menú que usa `1` kg de Vacío cuesta `$ 12.000` |
| F17 | Ticket con un ítem «Hielo» sin categoría | No se guarda y dice «Elegí la categoría de Hielo». Al tocar *Súper*, se guarda |
| F18 | En un gasto, escribir `1500`, tocar **+**, escribir `2500` | El campo dice `1500+2500` y debajo `= $ 4.000`. Guardado, el gasto figura con `$ 4.000` |
| F19 | Con el navegador en inglés, abrir un ticket nuevo y guardar uno del 2026-12-30 | El campo de fecha muestra la fecha de hoy como día/mes/año; en la lista, el ticket figura con `30/12/2026` |
| F20 | A 360 × 740: ticket abierto con 3 ítems, y menú abierto con 2 ítems y 3 comensales | En los dos, el ancho de la página no pasa los 360 px y el borde derecho del total queda dentro de la pantalla |
| F21 | Abrir cada formulario (grupo nuevo, ticket, gasto, transferencia, ingreso, menú, ajustes) y sumar un ítem a un menú | Ningún campo tiene el atributo `placeholder`; la cantidad del ítem del menú está vacía y no se muestra costo |

### Rúbrica

C19 vuelve a evaluarse entera en Gate 2: Leo marca R1–R6 de nuevo, con estos ajustes hechos.

## Evidencia de los ajustes de Gate 2 (2026-12-14)

Salida de `bash evals/run.sh` sobre la rama `spec/002-pantallas-nucleo`:

```
PASS C1 el proyecto compila
PASS C2 los tipos no tienen errores
PASS C3 todas las pruebas pasan
PASS C4 los 22 casos de aceptación pasan (22/22)
PASS C5 el motor no depende de Firebase, React ni la red
PASS C6 el motor no usa punto flotante
PASS C7 el contrato está completo
PASS C8 CLAUDE.md tiene las reglas (4 líneas)
PASS C9 npm test existe
PASS C10 .env.local está ignorado
PASS C11 siguen en verde los chequeos de la spec 001 (C1-C10 sin FAIL)
PASS C12 pasan las 14 pruebas unitarias nuevas (14/14)
PASS C13 pasan los 21 flujos en pantalla de celular (21/21)
PASS C14 solo src/data/ toca el almacenamiento del navegador
PASS C15 las pantallas no hacen cuentas de plata
PASS C16 la plata no usa punto flotante
PASS C17 el contrato cambió solo en la línea de D8
PASS C18 ARCHITECTURE.md describe lo nuevo
PASS C20 ningún campo usa texto de ejemplo adentro
19 pasan · 0 fallan
```

- `npx vitest run`: 42 pruebas pasan (A01–A22, B01–B06, U01–U14). `npx playwright test`: 21 flujos pasan (F01–F21). F01–F15 solo cambiaron en los nombres de los campos; sus números esperados no cambiaron.
- Causa del pie cortado (G5): el pie del panel se podía achicar (`overflow` sin `shrink-0`) y, con el panel lleno y la pantalla baja, totales y botones quedaban recortados o fuera de la pantalla. F20 mide, con el panel abierto a 360 × 740, que ningún elemento del panel pase el borde derecho ni los botones el borde inferior, además del ancho de la página y del cuerpo desplazable.
- Delegadas: fecha con texto armado por la app sobre un `input type="date"` transparente; íconos de categoría de Lucide: Utensils (Comida), CupSoda (Bebida), ShoppingBasket (Súper). Decisiones nuevas en `decisions.md` (dos).
- Sin verificar: el teclado real de un celular, y que el selector de fecha del sistema abra al tocar el campo en un celular (se probó en Chromium de escritorio). R1–R6 las marca Leo.

## Ajuste de Gate 2, segunda vuelta (2026-12-14)

Al probar los ajustes G1–G6, Leo encontró que cargar un ítem tras otro hace muy largo el desplazamiento del ticket: cada ítem es una tarjeta alta y el formulario crece con cada uno. La rama sigue sin pasar Gate 2.

### Decisión cerrada

**DECIDIDA por Leo (Gate 2, 2026-12-14), eligiendo entre dos opciones:**

- **G7 · Lista de ítems + panel por ítem.**
  - **El ticket** muestra arriba «¿Dónde compraste?», fecha y quién pagó. Debajo va la lista de ítems, **una línea por ítem**: ícono de la categoría, producto, cantidad con unidad y total de la línea (ej. «🍴 Vacío · 2,5 kg · $ 30.000»). Al final están el botón **«+ Sumar ítem»** y el pie con el total y «Guardar».
  - **«+ Sumar ítem» abre un panel chico solo para ese ítem**, encima del ticket, con:
    - producto;
    - categoría (los tres botones de G1);
    - cantidad y unidad en la misma fila;
    - *Por unidad* / *Total pagado*;
    - el monto con la calculadora de G4;
    - el total de la línea y el precio por unidad.
  - El panel tiene dos botones:
    - **«Listo»** guarda el ítem en la lista y vuelve al ticket.
    - **«Listo y otro»** guarda el ítem y deja el panel abierto, vacío, para el siguiente, con el cursor en *Producto*. Conserva la categoría, la unidad y la forma de precio del anterior.
  - Los errores del ítem (sin categoría, cantidad o monto inválidos) se muestran en el panel y no lo dejan cerrar con «Listo».
  - **Tocar una línea** abre el mismo panel con ese ítem para editarlo. En la edición aparece **«Quitar ítem»**, que respeta D12: no se puede quitar un ítem con consumos.
  - **El ticket sin ítems no se guarda**, y el mensaje dice «Sumá al menos un ítem».
  - Los ítems se siguen guardando dentro de la compra; esto cambia solo la pantalla.

### Decisiones delegadas al agente

- **Cómo apilar el panel del ítem sobre el del ticket** (panel anidado o reemplazo del contenido). Criterio: al volver de «Listo», el ticket conserva todo lo cargado y la posición de su lista.
- **Ajustar F03, F16, F17, F20 y F21 a la carga nueva.** Criterio: los números esperados no cambian.

### Criterio que cambia

| # | Criterio | Eval |
|---|---|---|
| C13 (cambia) | Pasan los 24 flujos | E4 con `F01`–`F24` |

### Flujos nuevos (grupo nuevo, pantalla de 360 × 740)

| # | Flujo | Resultado esperado |
|---|---|---|
| F22 | Ticket «Coto del 30» de Ana. Con «Listo y otro»: Vacío, Comida, kg, `2,5`, *Total pagado* `30000` → Fernet, Bebida, u, `1`, *Por unidad* `14500` → Carbón, Súper, u, `2`, `4500` → Hielo, Súper, u, `3`, `1500`. Con «Listo»: Coca, Bebida, u, `2`, `2500` | Al pasar al ítem siguiente, el panel queda vacío en producto, cantidad y monto, y conserva la categoría, la unidad y la forma de precio del anterior. La lista muestra 5 líneas: `$ 30.000`, `$ 14.500`, `$ 9.000`, `$ 4.500` y `$ 5.000`. El total del ticket es `$ 63.000`. La lista entera mide 5 × 64 px o menos, y «Guardar» se ve sin desplazarse. Guardado, la compra figura con `$ 63.000` |
| F23 | Abrir esa compra, tocar la línea de Hielo, cambiar la cantidad a `4` y tocar «Listo». Después tocar Coca y «Quitar ítem» | Al cambiar la cantidad, la línea de Hielo dice `4 u` y `$ 6.000`, y el total `$ 64.500`. Al quitar la Coca, quedan 4 líneas y el total es `$ 59.500` |
| F24 | Ticket con «¿Dónde compraste?» lleno y sin ítems → «Guardar» | No se guarda y dice «Sumá al menos un ítem» |

### Rúbrica

C19 vuelve a evaluarse entera en Gate 2.

## Evidencia del ajuste G7 (2026-12-14)

Salida de `bash evals/run.sh` sobre la rama `spec/002-pantallas-nucleo`:

```
PASS C1 el proyecto compila
PASS C2 los tipos no tienen errores
PASS C3 todas las pruebas pasan
PASS C4 los 22 casos de aceptación pasan (22/22)
PASS C5 el motor no depende de Firebase, React ni la red
PASS C6 el motor no usa punto flotante
PASS C7 el contrato está completo
PASS C8 CLAUDE.md tiene las reglas (4 líneas)
PASS C9 npm test existe
PASS C10 .env.local está ignorado
PASS C11 siguen en verde los chequeos de la spec 001 (C1-C10 sin FAIL)
PASS C12 pasan las 14 pruebas unitarias nuevas (14/14)
PASS C13 pasan los 24 flujos en pantalla de celular (24/24)
PASS C14 solo src/data/ toca el almacenamiento del navegador
PASS C15 las pantallas no hacen cuentas de plata
PASS C16 la plata no usa punto flotante
PASS C17 el contrato cambió solo en la línea de D8
PASS C18 ARCHITECTURE.md describe lo nuevo
PASS C20 ningún campo usa texto de ejemplo adentro
19 pasan · 0 fallan
```

- `npx playwright test`: 24 flujos pasan (F01–F24). F03, F16, F17, F19, F20 y F21 se ajustaron a la carga por panel; sus números esperados no cambiaron.
- Delegadas: el panel del ítem es un segundo panel hermano del ticket (el ticket sigue montado y conserva su borrador y su lista); cada línea mide 56 px (la lista de 5 ítems mide menos de 5 × 64 px). Decisión nueva en `decisions.md`.
- Sin verificar: teclado real de celular con el panel del ítem; el foco entre dos paneles apilados solo se probó en Chromium de escritorio. R1–R6 las marca Leo.

## Evidencia de la corrección del panel desplazado (2026-12-14)

Defecto: con un ticket abierto o el panel de un ítem, al enfocar un campo el contenedor del panel (`[role=dialog]`) se corría hacia arriba (`scrollTop` 116) y quedaba un hueco vacío bajo el pie.

Causa: `vaul` agrega al panel un `::after` de 200 % de su alto por debajo; eso infla el `scrollHeight` del contenedor (2036 contra 679 de `clientHeight`). Con `overflow-hidden` el contenedor sigue siendo desplazable por programa y el navegador lo desplaza al enfocar un campo. Corrección: `overflow-clip` en `DrawerContent`, que no admite desplazamiento.

- `G01` (flujo extra, 360 × 740) y F20 verifican en cada panel abierto: el `scrollTop` sigue en 0 aun forzándolo con `scrollTop = 100`, el borde inferior del pie coincide con el del panel (≤ 1 px) y el borde superior queda dentro de la pantalla. Con `overflow-hidden` G01 falla (`scrollTop` 100); con `overflow-clip` pasa.
- C13 exige ahora F01–F24 y G01 (`24/24 + G01`).

```
PASS C1 el proyecto compila
PASS C2 los tipos no tienen errores
PASS C3 todas las pruebas pasan
PASS C4 los 22 casos de aceptación pasan (22/22)
PASS C5 el motor no depende de Firebase, React ni la red
PASS C6 el motor no usa punto flotante
PASS C7 el contrato está completo
PASS C8 CLAUDE.md tiene las reglas (4 líneas)
PASS C9 npm test existe
PASS C10 .env.local está ignorado
PASS C11 siguen en verde los chequeos de la spec 001 (C1-C10 sin FAIL)
PASS C12 pasan las 14 pruebas unitarias nuevas (14/14)
PASS C13 pasan los 24 flujos en pantalla de celular (24/24 + G01)
PASS C14 solo src/data/ toca el almacenamiento del navegador
PASS C15 las pantallas no hacen cuentas de plata
PASS C16 la plata no usa punto flotante
PASS C17 el contrato cambió solo en la línea de D8
PASS C18 ARCHITECTURE.md describe lo nuevo
PASS C20 ningún campo usa texto de ejemplo adentro
19 pasan · 0 fallan
```
