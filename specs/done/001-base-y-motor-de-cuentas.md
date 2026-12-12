---
status: implementada
depends_on: []
---

# Spec 001 · Base del proyecto y motor de cuentas

Esta spec arma el esqueleto de la app (que arranque, que compile y que corra pruebas) y la parte que hace todas las cuentas: cuánto cuesta lo que se comió en cada menú, cuánto quedó sin asignar, cuánto pone o debe cada uno y quién le transfiere a quién. No incluye pantallas ni base de datos: es el cálculo, probado con casos concretos, para que las pantallas se apoyen en algo que ya se sabe que da bien.

**Tipo:** `feature` · **Flujo:** `requirements-first`

## Estado previo

Describe `main` en el commit `a672ac4`. Quien implemente corre primero `git log a672ac4..main --stat`.

No hay código de la app. El repositorio tiene solo la estructura base: `CLAUDE.md` (gates y Definition of Done), `ARCHITECTURE.md`, `decisions.md`, `evals/run.sh` vacío, `.claude/settings.json` (los agentes no pueden hacer push ni merge), `.gitignore`, y las carpetas `specs/done/`, `learnings/`, `docs/postmortems/` y `docs/research/`.

- `docs/research/2026-12-12-plan-de-desarrollo.md`: el plan completo del MVP, escrito por Leo. De ahí salen el contrato de datos (sección 5, "Contrato TypeScript"), las reglas de negocio (sección 3) y las reglas de ingeniería (sección 4). Esta spec cubre las fases 1 y 3 del plan, con el recorte de la decisión D1.

## Qué se construye

1. **Proyecto base:** Vite + React + TypeScript, con Vitest. `npm run dev`, `npm run build` y `npm test` funcionan.
2. **`CLAUDE.md`**: se le suma una sección con las cuatro reglas innegociables de la sección 4 del plan, sin tocar lo que ya tiene.
3. **`src/types/domain.ts`:** copia exacta del contrato de la sección 5 del plan.
4. **`src/lib/ledger.ts`:** el motor de cuentas, funciones puras:
   - Precio total de un ítem a partir de cantidad y precio unitario.
   - Costo de cada consumo de un menú y de cada sobrante resuelto.
   - Stock por ítem: comprado, ya asignado, remanente y su costo.
   - Validación de que un consumo o un sobrante nuevo no pase el stock disponible.
   - Reparto de un monto en partes iguales, por partes, por porcentaje y exacto.
   - Saldo neto por participante, monto total sin asignar, «Quién paga ahora» y simplificación de deudas.
   - Lista de avisos cuando los datos vienen inconsistentes (ver A20).
5. **`src/lib/ledger.test.ts`:** los casos de aceptación A01–A22, cada uno con su identificador al principio del nombre de la prueba (`"A01 …"`).
6. **`evals/run.sh`:** un chequeo por criterio C1–C10, como dice su encabezado. Correrlo da todo `PASS`.
7. **`ARCHITECTURE.md`** actualizado con lo construido, y la spec movida a `specs/done/` con `status: implementada` al terminar.

## Decisiones cerradas

DECIDIDAS por Leo (Gate 1, 2026-12-12): aprobó las diez tal como estaban, propuestas por Claude sobre su plan. No se vuelven a discutir en la implementación.

