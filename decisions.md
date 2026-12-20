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

## 2026-12-14 · [pantallas] Un solo componente de formulario cambia de forma según el ancho

**Qué se decide**: `FormDrawer` decide solo cómo dibujarse. Debajo de 1024 px, el panel de `vaul` de siempre. Desde 1024 px, la columna derecha si el formulario es `main` y está dentro de `DetailColumnContext` (Compras, Menús); si no, una ventana centrada. Ninguna pantalla elige la forma.
**Por qué**: es lo más simple que deja intacto el panel del celular (G01 y el pie fijo de la spec 002 siguen en verde sin tocar sus pruebas) y suma la computadora sin duplicar los once formularios. Se descartó tener dos componentes: obligaba a cada formulario a elegir según el ancho.
**La invalidaría**: que un formulario necesite una forma distinta a estas tres, o que la tablet pida un diseño propio.

## 2026-12-14 · [pantallas] La ventana centrada es un <dialog> nativo con showModal

**Qué se decide**: en la computadora, los paneles secundarios son un `<dialog>` abierto con `showModal()`. Esc dispara `cancel` y cierra solo esa ventana; un clic en el fondo también. El campo con `data-autofocus` recibe el foco al abrir.
**Por qué**: el navegador ya da la capa de arriba, el foco atrapado, el fondo inerte y Esc, sin sumar una dependencia. Se descartó `vaul` centrado (pensado para subir desde abajo) y Radix Dialog (una dependencia más para lo mismo).
**La invalidaría**: un navegador de computadora sin `<dialog>` o un problema de foco con dos ventanas apiladas.

## 2026-12-14 · [pantallas] En Compras de la computadora «Cargar» muestra la elección en la columna derecha

**Qué se decide**: «Cargar» pone «¿Qué querés cargar?» en la columna derecha. La compra de despensa se abre en esa columna; gasto, transferencia e ingreso, en ventana centrada.
**Por qué**: D2 pide que «Cargar» abra el formulario nuevo en la columna y que gasto y transferencia sean ventanas; la elección del tipo tiene que pasar antes, en el mismo lugar donde aparece el ticket.
**La invalidaría**: que Leo prefiera los cuatro tipos en la columna derecha.

## 2026-12-14 · [pantallas] El «Cargar» de Menús es el botón «Armar un menú»

**Qué se decide**: K05 se cumple con el botón «Armar un menú», que en la computadora reemplaza la columna derecha por un menú nuevo vacío. El texto del botón no cambia.
**Por qué**: D4 fija los textos de la spec 002 y F04, F05, F15, F16 y F20 buscan «Armar un menú»; K05 nombra la acción, no el rótulo.
**La invalidaría**: que Leo quiera el mismo rótulo «Cargar» en Compras y en Menús.

## 2026-12-14 · [tema] Los bloques :root llevan solo colores y los html llevan la forma

**Qué se decide**: en `src/index.css`, cada dirección tiene un bloque `:root…` con colores, repetido con las mismas variables dentro de `@media (prefers-color-scheme: dark)`, y un bloque `html…` con letras, radios, bordes y sombras, que no cambia con el esquema. `evals/theme-pairs.mjs` compara los bloques `:root` claros con los oscuros (C25).
**Por qué**: la forma no tiene versión oscura; mezclarla con los colores obligaba a repetir cada radio en el bloque oscuro solo para que el chequeo pase.
**La invalidaría**: que la forma cambie entre claro y oscuro (por ejemplo, sombras distintas que no se puedan expresar con `--shadow-color`).

## 2026-12-14 · [tema] La dirección de la fase A se elige con un atributo de <html> que vive en memoria

**Qué se decide**: `src/main.tsx` lee `?estilo=` una vez al cargar y, si es `b` o `c`, pone `data-estilo` en `<html>`. Nada se guarda; al recargar sin el parámetro vuelve la A. Se borra en la fase B.
**Por qué**: es lo único que pide el criterio (sin almacenamiento, C14) y deja las tres direcciones en CSS puro.
**La invalidaría**: nada en la fase B: el parámetro desaparece con las direcciones descartadas.

