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

## 2026-12-20 · [publicación] La app se publica en Vercel, plan Hobby

**Qué se decide**: la publicación pasa de Cloudflare Workers a Vercel, plan Hobby. Se sacan `wrangler.jsonc`, `public/_headers`, la dependencia `wrangler`, `npm run deploy` y `evals/published-local.mjs`. Decidido por Leo (D10, spec 004c).
**Por qué**: Cloudflare falló tres veces al crear el proyecto y la dirección iba a llevar el subdominio de la cuenta, que es el de otro proyecto. En Vercel cada proyecto tiene su dirección propia.
**Reemplaza a**: 2026-12-19 · «Solo publica Cloudflare desde main, y mira la app compilada antes de hacerlo», en lo que tiene de Cloudflare.
**La invalidaría**: que Vercel deje de dar un plan gratuito que alcance, o que Leo vuelva a Cloudflare.

## 2026-12-20 · [publicación] La puerta corre al final de la compilación de Vercel y mira las variables que pone Vercel

**Qué se decide**: `npm run build:vercel` compila y después corre `scripts/check-publishable.mjs`, que rechaza sin `VERCEL=1`, con `VERCEL_ENV` distinto de `production`, con `VERCEL_GIT_COMMIT_REF` distinto de `main`, con la versión de pruebas, sin alguna de las cuatro variables de Firebase o sin `vercel.json`. `publishableOnly` de `vite.config.ts` corta con `VERCEL=1`. C59 y C60 lo verifican.
**Por qué**: Vercel no tiene un comando de publicación aparte: publica lo que deja la compilación, así que la única forma de frenar es que la compilación falle. Mirar `VERCEL_ENV` además de la rama cubre una compilación de `main` que se mande a mano como vista previa. Se descartó `ignoreCommand` (Ignored Build Step): corre antes de compilar, así que no puede mirar lo compilado.
**Reemplaza a**: 2026-12-19 · «Solo publica Cloudflare desde main, y mira la app compilada antes de hacerlo».
**La invalidaría**: que haga falta publicar desde una computadora, o que Vercel cambie el nombre de esas variables.

## 2026-12-20 · [publicación] `vercel.json` fija el preset, el comando y la carpeta, además de lo que pide la spec

**Qué se decide**: `vercel.json` lleva `"framework": "vite"`, `"buildCommand": "npm run build:vercel"` y `"outputDirectory": "dist"`. El formulario de Vercel se llena igual, pero lo del repositorio le gana.
**Por qué**: según la documentación de Vercel, esas tres claves pisan lo cargado en el panel. Así un error al tipear el comando en el formulario no saltea la puerta. Validado contra el esquema publicado de `vercel.json`.
**La invalidaría**: que haga falta compilar distinto según el entorno desde el panel.

## 2026-12-20 · [publicación] Solo `main` compila: `{"main": true, "**": false}`

**Qué se decide**: `git.deploymentEnabled` es `{"main": true, "**": false}`. C57 lo comprueba con el minimatch que trae Node (`path.matchesGlob`).
**Por qué**: la documentación dice que las reglas son patrones de minimatch, que una rama sin regla publica y que si coincide con varias alcanza con un `true`. En minimatch `*` no cruza la barra: `feature/x` o `dependabot/…` no coincidirían con `*` y se publicarían. `**` alcanza a todas; `main` coincide con las dos reglas y publica por su `true`. No hay en la documentación un ejemplo con exactamente esta forma. Se descartó `"deploymentEnabled": false` con publicaciones a mano: deja de publicar `main` solo.
**La invalidaría**: que la primera rama que no es `main` genere una versión en Vercel, o que Vercel lea los patrones con otras opciones de minimatch.

## 2026-12-20 · [publicación] Un archivo de `/assets/` que no existe da 404; las demás rutas devuelven la app

**Qué se decide**: la única redirección es `/((?!assets/).*)` → `/index.html`. Lo que existe se sirve antes de mirar las redirecciones. C57 lo lee en el archivo y C58 lo prueba servido.
**Por qué**: `/assets/` es donde Vite pone el código con hash; ahí una ruta que no existe es siempre un archivo que falta, nunca una pantalla. Contestar con la app guardaba HTML en lugar de código. La forma `/((?!…).*)` es la de los ejemplos de la documentación de Vercel. Se descartó excluir toda ruta con extensión: los tokens de grupo hoy no tienen puntos, pero la regla dependería de eso.
**La invalidaría**: que la app sume rutas propias bajo `/assets/`, o que Vite cambie la carpeta del código.

## 2026-12-20 · [publicación] Sin `Cache-Control` propio en Vercel; se comprueba en la dirección publicada

**Qué se decide**: `vercel.json` no pone `Cache-Control`. `evals/published.mjs` exige, contra lo publicado, que la app no quede guardada sin preguntar (C44).
**Por qué**: la documentación de Vercel da `public, max-age=0, must-revalidate` como valor por defecto, pero en la página de funciones; para archivos estáticos no lo dice, y la spec pide no agregar uno sin fuente. Con `/assets/` dando 404 ya se cumple la condición que invalidaba la decisión del 2026-12-19, así que un caché largo para `/assets/*` vuelve a ser posible; queda como mejora aparte.
**Reemplaza a**: 2026-12-19 · «Los archivos publicados se revalidan siempre, también los que tienen hash».
**La invalidaría**: que C44 falle contra la dirección publicada, o que la carga se sienta lenta.

## 2026-12-20 · [pruebas] C43, C44 y C58 corren en esta máquina con un servidor de Node que aplica `vercel.json`

**Qué se decide**: `evals/vercel-local.mjs` sirve `dist/` con un servidor `node:http` que aplica las redirecciones y los encabezados de `vercel.json`, y corre `evals/published.mjs --local` contra él. Falla si `vercel.json` usa algo que no imita. El caché y lo que la documentación no aclara se miran solo contra lo publicado.
**Por qué**: `vercel dev` pide iniciar sesión, y en la máquina de Leo Windows bloquea los programas sin firma (Smart App Control); Node puro corre. Leer solo el archivo no prueba el orden «primero lo que existe, después la redirección», que es lo que hace que el código cargue y que C58 dé 404. Se descartó `serve` u otro servidor de npm: usan otro formato de configuración y habría que traducirlo igual.
**La invalidaría**: que Vercel ofrezca un servidor local sin cuenta, o que el servidor y Vercel difieran en algo que C43 o C44 publicados muestren.

## 2026-12-20 · [publicación] Node lo fija `engines.node` (`24.x`) y se borra `.nvmrc`

**Qué se decide**: `package.json` lleva `"engines": { "node": "24.x" }`. `.nvmrc` se borra. `packageManager` queda.
**Por qué**: Vercel lee `engines.node` y acepta solo versiones mayores; no menciona `.nvmrc`. Dos lugares con versiones distintas (`24.22.1` y `24.x`) era una regla en dos lugares. Firebase 13 pide Node 24.12 o más nuevo y Vercel usa el último 24. Con Node 24, Vercel usa npm 11, el mismo que escribe `package-lock.json`; `packageManager` no lo lee sin Corepack, pero documenta la versión.
**Reemplaza a**: 2026-12-19 · «Node y npm quedan fijos en el repositorio».
**La invalidaría**: que Vercel deje de ofrecer Node 24, o que una dependencia pida otra versión.

## 2026-12-20 · [publicación] La primera compilación en Vercel falla a propósito

**Qué se decide**: `docs/publicacion.md` hace importar el proyecto sin variables. Esa compilación falla en la puerta. Recién después se apagan los comentarios y `deployment_status` en GitHub, se cargan las variables solo para Production y se vuelve a compilar.
**Por qué**: importar compila en el acto, antes de que exista el proyecto donde se apagan los avisos a GitHub; si esa compilación publicara, la dirección quedaría escrita en un repositorio público (D12). Además, el formulario de importación no deja claro si las variables quedan solo para Production (D8).
**La invalidaría**: que el formulario de importación permita apagar los avisos a GitHub y elegir el entorno de cada variable.

