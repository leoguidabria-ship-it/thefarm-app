---
status: en curso
depends_on: [006, 007]
---

# Spec 008 · Instalar La Granja en pocos toques

Pedido de Leo (2026-12-22): «hay que hacer más simple la instalación de la app». Hoy la opción está escondida en Ajustes y en
iPhone son seis pasos: copiar el enlace, compartir, agregar, confirmar, abrir, pegar el enlace, y otra vez decir quién sos.
Pasa a ofrecerse sola la primera vez, y en iPhone el ícono abre directo en el grupo, con tu nombre ya puesto.

**Tipo:** `feature` · **Flujo:** `requirements-first`, en una sola parte con un Gate 2.

## Estado previo

Describe `main` en el commit `a856d1d`. Quien implemente corre primero `git log a856d1d..main --stat`.

- **Dónde está:** `InstallApp` en `src/screens/Settings.tsx`, lejos de lo primero que se ve. `src/lib/install.ts` decide qué
  se muestra; `src/data/installPrompt.ts` guarda el instalador de Chrome y tapa su cartel.
- **iPhone:** ningún navegador deja instalar desde un botón; se agrega a mano desde «Compartir». El manifiesto dice
  `start_url: '/'`, así que el ícono abre la dirección sola. La app instalada no comparte la memoria de Safari: no sabe qué
  grupo ni quién sos. Por eso hay que pegar el enlace.
- **Android y computadora:** un botón y la confirmación del navegador. La app instalada comparte la memoria con Chrome: ya
  abre en el grupo.
- **Chequeos:** 95 en verde. El último criterio es C97 y la última rúbrica, R26.

## Qué se construye

1. **La app ofrece instalarla sola, una vez por celular.** La primera vez que alguien ya dijo quién es y entra al grupo desde
   el navegador del celular, ve una pantalla antes de Balances: «Poné La Granja en tu celular», con «Ahora no». No vuelve a
   aparecer; sigue disponible en Ajustes. En la computadora no aparece: queda en Ajustes, como hoy.
2. **En Android:** un botón, «Instalar», que abre la confirmación del navegador. Si el navegador no ofrece instalar, la
   pantalla no aparece.
3. **En iPhone y iPad:** tres pasos cortos, cada uno con el dibujo del botón que hay que tocar: **Compartir**, **Agregar a
   Inicio**, **Agregar**. En un navegador que no es Safari cambia el primero.
4. **El ícono del iPhone abre en el grupo.** Se agrega desde `/g/<token>/instalar?soy=<id>`. En iPhone y iPad la página no
   declara el manifiesto, para que el ícono guarde esa dirección y no `/`. Al abrirla ya instalada, deja a esa persona como
   «quién sos» y pasa a Balances: sin pegar el enlace y sin elegir el nombre.
5. **`soy` vale solo en la app instalada**, y solo si esa persona existe y está activa. En el navegador se ignora: si alguien
   comparte esa dirección, quien la recibe elige su nombre.
6. **Ajustes** muestra lo mismo que la pantalla del punto 1. Se van los pasos de copiar y pegar el enlace.
7. **«Entrá a tu grupo» no cambia:** pegar el enlace sigue andando para quien instaló antes, y si el iPhone abriera el ícono
   en `/`.

## Decisiones cerradas

- **D1 · En iPhone quedan tres toques, y no se puede menos.** Apple no permite instalar desde un botón. Una app en la App
  Store lo resolvería, con cuenta paga y revisión: fuera de alcance.
- **D2 · Se ofrece una sola vez.** Un cartel fijo en Balances taparía el tablero que Leo pidió ver primero.
- **D3 · Lo que ya se instaló no se toca.** Esos íconos siguen abriendo en `/`, con el grupo que ya tienen.
- **D4 · El ícono lleva adentro el enlace del grupo.** Quien usa ese celular ya lo tiene.

## Decisiones delegadas al agente

- **Cómo no declarar el manifiesto en iPhone.** El criterio: Android y la computadora siguen ofreciendo instalar, y
  `sw.js` no cambia de comportamiento.
- **El dibujo de los tres botones de Apple.** El criterio: que se reconozcan, sin copiar íconos con derechos.
- **Qué pruebas viejas cambian.** Cada una sigue comprobando lo mismo, y el PR lista cuáles y por qué.

## Condiciones de parada

- Si sin el manifiesto en el HTML Chrome deja de ofrecer la instalación.
- Si algo pide cambiar `src/types/domain.ts` o `firestore.rules`.
- Si la pantalla nueva choca con la entrada (spec 005) o con abrir sin señal (spec 006).

## Criterios de aceptación

| # | Qué | Cómo se comprueba |
|---|---|---|
| C98 | Se ofrece sola, una vez | Playwright: en un Android simulado con instalador y en un iPhone simulado, después de «¿Quién sos?» aparece la pantalla; «Ahora no» lleva a Balances y no vuelve al recargar. No aparece en la computadora, ni instalada, ni sin instalador |
| C99 | En Android es un botón | Playwright: «Instalar» llama al instalador simulado. Con Chromium real, la página sigue siendo instalable (`Page.getInstallabilityErrors` sin errores) |
| C100 | En iPhone son tres pasos | Playwright: hay exactamente tres, con su dibujo, y ninguno habla de copiar o pegar |
| C101 | El ícono abre en el grupo | Playwright con iPhone simulado: la dirección es `/g/<token>/instalar?soy=<id>` y la página no declara manifiesto. En un equipo sin nada guardado, abierta como instalada, llega a Balances sin preguntar nada |
| C102 | `soy` no hace pasar por otro | Playwright: en el navegador, esa dirección pregunta «¿Quién sos?». Instalada, con una persona inexistente o desactivada, también |
| C103 | Accesibilidad | axe sin problemas serios en la pantalla, en claro y oscuro, a 375 |
| C104 | Sigue todo en verde | `evals/run.sh` sin ningún `FAIL`. Pasan C74–C80 |
| C105 | La documentación dice lo nuevo | `ARCHITECTURE.md` y `decisions.md` |

Después de publicar: `node evals/published.mjs <url>` y `node evals/published-app.mjs <url>`.

## Rúbricas

Leo las marca con la app publicada.

| # | Pregunta |
|---|---|
| R27 | En un iPhone, borrando el ícono anterior, ¿con los tres pasos el ícono abre directo en el grupo y con tu nombre? |
| R28 | En un Android, ¿se instala con un botón y una confirmación? |

🔍 Que el iPhone guarde la dirección de la página cuando no hay manifiesto se deduce de cómo funciona, no de una fuente de
Apple. ❓ Lo cierra R27: no se puede probar sin un iPhone. Si no fuera así, el ícono abre «Entrá a tu grupo», como hoy.
Desde iOS 26 todo sitio agregado a Inicio abre como app, sin manifiesto
(https://webkit.org/blog/17333/webkit-features-in-safari-26-0/). En los anteriores hace falta la etiqueta
`apple-mobile-web-app-capable`.

## Efectos que escapan del sistema

- **Se publica al subirse a `main`**, con el «sí» de Leo.
- **Datos:** no cambia nada guardado. **Deshacer:** Vercel puede volver a `a856d1d`; un ícono de iPhone puesto con esta
  versión abriría `/`, porque esa versión no conoce `/instalar`.

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| App Store y Google Play | Si Leo quiere que se baje de una tienda |
| Actualizar Figma | Si Leo lo quiere al día |
