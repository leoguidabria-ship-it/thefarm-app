---
status: implementada
depends_on: [002]
---

# Spec 003 · Diseño visual, tema oscuro y versión de computadora

Esta spec le da a la app un estilo visual propio y una versión pensada para la computadora. Primero se arman tres propuestas de estilo sobre las pantallas reales, y Leo elige una. Después se aplica la elegida en el celular y en la computadora, en tema claro y oscuro. No cambia qué hace la app ni sus cuentas: cambia cómo se ve y cómo se ordena en una pantalla grande.

**Aprobada por Leo en Gate 1 el 2026-12-14.** Las decisiones D1–D7 quedan cerradas y no se vuelven a discutir en la implementación.

**Tipo:** `feature` · **Flujo:** `design-first`. Hay una elección de Leo en el medio (fase A → fase B).

## Estado previo

Describe `main` en el commit `4ce53ad`. Quien implemente corre primero `git log 4ce53ad..main --stat`.

- `ARCHITECTURE.md` describe lo construido. Lo que importa para esta spec:
  - Tailwind CSS 4 con los colores como variables en `src/index.css` (`:root` y `@theme inline`), solo tema claro (`color-scheme: light`) y letra del sistema (`system-ui`).
  - shadcn/UI copiado en `src/components/ui/` (button, input, label, drawer sobre `vaul`).
  - `src/screens/GroupLayout.tsx` dibuja una columna `max-w-md` centrada y la barra inferior de cuatro pestañas. Los formularios se abren como panel desde abajo (`components/FormDrawer.tsx`). El panel del ítem (`forms/ItemPanel.tsx`) es un segundo panel encima del ticket.
  - Las pantallas están pensadas para 375 px de ancho (spec 002, D13). En una computadora, la app se ve como un celular en el medio de la pantalla.
- `evals/run.sh`: chequeos C1–C18 y C20, todos en verde. Los flujos F01–F24 y G01 corren en Chromium a 375 × 812 (algunos a 360 × 740).
- Numeración: esta spec toma el 003. Firebase pasa a ser la spec 004, y Actividad, CSV, instalación y publicación la 005. Las specs de `specs/done/` no se reescriben aunque nombren la numeración vieja.

## Qué se construye

### Fase A — tres propuestas (termina en una elección de Leo)

1. **El tema como un solo lugar.** Todos los colores, la letra, los radios y las sombras salen de variables en `src/index.css`. Ninguna pantalla ni componente escribe un color literal (C24).
2. **Tema oscuro.** Cada variable tiene su valor claro y su valor oscuro. La app sigue la preferencia del sistema (`prefers-color-scheme`) y no tiene interruptor propio (D3).
3. **Versión de computadora** (D2): desde 1024 px de ancho, menú al costado y lado a lado. Se construye una sola vez y sirve para las tres propuestas.
4. **Tres direcciones de estilo** (A, B y C), cada una como un juego completo de variables (claro y oscuro) con su propia letra. Mientras dura la fase A, la app elige la dirección con `?estilo=a|b|c` en la dirección, leída una vez al cargar y guardada solo en memoria. Sin parámetro, usa la A.
5. **Página de comparación** en `docs/design/AAAA-MM-DD-propuestas/index.html`, con la fecha del día en que se genera:
   - Capturas de las mismas tres pantallas con los mismos datos: la lista de Compras, un ticket abierto con 4 ítems y Balances con deudas y «Sin asignar».
   - Cada pantalla en 375 × 812 y 1280 × 800, en claro y en oscuro: 12 capturas por dirección, 36 en total, generadas por un script (`npm run propuestas`).
   - Por dirección, un párrafo con la idea detrás, la letra elegida y la paleta.
   - Se abre directo desde el disco, sin servidor.

Al terminar la fase A, el agente se detiene (ver «Condiciones de parada»).

### Fase B — la dirección elegida

6. Queda en el código solo la dirección que eligió Leo. Las otras dos y el parámetro `?estilo=` se borran. La página de comparación queda como evidencia fechada y no se toca.
7. Se pulen las tres pantallas comparadas y el resto (Inicio, «¿Quién sos?», Menús, Ajustes y Papelera, y todos los formularios y paneles) con la dirección elegida, en celular y computadora, claro y oscuro.
8. **Ícono simple** con el nombre «thefarm» en la letra elegida: `public/icon.svg` y el favicon en `index.html`. Es una letra o una forma simple, no un logo (D5).
9. **Limpieza del repo:** Vitest deja de leer la carpeta `.worktrees/`. En el Gate 2 de la spec 002, las pruebas de `main` fallaron por leer la copia de trabajo de la rama.