## 2026-12-21 · [actividad] Cada escritura de la interfaz lleva su línea en el mismo `writeBatch`, armada en `src/data/`

**Qué se decide**: `firestoreGroupStore.ts` agrega la línea de Actividad a las operaciones de cada escritura (`write(ops)`), así viajan en un solo lote, se anotan juntas en `outbox.ts` y se repiten juntas. El choque devuelve antes de escribir. Las pantallas no arman líneas: `markPaid` y `addParticipant(…, { joining: true })` le dicen al store lo que no puede deducir.
**Por qué**: `write` ya mandaba varias operaciones en un `writeBatch` (crear el grupo con sus participantes), y el choque ya cortaba antes de `write`: D5 entra sin cambiar el diseño, así que no hubo condición de parada. Armarla en el store hace imposible olvidarse la línea en una pantalla nueva y deja una sola fuente de «crear o editar»: si el documento ya está en lo que conoce el equipo, es editar. Se descartó que cada pantalla pase la línea armada: nueve lugares de llamada y ninguna garantía. N06–N08 lo prueban contra el emulador; N08 pone las reglas de antes y comprueba que el servidor rechaza el cambio junto con su línea.
**La invalidaría**: que una escritura tenga que salir sin línea, o que Firestore deje de rechazar el lote entero cuando falla una operación.

## 2026-12-21 · [actividad] La línea guarda ids y lo que se veía; el texto se arma al mostrarla

**Qué se decide**: `ActivityEntry` guarda `at` (reloj del equipo, `nextTimestamp`), `actorId` (el id de la persona elegida en ese equipo, o `null`), `action`, `subject`, `subjectId`, `label` (el título como lo muestran las listas: una transferencia es `Ana → Beto`, un menú `Almuerzo · Asado`, un sobrante el nombre del ítem) y `amount` (`MoneyString` o `null`). Borrar y restaurar anotan el monto que tenía en la lista, también en un menú, que en la papelera cuesta 0 para el motor.
**Por qué**: el id de quien lo hizo muestra el nombre de hoy si después se renombra, y el texto se puede mejorar sin tocar lo guardado. Se descartó guardar la frase entera (no se puede corregir) y la hora del servidor (`serverTimestamp`): sin señal queda vacía hasta subir, y las reglas tendrían que compararla con `request.time`. El reloj del equipo puede estar corrido; ordena bien lo de un mismo equipo, que es lo que más se mira.
**La invalidaría**: que dos equipos con relojes muy distintos hagan que Actividad se lea en un orden que confunde.

## 2026-12-21 · [actividad] El texto de cada línea: quién, verbo, la cosa entre comillas, monto y hora

**Qué se decide**: `src/lib/activity.ts`, `activitySentence`. Verbos: cargó, editó, borró, restauró; «marcó como pagada la transferencia «Beto → Ana»»; «asignó el sobrante de «Vacío»» y «deshizo el sobrante de «Vacío»»; «sumó a Caro al grupo»; «Caro se sumó al grupo» cuando la persona se suma sola; «le cambió el nombre a alguien del grupo: ahora es «Carolina»»; «desactivó a Carolina» y «reactivó a Carolina»; «le cambió el nombre al grupo: ahora es «…»». Si no se sabe quién, o ya no es del grupo, «Alguien». Después, ` · $ 12.500 · 14:32`. Los días: «Hoy», «Ayer» o `30/12/2026`.
**Por qué**: el criterio delegado es español rioplatense y que se entienda sin abrir nada. Renombrar guarda solo el nombre nuevo (spec, punto 2), así que la frase no puede decir el viejo. Los días van con la fecha de siempre (`formatDate`), sin nombres de días que dependan del idioma del navegador. T01–T04 fijan cada frase.
**La invalidaría**: que en R15 Leo diga que alguna línea no se entiende.

## 2026-12-21 · [actividad] Desactivar y reactivar dejan línea; crear el grupo no

**Qué se decide**: además de lo que lista el punto 1 de la spec, `updateParticipant` con `active` deja una línea `deactivate` o `reactivate`. Crear el grupo no deja ninguna. Los sobrantes dejan línea al asignarse y al deshacerse: la app no los edita ni los restaura.
**Por qué**: desactivar cambia quién aparece en los repartos nuevos, y es lo que alguien buscaría en Actividad. Al crear el grupo todavía no se eligió quién sos y no hay nada antes para comparar. Se descartó una línea «Alguien creó el grupo»: no dice nada útil.
**La invalidaría**: que Leo pida ver la creación del grupo, o que la app sume editar o restaurar un sobrante.

## 2026-12-21 · [actividad] Actividad escucha las últimas 50 mientras está abierta; «Ver más» lee 50 más una sola vez

**Qué se decide**: `watchActivity` abre un oyente de `activity_log` ordenado por `at` descendente con `limit(50)` al montar la pantalla y lo cierra al salir. «Ver más» es un `getDocs` con `startAfter` sobre la línea más vieja que ya se tiene. Lo visto se acumula por id: nada se pierde si entran líneas nuevas.
**Por qué**: D7 pide que no haya lecturas fuera de la sección; con la sección abierta, ver aparecer lo que carga otro sale una lectura por línea nueva. Ordenar por un solo campo usa el índice que Firestore crea solo, así que no hay que crear índices en la consola. Se descartó un solo `getDocs` sin oyente (no se ve lo nuevo hasta volver a entrar) y agrandar el `limit` del oyente con cada «Ver más» (vuelve a leer todas las anteriores). N09 lo prueba mirando las consultas que viajan por el canal `Listen`.
**La invalidaría**: que la cuota de lecturas se acerque al tope por Actividad.

## 2026-12-21 · [actividad] Actividad va quinta, después de Ajustes, en la barra de abajo y en la lateral

**Qué se decide**: `TABS` en `GroupLayout.tsx` queda Menús, Compras, Balances, Ajustes, Actividad, con el ícono `History`. La barra de abajo pasa a cinco columnas iguales.
**Por qué**: D2 dice «quinta sección»; se tomó al pie de la letra. A 360 px cada columna mide 72 px y «Actividad», el rótulo más largo, entra (N10). Se descartó ponerla antes de Ajustes: cambia el lugar de una sección que la gente ya usa.
**La invalidaría**: que Leo prefiera otro orden.

## 2026-12-21 · [actividad] C71 exige que con sesión se pueda leer el registro, y edita una línea con «tiene que existir»

**Qué se decide**: `evals/published-rules.mjs` suma C71: con sesión, leer el registro de un grupo al azar tiene que estar permitido; sin sesión, leerlo se rechaza; editar una línea (`PATCH` con `currentDocument.exists=true`) y borrarla se rechazan.
**Por qué**: con las reglas de antes todo `activity_log` se rechaza, así que los tres rechazos pasarían igual sin las reglas nuevas puestas; leer con sesión es lo que distingue las nuevas, sin escribir nada. Editar con la condición de que exista no puede escribir: si las reglas lo dejaran pasar, el servidor contesta «no existe» y se cuenta como agujero. Probado en el emulador con las reglas nuevas (pasa), las de antes (falla C71) y unas que dejan editar y borrar (falla C71).
**La invalidaría**: que el proyecto real evalúe distinto que el emulador un `PATCH` con esa condición.

## 2026-12-21 · [exportar] Una columna de plata por clase de movimiento; un menú y un sobrante van en «Consumido»