## 2026-12-14 · [tema] Los saldos positivos usan --positive, no --primary

**Qué se decide**: el color de un saldo a favor sale de `--positive`. `--primary` queda para botones y lo que se toca.
**Por qué**: en la dirección C el naranja de brasa no llega a 4,5:1 como texto sobre blanco; separar el color del saldo deja a cada dirección elegir un tono que cumpla AA sin perder su color principal.
**La invalidaría**: que todas las direcciones vigentes tengan un `--primary` que cumpla AA como texto.

## 2026-12-14 · [pantallas] Las filas de ítems y de menús se nombran con su texto visible

**Qué se decide**: el botón de cada ítem del ticket ya no tiene `aria-label`: su nombre es «Editar» (solo para lectores de pantalla) más el texto visible. El botón de cada menú se nombra con su texto visible.
**Por qué**: axe marca `label-content-name-mismatch` como serio (C23). Las pruebas siguen encontrando «Editar Hielo» porque el nombre nuevo lo contiene.
**La invalidaría**: que una prueba necesite el nombre exacto del botón.

## 2026-12-14 · [pruebas] Los datos de las capturas y de los flujos K se cargan por la interfaz

**Qué se decide**: `e2e/seed.ts` crea el grupo de muestra (Ana, Beto y Caro; «Coto del 30» con 4 ítems, «Verdulería», «Nafta» y la cena «Asado») tocando la app. Lo usan los flujos K, G02, G03 y `npm run propuestas`.
**Por qué**: los datos son siempre los mismos y ninguna prueba escribe en el almacenamiento (C14). Se descartó un estado precargado en `src/data/`: sumaba un camino de carga que la app no tiene.
**La invalidaría**: que la carga por la interfaz se vuelva tan lenta que las pruebas pasen el minuto por escenario.

## 2026-12-14 · [pruebas] Playwright corre en dos proyectos y los evals lo corren una vez

**Qué se decide**: `playwright.config.ts` tiene el proyecto `celular` (F01–F24 y G01, con la misma configuración de la spec 002) y `computadora` (K01–K08, G02 y G03, a 1280 × 800). `evals/run.sh` corre Playwright una vez y C13, C22, C23 y C26 leen el mismo resultado. Las capturas usan otra configuración, `playwright.propuestas.config.ts`, con su propio servidor que se apaga al terminar.
**Por qué**: cada corrida compila y levanta el servidor; repetirla por criterio triplicaba el tiempo de los evals.
**La invalidaría**: que un criterio necesite una corrida con otra configuración.

## 2026-12-15 · [diseño] Leo eligió Fogón, con la paleta Sol, el logo y el nombre «La Granja»

**Qué se decide**: de las tres direcciones de `docs/design/2026-12-14-propuestas/`, Leo eligió Fogón el 2026-12-15. Quedan su letra y su forma; los colores pasan a la paleta Sol, que sale del logo. El nombre que se ve es «La Granja». Se borraron Talonario, Chacra, sus letras, `?estilo=` y `npm run propuestas`.
**Por qué**: elección de Leo (D8–D12 de la spec 003). Se descartaron las otras dos direcciones y la paleta índigo y brasa de Fogón.
**Reemplaza a**: «La dirección de la fase A se elige con un atributo de <html> que vive en memoria».
**La invalidaría**: que Leo cambie el logo o la marca.

## 2026-12-15 · [diseño] El logo va en WebP sin pérdida y el ícono es un SVG redibujado

**Qué se decide**: los dos logos se exportan a WebP sin pérdida a su tamaño original (996 × 654, unos 15 KB cada uno). `public/icon.svg` son trazos vectoriales dibujados sobre `simbolo.png`, con un verde más claro cuando el sistema está en oscuro.
**Por qué**: es idéntico al PNG en cada píxel visible y pesa bajo el tope de 60 KB, con más de cuatro veces la resolución del tamaño en que se muestra. Se descartó vectorizar el logo entero: las letras no saldrían fieles. El verde oscuro del símbolo se pierde en una pestaña oscura.
**La invalidaría**: que Leo mande el logo en SVG.

