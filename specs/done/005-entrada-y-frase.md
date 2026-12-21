---
status: implementada
depends_on: [003, 004]
---

# Spec 005 · La entrada con las Sierras y la frase del logo

Con esta spec, al abrir La Granja en el celular se ve la animación de las Sierras y después una bienvenida con el logo y una flecha para ingresar. El logo suma la frase «new year weekend» en toda la app. Las fotos de la animación se van a cambiar más adelante: queda preparado para hacerlo reemplazando un solo archivo.

**Gate 1:** aprobada por Leo el 2026-12-20.

**Tipo:** `feature` · **Flujo:** `requirements-first`

## Estado previo

Describe `main` en el commit `5ca69d0`. Quien implemente corre primero `git log 5ca69d0..main --stat`.

- Numeración: esta spec toma el 005. Lo que las specs anteriores llaman «la spec 005» (Actividad, CSV, instalación, abrir sin señal) pasa a ser la 006. Las specs viejas no se reescriben.
- La app abre directo en la ruta pedida (`src/App.tsx`). No hay ninguna pantalla previa.
- El logo no tiene la frase. Son `src/assets/logo.webp` y `logo-fondo-oscuro.webp` (996 × 654), usados en `Home.tsx` y en la barra lateral de `GroupLayout.tsx`. K09 y K10 revisan esos nombres de archivo.
- Lo que es de cada equipo se guarda solo en `src/data/device.ts`, con el prefijo `lagranja/` (C14).
- Los colores viven solo en `src/index.css`, con par claro y oscuro (C24, C25).
- La publicación (parte B de la spec 004) está en la rama `spec-004b-publicacion`, sin sumar. Las dos specs se pueden sumar en cualquier orden.

Material que entra al repositorio con esta spec, en `docs/design/2026-12-19-entrada/`:

| Archivo | Qué es |
|---|---|
| `entrada.mp4` | El video para la app: 750 × 1624, 24 cuadros por segundo, 6,7 s, H.264, sin sonido, 1,8 MB. Termina con el logo quieto, sin la flecha |
| `logo-A-claro.svg`, `logo-A-oscuro.svg` | El logo con la frase (996 × 728), para fondo claro y para fondo oscuro |
| `bienvenida.png` | Cómo se tiene que ver la bienvenida, a 375 × 812 |

## Qué se construye

1. **La entrada**, una capa por encima de la app, con dos momentos: la animación (el video) y la bienvenida.
2. **La bienvenida**, hecha en la app y no en el video: fondo azul oscuro, logo con la frase en el centro y un botón redondo con una flecha, abajo.
3. **La regla de cuándo se muestra** (tabla de abajo), con la última fecha guardada en el equipo.
4. **El logo con la frase** en Inicio y en la barra lateral, en claro y en oscuro.
5. **El chequeo del video**, para que cambiar las fotos no rompa nada.

### Cuándo se muestra

«Celular» quiere decir menos de 1024 px de ancho, el corte que ya usa la app.

| Situación | Qué se ve |
|---|---|
| Celular, primera vez que se abre en el día | Animación, bienvenida y, al tocar la flecha, la app |
| Celular, el resto del día | La app directo |
| Se toca la pantalla durante la animación | Pasa a la bienvenida |
| El teléfono tiene activado «reducir movimiento» | Bienvenida directo, sin bajar el video |
| El teléfono tiene activado el ahorro de datos y el navegador lo informa | Bienvenida directo, sin bajar el video |
| El video no está listo a los 3 segundos, falla, o el teléfono no lo deja arrancar | Bienvenida directo |
| Celular acostado | Bienvenida directo, sin bajar el video |
| Computadora | La app directo, sin bajar el video |

- «El día» es el de la fecha del equipo. Cuenta como vista recién al tocar la flecha.
- Se decide una sola vez, al abrir la app. Nunca interrumpe a alguien que ya está adentro.
- Vale para cualquier dirección: quien abre un enlace de grupo ve la entrada y, al tocar la flecha, llega a ese grupo.

### Medidas de la bienvenida

Sobre una pantalla de 375 × 812. Es igual en claro y en oscuro.

| Elemento | Medida |
|---|---|
| Logo | `logo-A-oscuro.svg`, 316,4 × 231,3, centrado en los dos sentidos |
| Botón | Círculo de 52, contorno blanco de 1 px al 45 %, sin relleno ni sombra; centrado, con su borde superior en 696 |
| Flecha | Ícono de 24, línea blanca de 1,5 |
| Fondo | Degradado circular desde el centro, radio de 440. Colores: 0 % `#264466` · 38,4 % `#1f3b5c` · 55,5 % `#142f4c` · 72,5 % `#0c233c` · 89,5 % `#06172c` · 100 % `#030e1f` |
| Aparición | El video se funde en 0,3 s. Después el botón sube 28 px mientras aparece, en 0,5 s |