**Qué se decide**: columnas `Fecha;Tipo;Descripción;Quién;Para quiénes;Pagado;Transferido;Recibido;Consumido`. Cada fila llena una sola columna de plata: compras y gastos en «Pagado», transferencias en «Transferido», ingresos en «Recibido», menús y sobrantes en «Consumido». Un sobrante, que no tiene fecha, lleva el día en que se resolvió. Un movimiento con un reparto que el motor ignora no va, como en Balances.
**Por qué**: el criterio delegado es C69. Con la plata separada, sumar la columna «Pagado» entera da el «Total del grupo» sin filtrar filas, y ninguna suma mezcla plata que salió con plata que se movió o se consumió. Se descartó una sola columna «Monto» con el tipo al lado: sumarla daría un número que no es nada. Un menú no es plata que salió: es la parte de una compra que se comió, y en «Pagado» se contaría dos veces.
**La invalidaría**: que en R16 alguien no entienda las columnas, o que pidan los ítems de cada compra (fuera de alcance).

## 2026-12-21 · [exportar] En «Pagado» los pesos que se pierden al redondear van a las filas con más centavos

**Qué se decide**: cada monto se redondea al peso, medio hacia arriba, como `formatMoney`. En «Pagado», cada fila va al peso de abajo y los pesos que faltan para llegar al total redondeado van a las filas con más centavos (resto mayor, empate en el orden de las filas).
**Por qué**: D8 pide redondear como la app y C69 pide que la suma sea el total. Con montos sin centavos, que es lo de siempre (los precios se cargan en pesos enteros), las dos cosas coinciden fila por fila. Una compra con centavos sale de precio por unidad por cantidad con decimales (1,5 kg a $ 333 da $ 499,50): ahí redondear cada fila sola puede sumar un peso de más que el total que muestra Balances. Se descartó redondear cada fila sola: el archivo no cuadraría con la app. ❓ En ese caso raro una fila puede diferir en $ 1 de lo que muestra su tarjeta: lo decide Leo.
**La invalidaría**: que Leo prefiera que cada fila sea idéntica a su tarjeta aunque la suma difiera en un peso.

## 2026-12-21 · [exportar] El archivo se baja directo, sin el menú de compartir

**Qué se decide**: «Exportar movimientos» arma un `Blob` `text/csv` y lo baja con un enlace con `download`. No usa `navigator.share`.
**Por qué**: el criterio delegado es que en iPhone con Safari y en Android con Chrome termine en un archivo que se puede abrir o mandar. En Android queda en Descargas; en Safari de iPhone el enlace con `download` pregunta si bajarlo y lo deja en Archivos, desde donde se abre o se comparte. Es un solo camino para todos, y Playwright lo comprueba (N11). Se descartó el menú de compartir con archivos: no está en las computadoras, y un camino distinto por equipo duplica lo que hay que probar. ❓ Sin probar en celulares reales: es R17.
**La invalidaría**: que en R17 el archivo no se pueda bajar en alguno de los dos celulares.

## 2026-12-21 · [pruebas] C17 compara con el contrato viejo solo lo de antes de la marca de la spec 006

**Qué se decide**: C17 toma `src/types/domain.ts` hasta la línea `// --- Spec 006`, lo compara con `31acb49` (tiene que cambiar solo la línea de D8) y exige que después de la marca estén solo `ActivityAction`, `ActivitySubject` y `ActivityEntry`.
**Por qué**: la spec 006 pide el tipo nuevo en ese archivo sin cambiar los de antes; C17 contaba líneas del archivo entero y se ponía en rojo por esta spec. Así sigue en rojo si se toca un tipo viejo, y ahora también si se suma otro tipo sin decirlo.
**La invalidaría**: que otra spec necesite sumar tipos al contrato.

## 2026-12-21 · [instalar] La app se guarda en el equipo con un `sw.js` propio, sin `vite-plugin-pwa`

**Qué se decide**: `pwa/sw.js` (código plano) guarda la app y contesta sin señal; `pwa/plugin.ts` le escribe arriba, en la compilación, la versión y la lista de archivos con su SHA-256, y arma el manifiesto. No se suma ninguna dependencia.
**Por qué**: `vite-plugin-pwa` 2.0.0 está mantenido y declara Vite 8, pero lo que trae listo no cumple dos cosas de esta spec. Workbox, al activar una versión, borra los archivos de la anterior: con `skipWaiting`, una pantalla abierta se queda sin los suyos, y sin `skipWaiting` recargar no trae la nueva. Y su salida de emergencia (`selfDestroying`) recarga las pantallas abiertas, también con un formulario a medio llenar, y borra todos los `caches`. Usarlo con código propio (`injectManifest`) deja del plugin solo la lista de archivos, que son 20 renglones, a cambio de `workbox-build` con Babel y Rollup, que trae un programa nativo que Windows puede bloquear. La configuración es corta y la puerta la revisa entera (C77).
**La invalidaría**: que haga falta algo que Workbox ya resuelve, como guardar datos de otras direcciones o subir en segundo plano.

## 2026-12-21 · [instalar] Una versión nueva entra apenas baja, pero ninguna pantalla abierta se recarga mientras se usa

**Qué se decide**: `sw.js` usa `skipWaiting` y no `clients.claim`. La primera apertura después de publicar muestra la versión de antes y baja la nueva; la segunda, o recargar, muestra la nueva. Quedan guardados los archivos de las dos versiones anteriores para las pantallas que todavía las usan.
**Por qué**: es D10 y R21 al pie de la letra. Esperar (el comportamiento de fábrica) exige cerrar todas las pestañas: recargar no alcanza, y en un celular la app casi nunca se cierra. El riesgo de entrar sin esperar es que la pantalla vieja pida un archivo suyo que ya no está publicado: lo encuentra guardado (P04). Una versión que no baja entera o no coincide con su SHA-256 no entra (P06): el servidor contesta con la app y 200 a lo que no existe.
**La invalidaría**: que la app pase a tener partes que se bajan a medida que se usan y alguien quede más de dos versiones atrás sin recargar.

## 2026-12-21 · [instalar] Volver a la app después de 10 segundos cuenta como abrirla

**Qué se decide**: al volver a la app (`visibilitychange`), `src/data/savedApp.ts` busca si hay una versión nueva. Si ya la había, pasaron 10 s o más y no hay un formulario abierto ni un campo escrito, se recarga en ese momento. Pasa una sola vez por versión publicada y queda en la misma sección.
**Por qué**: la app instalada queda suspendida días en el celular, y volver a ella no la abre de nuevo: sin esto, R21 no se cumpliría nunca en esos equipos. Recargar al volver es antes de que se empiece a usar. Se pierde a lo sumo la posición de la pantalla. Se descartó recargar mientras está en segundo plano (iPhone la congela a la mitad), un cartel de «hay una versión nueva» (D10: sin preguntar) y un plazo de minutos (Leo, al probar R21, volvería antes). 10 s deja afuera un vistazo a otra app.
**La invalidaría**: que alguien note que la pantalla salta al volver, o que en un iPhone la app no se entere de que volvió.

## 2026-12-21 · [instalar] Se guarda la app menos el video de la entrada

**Qué se decide**: se guardan la página, el código, los estilos, la letra, los logos, `icon.svg` y el manifiesto (1,5 MB). No el video ni los PNG de los íconos. Se empieza a guardar cuando el video de la entrada terminó de bajar, o no hay video.
**Por qué**: el criterio delegado es que la primera visita no baje más que hoy antes de mostrar la app (P13). El video pesa más que todo lo demás junto y sin él la entrada va directo a la bienvenida, como ya hacía (P14). Los íconos los copia el sistema al instalar. ❓ La primera visita baja después 120 KB de letras que hoy no usa (`latin-ext` y vietnamita): se guardan para que un nombre con esos signos se vea igual sin señal.
**La invalidaría**: que Leo quiera la animación también sin señal.

## 2026-12-21 · [instalar] Lo guardado no toca Firebase ni las direcciones de los grupos