## 2026-12-15 · [tema] La barra lateral tiene su propio color de foco y el foco es una sola regla

**Qué se decide**: se suma `--sidebar-ring` (blanco), que la barra lateral usa en lugar de `--ring`. El foco es un único `:focus-visible` con contorno de 2 px; botones y campos ya no dibujan el suyo. `G04` y `evals/theme-contrast.mjs` lo verifican.
**Por qué**: en claro, `--ring` de la paleta Sol es el mismo azul que el fondo de la barra lateral y el foco no se veía. Se descartó cambiar `--ring`: es un color del logo y afuera de la barra funciona.
**La invalidaría**: que la barra lateral deje de ser azul.

## 2026-12-15 · [pantallas] El nombre del grupo ocupa hasta dos renglones en la barra lateral

**Qué se decide**: 17 px; si no entra en un renglón usa dos y después corta con puntos suspensivos. El nombre entero queda en `title`.
**Por qué**: «Finde en la chacra» entra en un renglón (K10) y un nombre largo no empuja las secciones fuera de la pantalla (G05). Se descartó cortar siempre en uno: dejaría ilegibles nombres apenas más largos.
**La invalidaría**: que la barra lateral cambie de ancho.

## 2026-12-15 · [pantallas] Tipo de comida y modo de reparto usan los mismos botones que las demás opciones

**Qué se decide**: «Almuerzo/Cena» e «Igual/Partes/Porcentaje/Exacto» pasan de un control gris segmentado a `ChoiceButtons`, con la opción elegida en naranja con borde.
**Por qué**: D9 pide ese aspecto para la opción elegida, y en oscuro el segmento elegido casi no se distinguía. Textos, nombres accesibles y pasos no cambian.
**La invalidaría**: un modo de reparto más: cinco opciones no entran en 360 px.

## 2026-12-15 · [pruebas] El proyecto computadora corre K01–K10 y G02–G10

**Qué se decide**: se suman K09, K10 y los extras G04–G10. Ya no existe la configuración aparte para capturas.
**Por qué**: C23 solo nombra seis pantallas; los formularios, «¿Quién sos?» y la papelera quedaban sin revisar con la paleta nueva.
**Reemplaza a**: «Playwright corre en dos proyectos y los evals lo corren una vez», en la lista de flujos y en las capturas; lo demás sigue.
**La invalidaría**: que la corrida completa se vuelva demasiado lenta.

## 2026-12-15 · [pantallas] En dos columnas, la lista cede ancho al detalle en ventanas angostas

**Qué se decide**: en Compras y Menús la lista mide 17 rem a 1024 px y crece con la ventana hasta 24 rem a 1280 px; el detalle usa el resto, hasta 44 rem.
**Por qué**: con la lista siempre en 24 rem, a 1024 px el detalle quedaba en 288 px y «Guardar» salía cortado. A 1280 px y más no cambia nada. `G09` lo verifica.
**La invalidaría**: que cambie el ancho de la barra lateral o los márgenes.

## 2026-12-15 · [pantallas] Con un ítem abierto, un pedido de cierre al ticket cierra solo el ítem

**Qué se decide**: en `PurchaseForm`, el `onClose` del panel del ticket cierra el panel del ítem si hay uno abierto. «Cancelar» sigue cerrando el ticket.
**Por qué**: el panel del ítem registra su Esc unos milisegundos después de abrirse; un Esc en ese hueco le llegaba al ticket y se perdía todo lo cargado. Hacía fallar F21 de vez en cuando. Se descartó poner una espera en la prueba: tapaba el defecto. `G10` lo verifica.
**La invalidaría**: que el ítem deje de ser un segundo panel hermano del ticket.

## 2026-12-16 · [pantallas] Los signos de la calculadora devuelven el cursor en el mismo toque