En otras pantallas, el logo y el fondo siguen la misma cuenta que el video cuando llena la pantalla (`object-fit: cover`, centrado), para que el logo no salte al pasar de uno a otro. Con el celular acostado no hay video: el logo se achica hasta entrar entero junto con el botón.

## Decisiones cerradas

- **D1 · Animación «Sierras de película», sin rojo y sin fondo metalizado.** DECIDIDO por Leo (2026-12-19), entre cinco versiones.
- **D2 · La animación no termina en Inicio.** DECIDIDO por Leo (2026-12-19): termina en la bienvenida, con el logo en el medio.
- **D3 · Se entra con una flecha, sin texto.** DECIDIDO por Leo (2026-12-19), entre flecha, puerta, deslizar y sol. Para lectores de pantalla, el botón se llama «Ingresar».
- **D4 · Las fotos se cambian después.** DECIDIDO por Leo (2026-12-19): esta spec usa las actuales.
- **D5 · Solo en el celular.** Viene del pedido de Leo (2026-12-19).
- **D6 · La entrada aparece una vez por día.** DECIDIDO por Leo (Gate 1, 2026-12-20). Porque la app se abre muchas veces en un fin de semana, y siete segundos más un toque cada vez cansan.
- **D7 · La frase usa la letra A.** DECIDIDO por Leo (Gate 1, 2026-12-20). Porque es la que ya está en todas las pantallas de Figma y en la animación elegida. Cambiarla después obliga a rehacer el video.
- **D8 · La animación no tiene sonido.** DECIDIDO por Leo (Gate 1, 2026-12-20). Porque los celulares no dejan que un video con sonido arranque solo.

## Decisiones delegadas al agente

- **Cómo se carga el video.** Criterio: anda en iPhone con la app publicada en Cloudflare y no se corta a mitad. Safari pide los videos por partes, y no está confirmado que Cloudflare responda así para estos archivos. Camino sugerido: bajarlo entero y reproducirlo desde la memoria.
- **Qué se ve mientras el video baja.** Criterio: el azul oscuro de la bienvenida o el negro del primer cuadro; nunca un destello de Inicio ni de blanco.
- **Cómo queda la app detrás.** Criterio: sigue cargando los datos durante la entrada, pero no se puede tocar, recorrer con el teclado ni leer con un lector de pantalla.
- **Dónde va el video compilado y de dónde salen los `.webp` nuevos.** Criterio: reemplazar un solo archivo cambia la animación, y los nombres de los logos no cambian (K09, K10).
- **Cómo arrancan las pruebas que ya existen.** Criterio: con la entrada ya vista en el día, puesto en un solo lugar y solo en las pruebas. La app no lleva ningún atajo para saltearla.
- **El tamaño del logo en la barra lateral.** Criterio: en Figma mide 160 de ancho. La frase se lee y K10 sigue en verde.
- **Pruebas extra:** bienvenidas, con prefijo `G` o `V`.

## Condiciones de parada

El agente se detiene y pregunta si:

- Un flujo F, K, G o S existente necesita cambiar sus pasos o sus números. Arrancar con la entrada ya vista está permitido.
- El video entregado no pasa C51 o C52. No lo recorta ni lo rehace.
- Hace falta sumar una dependencia a la app. Para las pruebas, alcanza con avisarlo.
- Algo obliga a tocar el contrato, el motor, las reglas o cómo se guardan los datos de los grupos.

## Criterios de aceptación

| # | Criterio | Eval |
|---|---|---|
| C47 | Sigue en verde todo lo anterior | `evals/run.sh` corre todos los chequeos previos sin `FAIL` |
| C48 | La entrada aparece cuando corresponde y deja pasar | Pasan W01–W11 (abajo) |
| C49 | El logo lleva la frase | En Inicio (375 y 1280, claro y oscuro) y en la barra lateral, la imagen cargada tiene la proporción 996 × 728 (±1 %) y su texto alternativo es «La Granja, new year weekend» |
| C50 | El logo no salta del video a la bienvenida | A 360 × 640, 375 × 812 y 412 × 915: las letras blancas (píxeles con los tres canales por encima de 225, para no contar el brillo del sol) del último cuadro del video y las de la bienvenida ocupan el mismo rectángulo, con 3 px de tolerancia por lado |
| C51 | El video es liviano y tiene el formato pactado | Un solo archivo de 2 MB (2.000.000 de bytes) o menos, H.264, sin pista de sonido, 750 × 1624 y entre 5 y 8 segundos |
| C52 | El video no pasa el límite de destellos | Un script mide, en cualquier segundo, 3 destellos o menos. Destello: dos cambios opuestos de luminancia relativa de 0,1 o más, con el lado oscuro por debajo de 0,8, en el 7 % de la pantalla o más (WCAG 2.3.1) |
| C53 | No hay rojo en el video | Ningún cuadro tiene más del 10 % de la pantalla en rojo pleno (tono a 12° o menos del rojo, saturación de 0,7 o más y brillo de 0,4 o más) |
| C54 | Está escrito cómo se cambian las fotos | `docs/entrada.md` dice qué archivo se reemplaza, las condiciones de C50–C53 y cómo correr esos chequeos solos |
| C55 | `ARCHITECTURE.md` describe lo nuevo | Nombra la entrada, la bienvenida, la clave del equipo y el logo con la frase, y dice «spec 006» donde hoy dice «spec 005» |