**Qué se decide**: `sw.js` contesta solo pedidos `GET` a la propia dirección que estén en su lista o bajo `/assets/`. Toda dirección de la app se contesta con la misma página, guardada como `/`.
**Por qué**: el enlace de un grupo es su llave y no puede quedar anotado en otro lado. Firestore tiene su propia copia y su canal: meterse en el medio los rompería. P02 mira qué quedó guardado y qué pasó por ahí. No hubo condición de parada: Firestore y la sesión usan IndexedDB, y esto usa `caches`.
**La invalidaría**: que Firebase pase a servirse desde la misma dirección que la app.

## 2026-12-21 · [instalar] La salida de emergencia es una variable en Vercel, `SALIDA_DE_EMERGENCIA=1`

**Qué se decide**: con esa variable, la misma app se compila con `pwa/salida.js` en lugar de `pwa/sw.js` y sin pedir que se guarde. En cada equipo borra los `caches` `lagranja-app-…` y se da de baja. No recarga nada y no toca `localStorage`, la sesión ni la copia de Firestore. Los pasos: `docs/publicacion.md`.
**Por qué**: se puede hacer desde el panel de Vercel sin tocar código, y no depende de que la página guardada arranque: la busca el navegador (P09). P08 la prueba con un cambio sin subir y un formulario abierto. Se descartó volver a una versión anterior a la parte B: no tiene `sw.js`, Vercel contesta con la app, el navegador lo rechaza y el equipo queda en la vieja (P15). También una rama aparte con la salida: hay que mantenerla y publicarla con el apuro encima.
**La invalidaría**: que Vercel deje de pasar las variables a la compilación.

## 2026-12-21 · [instalar] Los colores del manifiesto y de la barra salen de `src/index.css`

**Qué se decide**: `pwa/theme.mjs` lee `--background` claro y oscuro de `src/index.css`. De ahí salen `theme_color` y `background_color` del manifiesto, los `<meta name="theme-color">` y el fondo de los íconos (`node scripts/icons.mjs`). `index.html` ya no tiene colores escritos. C74 lo comprueba.
**Por qué**: C24 mira solo `src/`, y los colores de `index.html` ya eran una copia a mano que nadie comparaba. Un manifiesto lleva un solo color, sin versión oscura: va el claro. Se descartó el azul de la bienvenida para la pantalla de arranque: la entrada aparece una vez por día, y el resto del día sería un destello azul.
**La invalidaría**: que cambie la forma de `src/index.css`, y ahí la compilación falla y lo dice.

## 2026-12-21 · [instalar] «Instalar la app»: botón si el navegador lo ofrece, pasos en iPhone y iPad, y un texto en el resto

**Qué se decide**: `src/lib/install.ts` elige. El aviso del navegador se escucha desde el arranque y sirve una vez. Un iPad que se presenta como Mac se reconoce por la pantalla táctil. En iPhone con otro navegador cambia el paso de «Compartir» y se ofrece ir a Safari. Donde no hay instalador (Firefox, Safari de Mac, o Chrome si ya está instalada), un texto corto. Los pasos dicen «Agregar a Inicio», y «Agregar a pantalla de inicio» como alternativa.
**Por qué**: la guía de Apple en español de Latinoamérica para iOS 26 y 27 dice «Agregar a Inicio»; la spec dice el otro nombre. Es un rótulo, no cambia el diseño: van los dos. El primer paso es copiar el enlace del grupo, porque la app instalada en iPhone arranca vacía. Se descartó esconder la sección cuando no hay instalador: quien la busca no sabría qué hacer.
**La invalidaría**: que R19 muestre otros nombres en el iPhone de Leo.

## 2026-12-21 · [instalar] «Abrir con un enlace» acepta el enlace, el mensaje entero o el token, de cualquier sitio

**Qué se decide**: `src/lib/groupLink.ts` busca `/g/` y 22 caracteres en lo pegado, o toma los 22 caracteres solos. El campo está en Inicio, debajo de «Recientes», siempre a la vista.
**Por qué**: lo que se copia de un chat suele ser el mensaje entero. Mirar el sitio ataría la app a su dirección, que no se escribe en el repositorio; un token equivocado termina en «Este grupo no existe».
**La invalidaría**: que cambie la forma del token.

## 2026-12-21 · [pruebas] Las pruebas de siempre corren sin la app guardada; `instalar` y `entrada`, con ella

**Qué se decide**: `playwright.config.ts` pone `serviceWorkers: 'block'` y lo prenden solo los proyectos `instalar` (flujos P) y `entrada` (C80). Los flujos P compilan cinco versiones (`e2e/build-version.mjs`) y las sirven con `evals/vercel-server.mjs`, que salió de `vercel-local.mjs`. `evals/published-app.mjs` repite C75 y C76 contra lo publicado, sin dejar que el navegador llegue a Firebase.
**Por qué**: con la app guardada, una prueba podría pasar con archivos de otra versión. Servir con las reglas de `vercel.json` es lo que muestra el caso peligroso: 200 y HTML para un archivo que falta. Cortar Firebase evita crear usuarios anónimos en el proyecto real.
**La invalidaría**: que Playwright cambie cómo aísla lo guardado entre navegadores.

## 2026-12-22 · [tablero] Las tarjetas llevan un borde suave; lo que se toca, uno con contraste 3:1

**Qué se decide**: `--border` es `#c9d7e8` en claro y `#2b4668` en oscuro; `--input` es `#5d7a9c` y `#5d84ae`. El botón de WhatsApp es verde (`#137a43`, `#1c8448`) con texto blanco, y el globo del mensaje tiene sus dos colores. `evals/theme-contrast.mjs` mide todos.
**Por qué**: El borde de 2 px azul marino en todo era lo que hacía pesada la pantalla. Una tarjeta no se toca y no necesita 3:1; un campo o un botón sí. El verde de la marca de WhatsApp no llega a 4,5:1 con texto blanco: va uno más oscuro.
**La invalidaría**: que R22 diga que las tarjetas no se distinguen del fondo.

## 2026-12-22 · [tablero] Un grupo sin nada cargado muestra una sola tarjeta que invita a cargar

**Qué se decide**: sin compras, gastos ni menús vivos, Balances muestra «Todavía no hay nada cargado» y «Cargar la primera compra», y nada más.
**Por qué**: Cinco tarjetas en cero no dicen qué hacer. Lo borrado no cuenta: un grupo que mandó todo a la Papelera vuelve a invitar, y la Papelera sigue en Ajustes.
**La invalidaría**: que alguien necesite ver a los participantes antes de cargar lo primero.

## 2026-12-22 · [tablero] En la computadora, «Sin asignar» va debajo de las tres columnas

**Qué se decide**: a 1024 px o más el orden es quién paga y montos, las tres columnas, y después «Sin asignar» y los sobrantes. En el celular, «Sin asignar» va arriba de las deudas, como dice la spec. Los avisos van arriba en los dos.
**Por qué**: «Sin asignar» crece con cada producto sin repartir y empujaría el tablero fuera de la pantalla, que es lo que C86 no admite. En el celular se desplaza igual.
**La invalidaría**: que se pida ver «Sin asignar» sin desplazar en la computadora.

## 2026-12-22 · [administrador] El cambio de administrador se anota como una edición de participante

**Qué se decide**: `action: edit`, `subject: participant`, con el nombre de quien queda. Si actúa esa misma persona, la línea dice «Ana tomó la administración del grupo»; si no, «Ana le pasó la administración del grupo a Beto».
**Por qué**: Las reglas publicadas solo aceptan una lista cerrada de acciones y de cosas, y la app no edita participantes de ninguna otra forma que deje un `edit`. Con la versión de antes la línea se lee «Ana editó a Beto»; como `edit` de grupo se leería como un cambio de nombre.
**La invalidaría**: que otra pantalla empiece a editar participantes con `edit`, por ejemplo su peso.