## Decisiones cerradas

- **D1 · Tres propuestas antes de tocar la app.** DECIDIDO por Leo (2026-12-14): se le muestran tres direcciones de estilo aplicadas a las mismas pantallas reales, en celular y computadora, y elige una antes de que se aplique. Porque el estilo actual lo eligió el agente sin que nadie lo decidiera.
- **D2 · Computadora: menú al costado y lado a lado.** DECIDIDO por Leo (2026-12-14). Desde 1024 px de ancho:
  - **Barra lateral fija a la izquierda** con el nombre del grupo, las cuatro secciones (Menús, Compras, Balances, Ajustes) y la vuelta a Inicio. Desaparece la barra inferior.
  - **Compras y Menús en dos columnas**: la lista a la izquierda y, a la derecha, el ticket o el menú abierto, con sus botones. Sin nada abierto, la columna derecha dice qué hacer («Elegí un ticket o cargá uno nuevo»). «Cargar» abre el formulario nuevo en esa columna.
  - **Los paneles secundarios se abren como ventana centrada** en vez de subir desde abajo: el ítem del ticket, un sobrante, un gasto, una transferencia y «¿Quién sos?». Esc la cierra sin perder lo que quedó debajo.
  - **Debajo de 1024 px**, la app se ve como hoy: columna, barra inferior y paneles desde abajo.
- **D3 · Claro y oscuro, según el sistema.** DECIDIDO por Leo (2026-12-14): las tres propuestas vienen con versión oscura y la app sigue la configuración del celular o la computadora. Sin interruptor dentro de la app.
- **D4 · Lo que hace la app no cambia.** Los textos, los pasos de cada flujo, los números y las cuentas son los de la spec 002. Esta spec cambia el aspecto y el orden en pantalla grande.
- **D5 · El nombre queda «thefarm», sin logo.** DECIDIDO por Leo (2026-12-14): el nombre se escribe con la letra del estilo elegido y se suma un ícono simple. La spec 005 (instalación) lo usa.
- **D6 · Nada se pide afuera.** Las letras se empaquetan con la app (paquetes de npm con licencia libre, como `@fontsource`), sin pedirlas a Google Fonts ni a otro servidor. La app tiene que andar sin señal (spec 005).
- **D7 · Accesibilidad mínima.** El texto cumple contraste AA (4,5:1 el normal, 3:1 el grande) en claro y en oscuro. El foco del teclado se ve. Las zonas táctiles miden al menos 44 px en el celular, como pide la spec 002 (D13).

## Decisiones delegadas al agente

- **Las tres direcciones.** Criterio:
  - Cada una parte de una idea ligada al producto (un finde en grupo, la chacra, la despensa, la cuenta clara) y se distingue de las otras a simple vista, por la paleta, la letra y la forma (radios, densidad, bordes o sombras).
  - Ninguna es «shadcn por defecto con otro color».
  - La letra tiene ñ y acentos, números de ancho fijo para los montos (`tabular-nums`) y licencia libre.
  - Se puede usar la skill `frontend-design` si la sesión la tiene.
- **El orden de Balances y Ajustes en la computadora.** Criterio: «Quién paga ahora» y las deudas entran sin desplazar en 1280 × 800, y ninguna línea de texto pasa de unos 80 caracteres de ancho.
- **Anchos de la barra lateral y de las columnas.** Criterio: a 1024 px la lista de Compras muestra el título y el monto de cada ticket sin cortar, y a 1920 px el contenido no se estira de borde a borde (ancho máximo).
- **Cómo se elige la dirección en la fase A y cómo se arman los datos de las capturas.** Criterio: el parámetro no guarda nada en el navegador, y los datos de las capturas son siempre los mismos, cargados por la interfaz o por `src/data/`. Ninguna pantalla toca el almacenamiento (C14).
- **Si el panel desde abajo y la ventana centrada son un mismo componente que cambia según el ancho, o dos.** Criterio: lo más simple que mantenga G01 en verde y el pie fijo de la spec 002 (G5).
- **Pruebas extra:** bienvenidas, con prefijo `V` (unitarias) o `G` (flujos).

## Condiciones de parada

El agente se detiene y pregunta, sin seguir por su cuenta, si:

- **Terminó la fase A.** Informa la ruta de la página de comparación y espera la elección de Leo, que llega por la sesión que lo supervisa. No arranca la fase B sin ella.
- Un flujo F01–F24 o G01 necesita cambiar sus pasos o sus números esperados. Cambiar cómo encuentra un elemento (selector) está permitido si lo que verifica no cambia.
- Una dirección no llega al contraste AA sin perder su color principal. Ajustar el tono dentro del mismo color sí puede hacerlo solo.
- Algo de la spec obliga a tocar `src/types/domain.ts`, `src/lib/ledger.ts` o una prueba de la spec 001.
- Una letra o herramienta necesita red al usar la app, o no se puede instalar en la máquina.

## Criterios de aceptación

| # | Criterio | Eval |
|---|---|---|
| C21 | Siguen en verde los chequeos de las specs 001 y 002 | `evals/run.sh` corre C1–C18 y C20 sin `FAIL`. C13 incluye F01–F24 y G01 en tamaño celular |
| C22 | Pasan los flujos de computadora | Playwright corre K01–K08 (abajo) con su identificador al principio del título, todos en verde |
| C23 | Sin problemas de accesibilidad serios | Con `@axe-core/playwright`: Inicio, Compras, ticket abierto, Menús, Balances y Ajustes, a 375 × 812 y 1280 × 800, en claro y en oscuro (24 combinaciones), sin violaciones `serious` ni `critical`. Incluye `color-contrast` |
| C24 | Los colores salen de un solo lugar | Un `grep` en `src/` fuera de `src/index.css` no encuentra colores literales (`#rgb`, `#rrggbb`, `rgb(`, `hsl(`, `oklch(`) ni clases de Tailwind con color arbitrario (`-[#`, `-[rgb`, `-[oklch`) |
| C25 | Cada color tiene su versión oscura | Un script compara las variables del bloque claro con las del oscuro en `src/index.css`: son las mismas, sin que falte ninguna |
| C26 | La app no pide nada afuera | En un flujo completo, toda petición del navegador va a `localhost:4173`. `dist/` no contiene `fonts.googleapis` ni `fonts.gstatic` |
| C27 | Quedó la evidencia de la elección | Existe `docs/design/*-propuestas/index.html` con 36 capturas `.png`, y `decisions.md` tiene la entrada con la dirección que eligió Leo y la fecha |
| C28 | Solo queda la dirección elegida | Un `grep` en `src/` no encuentra `estilo=` ni los juegos de variables de las direcciones descartadas |
| C29 | Hay ícono | `public/icon.svg` existe e `index.html` lo enlaza como favicon |
| C30 | Las pruebas ignoran las copias de trabajo | La exclusión de Vitest en `vite.config.ts` incluye `.worktrees/**` |
| C31 | `ARCHITECTURE.md` describe lo nuevo | Nombra el tema (variables, claro y oscuro), el corte de 1024 px y la barra lateral |

## Flujos de computadora

Corren en Chromium a 1280 × 800 salvo que digan otro tamaño, sobre un grupo con Ana, Beto y Caro y al menos dos tickets y un menú cargados.

| # | Flujo | Resultado esperado |
|---|---|---|
| K01 | Abrir el grupo a 1280 × 800 y después a 375 × 812 | A 1280: la barra lateral muestra las cuatro secciones y no hay barra inferior. A 375: barra inferior y sin barra lateral |
| K02 | Compras: tocar un ticket de la lista | El ticket se abre a la derecha y la lista sigue visible a la izquierda, con ese ticket marcado |
| K03 | En el ticket abierto, «Sumar ítem», cargar uno y «Listo». Después «Guardar» | El ítem se abre en una ventana centrada. Al volver, la línea aparece en el ticket. Al guardar, el total nuevo se ve en la lista sin recargar |
| K04 | «Sumar ítem», escribir un producto y apretar Esc | La ventana se cierra, el ticket sigue abierto y el ítem no se suma |
| K05 | Menús: tocar un menú y después «Cargar» | El menú se abre a la derecha. «Cargar» reemplaza la columna derecha por un menú nuevo vacío |
| K06 | Balances a 1280 × 800 | «Quién paga ahora» y la primera deuda se ven sin desplazar |
| K07 | Recorrer las cuatro secciones a 1024 × 768, 1280 × 800 y 1920 × 1080 | En ninguna hay desplazamiento de costado (`scrollWidth` ≤ ancho de la ventana) y a 1920 el contenido tiene un ancho máximo |
| K08 | Con el sistema en oscuro (`colorScheme: 'dark'`), abrir Balances a 375 y a 1280 | El fondo es oscuro (luminancia relativa < 0,2) y el texto principal claro. En claro, al revés |