**Qué se decide**: en `AmountField`, tocar `+`, `−` o `×` escribe el signo con `flushSync` y deja el cursor al final antes de terminar el toque.
**Por qué**: el cursor volvía en el cuadro siguiente; una tecla en ese hueco caía en otra posición y cambiaba el monto. Hizo fallar F18 al sumar la spec 003 (`21500500+` en vez de `1500+2500`). Venía de la spec 002. `G11` lo verifica.
**La invalidaría**: que el campo de monto deje de ser un `input` de texto.

## 2026-12-18 · [datos] Las pantallas leen un estado del grupo, con los datos y lo pendiente al lado

**Qué se decide**: `GroupStore.getState(token)` reemplaza a `getSnapshot` y devuelve `status`, `data`, `pending`, `online` y `rejected`. Los guardados con choque devuelven `SaveResult`.
**Por qué**: las pantallas necesitan distinguir cargando, no existe y sin conexión, y D7 prohíbe meter lo pendiente en los documentos. Se descartó un método por cada cosa: obligaba a sincronizar varias lecturas en cada cambio. `rejected` se suma porque un cambio que el servidor rechaza se deshace solo y, sin aviso, parecería perdido.
**La invalidaría**: que una pantalla necesite escuchar solo una parte del grupo.

## 2026-12-18 · [datos] El choque se detecta comparando el contenido abierto con el último conocido

**Qué se decide**: al guardar se compara campo por campo el documento tal como se abrió con el último que conoce el equipo. Si difieren, no se guarda y se pregunta. Si el documento quedó en la papelera, «Ver lo nuevo» cierra el formulario.
**Por qué**: no agrega campos al contrato (D7) y anda sin señal. Se descartó un número de versión, que cambia el contrato, y una transacción, que falla sin señal. Lo que está en la papelera no tiene una pantalla de edición que abrir.
**La invalidaría**: que haga falta avisar cuando los dos guardan en el mismo instante.

## 2026-12-18 · [datos] Cada escritura se anota en el acto y se repite si quedó a medias

**Qué se decide**: antes de escribir en Firestore, el cambio se anota en `lagranja/outbox/…` y se tacha cuando está en la copia del equipo. Al abrir la app se repite lo que quedó sin tachar.
**Por qué**: Firestore tarda unos milisegundos en anotar; si la página se cierra o cambia en ese hueco, el cambio se pierde sin aviso. `G07` lo mostró: borra y cambia de página enseguida. Se descartó sumar una espera a la prueba: antes de esta spec el guardado era inmediato y la espera tapaba la diferencia.
**La invalidaría**: que Firestore ofrezca una escritura local inmediata.

## 2026-12-18 · [datos] El emulador o el proyecto real se eligen al compilar, con una salida para cada uno

**Qué se decide**: `--mode emulator` fija el proyecto `demo-lagranja` y compila a `dist-emulator/`; cualquier otra compilación lee `VITE_FIREBASE_*` y va a `dist/`.
**Por qué**: una variable de entorno para elegir dejaba que un `.env.local` desviara las pruebas al proyecto real. Con dos salidas, la publicable nunca es la de pruebas. `C39` lo verifica compilando las pruebas con un proyecto real de mentira en el entorno.
**La invalidaría**: que haga falta un tercer entorno, como uno de prueba en internet.

## 2026-12-18 · [datos] «Sin conexión» también se muestra si el servidor no confirma en 3 segundos

**Qué se decide**: hay aviso si el navegador dice que no hay red o si Firestore lleva 3 s sin confirmar lo que muestra. La marca «Sin subir» aparece en el acto sin conexión y, con conexión, después de 1 s.
**Por qué**: con wifi sin internet el navegador dice que hay red y el aviso faltaba justo cuando hacía falta. Sin la espera de 1 s, la marca aparecía y desaparecía en cada guardado y hacía saltar la lista.
**La invalidaría**: que Firestore exponga el estado de su conexión.

## 2026-12-18 · [datos] Los participantes llevan la hora en su id

**Qué se decide**: el `id` de un participante nuevo empieza con la hora en hexadecimal y la lista se ordena por `id`.
**Por qué**: Firestore no conserva el orden de carga, `Participant` no tiene fecha y el contrato no cambia (D7). Con ids al azar, «¿Quién sos?» mostraba la gente mezclada.
**La invalidaría**: que `Participant` sume un campo de orden o de fecha.

