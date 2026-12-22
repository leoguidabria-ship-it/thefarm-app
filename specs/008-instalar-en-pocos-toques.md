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
8. **El enlace de un grupo va directo a «¿Quién sos?»** (sumado el 2026-12-22, D5). En el navegador, si se abre la
   dirección de un grupo (`/g/<token>` o una de adentro) y este equipo no eligió a nadie para ese grupo, no hay entrada ni
   se pide el video. No cuenta como vista: la animación aparece la próxima vez que se abra la app, con la regla de siempre.
   Instalada, para quien ya eligió, para `/`, `/crear` y la computadora, no cambia nada.

## Decisiones cerradas

- **D1 · En iPhone quedan tres toques, y no se puede menos.** Apple no permite instalar desde un botón. Una app en la App
  Store lo resolvería, con cuenta paga y revisión: fuera de alcance.
- **D2 · Se ofrece una sola vez.** Un cartel fijo en Balances taparía el tablero que Leo pidió ver primero.
- **D3 · Lo que ya se instaló no se toca.** Esos íconos siguen abriendo en `/`, con el grupo que ya tienen.
- **D4 · El ícono lleva adentro el enlace del grupo.** Quien usa ese celular ya lo tiene.
- **D5 · Quien recibe el enlace no ve la entrada antes de «¿Quién sos?».** DECIDIDO por Leo (2026-12-22): «Cuando el
  administrador comparte el link a un contacto para que se una al grupo, deberia aparecer directamente la pantalla de "quien
  sos"». Es una excepción a D6 de la spec 005 (la entrada aparece una vez por día).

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
| C106 | El enlace de un grupo va directo a «¿Quién sos?» | Playwright con un celular vacío: la entrada no aparece en ningún momento ni se pide el video, no se cuenta como vista, y al recargar con el nombre elegido aparece. Con otro grupo ya elegido, igual. Instalada, aparece. Unitaria de `planDeEntrada` |

Después de publicar: `node evals/published.mjs <url>` y `node evals/published-app.mjs <url>`.

## Rúbricas

Leo las marca con la app publicada.

| # | Pregunta |
|---|---|
| R27 | En un iPhone, borrando el ícono anterior, ¿con los tres pasos el ícono abre directo en el grupo y con tu nombre? |
| R28 | En un Android, ¿se instala con un botón y una confirmación? |
| R29 | Quien recibe el enlace por WhatsApp y nunca entró, ¿ve directo «¿Quién sos?»? |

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

## Avance

2026-12-22 · Construido en la rama `spec-008-instalar`. Falta el Gate 2, publicar, `node evals/published.mjs <url>` y
`node evals/published-app.mjs <url>`, y que Leo marque R27–R29; recién ahí se archiva.

`bash evals/run.sh`: **104 pasan · 0 fallan**.

| Criterio | Resultado | Con qué |
|---|---|---|
| C98 | PASS | P16, P17, P18, I04 |
| C99 | PASS | P18 (llama al instalador simulado), P19 (Chrome instalado en la máquina: sin errores de instalación) |
| C100 | PASS | P20 |
| C101 | PASS | P21 (iPhone y iPad; equipo vacío; historial; sin señal) |
| C102 | PASS | P22 |
| C103 | PASS | P23 |
| C104 | PASS | 104 pasan · 0 fallan, con C74–C80 |
| C105 | PASS | `ARCHITECTURE.md` y 6 decisiones en `decisions.md` |
| C106 | PASS | W12, V05 |

Probados rompiendo a propósito, y vuelto atrás:

| Criterio | Qué se rompió | Qué falló |
|---|---|---|
| C98 | La pantalla se ofrece aunque ya se haya visto | P16: al recargar no llega a Balances |
| C101 | El manifiesto se declara también en iPhone | P21: 1 manifiesto en vez de 0 |
| C102 | `soy` vale también en el navegador | P22: no pregunta «¿Quién sos?» |
| C106 | La entrada no mira si en el grupo hay alguien elegido | V05: da `video` en vez de `ninguna`. W12: apareció la entrada |

### Cómo quedó lo delegado

- **Manifiesto:** la etiqueta no va escrita en el HTML; la agrega un script en todos lados menos en iPhone y iPad. Sacarla
  después de escrita no sirve: Chrome, con la etiqueta ya sacada, seguía informando el manifiesto. `sw.js` no cambió. No se
  dio la condición de parada: Chrome no encuentra errores de instalación (P19).
- **Dibujos:** `Share` y `SquarePlus` de lucide, y un rótulo «Agregar» propio.

### Pruebas anteriores que cambiaron

| Qué | Cambio | Por qué |
|---|---|---|
| P11 | El botón de Ajustes se llama «Instalar», no «Instalar La Granja» | Punto 6: Ajustes muestra lo mismo que la pantalla |
| P12 | En iPhone y iPad espera «Ver los tres pasos» y ningún paso en Ajustes, en vez de cinco pasos; arranca con la pantalla ya vista | Punto 6 y C101: los pasos están en la dirección que guarda el ícono. Sigue comprobando axe, el ancho y que instalada no hay sección |
| C74 (`evals/pwa-dist.mjs`) | Busca el script que declara el manifiesto, y que no haya etiqueta escrita | Punto 4 |

Las demás pruebas que pasan por «¿Quién sos?» no cambiaron: simulan una computadora, donde la pantalla no aparece.
Del punto 8 no cambió ninguna: W01–W11 y G18 abren `/`, o un grupo con el nombre ya elegido (W08).

### Lo que no se comprobó

- Ningún iPhone ni iPad: que el ícono guarde `/g/<token>/instalar?soy=<id>` (R27), también cuando se llega sin recargar la
  página; que en iOS anteriores a 26 abra como app; los nombres y el lugar de los botones de Apple.
- Ningún Android: el aviso real del navegador, cuánto tarda y la confirmación al tocar «Instalar» (R28). Se simuló.
- El Chromium completo de Playwright no arranca en esta máquina (`spawn UNKNOWN`; causa sin averiguar): P19 usa el Chrome
  instalado, con un perfil propio.
- Contra la app publicada, nada.

Capturas, con nombres inventados: `docs/design/2026-12-22-instalar/`.