- **D1 · Alcance.** Esta spec es solo base del proyecto + motor de cuentas. Tailwind, shadcn/UI, React Router, Lucide, Firebase, Cloudflare, PWA y Playwright van en las specs siguientes, con la primera pantalla que los use. *Porque* el plan pide que el motor tenga todas sus pruebas en verde antes de la interfaz, y una entrega chica se revisa mejor.
- **D2 · Lo que sobra, mientras nadie lo asigne, lo absorbe quien lo compró.** Para el saldo, el stock sin asignar cuenta provisoriamente como si se lo quedara quien lo pagó; el monto se informa aparte como "sin asignar". *Porque* así nadie debe plata por algo que nadie consumió todavía, y la suma de todos los saldos da siempre cero. Cuando el sobrante se reparte o se asigna a un menú, el saldo se corrige solo.
- **D3 · Precio total del ítem** = cantidad × precio unitario, redondeado al centavo más cercano (el medio centavo, hacia arriba). Ej.: 1,5 kg a $9,99 = $14,985 → $14,99.
- **D4 · Costo de cada consumo.** Es proporcional al precio total del ítem (no al precio unitario), y los centavos sueltos se acomodan para que lo cobrado de un ítem nunca pase su precio total y dé exacto cuando el ítem se termina. Se calcula en orden de creación (fecha de alta y, si empatan, identificador). El costo guardado en cada consumo (`allocatedCost`) es solo informativo: el saldo siempre lo recalcula.
- **D5 · Ingresos** (ej. una devolución): quien recibe la plata queda debiéndola al grupo, y el monto se acredita entre los elegidos según el modo de reparto. Una **transferencia** funciona como un gasto: suma a quien la manda y resta a quien la recibe.
- **D6 · Borrados.** Una compra, menú o gasto con `deletedAt` deja de contar en todo. Si se borra una compra, sus consumos en menús y sus sobrantes resueltos también dejan de contar; vuelven si se restaura.
- **D7 · Menú sin comensales:** no consume nada; sus ítems siguen sin asignar.
- **D8 · Unidades de reparto.** Porcentajes en centésimas de punto (10000 = 100 %), y tienen que sumar exactamente 10000. Partes: enteros mayores que cero. Exacto: los montos tienen que sumar exactamente el total. Si no se cumple, el reparto se rechaza con un error.
- **D9 · Empates** (residuos, «Quién paga ahora», simplificación de deudas): gana el identificador de participante que va primero en orden alfabético.
- **D10 · Participantes desactivados** (`active: false`) conservan su saldo: desactivar no cambia ningún número.

## Decisiones delegadas al agente

- **Nombres y firmas de las funciones de `ledger.ts`.** Criterio: funciones puras exportadas, tipadas con `domain.ts`; `bigint` adentro, `MoneyString` en los bordes; un error de validación es un error tipado propio (no un `string` suelto).
- **Cómo armar el proyecto base** (plantilla de Vite sobre la carpeta ya creada, o a mano). Criterio: el resultado más chico que cumpla los criterios; nada instalado que esta spec no use.
- **Pruebas extra** además de A01–A22: bienvenidas, con el mismo formato de nombre (`"Bxx …"`).

## Condiciones de parada

El agente se detiene y pregunta, sin seguir por su cuenta, si:

- Alguna herramienta (npm, Vite, Vitest, TypeScript) no se puede instalar o ejecutar en la máquina. No cambia de herramienta ni de versión mayor por su cuenta.
- Cumplir un criterio obliga a cambiar el contrato de `domain.ts`.
- Al calcular a mano, un caso de la tabla de aceptación da distinto de lo que dice la spec.
- Algo de la spec obliga a usar números con coma (punto flotante) para plata o cantidades.

## Criterios de aceptación

| # | Criterio | Eval |
|---|---|---|
| C1 | El proyecto compila | `npm run build` sale con código 0 |
| C2 | Los tipos no tienen errores | `npx tsc --noEmit -p tsconfig.app.json` sale con código 0 (o el `tsconfig` que incluya `src/`) |
| C3 | Todas las pruebas pasan | `npx vitest run` sale con código 0 |
| C4 | Están los 22 casos de aceptación y pasan | Eval E1 (abajo) sale con código 0 |
| C5 | El motor no depende de Firebase, React ni la red | `grep -nE "from ['\"](firebase\|@firebase\|react)\|fetch\(" src/lib/ledger.ts` no devuelve nada |
| C6 | El motor no usa punto flotante | `grep -nE "Math\.(round\|floor\|ceil)\|parseFloat\|toFixed\|Number\(" src/lib/ledger.ts` no devuelve nada |
| C7 | El contrato está completo | Eval E2 (abajo) sale con código 0 |
| C8 | `CLAUDE.md` tiene las reglas | `grep -c -iE "BigInt\|deletedAt\|ledger\.ts\|Math\.round" CLAUDE.md` devuelve 4 o más, y cada una de las cuatro palabras aparece al menos una vez |
| C9 | `npm test` existe | `grep -q '"test": "vitest' package.json` |
| C10 | Las claves locales no se suben | `git check-ignore -q .env.local` sale con código 0 |