## Rúbricas

**Fase A (P1–P3).** Leo las marca al elegir, mirando la página de comparación. Claude la revisa antes y dice qué encontró. Si alguna da «no», el agente rehace esa dirección antes de que Leo elija.

| # | Pregunta |
|---|---|
| P1 | ¿Las tres propuestas se distinguen a simple vista, sin leer el nombre? |
| P2 | ¿Cada una se ve cuidada en celular y en computadora, en claro y en oscuro? |
| P3 | ¿Ninguna parece una plantilla genérica? |

**Gate 2 (R1–R6).** Leo la marca con la app abierta en el navegador, en tamaño celular y de computadora. Claude la revisa antes con capturas. Pasa con seis «sí».

| # | Pregunta |
|---|---|
| R1 | En la computadora, ¿se carga un ticket de 5 ítems con comodidad, sin sentir que es un celular estirado? |
| R2 | ¿La lista y el detalle lado a lado se entienden sin explicación? |
| R3 | ¿El estilo elegido se ve igual de cuidado en el celular que en la computadora? |
| R4 | En oscuro, ¿se lee todo cómodo, sin montos ni avisos que se pierdan? |
| R5 | ¿Los montos, «Quién paga ahora» y los avisos siguen siendo lo primero que se ve? |
| R6 | En el celular, ¿todo sigue en el mismo lugar y se carga igual que antes? |

## Elección de Leo y ajuste de la fase B (2026-12-15)

Leo eligió **Fogón** (C), trajo el logo «La Granja» y aprobó aplicar la paleta **Sol**, el logo y el nombre «La Granja». Esta sección manda sobre el resto de la spec donde digan cosas distintas.

### Decisiones cerradas

- **D8 · Dirección: Fogón.** DECIDIDO por Leo (2026-12-15). Se mantienen su letra (Archivo) y su forma (bordes de 2 px, sombras duras, botones en píldora). Talonario y Chacra se borran, con sus letras.
- **D9 · Paleta Sol.** DECIDIDO por Leo (2026-12-15). Sale de los colores del logo y reemplaza el índigo y la brasa. Los valores son los de la tabla.
  - Naranja con texto azul en el botón principal. Nunca texto blanco sobre ese naranja (2,2:1).
  - El naranja no se usa como texto ni como ícono sobre fondo claro: para eso está `--primary-text`.
  - En claro, el botón principal y la opción elegida llevan borde azul (`--primary-border`), y el ticket o menú elegido se marca con `--selected`: el naranja solo da 2:1 contra el fondo.
  - El verde queda para la plata a favor (`--positive`) y el logo. No es color de acción.
- **D10 · El nombre que se ve es «La Granja».** DECIDIDO por Leo (2026-12-15). Reemplaza a D5 en el nombre y en «sin logo», y es la única excepción a D4. Cambia el título de la pestaña, Inicio y la barra lateral. No cambian el nombre del repositorio ni el de `package.json`, y tampoco las claves `thefarm/…` de `src/data/`: cambiarlas haría perder los datos ya cargados.
- **D11 · El logo entra en la app.** DECIDIDO por Leo (2026-12-15). Los archivos están en `docs/design/2026-12-15-logo/`.
  - **Sobre fondo claro**, el original (`logo.png`): Inicio en tema claro.
  - **Sobre azul o en oscuro**, la versión de letras blancas (`logo-fondo-oscuro.png`): la barra lateral siempre, e Inicio en tema oscuro.
  - No se deforma ni se le agregan sombras o bordes. Su texto alternativo es «La Granja».
  - En el celular, la cabecera del grupo sigue mostrando solo el nombre del grupo.
- **D12 · El ícono es el sol con la hoja**, sin las letras (`simbolo.png` es la referencia). Reemplaza al ícono con el nombre del punto 8.

### Paleta Sol