## Flujos

A 375 × 812 salvo que diga otra cosa, con el video real y sin la entrada vista.

| # | Flujo | Resultado esperado |
|---|---|---|
| W01 | Abrir `/`, en claro y en oscuro, y esperar | Se ve la animación y nunca Inicio. Antes de 12 segundos está la bienvenida, con el logo y la flecha. Al tocarla se ve Inicio |
| W02 | Tocar la pantalla durante la animación | La bienvenida aparece en menos de 1 segundo. Ese mismo toque no entra a la app |
| W03 | Entrar, recargar, y abrir de nuevo en otra pestaña | Las dos veces se ve Inicio directo, sin pedir el video |
| W04 | Entrar y volver a abrir al día siguiente (reloj adelantado). Aparte, pasar la medianoche con la app abierta | Al abrir, aparece de nuevo. Con la app abierta, no aparece |
| W05 | Abrir con «reducir movimiento» y, aparte, con ahorro de datos | Bienvenida directo, sin pedir el video |
| W06 | Abrir con el video bloqueado y, aparte, con un video que no termina de bajar | Bienvenida antes de 4 segundos, sin mensaje de error. La flecha entra a la app |
| W07 | Abrir en un navegador que no deja arrancar el video (como un iPhone con ahorro de batería) | Bienvenida, sin botón de reproducir ni mensaje de error |
| W08 | Abrir la dirección de Compras de un grupo | Animación, bienvenida y, al tocar la flecha, Compras de ese grupo. La dirección no cambia |
| W09 | Abrir a 1280 × 800 y, aparte, a 812 × 375 | En la computadora, la app directo. Acostado, la bienvenida sin animación, con el logo y la flecha enteros en pantalla. Ninguno pide el video |
| W10 | La bienvenida a 360 × 640, 375 × 812 y 412 × 915 | El logo está centrado (±1 px). El logo y la flecha se ven enteros, sin desplazar |
| W11 | Recorrerla con teclado y lector de pantalla | El foco va al botón «Ingresar», que mide 44 px o más, y Enter entra. La animación se puede saltear con el teclado. Tab no llega a la app de atrás. Axe no encuentra problemas serios |

## Rúbrica

**Gate 2 (R9–R12).** Leo la marca con la app abierta en una ventana de tamaño celular. Claude la revisa antes. Pasa con cuatro «sí».

| # | Pregunta |
|---|---|
| R9 | ¿La animación se ve como la elegiste en Figma? |
| R10 | ¿El paso de la animación a la bienvenida se siente continuo, sin saltos? |
| R11 | ¿Se entiende que hay que tocar la flecha? |
| R12 | ¿La frase se lee bien en Inicio y en la barra lateral? |

**En celulares reales (R13–R14).** Se marcan con la app publicada, junto con R5–R8 de la spec 004. No frenan Gate 2.

| # | Pregunta |
|---|---|
| R13 | ¿La animación arranca sola y fluida en un iPhone y en un Android? |
| R14 | Con datos móviles, ¿la espera antes de la animación es aceptable? |

## Cómo se cambian las fotos después

No entra en esta spec; queda preparado.

1. Leo pasa las fotos nuevas, o elige de un banco. ❓ Cuáles: lo cierra Leo.
2. Claude rehace la animación con el mismo recorrido y el mismo final. La escena está guardada fuera del repositorio, con las notas del proyecto.
3. Leo la aprueba en video.
4. Se reemplaza el archivo y se corren C50–C53.

Si aparece gente en las fotos: el repositorio y la app publicada son públicos. Hace falta que estén de acuerdo.

## Efectos que escapan del sistema