**E1 — los 22 casos:**

```
npx vitest run --reporter=json --outputFile=evals/vitest.json
node -e "const r=require('./evals/vitest.json');const t=r.testResults.flatMap(f=>f.assertionResults);const ids=Array.from({length:22},(_,i)=>'A'+String(i+1).padStart(2,'0'));const miss=ids.filter(id=>!t.some(x=>x.title.startsWith(id+' ')&&x.status==='passed'));if(miss.length){console.error('Faltan o fallan:',miss.join(', '));process.exit(1)}console.log('22/22')"
```

**E2 — el contrato:** cada uno de estos nombres aparece exportado en `src/types/domain.ts`: `MoneyString`, `MilliQty`, `PantryCategory`, `ItemUnit`, `MealType`, `GeneralEntryType`, `SplitMode`, `Group`, `Participant`, `PurchaseItem`, `Purchase`, `MenuConsumption`, `Menu`, `LeftoverResolution`, `SplitAllocation`, `GeneralExpense`.

```
for n in MoneyString MilliQty PantryCategory ItemUnit MealType GeneralEntryType SplitMode Group Participant PurchaseItem Purchase MenuConsumption Menu LeftoverResolution SplitAllocation GeneralExpense; do grep -qE "export (type|interface) $n\b" src/types/domain.ts || { echo "falta $n"; exit 1; }; done
```

En Gate 2, Leo (o quien revise) compara además `domain.ts` contra la sección 5 de `docs/research/2026-12-12-plan-de-desarrollo.md`: los campos tienen que ser los mismos.

## Casos de aceptación

Montos en centavos. Participantes `a`, `b`, `c`. Cantidades en milésimas (1000 = 1 kg, 1 l o 1 unidad).

**Repartos**

| # | Caso | Resultado esperado |
|---|---|---|
| A01 | Partes iguales: 100 entre `[c, a, b]` | a 34 · b 33 · c 33 |
| A02 | Partes iguales: 0 entre `[a, b]` → a 0 · b 0. Partes iguales entre nadie | Error |
| A03 | Por partes: 1000 con a=1, b=2 | a 333 · b 667 |
| A04 | Por porcentaje: 1000 con a=3333, b=3333, c=3334 | a 333 · b 333 · c 334 |
| A05 | Porcentajes que suman 9999; partes con un 0 o negativo | Error en los dos |
| A06 | Exacto: 1000 con a=400, b=600 → a 400 · b 600. Exacto con a=400, b=500 | Error en el segundo |

**Compras, consumos y stock**

| # | Caso | Resultado esperado |
|---|---|---|
| A07 | Precio total: 1500 a 999 · 1500 a 1000000 | 1499 · 1500000 |
| A08 | Carne 1500 (1,5 kg), total 1500000; un menú usa 500 | Costo del consumo 500000; quedan 1000 por 1000000 |
| A09 | Ítem de 3000 (3 u), total 1000; tres menús usan 1000 cada uno | Cada consumo cuesta 333 o 334; los tres suman 1000; quedan 0 |
| A10 | Ítem de 1500 con 1000 usados en menús y 400 resueltos como sobrante | Disponible 100; un consumo nuevo de 200 se rechaza; uno de 100 se acepta |

**Escenario completo** (cada caso parte del anterior salvo que diga otra cosa)

Base: `a` compra carne, 2000 (2 kg) a 1000000 el kg → 2000000. Cena del 2026-12-30 con comensales a, b, c, que usa 1500 de carne.

