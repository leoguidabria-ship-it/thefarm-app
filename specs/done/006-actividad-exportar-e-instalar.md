---
status: implementada
depends_on: [004, 005]
---

# Spec 006 · Actividad, exportar, e instalarla como app

**Aprobada por Leo en Gate 1 el 2026-12-21.**

**Avance (2026-12-21):** la parte A está publicada (merge 32381d5, «71 pasan · 0 fallan» sobre `main`). Leo pegó las
reglas en Firebase; C45 y C71 pasaron contra el proyecto real. R15–R17: Leo dio los tres «sí» con la app publicada. La
parte B está publicada (merge 82ae389, «80 pasan · 0 fallan» sobre `main`): contra la dirección pasaron C43, C44, C58, C75
y C77. R18–R20: Leo dio los tres «sí» el 2026-12-22. C76 pasa contra la
dirección desde el 2026-12-23. R21: Leo dio el «sí» el 2026-12-24 («Ya lo abrí dos veces y se actualizó»). Archivada.

Con esta spec, cada grupo tiene una sección **Actividad** que muestra quién cargó, editó, borró o restauró cada cosa, y
un botón para **bajar los movimientos** en un archivo que abre Excel o Google Sheets. En una segunda parte, La Granja se
puede **instalar en el celular** como una app y **abre sin señal**, también desde cero.

**Tipo:** `feature` · **Flujo:** `requirements-first`, en dos partes. Cada parte termina en su propio Gate 2 y se
publica con su propio «sí» de Leo.

## Estado previo

Describe `main` en el commit `c878f7d`. Quien implemente corre primero `git log c878f7d..main --stat`.

- **La app está publicada en Vercel**: cada cambio que se sube a `main` se publica solo (`docs/publicacion.md`).
- **Nadie guarda quién hizo cada cosa.** Los documentos tienen `createdAt` y `paidBy`, pero no quién los cargó ni
  cuándo se editaron (`src/types/domain.ts`). `activity_log` aparece en el plan y las reglas lo rechazan
  (`firestore.rules:9`).
- **Quién sos** se guarda por equipo y por grupo en `lagranja/me/{token}` (`src/data/device.ts`).
- **Guardar** pasa por `GroupStore` (`src/data/GroupStore.ts`, `firestoreGroupStore.ts`). Incluye `outbox.ts`, el
  aviso de choque (`useGuardedSave`) y borrar o restaurar (`deletedAt`).
- **Navegación**: cuatro secciones, Menús, Compras, Balances y Ajustes (`TABS` en `src/screens/GroupLayout.tsx`),
  abajo en el celular y en la barra lateral desde 1024 px. La Papelera vive en Ajustes.
- **Total del grupo**: `headerTotals` en `src/lib/summary.ts` (compras vivas + gastos de tipo `expense`).
- **Sin señal**: Firestore ya guarda una copia en el equipo (`persistentLocalCache`). Un grupo que ya se abrió en el
  equipo anda sin señal mientras la página siga abierta. Abrir la app desde cero sin señal no anda: no hay nada que la
  guarde en el equipo. No hay manifiesto de app ni íconos para la pantalla de inicio; solo `public/icon.svg`.
- **Inicio** (`src/screens/Home.tsx`) tiene «Crear un grupo» y «Recientes en este equipo». No hay forma de abrir un
  grupo pegando su enlace.
- **La entrada** baja `src/assets/entrada.mp4` (1,8 MB) con 3 s de tope (`ARCHITECTURE.md`, «La entrada»).
- **Chequeos**: `evals/run.sh`, 60 en verde sobre `c878f7d`. El último criterio es C62.

## Qué se construye

### Parte A — Actividad y exportar

1. **El registro.** Cada cambio guardado deja un documento en `groups/{token}/activity_log/{id}`, escrito **en el mismo
   lote** que el cambio. Lo que se registra:
   - Crear, editar, borrar y restaurar compras, menús, gastos, transferencias, ingresos y sobrantes.
   - Sumar o renombrar participantes, y cambiar el nombre del grupo.
   - «Marcar como pagado», que crea una transferencia.
2. **Qué guarda cada línea:** cuándo; quién (la persona elegida en este equipo, o nadie); qué acción; qué clase de
   cosa; su id; el título o nombre tal como quedó; y el monto si tiene. El tipo nuevo va en `src/types/domain.ts`, sin
   cambiar los que ya están.