- **El repositorio es público:** el video, con las fotos de Pexels, queda a la vista al subir el cambio. Su licencia permite usarlas y modificarlas gratis. No permite usarlas como parte de una marca: el logo no lleva ninguna foto.
- **Si la app ya está publicada, sumar esta spec a `main` y subirla la publica.** Se hace solo con el «sí» de Leo.
- **Consumo:** cada teléfono baja el video como mucho una vez por día (1,8 MB).

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| Cambiar las fotos | Que Leo pase o elija las nuevas |
| Sonido | Que Leo lo pida; tendría que arrancar con un toque |
| Animación en la computadora | Que Leo la pida; hay que rehacerla en horizontal |
| Un botón para volver a ver la animación | Que alguien del grupo lo pida |
| Ver la animación sin señal | La spec 006. Hasta entonces, sin señal y con la app ya cargada se ve la bienvenida directo |
| Actualizar las pantallas de Figma cuando cambie la app | Que Leo lo pida |

## Evidencia de implementación (2026-12-20)

Salida de `bash evals/run.sh` sobre la rama `spec-005-entrada`:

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
PASS C25 cada color tiene su versión oscura (1 bloques, 39 variables cada uno)
PASS C26 la app no pide nada fuera de ella y de Firebase (G02 y dist/ sin Google Fonts ni apis.google.com)
PASS C27 quedó la evidencia de la elección (docs/design/2026-12-14-propuestas/index.html, 36 capturas)
PASS C28 solo queda la dirección elegida
PASS C29 hay ícono (public/icon.svg enlazado en index.html)
PASS C30 Vitest ignora .worktrees/
PASS C31 ARCHITECTURE.md describe lo nuevo
PASS C32 el nombre que se ve es «La Granja»
PASS C33 el logo corresponde a cada fondo (K09 y K10)
PASS C34 lo que se toca se distingue del fondo (18 pares, el más bajo 5.5:1)
PASS C35 siguen en verde los chequeos de las specs 001, 002 y 003 (C1-C18 y C20-C34 sin FAIL, contra el emulador)
PASS C36 pasan los flujos entre dos equipos (9/9 + G13-G16)
PASS C37 las reglas protegen los datos (8/8)
PASS C38 Firebase se usa solo en src/data/
PASS C39 las pruebas usan un proyecto demo- y dist/ no nombra al emulador
PASS C40 no se sube configuración
PASS C41 lo guardado con las claves viejas no se toca (G12)
PASS C42 ARCHITECTURE.md describe lo nuevo
PASS C47 siguen en verde todos los chequeos anteriores (sin FAIL)
PASS C48 la entrada aparece cuando corresponde y deja pasar (W01-W11: 11/11)
PASS C49 el logo lleva la frase (G17: proporción 996 × 728 y texto alternativo)
PASS C50 el logo no salta del video a la bienvenida (G18 a 360 × 640, 375 × 812 y 412 × 915)
PASS C51 el video es liviano y tiene el formato pactado (1809396 bytes, h264, 750×1624, 6.667 s, sin sonido)
PASS C52 el video no pasa el límite de destellos (2.5 destellos en el peor segundo (por cuadro: 2.5 desde 3.58 s; por vaivén: 2 desde 1.42 s))
PASS C53 no hay rojo en el video (rojo pleno: 0.01 % en el peor de 160 cuadros)
PASS C54 está escrito cómo se cambian las fotos (docs/entrada.md)
PASS C55 ARCHITECTURE.md describe lo nuevo
50 pasan · 0 fallan
```

- Corrección antes de Gate 2: al llegar a la bienvenida por cualquier camino el foco queda en «Ingresar» sin Tab, sin anillo hasta usar el teclado (W11 lo mira; falló con el código anterior).
- C48: W01–W11 en `e2e/entrada.spec.ts`. C49: `G17` en `e2e/computadora.spec.ts`. C50: `G18` en `e2e/entrada.spec.ts`. C51–C53: `node evals/entrada-video.mjs`. C54: `docs/entrada.md`. C55: `ARCHITECTURE.md`.
- C52: la medición se hace de dos maneras y vale la peor (por cuadro y por vaivén de cada celda); da 2,5 destellos en el peor segundo, por debajo de 3.
- Capturas a 375 × 812, 360 × 640, 412 × 915 y 812 × 375, del paso del video a la bienvenida, de Inicio y de la barra lateral, en claro y en oscuro: diferencia con `bienvenida.png` de 1,06 de 255 en promedio, con el 0,98 % de los píxeles a más de 24 de diferencia (el texto suavizado).
- Decisiones delegadas: `decisions.md`, entradas del 2026-12-20 con la etiqueta `[entrada]` y `[pruebas]`.
- **R9–R12:** Leo dio el «sí» a sumar la rama el 2026-12-20 (Gate 2). 50 chequeos en verde sobre `main`.
- **R13–R14:** Leo dio los dos «sí» el 2026-12-21, con la app publicada y dos celulares reales (iPhone y Android, también con datos móviles).