| Variable | Claro | Oscuro |
|---|---|---|
| `--background` | `#f1f5fa` | `#0a1726` |
| `--foreground` | `#0f3358` | `#eaf1f9` |
| `--card` | `#ffffff` | `#10263f` |
| `--muted` | `#dfe8f2` | `#18324f` |
| `--muted-foreground` | `#48617c` | `#a9bed5` |
| `--accent` | `#e6eef7` | `#1a3655` |
| `--destructive` | `#b01e2e` | `#ff8b8b` |
| `--destructive-foreground` | `#ffffff` | `#240608` |
| `--positive` | `#046939` | `#6fd685` |
| `--border` | `#113e6b` | `#4f7aa6` |
| `--input` | `#113e6b` | `#7c9fc4` |
| `--warn-border` | `#113e6b` | `#a8963c` |
| `--overlay` | `rgb(10 32 56 / .5)` | `rgb(3 9 16 / .65)` |
| `--shadow-color` | `#113e6b` | `#f3951e` |
| `--grid` | `#f1f5fa` | `#0a1726` |
| `--sidebar` | `#113e6b` | `#071120` |
| `--sidebar-foreground` | `#f1f5fa` | `#eaf1f9` |
| `--sidebar-muted` | `#c3d5e8` | `#a9bed5` |
| `--primary` | `#f59a1d` | `#fbab18` |
| `--primary-foreground` | `#0b2949` | `#0a1726` |
| `--secondary` | `#ffe0b5` | `#45300c` |
| `--secondary-foreground` | `#5c2f00` | `#ffd48a` |
| `--ring` | `#113e6b` | `#fbab18` |
| `--warn` | `#fff6d6` | `#2c2b12` |
| `--warn-foreground` | `#523a00` | `#f7e08a` |
| `--sidebar-active` | `#f59a1d` | `#fbab18` |
| `--sidebar-active-foreground` | `#0b2949` | `#0a1726` |
| `--primary-text` (nueva) | `#a34808` | `#fbab18` |
| `--selected` (nueva) | `#113e6b` | `#fbab18` |
| `--primary-border` (nueva) | `#113e6b` | `#fbab18` |

Las capturas `sol-*.png` de la misma carpeta muestran la prueba aprobada (Balances y ticket abierto, 375 y 1280, claro y oscuro).

### Decisiones delegadas al agente

- **En qué formato va el logo.** Leo tiene solo el PNG de 996 × 654. Criterio: nítido en una pantalla de densidad 2 al tamaño en que se muestra, y liviano (menos de 60 KB por archivo). Si Leo manda un SVG, se reemplaza el archivo sin tocar las pantallas.
- **Cómo se dibuja `public/icon.svg`.** Criterio: vectorial de verdad (sin un PNG adentro), fiel a la forma y los colores del símbolo, y reconocible a 16 px en una pestaña clara y en una oscura.
- **Tamaño del logo en Inicio y en la barra lateral.** Criterio: el nombre del grupo sigue siendo lo más visible de la barra lateral después de las secciones, y a 1024 × 768 entra todo sin desplazar.

### Condición de parada que se agrega

- Un valor de la paleta no llega al contraste de C23 o C34 en una pantalla que la prueba no cubrió. Se puede ajustar el tono dentro del mismo color si no es uno de los colores del logo (`#113e6b`, `#f59a1d`, `#046939`); si es uno de esos, el agente se detiene.

### Criterios nuevos

| # | Criterio | Eval |
|---|---|---|
| C32 | El nombre que se ve es «La Granja» | `<title>` dice «La Granja». Un `grep` de `thefarm` en `src/` e `index.html` solo encuentra `src/data/` |
| C33 | El logo está y es el que corresponde a cada fondo | Pasan K09 y K10 |
| C34 | Lo que se toca se distingue del fondo | Un script calcula, en claro y en oscuro, al menos 3:1 de `--primary-border` y `--selected` contra `--background` y `--card`, y al menos 4,5:1 de `--primary-text` contra los mismos dos fondos |

| # | Flujo | Resultado esperado |
|---|---|---|
| K09 | Abrir Inicio a 375 y a 1280, en claro y en oscuro | Se ve una imagen llamada «La Granja», ya cargada (`naturalWidth` > 0): la original en claro y la de letras blancas en oscuro |
| K10 | Abrir el grupo «Finde en la chacra» a 1024 × 768 y 1280 × 800 | La barra lateral muestra el logo de letras blancas, el nombre del grupo en un solo renglón y las cuatro secciones, sin desplazar |

C22 pasa a cubrir K01–K10. C29 pide el ícono de D12. C13 y C23 se mantienen sobre la app con la paleta Sol.

### Rúbrica que se agrega a Gate 2

| # | Pregunta |
|---|---|
| R7 | ¿El logo se ve nítido y bien ubicado, en claro y en oscuro, y la app se siente de la misma familia? |