3. **Las reglas** dejan crear líneas con sesión y el token, con forma válida. Nunca editarlas ni borrarlas.
4. **La sección Actividad**, quinta en la barra de abajo y en la lateral. Lo más nuevo arriba, agrupado por día. Cada
   línea dice, por ejemplo, «Ana editó la compra «Súper Día» · $ 12.500 · 14:32». Si no se sabe quién fue, dice
   «Alguien». Trae las últimas 50 líneas y un botón «Ver más» que trae otras 50.
5. **Exportar movimientos**, en Ajustes: baja un archivo `.csv` con una fila por compra, menú, gasto, transferencia,
   ingreso y sobrante. Lo que está en la Papelera no va.

### Parte B — Instalarla y abrir sin señal

6. **Manifiesto de app:** nombre «La Granja», abre en `/`, pantalla completa sin barra del navegador, colores del tema
   e íconos del sol con la hoja. Incluye 192 px, 512 px, un 512 px recortable y el ícono de 180 px para iPhone.
7. **Guardado en el equipo:** la app (HTML, código, estilos, letra y logos) queda guardada después de la primera
   visita, y abre sin señal en `/` y en `/g/<token>`.
8. **Versiones nuevas:** se bajan solas en segundo plano y se usan la próxima vez que se abre la app. Nunca recargan la
   pantalla mientras alguien la usa.
9. **«Abrir con un enlace» en Inicio:** pegar el enlace de un grupo, o solo su token, lo abre. En iPhone, la app
   instalada no comparte la memoria de Safari: arranca sin Recientes y sin saber quién sos, y los enlaces se abren en
   Safari. Sin esto no habría forma de llegar al grupo desde la app instalada.
10. **«Instalar la app» en Ajustes:**
    - En Android y en computadora, un botón que abre el instalador del navegador, si el navegador lo ofrece.
    - En iPhone, los pasos: «Compartir» → «Agregar a pantalla de inicio».
    - Ya instalada, la sección no aparece.
11. **Una salida de emergencia** documentada en `docs/publicacion.md`: cómo publicar una versión que borra lo guardado
    en los equipos, si una versión guardada quedara trabada.

## Decisiones cerradas

- **D1 · Actividad muestra quién hizo qué, desde ahora.** DECIDIDO por Leo (2026-12-21). Lo cargado antes no aparece:
  nadie guardó quién lo hizo.
- **D2 · Actividad es la quinta sección.** DECIDIDO por Leo (2026-12-21).
- **D3 · El archivo trae los movimientos, una fila por cada uno.** DECIDIDO por Leo (2026-12-21). Los ítems de cada
  compra y los saldos no van.
- **D4 · Dos partes, cada una con su «sí».** DECIDIDO por Leo (2026-12-21).
- **D5 · El registro viaja con el cambio.** Si el cambio no se guarda, por ejemplo en un choque con «Ver lo nuevo», no
  queda línea. Si se guarda sin señal, la línea queda pendiente con él.
- **D6 · El registro nunca se edita ni se borra**, igual que D6 de la spec 004.
- **D7 · Actividad se lee solo al abrirla, de a 50 líneas.** Cada lectura gasta cuota (spec 004, D9), así que no hay un
  oyente del registro mientras se usa otra sección.
- **D8 · El archivo es para Excel o Google Sheets en español:**
  - columnas separadas por `;`;
  - UTF-8 con BOM, para que los acentos se lean bien;
  - fechas `dd/mm/aaaa`;
  - montos en pesos enteros, redondeados como en la app, sin `$` ni puntos de miles, para que se puedan sumar;
  - una celda que empieza con `=`, `+`, `-`, `@`, tabulación o retorno de carro se escribe con un apóstrofo adelante,
    para que nadie meta una fórmula con un nombre.
- **D9 · Las reglas nuevas se pegan antes de publicar la parte A.** El registro viaja en el mismo lote: con las reglas
  viejas, el servidor rechaza el lote entero y **ningún cambio se guarda**. Las reglas nuevas no rompen la versión
  anterior de la app, así que pegarlas antes es seguro.
- **D10 · Una versión nueva no interrumpe.** Se usa en la próxima apertura, sin preguntar.

## Decisiones delegadas al agente