| # | Caso | Resultado esperado |
|---|---|---|
| A11 | La base | Saldos: a +1000000 · b −500000 · c −500000. Suman 0. Sin asignar: 500000 |
| A12 | Los 500 que sobran se reparten entre b y c | a +1500000 · b −750000 · c −750000. Sin asignar: 0. Quién paga ahora: `b` |
| A13 | En vez de A12, los 500 se adjudican a quien compró | a +1000000 · b −500000 · c −500000. Sin asignar: 0 |
| A14 | Sobre A12: `b` paga nafta por 900000, en partes iguales entre a, b, c | a +1200000 · b −150000 · c −1050000. Quién paga ahora: `c`. Deudas simplificadas: c → a 1050000; b → a 150000 (dos transferencias) |
| A15 | Se cargan las dos transferencias de A14 | Todos en 0. Quién paga ahora: nadie |
| A16 | Sobre A14, la nafta se borra → vuelve a A12. Se restaura → vuelve a A14 | Los saldos de A12 y de A14 |
| A17 | Sobre A12, se borra la compra de carne | Todos en 0. Sin asignar: 0 |
| A18 | Aparte: `a` recibe un ingreso de 300000, a repartir en partes iguales entre a, b, c | a −200000 · b +100000 · c +100000 |
| A19 | Aparte: un menú sin comensales usa 1000 de un ítem de 1500 que pagó `a` | El ítem sigue con 1500 sin asignar; los saldos suman 0 |
| A20 | Aparte (datos que llegan cruzados sin señal): ítem de 1500, total 1500000, pagado por `a`; un menú de `b` usa 1000 y otro posterior de `c` usa 1000 | Se cobra 1000000 al primero y 500000 al segundo; nunca más que el total; los saldos suman 0; el ítem aparece en la lista de avisos |
| A21 | Sobre A12, `c` se desactiva | Los saldos no cambian |
| A22 | 200 casos al azar (montos, participantes y modos de reparto variados, generados con semilla fija) | En cada reparto, la suma de las cuotas es exactamente el total; en cada escenario, los saldos suman 0 |

## Efectos que escapan del sistema

Ninguno. No se conecta a Firebase, no publica nada y no hace push: el agente trabaja en una rama del repositorio local.

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| Pantallas (Compras, Menús, Balances, Actividad), Tailwind, shadcn/UI, React Router, Lucide | La spec 002, cuando esta esté en `main` |
| Firebase (datos, acceso anónimo, uso sin señal) y sus reglas de seguridad | La spec que conecte los datos, cuando Leo tenga creado el proyecto de Firebase |
| Publicación en Cloudflare y PWA | Cuando haya al menos una pantalla para probar en el celular |
| Formato de montos para mostrar (incluido el modo sin centavos) | La spec de la pantalla de Balances |
| Cabecera *Tu gasto* / *Total del grupo* | La spec de la pantalla de Balances |
| Exportar a CSV, registro de actividad | La spec de la pantalla de Actividad |
| Pruebas de punta a punta con Playwright | La primera spec con un flujo completo en pantalla |

## Estado de los requisitos para implementar

- ✅ **El repositorio.** Creado por Leo el 2026-12-12 (`thefarm-app`, privado).
- ✅ **Gate 1.** Aprobada por Leo el 2026-12-12, con las decisiones D1–D10 tal como estaban.

La spec no deja decisiones abiertas y le corresponde al agente `complete-spec`. Disparador: "implementá la spec 001".

## Evidencia (2026-12-12)

Salida de `evals/run.sh` sobre la rama `spec/001-base-y-motor-de-cuentas`:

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
10 pasan · 0 fallan
```

- `npx vitest run`: 1 archivo, 28 pruebas pasan (A01–A22 y B01–B06).
- `npm run dev` arranca (Vite escucha en el puerto pedido).
- Los casos de la tabla de aceptación coinciden con el cálculo a mano; ninguna condición de parada se activó.
- Decisiones nuevas registradas en `decisions.md` (dos, ámbito `[ledger]`).