## 2026-12-18 · [reglas] Las reglas aceptan cinco subcolecciones y miran la forma básica

**Qué se decide**: `firestore.rules` acepta solo las cinco subcolecciones de la spec 004; `activity_log`, que el plan nombra, entra con la spec 005. Exige los campos obligatorios y montos de dígitos, sin leer otros documentos ni mirar dentro de las listas.
**Por qué**: nada escribe `activity_log` todavía y X07 pide rechazar lo que no está en la lista. Comprobar que el grupo exista costaba una lectura por escritura y solo evita documentos que nadie ve. Las reglas no pueden recorrer listas.
**La invalidaría**: que la spec 005 sume Actividad, o que un monto inválido dentro de un ítem rompa una pantalla.

## 2026-12-19 · [publicación] Los archivos publicados se revalidan siempre, también los que tienen hash

**Qué se decide**: `public/_headers` no pone `Cache-Control`. Queda el de Cloudflare: `public, max-age=0, must-revalidate`, con `ETag`.
**Por qué**: con las rutas llevando a `index.html`, un archivo que no existe contesta 200 con HTML. Mientras se propaga una versión, un navegador puede pedir el JavaScript nuevo a un lugar que todavía tiene la versión anterior; con un caché de un año ese HTML quedaba guardado como si fuera el código y la app no abría más en ese equipo. Revalidar cuesta una consulta corta por archivo, y las visitas no tienen tope. Se descartó `immutable` para `/assets/*`, que es la recomendación general.
**La invalidaría**: que un archivo inexistente de `/assets/` conteste 404, o que la carga se sienta lenta.

## 2026-12-19 · [publicación] Solo publica Cloudflare desde main, y mira la app compilada antes de hacerlo

**Qué se decide**: el comando de publicación es `npm run deploy`, que corre `scripts/check-publishable.mjs` y se niega fuera de Workers Builds, en otra rama, con la versión de pruebas o si falta un valor de Firebase en `dist/`. La compilación también se corta, pero solo con `WORKERS_CI=1`.
**Por qué**: la compilación sola no alcanza: una carpeta `dist/` vieja o de pruebas se publicaría igual con `wrangler deploy`. Exigir las variables en toda compilación rompía `evals/run.sh` y el trabajo sin `.env.local`. Se descartó `build.command` de Wrangler: también corre con `wrangler dev`. `V01` lo verifica.
**La invalidaría**: que haga falta publicar desde una computadora o un entorno de prueba en internet.

## 2026-12-19 · [publicación] La prueba de las reglas reales usa la API web y exige un permiso, no solo rechazos

**Qué se decide**: `evals/published-rules.mjs` habla con Firestore por su API web. Además de los rechazos de C45, exige que con sesión se pueda pedir un grupo por su token. Solo corre contra el proyecto real con `--real`.
**Por qué**: el SDK da `permission-denied` tanto si rechazan las reglas como si la clave o el proyecto están mal; la API web permite distinguirlos. Una base cerrada del todo rechaza todo y parecería correcta: el permiso exigido la descubre.
**La invalidaría**: que Google cambie el mensaje con el que rechazan las reglas. En ese caso el resultado es «no se pudo comprobar», no un pase.

## 2026-12-19 · [publicación] Node y npm quedan fijos en el repositorio

**Qué se decide**: `.nvmrc` fija Node 24.22.1 y `packageManager` fija npm 11.17.0. `wrangler` es dependencia de desarrollo.
**Por qué**: Firebase 13 pide Node 24.12 o más nuevo. Cloudflare trae esa versión de Node, pero npm 10, y el `package-lock.json` se escribe con npm 11. Sin fijarlas, una actualización de Cloudflare cambia la compilación sin aviso.
**La invalidaría**: que Cloudflare deje de ofrecer esa versión, o que una dependencia pida otra.

## 2026-12-20 · [entrada] El video se baja entero y se reproduce desde la memoria, con 3 segundos de espera