Gate 2 pasa con siete «sí».

## Efectos que escapan del sistema

Ninguno sobre datos ni personas: no hay red, cuentas ni envíos. Instalar las letras y `@axe-core/playwright` baja paquetes de npm, que quedan en la máquina. El agente trabaja en una rama sin push.

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| Interruptor de claro/oscuro dentro de la app | Si Leo quiere un tema distinto al del sistema |
| Diseño propio para tablet (de 768 a 1023 px se usa el del celular) | Si Leo la usa en una tablet y le resulta incómodo |
| Cambiar el nombre del repositorio y de las claves guardadas en el equipo | La spec 004, si al pasar los datos a Firebase conviene |
| Atajos de teclado además de Tab, Enter y Esc | Si Leo carga seguido desde la computadora y los pide |
| Firebase y compartir entre equipos | La spec 004 |
| Actividad, CSV, instalación como app y publicación | La spec 005 |

## Evidencia de implementación (2026-12-15)

Salida de `bash evals/run.sh` sobre la rama `spec/003-diseno-visual`:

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
PASS C21 siguen en verde los chequeos de las specs 001 y 002 (C1-C18 y C20 sin FAIL)
PASS C22 pasan los flujos de computadora (10/10)
PASS C23 sin violaciones serias de accesibilidad (4 corridas de 6 pantallas, 24 combinaciones)
PASS C24 los colores salen de un solo lugar (src/index.css)
PASS C25 cada color tiene su versión oscura (1 bloques, 31 variables cada uno)
PASS C26 la app no pide nada afuera (G02 y dist/ sin Google Fonts)
PASS C27 quedó la evidencia de la elección (docs/design/2026-12-14-propuestas/index.html, 36 capturas)
PASS C28 solo queda la dirección elegida
PASS C29 hay ícono (public/icon.svg enlazado en index.html)
PASS C30 Vitest ignora .worktrees/
PASS C31 ARCHITECTURE.md describe lo nuevo
PASS C32 el nombre que se ve es «La Granja»
PASS C33 el logo corresponde a cada fondo (K09 y K10)
PASS C34 lo que se toca se distingue del fondo (18 pares, el más bajo 5.5:1)
33 pasan · 0 fallan
```

- **Capturas miradas** a 375 × 812 y 1280 × 800, en claro y en oscuro: Inicio, «¿Quién sos?», Menús, Compras, Balances, Ajustes, papelera con cosas, y los formularios y paneles (crear grupo, gasto, transferencia, ingreso, compra, ítem, menú, sobrante, renombrar). No quedan en el repositorio. Balances en claro y el ticket en oscuro se compararon con las `sol-*.png`.
- **Cambios frente a las capturas aprobadas**: nombre del grupo en un renglón, borde de 2 px en «Sin asignar» y en los paneles del celular, y fondo suave en el ticket o menú elegido.
- **Axe** también revisa, sin violaciones serias, los formularios, «¿Quién sos?» y la papelera (G06 y G07).
- **Defecto de la fase A corregido**: a 1024 px la columna derecha de Compras y Menús quedaba en 288 px y «Guardar» salía cortado. Lo cubren G08 y G09. A 1024 × 768 se miraron las cuatro secciones, solo en claro.
- **Defecto de los paneles apilados corregido**: en el celular, un Esc apenas abierto el ítem cerraba el ticket entero y se perdía lo cargado. Hizo fallar F21 en una corrida de los evals y se reprodujo 2 de 25 veces; con el arreglo, 0 de 80. Lo cubre G10, que falla sin el arreglo.
- **`--grid`** queda en `src/index.css` porque está en la tabla de la paleta, pero nada lo usa.
- **Sin verificar**: celular real, Safari, Firefox y lector de pantalla. Todo se probó en Chromium. R1–R7 las marca Leo.

## Gate 2 (2026-12-16)

- **R1–R7:** Leo marcó siete «sí» y pidió sumar la rama.
- **Texto cambiado:** con su aprobación, los tres textos que decían «celular» («¿Quién sos?», Ajustes y el aviso de grupo no encontrado) pasan a «equipo», porque la app también se usa en la computadora. Es otra excepción a D4.
- **Defecto de la calculadora corregido:** al sumar la rama falló F18 una vez y la unión se deshizo. Tocar un signo devolvía el cursor un cuadro más tarde, y lo escrito en ese hueco caía en otra posición. Lo cubre G11, que falla sin el arreglo.