## 2026-12-22 · [administrador] Un administrador desactivado cuenta como ninguno

**Qué se decide**: si `adminId` no es un participante activo, el grupo se comporta como uno sin administrador y ofrece «Ser administrador».
**Por qué**: Una versión de antes de la app puede desactivar a cualquiera. Sin esto, nadie podría invitar ni manejar el grupo. La app nueva no deja desactivarse a uno mismo.
**La invalidaría**: que haya cuentas y el administrador sea un candado.

## 2026-12-22 · [administrador] Quien administra elige a quién pasarle la administración y confirma

**Qué se decide**: «Pasar la administración» abre la lista de participantes activos; al elegir uno pide confirmar. No hay forma de dejar el grupo sin administrador.
**Por qué**: Después de pasarla no se puede recuperar solo: un toque de más no puede alcanzar.
**La invalidaría**: que se pida volver un grupo a «sin administrador».

## 2026-12-22 · [tablero] La imagen de la vista previa usa `VERCEL_PROJECT_PRODUCTION_URL`

**Qué se decide**: `pwa/preview.ts` arma `https://<variable>/og.png` al compilar. Sin la variable no hay `og:image` y la compilación termina igual.
**Por qué**: Vercel la documenta disponible al compilar y al ejecutar, con el dominio de producción más corto, sin `https://`, también en las vistas previas, y pensada para armar direcciones de imágenes Open Graph ([Variables del sistema](https://vercel.com/docs/environment-variables/system-environment-variables), leída el 2026-12-22). Depende de la casilla «Enable access to System Environment Variables», que la puerta de publicación ya necesita.
**La invalidaría**: que Vercel cambie el nombre o el formato de la variable; `evals/published.mjs` lo ve como C93.

## 2026-12-22 · [pruebas] C17 admite `adminId` y C28 cuida que no vuelva Archivo

**Qué se decide**: C17 espera dos líneas de diferencia con el contrato de `31acb49` (`deletedAt` y `adminId`); C28 busca Archivo donde buscaba Figtree.
**Por qué**: La spec 007 cambia las dos cosas (D1, D8). Cada chequeo sigue mirando lo mismo: que el contrato no cambie de más y que no quede una letra que no se usa.
**La invalidaría**: que otra spec vuelva a tocar el contrato o la letra.

## 2026-12-22 · [tablero] En el celular, «Cargar» va en la cabecera de Balances

**Qué se decide**: el botón «Cargar» está en la cabecera, entre el nombre del grupo y WhatsApp. En la computadora es «Cargar compra o gasto», arriba a la derecha. El boceto no lo muestra en el celular.
**Por qué**: en el cuerpo de la pantalla desplazaría los montos y «Quién paga ahora», que son lo primero que se pide ver, y al final habría que desplazarse para cargar.
**La invalidaría**: que R23 diga que no se encuentra cómo cargar, o que un nombre de grupo largo quede ilegible al lado de los dos botones.

## 2026-12-22 · [tablero] En el celular, «Sin asignar» arranca plegado

**Qué se decide**: debajo de 1024 px es un renglón con cuántos productos son, el total y «Ver», siempre, también con uno solo. Desplegado muestra la explicación y cada producto con sus acciones, y resolver uno no lo pliega. En la computadora se ve entero, debajo de las tres columnas.
**Por qué**: una compra de súper deja quince productos sin asignar hasta que se cargan los menús, y desplegados eran quince tarjetas con tres botones arriba de las deudas: tapaban el tablero. Se descartó plegarlo solo a partir de cierta cantidad: la pantalla cambiaría de forma sola.
**La invalidaría**: que la gente no lo abra y quede todo sin asignar.

## 2026-12-22 · [entrada] La animación usa solo fotos propias y abre con la pileta

**Qué se decide**: `src/assets/entrada.mp4` lleva siete fotos del grupo y ninguna de banco. La primera es la pileta, en color y por más de un segundo. Dura 7,3 s.
**Por qué**: Leo pasó las fotos y pidió sacar los paisajes de banco y empezar por la pileta. En la versión anterior esa foto ya era la primera, pero en dorado y a oscuras no se reconocía. Las personas que aparecen están de acuerdo (Leo, 2026-12-22).
**La invalidaría**: que alguien que aparece pida salir, o fotos nuevas.

## 2026-12-22 · [instalar] En iPhone y iPad la página no declara el manifiesto: la etiqueta la agrega un script en los demás equipos

**Qué se decide**: `index.html` compilado no lleva `<link rel="manifest">` escrito. Un script en el `<head>`, que copia `isIOS` de `src/lib/install.ts`, lo agrega en todos lados menos en iPhone y iPad.
**Por qué**: sin manifiesto, el ícono del iPhone guarda la dirección en la que se está. Se descartó dejar la etiqueta escrita y sacarla con un script: Chrome, probado con la etiqueta ya sacada, seguía informando el manifiesto, así que no hay forma de comprobar que un iPhone no lo haya leído. Agregada por script, Chrome la toma igual y no encuentra errores para instalar (P19); en iPhone nunca existe. `sw.js` no cambia.
**La invalidaría**: que un navegador de Android o de computadora deje de ofrecer instalarla, o que R27 muestre que el iPhone igual abre en `/`.

## 2026-12-22 · [instalar] `soy` vale solo en la app instalada y nunca pisa lo que el equipo ya eligió

**Qué se decide**: `soy` se aplica si la app está abierta desde su ícono, la persona existe y está activa, y el equipo no tiene a nadie elegido. La pantalla de instalar reescribe la dirección con el `soy` de este equipo.
**Por qué**: el ícono abre la misma dirección cada vez; quien cambia de nombre en Ajustes lo perdería en cada apertura. Y quien recibe la dirección de otro se llevaría su nombre en el ícono.
**La invalidaría**: que se quiera cambiar de persona instalando un ícono nuevo sobre una app que ya tiene a alguien elegido.

## 2026-12-22 · [instalar] La pantalla se ofrece al entrar y cuenta como ofrecida apenas se muestra

**Qué se decide**: se decide al entrar al grupo y no se vuelve a decidir con la app abierta. Entrar por una sección que no es Balances no la muestra en esa apertura. Queda `vista` al mostrarse, sin esperar a «Ahora no». Ofrecerla es solo en iPhone, iPad y Android.
**Por qué**: en iPhone, quien sigue los tres pasos nunca toca «Ahora no»: si contara recién ahí, volvería a aparecer. Aparecer en medio del uso taparía un formulario o el tablero.
**La invalidaría**: que la gente la cierre sin querer y no encuentre la opción en Ajustes.

## 2026-12-22 · [instalar] El aviso de Android que llega tarde se guarda y se espera en la apertura siguiente

**Qué se decide**: si el instalador del navegador llega con la app ya en uso, queda `pendiente`; la apertura siguiente lo espera hasta 2 s antes de Balances. Si no llega, se borra.
**Por qué**: con los datos ya en el equipo, Balances puede ganarle siempre al aviso, y quien venía usando la app no la vería nunca. Cambiar la pantalla cuando ya se ve interrumpe.
**La invalidaría**: que en un Android real el aviso tarde más de 2 s, o que la espera se note.

## 2026-12-22 · [pruebas] La instalación se comprueba con el Chrome instalado en la máquina

**Qué se decide**: P19 abre `channel: 'chrome'` con un perfil propio en `node_modules/.tmp/`.
**Por qué**: el navegador sin ventana de Playwright contesta «sin errores de instalación» aun sin manifiesto, y el Chromium completo de Playwright no arranca en esta máquina.
**La invalidaría**: que se corran las pruebas en una máquina sin Chrome, o que el navegador de Playwright informe esos errores.

## 2026-12-22 · [en uso] La marca de equipos la mantiene el almacén, no las pantallas

**Qué se decide**: con el grupo listo, `firestoreGroupStore.ts` pone el código de este equipo en la persona elegida y lo saca de las demás, una vez por grupo abierto y persona, y solo si falta. Se escribe con `arrayUnion` y `arrayRemove`, en el campo `devices`.
**Por qué**: elegir, sumarse, crear el grupo, cambiar de nombre y haber elegido antes de esta versión terminan en lo mismo, así que un solo lugar los cubre y ninguna pantalla tiene que acordarse. Las listas de Firestore hacen que dos equipos a la vez no se pisen. Comparar con lo que ya hay evita escribir en cada apertura, y mirar una sola vez por persona evita repetir en ronda una escritura que el servidor rechace.
**La invalidaría**: que haya cuentas, o que la marca necesite fecha de último uso.

## 2026-12-22 · [en uso] Hay un código por equipo, el mismo para todos sus grupos

**Qué se decide**: `lagranja/device` guarda 12 bytes al azar en hexadecimal, creados la primera vez que se abre un grupo.
**Por qué**: en cada equipo hay un solo grupo (spec 007), y un código por grupo suma claves sin ocultar nada: quien ve un grupo no ve los otros.
**La invalidaría**: que un equipo vuelva a tener varios grupos a la vista de la misma gente.

## 2026-12-22 · [en uso] La pregunta «¿Sos vos?» reemplaza a la lista, sin abrir otra ventana

**Qué se decide**: al tocar un nombre en uso, la lista se cambia por la foto, el nombre, «Ya lo está usando otro celular. ¿Sos vos?» y los dos botones, tanto en la entrada como dentro del panel de «Cambiar quién sos». «En uso» no forma parte del nombre del botón: es su descripción.
**Por qué**: en Ajustes la lista ya está en un panel, y otro encima tapa de dónde se vino. El botón se sigue llamando como la persona (C106).
**La invalidaría**: que R31 diga que el aviso no se entiende.

## 2026-12-22 · [fotos] La foto es siempre un JPEG de 192 × 192 achicado con un lienzo

**Qué se decide**: se abre en un `<img>`, se recorta el cuadrado del medio y se exporta en JPEG, con calidad de 0,85 hacia abajo hasta que el texto mide menos de 20.000 caracteres. El fondo es blanco. Sin librerías.
**Por qué**: el `<img>` aplica la orientación del archivo en los navegadores actuales y el lienzo descarta el resto de los datos. JPEG se escribe en todos; Safari no escribe WebP desde un lienzo.
**La invalidaría**: que una foto salga acostada en el iPhone de alguien.

## 2026-12-22 · [fotos] Las iniciales usan seis pares de colores que la paleta ya tenía

**Qué se decide**: naranja, crema, azul de la barra, verde claro, verde de WhatsApp y el par invertido de texto y fondo, elegido por el `id` de la persona. `evals/theme-contrast.mjs` mide los seis (4,5:1). El círculo mide 40 px en «¿Quién sos?», con botones de 48, y 36 px en Ajustes, dentro de un botón de 44.
**Por qué**: no hace falta ningún color nuevo y cada par ya tiene su versión oscura. Con 8 personas la lista entra en 375 × 812.
**La invalidaría**: que dos personas con el mismo color se confundan y no tengan foto.

## 2026-12-22 · [pruebas] C17 admite `avatar` y `devices`, y S01 mira que estén los nombres

**Qué se decide**: C17 espera cuatro líneas de diferencia con el contrato de `31acb49`. S01 comprueba que hay tres renglones y que cada uno contiene su nombre, en orden, en vez del texto exacto.
**Por qué**: la spec 009 suma los dos campos y agrega a cada renglón la inicial y «en uso».
**La invalidaría**: que otra spec vuelva a tocar el contrato o la lista.

## 2026-12-23 · [tablero] «Quién paga ahora» se va de Balances

**Qué se decide**: el recuadro sale del celular y de la computadora, y con él la cuenta que lo alimentaba (`whoPaysNow`). Los tres montos ocupan toda la fila. Reemplaza lo que dicen los puntos 2, 6 y 7 y el C86 de la spec 007, y lo que piden de él las specs 001, 002 y 003.
**Por qué**: decisión de Leo al probarlo con datos de su grupo. Era una sugerencia para la próxima compra, se leía como una deuda que había que pagar ya, y en un empate nombraba a una sola persona. Lo que cada uno debe ya está en «Quién le paga a quién».
**La invalidaría**: que el grupo pida saber a quién le conviene pagar la próxima compra.

## 2026-12-24 · [ajustes] En el celular, invitar no se repite en Ajustes

**Qué se decide**: en Ajustes, a menos de 1024 px, no va el botón de WhatsApp de la cabecera, y el enlace escrito aparece solo si «Copiar el enlace» falla. Quedan «Compartir por WhatsApp», «Copiar el enlace» y el aviso. En las demás secciones la cabecera sigue igual, y la computadora no cambia. Ajusta el punto 15 de la spec 007.
**Por qué**: decisión de Leo al ver la pantalla: tres elementos hacían la misma acción. El enlace escrito sirve para copiarlo a mano, y eso hace falta solo cuando el equipo no deja copiar.
**La invalidaría**: que alguien busque el enlace escrito y no lo encuentre.

## 2026-12-24 · [compartir] «Compartir por WhatsApp» lleva el ícono de compartir

**Qué se decide**: el globo de chat (`MessageCircle`) pasa a ser el de compartir (`Share2`), en todos los lugares donde está el botón. El verde y el texto no cambian.
**Por qué**: decisión de Leo: el globo se leía como un chat. En el celular, el botón de arriba es solo el ícono.
**La invalidaría**: que en el celular no se entienda que comparte por WhatsApp.

## 2026-12-24 · [compras] Cada opción de «Cargar» dice para qué sirve

**Qué se decide**: debajo del nombre va un renglón con la función o un ejemplo. El renglón es parte del nombre del botón: un lector de pantalla lee lo mismo que se ve (axe, `label-content-name-mismatch`).
**Por qué**: Leo no distinguía para qué era cada una.
**La invalidaría**: que alguien siga cargando un gasto como compra, o al revés.

## 2026-12-24 · [compras] «Ingreso» sale de «Cargar»

**Qué se decide**: «Cargar» queda con tres opciones: Compra de despensa, Gasto y Transferencia. Los ingresos que un grupo ya tenga se siguen viendo, editando, exportando y contando en los saldos: el motor, el contrato y las reglas no cambian.
**Por qué**: decisión de Leo: no le ve utilidad.
**La invalidaría**: que al grupo le devuelvan plata, como una seña, y no sepa cómo cargarla.

## 2026-12-24 · [compras] En una cantidad, el punto también es decimal

**Qué se decide**: `0.450`, `0,450` y `.45` son 450 g, en compras, menús y sobrantes; los porcentajes de un reparto aceptan el punto igual. En los montos no cambia nada: ahí el punto sigue siendo de miles (`12.500`). El ejemplo debajo del campo cambia con la unidad.
**Por qué**: Leo quiso cargar 0.450 kg de pan rallado y la app lo rechazaba. Hay teclados de celular que solo traen el punto.
**La invalidaría**: que alguien cargue más de mil unidades con punto de miles: `1.500` se lee 1,5.

## 2026-12-24 · [menús] Un ítem entra al menú con todo lo que queda

**Qué se decide**: al elegir un ítem, «Cantidad usada» viene con todo lo disponible y dice «usás todo». Si se usó menos, tocar el campo selecciona el número y lo que se escribe lo reemplaza; «Usar todo» vuelve a la cantidad completa. Cambia el final de G3 de la spec 002, que la dejaba vacía; sigue sin haber textos de ejemplo adentro de los campos.
**Por qué**: pedido de Leo: casi siempre se usa todo, y escribirlo ítem por ítem hace lenta la carga.
**La invalidaría**: menús guardados con más de lo que se usó porque nadie corrigió la cantidad.

## 2026-12-24 · [tablero] En la computadora, Balances entra entero en la ventana

**Qué se decide**: los saldos pasan de una lista a una franja de fichas a lo ancho, y su desglose flota sin mover lo demás. «Sin asignar» sube al lado de las deudas, con un renglón por producto; las opciones aparecen al tocarlo, o de entrada si hay uno solo. La pantalla mide lo que la ventana, y una columna muy larga se desplaza adentro. Reemplaza «En la computadora, «Sin asignar» va debajo de las tres columnas», y ajusta el punto 7, C84 (las fichas miden hasta 60 px) y C86 (también a 1512 × 680, con «Sin asignar») de la spec 007. El celular no cambia.
**Por qué**: pedido de Leo: con siete personas la lista empujaba «Sin asignar» fuera de su ventana, que mide menos de 800 px de alto.
**La invalidaría**: un grupo tan grande que la franja ocupe tres renglones, o que alguien no note que una columna sigue más abajo.

## 2026-12-24 · [menús] Un menú se puede guardar sin ítems

**Qué se decide**: «Guardar» ya no pide al menos un ítem; sí pide fecha y comensales. En la lista, un menú vacío dice «Sin compras asignadas» y no muestra montos, y en Actividad tampoco. Las compras se le asignan desde «Sin asignar» o abriéndolo. Los textos dejan de dar por hecho que ya se comió.
**Por qué**: pedido de Leo: quiere armar primero los menús del finde e ir asignándoles las compras. El motor ya contaba un menú vacío como $ 0, así que los saldos no cambian.
**La invalidaría**: menús vacíos que quedan olvidados y confunden la lista.

## 2026-12-24 · [pantallas] El ícono del calendario ocupa todo el campo de fecha

**Qué se decide**: en `DateField`, el indicador nativo (`::-webkit-calendar-picker-indicator`) se estira a todo el campo transparente, y el borde del foco se dibuja aparte. Completa la decisión del 2026-12-14 sobre el input transparente. `G20` lo verifica.
**Por qué**: Leo avisó que el calendario demoraba. En Chrome y Edge de computadora, un input de fecha abre el calendario solo desde su ícono, que quedaba invisible en los últimos píxeles y ni siquiera debajo del ícono dibujado: tocar la fecha no hacía nada. Se descartó `showPicker()`: suma una segunda apertura a la del sistema en el celular, y falla sin un toque de la persona.
**La invalidaría**: un navegador que ignore ese indicador y no abra el calendario al tocar el campo.

## 2026-12-24 · [entrada] Las cuatro fotos nuevas van al principio, y la pileta nueva abre

**Qué se decide**: `src/assets/entrada.mp4` suma cuatro fotos propias antes de las que ya estaban: la pileta desde otro ángulo, que ahora abre; la selfie de tres con las costillas; y la parrilla. Desde ahí sigue igual. Dura 7,96 s.
**Por qué**: Leo las pasó y pidió sumarlas al inicio, mezcladas. La pileta sigue primera, como pidió el 2026-12-22; la foto anterior de la pileta se sigue viendo adentro de las letras. Las tres restantes entran en dos páginas porque el video no puede pasar de 8 s (C51).
**La invalidaría**: que alguien que aparece pida salir, o fotos nuevas: en 8 s ya no entran más sin sacar alguna.

## 2026-12-24 · [en uso] Un nombre en uso no se puede elegir; quien administra habilita otro equipo

**Qué se decide**: en «¿Quién sos?» y en «Cambiar quién sos», un nombre que ya usa otro equipo se ve en gris y no deja entrar, tampoco a quien administra. En Ajustes, quien administra tiene «Habilitar otro equipo», un botón debajo de la lista que abre un panel con los nombres en uso: entra un equipo más y se vuelve a cerrar solo (`letIn`). Los equipos que ya estaban adentro siguen. Reemplaza el punto 8 y D8 de la spec 009, y «La pregunta «¿Sos vos?» reemplaza a la lista»: ya no se pregunta.
**Por qué**: pedido de Leo: si un nombre está en uso, nadie más tiene que poder entrar con él. La app reconoce equipos y no personas, así que sin una forma de habilitar, quien cambia de celular o borra los datos del navegador queda afuera. No cambian las reglas de Firebase ni queda en Actividad. El botón no va en cada fila porque la llevaba a más de 60 px (C84).
**La invalidaría**: que haya cuentas, o que habilitar equipos le dé trabajo seguido a quien administra.

## 2026-12-25 · [tablero] Arriba de Balances va lo que se come, con foto y según la hora

**Qué se decide**: Balances abre con el menú que toca, a todo el ancho y con foto: hasta las 15 el almuerzo de ese día, después la cena; si no hay, el primero que viene. Abajo, el siguiente. Con la foto, el título «Balances» queda solo para lectores de pantalla.
**Por qué**: pedido de Leo: que un invitado sepa de un vistazo qué se come. Eligió esta propuesta entre tres. De 0 a 9 h Leo no dijo qué mostrar; va el almuerzo de ese día.
**Reemplaza a**: «Próximo menú» de la spec 007 (puntos 6 y 11), que era un renglón al final.
**La invalidaría**: que el grupo arme desayunos o meriendas, o que coma en horarios que no se corten a las 15.

## 2026-12-25 · [menús] La foto sale del título, o la pone el grupo

**Qué se decide**: la app trae ocho fotos elegidas por Leo y usa la de la primera comida que nombra el título. Cualquier menú puede llevar una foto propia, que se guarda adentro del menú. Sin foto queda el fondo azul.
**Por qué**: así las fotos aparecen sin tocar lo que el grupo ya cargó y siguen al título si cambia. Adentro del menú no hace falta otro servicio ni cambiar las reglas de Firebase.
**La invalidaría**: que se carguen tantos menús con foto propia que abrir el grupo se ponga lento.

## 2026-12-25 · [menús] Tocar un menú lo abre para leer, y lo que ya pasó se pliega

**Qué se decide**: un menú se abre con su foto, qué hay y quiénes comen; se edita con «Editar». La lista empieza por hoy.
**Por qué**: quien solo quiere saber qué se come caía en un formulario y podía cambiarlo sin querer.
**Reemplaza a**: que tocar un menú abriera el formulario.
**La invalidaría**: que casi siempre se abran para editarlos.

## 2026-12-25 · [menús] El crédito de la foto de la milanesa va en Ajustes

**Qué se decide**: al abrir un menú no se lee de quién es la foto. El crédito queda en una línea al final de Ajustes.
**Por qué**: Leo pidió sacarlo del menú. La licencia (CC BY 2.5 AR) obliga a nombrar al autor, pero no dice que tenga que ser al lado de la foto.
**La invalidaría**: cambiar esa foto por una que no pida crédito; ahí la línea se saca.

## 2026-12-25 · [formularios] Cerrar un formulario conserva lo escrito; solo «Cancelar» lo descarta

**Qué se decide**: compra, gasto, transferencia y menú guardan lo escrito en este equipo con cada cambio y al reabrirlos siguen donde quedaron, con «Empezar de cero» a mano.
**Por qué**: tocar afuera, volver atrás o cambiar de sección borraba un ticket entero sin aviso (revisión de diseño del 2026-12-25). Preguntar «¿descartar?» no cubre que el celular cierre la app, y agrega un paso a quien cierra a propósito.
**La invalidaría**: que la misma persona cargue un ticket entre dos equipos; ahí lo que está a medias tendría que compartirse.

## 2026-12-25 · [balances] Un pago se marca con un toque y se puede deshacer en el lugar

**Qué se decide**: el botón dice «Marcar pagado». Después aparece «X le pagó $ N a Y» con «Deshacer», hasta marcar otro pago o salir de Balances.
**Por qué**: «Pagado» se leía como un estado, y un toque equivocado solo se corregía borrando la transferencia en Compras. Deshacer molesta menos que confirmar cada pago, y sin reloj nadie corre para leerlo.
**La invalidaría**: que se marquen por error pagos ajenos y nadie lo note a tiempo; ahí haría falta confirmar o limitar quién puede.

## 2026-12-26 · [balances] Cada persona ve primero sus propias deudas

**Qué se decide**: en «Quién le paga a quién» van arriba las deudas de quien mira, pague o cobre. Los textos no cambian.
**Por qué**: en el celular se ven tres y la propia podía quedar escondida detrás de «Ver las N» (revisión de diseño del 2026-12-25).
**La invalidaría**: que dos personas miren sus celulares juntas y las confunda no ver la misma lista.

## 2026-12-26 · [formularios] Guardar se confirma con un aviso que se va solo

**Qué se decide**: al guardar una compra, un gasto, una transferencia o un menú aparece «Compra guardada» (o lo que sea) durante 4 segundos, encima de la barra de abajo. Sin señal agrega «en este equipo».
**Por qué**: el formulario se cerraba sin decir nada, y desde Balances lo cargado puede no verse. No pide nada, y por eso puede irse solo, a diferencia del aviso de un pago, que trae «Deshacer».
**La invalidaría**: que tape algo que se necesite leer justo después de guardar.

## 2026-12-26 · [pruebas] Una prueba salteada cuenta como falla

**Qué se decide**: `pw_ids` rechaza las salteadas y C126 exige que pasen todas las pruebas de pantalla, las nombre o no otro chequeo.
**Por qué**: G09 quedó vieja al cambiar cómo se abre un menú; al fallar salteó a G10, G11, G02, G17 y G20, y el resumen dio 121 en verde. Ningún chequeo nombraba a G09, y Playwright marca `ok` a una salteada.
**La invalidaría**: que haga falta una prueba que se saltee a propósito, según el equipo.

## 2026-12-28 · [menús] Lo que está todo el día es un menú que dura varios días, para todos

**Qué se decide**: budines, muffins, salame, queso, pan y demás se cargan en Menús con «Sumar algo para todo el día»: qué es, desde y hasta qué día, y qué lleva. No piden almuerzo o cena ni comensales. Se guardan como un menú con `allDay` y `until`. Arrancan del 30/12/2026 al 3/1/2027.
**Por qué**: Leo pidió algo con ingredientes que no esté atado a una comida, disponible para todos y durante todo el finde, porque no se sabe cuándo se termina. Con otra colección habría que cambiar las reglas de Firebase y repetir costos, sobrantes y papelera.
**La invalidaría**: que algo tenga que ser solo para algunos, o que haya que marcar que se terminó.

## 2026-12-29 · [datos] Al abrir, la app comprueba que lo guardado en el equipo esté completo

**Qué se decide**: al abrir un grupo se le pregunta al servidor cuántas compras, menús, gastos y personas hay. Si al equipo le faltan, se tira lo guardado y se baja de nuevo, sola. «Este grupo no existe» sale recién después de esa comprobación. Si hay cambios sin subir, no se tira nada.
**Por qué**: después de borrar los datos del navegador, a Leo le decía que su grupo no existía, con el enlace bien y el grupo entero en el servidor. Repitiendo la falla se vio algo peor: también pueden faltar compras sueltas, sin aviso, y los balances salen mal en ese equipo. Lo que no se sabe es qué dejó así a ese navegador.
**La invalidaría**: que las cinco lecturas de más por apertura acerquen el proyecto al límite gratis de Firebase, o que haya algo que se borre de verdad del servidor.

## 2026-12-29 · [grupo] A quien está desactivado se lo puede eliminar, si no puso ni debe plata

**Qué se decide**: en Ajustes, una persona desactivada tiene «Eliminar» en lugar de «Renombrar». Antes de confirmar se ve de qué menús sale. Deja de verse para todos y su parte se reparte entre los demás. Con compras, gastos o pagos a su nombre no se puede.
**Por qué**: Leo pidió que alguien que ya no viene no se vea más. Desactivar no alcanzaba: seguía en la lista de Ajustes y en los menús ya armados, con su parte del costo.
**La invalidaría**: que se elimine a alguien por error; hoy no se puede deshacer y hay que sumarlo de nuevo a mano a cada menú.

## 2026-12-29 · [diseño] Los siete detalles que quedaban de la revisión

**Qué se decide**: en el celular, la cabecera es transparente solo arriba de todo; los saldos arrancan con el propio y «Ver los N» si hay más de tres personas. «Asignar a un menú» es el botón destacado de «Sin asignar». Los títulos de sección miden 16 px y los rótulos del resumen, 12 px. Sin lugar cargado, la compra pide «Poné dónde compraste».
**Por qué**: revisión de diseño del 2026-12-25 (F5 a F11), y Leo pidió hacerlos el 2026-12-29. Al bajar, el nombre del grupo quedaba encima del plato; los saldos casi repetían «Quién le paga a quién»; el error hablaba de un «título» que el formulario no nombra.
**La invalidaría**: que se busque el saldo de otra persona y no se encuentre detrás de «Ver los N».

## 2026-12-29 · [diseño] En Menús, lo de todo el día va después de las comidas y con menos peso

**Qué se decide**: el budín, los muffins y demás van debajo de los almuerzos y las cenas, sin tarjeta, con letra más liviana, el nombre en un renglón y sin el total. «Sumar algo para todo el día» deja de ser un botón a lo ancho y queda al pie de esa parte. El título mantiene los 16 px. Entero y con sus ingredientes se ve al abrirlo. En lugar de lo que sale por persona se ve cuánto salió, un campo opcional de texto libre («2 budines», «24 muffins»); abierto, el costo es el total.
**Por qué**: Leo vio que tenían la misma prioridad que un almuerzo o una cena: iban primero, con la misma tarjeta, y empujaban la primera comida a mitad de la pantalla. También dijo que lo que sale por persona no hace falta y cuánto rindió cada receta.
**La invalidaría**: que con muchos menús cargados no se encuentre cómo sumar algo para todo el día.

## 2026-12-30 · [pantallas] «Resumen»: lo que le toca a cada uno por día, en una sección aparte

**Qué se decide**: una sexta sección, debajo de Ajustes, con cada persona, lo que le toca cada día según las comidas en las que está, lo de todo el día aparte (dura varios días y no es de uno), los gastos y sobrantes en otra columna y el total, que es «Tu gasto» de Balances. Un día sin comidas suyas dice «No come»; una comida sin compras, «Sin compras». Lo que está sin asignar se avisa arriba y no se le suma a nadie. No cambia ninguna cuenta ni lo que se guarda.
**Por qué**: Leo buscó en Balances cuánto paga cada uno por día y no estaba en ninguna pantalla: solo la suma. Pidió verlo aparte, debajo de Ajustes, y aprobó la muestra el 2026-12-30.
**La invalidaría**: que seis secciones resulten muchas en la barra del celular, o que se lea el total como lo que cada uno debe.

## 2026-12-30 · [pantallas] La página ocupa toda la pantalla del iPhone y deja libre la franja de abajo

**Qué se decide**: `index.html` lleva `viewport-fit=cover`. La barra de secciones llega hasta el borde pero sus íconos y rótulos quedan arriba de la franja de la raya de inicio; lo mismo el final de cada sección y los paneles.
**Por qué**: en un iPhone 16, Leo vio cortados «Balances» y «Resumen», los dos de las puntas: caían en la curva de las esquinas. La barra ya sumaba `env(safe-area-inset-bottom)`, pero sin `viewport-fit=cover` el iPhone informa cero. Una captura no lo muestra, porque sale sin las esquinas.
**La invalidaría**: que en algún iPhone aparezca una franja vacía de más, o que lo de arriba quede debajo de la hora.