- **Con qué se guarda la app en el equipo.** `vite-plugin-pwa` 2.0.0 declara que soporta Vite 8 (consultado el
  2026-12-21). El criterio: que esté mantenido, que la configuración sea corta y que no pelee con `publishableOnly` ni
  con los chequeos de `check-publishable.mjs`. Si elige otra cosa, anota por qué en `decisions.md`.
- **Si el video de la entrada queda guardado.** El criterio: la primera visita no baja más que hoy antes de mostrar la
  app. Sin señal, la entrada va a la bienvenida en 3 s como máximo, como ya hace.
- **Cómo se baja el archivo en el celular** (descarga directa o el menú de compartir del sistema). El criterio: que en
  iPhone con Safari y en Android con Chrome termine en un archivo que se puede abrir o mandar.
- **Las columnas del archivo y cómo va un menú**, que no es plata que salió sino lo que se consumió. El criterio: C69.
  Sumar la columna de lo pagado, en las filas de compras y gastos, da el «Total del grupo» de Balances.
- **El texto exacto de cada línea de Actividad.** El criterio: español rioplatense, como el resto de la app (spec 002,
  D14), y que se entienda sin abrir nada.

## Condiciones de parada

- Si escribir el registro en el mismo lote no encaja con `outbox.ts`, el aviso de choque o la forma de guardar sin
  señal, el agente para y cuenta qué choca, sin cambiar el diseño por su cuenta.
- Si guardar la app en el equipo interfiere con la copia de Firestore o con la sesión anónima.
- Si algún criterio pide cambiar un campo que ya existe en `src/types/domain.ts`.
- Si la documentación del navegador o de la herramienta contradice algo de esta spec.
- Si algún chequeo anterior se pone en rojo y no es por esta spec.

## Criterios de aceptación

### Parte A

| # | Qué | Cómo se comprueba |
|---|---|---|
| C63 | Cada cambio deja su línea | Playwright, contra el emulador: crear, editar, borrar y restaurar cada clase de cosa del punto 1, sumar y renombrar un participante, cambiar el nombre del grupo y «Marcar como pagado». Actividad muestra una línea por cada uno, con quién, qué y monto |
| C64 | El registro viaja con el cambio | Pruebas con el emulador: el cambio y su línea se escriben en un solo lote. En un choque resuelto con «Ver lo nuevo» no queda línea. Sin señal, los dos quedan pendientes y suben juntos |
| C65 | Las reglas cuidan el registro | `@firebase/rules-unit-testing`: con sesión y token se crea una línea válida. Se rechaza sin sesión, con forma inválida, al editar y al borrar |
| C66 | Actividad lee poco | Una prueba muestra que no hay lectura del registro hasta abrir Actividad, que trae 50 líneas y que «Ver más» trae otras 50 |
| C67 | Cinco secciones que entran | Playwright a 360 px: la barra de abajo muestra las cinco secciones sin cortar ni desbordar. La barra lateral tiene Actividad. Pasan los chequeos de accesibilidad de siempre |
| C68 | El archivo está bien armado | Pruebas del armado del archivo: `;`, BOM, saltos de línea `CRLF`, comillas, fórmulas neutralizadas (D8), fechas, montos, y nada de la Papelera |
| C69 | El archivo cuadra con la app | Con los casos de prueba del motor: la suma de lo pagado en compras y gastos es igual a `headerTotals(...).groupTotal` |
| C70 | El archivo se baja | Playwright: tocar «Exportar movimientos» entrega un archivo `la-granja-<grupo>-<aaaa-mm-dd>.csv` con las filas esperadas |
| C71 | Las reglas reales cuidan el registro | `npm run check:rules`, contra el proyecto real y sin escribir: leer el registro sin sesión, editar una línea y borrarla se rechazan |
| C72 | Sigue todo en verde | `evals/run.sh` sin ningún `FAIL`, leyendo la línea «N pasan · M fallan» |
| C73 | La documentación dice lo nuevo | `ARCHITECTURE.md` nombra el registro, Actividad y el archivo; `decisions.md` tiene lo que decidió el agente |

### Parte B