**Qué se decide**: la entrada baja `src/assets/entrada.mp4` completo con `fetch`, arma un `Blob` y lo reproduce con `URL.createObjectURL`. Si no está en 3 s, falla o `play()` se rechaza, va a la bienvenida. Mientras baja se ve solo el azul.
**Por qué**: Safari pide los videos por partes y no está confirmado que Cloudflare responda así para estos archivos; con el archivo entero en memoria no hay cortes a mitad. Se descartó `<video src>` directo: depende de esa respuesta por partes. Se descartó mostrar el primer cuadro del video como póster: un cuadro con foto en lugar del azul no aporta nada y pesa más.
**La invalidaría**: que el video pase de unos 2 MB, o que la espera de 3 s deje a muchos teléfonos sin ver la animación (R14).

## 2026-12-20 · [entrada] Lo visto se guarda como fecha, y una fecha de hoy o futura cuenta como vista

**Qué se decide**: `lagranja/entrada` guarda el día (`YYYY-MM-DD`) en que se tocó la flecha. La entrada aparece si no hay fecha válida o si la guardada es anterior a hoy.
**Por qué**: comparar con «es distinta de hoy» hacía reaparecer la entrada si el reloj del equipo se atrasa, y obligaba a las pruebas a calcular la fecha exacta sin cruzar la medianoche. Con «anterior a hoy», las pruebas guardan la fecha de mañana y no dependen de la hora. Atrasar el reloj oculta la entrada hasta que se alcance la fecha: no rompe nada.
**La invalidaría**: que haga falta volver a mostrarla a quien atrasó el reloj.

## 2026-12-20 · [pruebas] Las pruebas anteriores parten con la entrada vista, puesto en `playwright.config.ts`

**Qué se decide**: `playwright.config.ts` fija el `storageState` de todos los proyectos con `lagranja/entrada` de mañana; el proyecto `entrada` lo pisa con un navegador vacío. La app no tiene ningún atajo para saltearla.
**Por qué**: todas las pruebas abren a 375 de ancho en contextos nuevos, y `browser.newContext` y `browser.newPage` heredan la configuración. Se descartó editar cada prueba (cambia F, K, G y S sin cambiar sus pasos, pero en veinte lugares) y se descartó un parámetro en la URL (sería un atajo dentro de la app publicada).
**La invalidaría**: que Playwright deje de aplicar `storageState` a los contextos que crea la prueba.

## 2026-12-20 · [entrada] La capa de la entrada es modal y la app de atrás va con `inert`

**Qué se decide**: la app se renderiza siempre dentro de un `div` con `inert` mientras la entrada está abierta, y la capa devuelve el foco a su primer botón cuando Tab llega al último. Detrás sigue cargando los datos.
**Por qué**: `inert` impide tocar, tabular y leer lo de atrás con una sola marca; el `div` es `display: contents` y no cambia el diseño. Montar la app recién al cerrar la entrada retrasaba los datos siete segundos.
**La invalidaría**: que la app de atrás necesite recibir foco o toques durante la entrada.

## 2026-12-20 · [entrada] Los logos salen de los SVG con `scripts/logos.mjs` y el video vive en `src/assets/`

**Qué se decide**: `logo.webp` y `logo-fondo-oscuro.webp` (996 × 728, sin pérdida, con transparencia) se generan de los SVG de `docs/design/2026-12-19-entrada/` con `node scripts/logos.mjs`. El video es `src/assets/entrada.mp4`; los nombres de los logos no cambian (K09, K10).
**Por qué**: C24 busca colores literales en todo `src/`, también en un `.svg`, y los SVG los llevan. Reemplazar un solo archivo cambia la animación. C24 pasa a ignorar los archivos binarios (`grep -I`): el video tiene bytes que parecen `#abc`; los colores de un `.svg` siguen contando. Los comentarios y las decisiones anteriores que dicen «spec 005» para Actividad, CSV, instalación y abrir sin señal hablan hoy de la spec 006 (decisión de la spec 005, que no reescribe las viejas).
**La invalidaría**: que se quiera el logo como vector en la app.