| # | Qué | Cómo se comprueba |
|---|---|---|
| C74 | Tiene manifiesto e íconos | Un chequeo sobre `dist/`: el manifiesto tiene nombre, `start_url` `/`, `display` `standalone` y colores. Los íconos de 192, 512, 512 recortable y 180 existen con esas medidas |
| C75 | Abre sin señal | Playwright: abrir la app y un grupo, cortar la red y recargar. Abren `/` y `/g/<token>`, con los datos del grupo. Un grupo que nunca se abrió en ese equipo muestra el aviso de sin conexión de siempre |
| C76 | Las versiones nuevas llegan sin interrumpir | Playwright con dos compilaciones distintas: la segunda se usa al abrir de nuevo, y con un formulario abierto la pantalla no se recarga |
| C77 | Se puede publicar | `check-publishable.mjs` exige el manifiesto y lo que guarda la app en `dist/`. `node evals/published.mjs <url>` comprueba que lo que maneja las versiones no queda guardado en el navegador sin preguntar |
| C78 | Se abre un grupo con su enlace | Playwright: en Inicio, pegar un enlace completo o un token abre el grupo. Algo que no es un enlace muestra un aviso y no navega |
| C79 | Ajustes ofrece instalarla | Playwright: con el aviso de instalación del navegador simulado aparece el botón. En un iPhone simulado aparecen los pasos. Con la app ya instalada, la sección no aparece |
| C80 | La entrada sigue igual | Pasan C47–C55. Sin señal, la entrada llega a la bienvenida en 3 s como máximo |
| C81 | La salida de emergencia está escrita | `docs/publicacion.md` tiene los pasos para borrar lo guardado en los equipos, con su fuente |
| C82 | Sigue todo en verde | Como C72 |

C75 y C76 se repiten contra la dirección publicada, después de publicar la parte B.

## Rúbricas

**Cierre de la parte A (R15–R17).** Leo la marca con la app publicada y dos celulares. Pasa con tres «sí».

| # | Pregunta |
|---|---|
| R15 | ¿En Actividad se entiende quién hizo qué, sin abrir nada? |
| R16 | ¿El archivo se abre en Excel o Google Sheets con los acentos bien, y los montos se pueden sumar? |
| R17 | ¿Se baja el archivo desde un iPhone y desde un Android? |

**Cierre de la parte B (R18–R21).** Igual, con cuatro «sí».

| # | Pregunta |
|---|---|
| R18 | ¿Se instala en Android con el botón de Ajustes? |
| R19 | ¿Se instala en iPhone siguiendo los pasos de Ajustes, y se llega al grupo con «Abrir con un enlace»? |
| R20 | Con la app instalada y el celular en modo avión, ¿abre y muestra el grupo? |
| R21 | Después de publicar un cambio, ¿la app instalada lo muestra a la segunda vez que se abre? |

## Efectos que escapan del sistema

- **Cada parte se publica al subirse a `main`**, con su «sí».
- **Parte A:** antes de publicarla, Leo pega las reglas nuevas en la consola de Firebase y corre `npm.cmd run
  check:rules` (D9). Si no, nadie puede guardar nada. Cada cambio pasa a gastar una escritura más: lejos del tope de
  20.000 por día.
- **Parte B:** lo que la app guarda en cada celular **no se borra con publicar otra versión**: queda en equipos ajenos
  hasta que la app lo reemplaza. Una versión mal hecha podría dejar a alguien trabado en una vieja. La contención es
  C76 y la salida de emergencia de C81.
- **Deshacer:** Vercel vuelve a la versión anterior (`docs/publicacion.md`). Las líneas de Actividad ya escritas
  quedan en Firebase.

## Lo que hace Leo

| Cuándo | Qué |
|---|---|
| Antes de publicar la parte A | Pegar `firestore.rules` en la consola de Firebase y correr `npm.cmd run check:rules` (C71) |
| En cada Gate 2 | Dar el «sí» para sumar y publicar |
| Con cada parte publicada | Marcar R15–R17 y R18–R21 con dos celulares |

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| Tocar una línea de Actividad y abrir lo que nombra | Si Leo lo pide después de usarla |
| Ver qué cambió en una edición (antes y después) | Si en un grupo hay una discusión por un cambio |
| Filtrar Actividad por persona o tipo | Si un grupo pasa las 200 líneas |
| Los ítems de cada compra y los saldos en el archivo | Si alguien del grupo los pide |
| Avisos en el celular cuando otro carga algo | Si Leo lo pide |
| Las fotos nuevas de la animación | Cuando Leo las tenga (`docs/entrada.md`) |
