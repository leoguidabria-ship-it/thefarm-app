---
status: en curso
depends_on: [006]
---

# Spec 007 · Balances como tablero, invitar por WhatsApp, y un solo grupo

> **Cambio del 2026-12-23, decisión de Leo:** «Quién paga ahora» salió de Balances. Donde esta spec lo nombra, ya no vale: ver
> `decisions.md`.

**Aprobada por Leo en Gate 1 el 2026-12-22.**

Al abrir La Granja se entra directo al grupo, en **Balances**, que pasa a ser el tablero: quién paga, saldos, últimas
compras y próximo menú de un vistazo, con otra letra y filas más chicas. Quien armó el grupo es su **administrador**: lo
invita por **WhatsApp** con un solo enlace, y el resto entra sin poder crear otro grupo.

**Tipo:** `feature` · **Flujo:** `requirements-first`, en una sola parte con un Gate 2.

Boceto: `docs/design/2026-12-22-tablero/boceto.png`. Manda en el orden, el tamaño y el peso de cada cosa. Los textos y
reglas de esta spec mandan sobre el boceto.

## Estado previo

Describe `main` en el commit `82ae389`. Quien implemente corre primero `git log 82ae389..main --stat`.

- **Letra:** Archivo. `h1` y `h2` llevan `font-stretch: 125%` (`--display-stretch` en `src/index.css`): eso es lo que se ve
  estirado.
- **Tarjetas:** la utilidad `surface` da borde de 2 px y sombra dura. En oscuro la sombra es naranja. Cada saldo de
  `src/screens/Balances.tsx` es una tarjeta aparte de 56 px o más.
- **Orden de las secciones:** Menús, Compras, Balances, Ajustes, Actividad (`TABS` en `src/screens/GroupLayout.tsx`).
  Balances ya es la ruta del índice de `/g/:token`.
- **Inicio** (`src/screens/Home.tsx`): «Crear un grupo», «Recientes en este equipo» y «Abrir con un enlace». Cada grupo
  tiene un enlace para volver a Inicio.
- **Compartir** vive en Ajustes (`ShareGroup` en `src/screens/Settings.tsx`): menú de compartir del sistema o copiar. El
  enlace del grupo ya abre la app y el grupo. La dirección sola abre Inicio, sin grupo: fue lo que pasó en el iPhone de Leo.
- **Nadie es administrador.** `Group` no lo guarda. Las reglas publicadas aceptan un campo de más en el documento del grupo
  (`validGroup` no limita las claves).
- **`renameGroup`** actualiza solo `name`: una versión anterior de la app no pisa otros campos del grupo.
- **Chequeos:** `evals/run.sh`, 80 en verde. El último criterio es C82 y la última rúbrica, R21.

## Qué se construye

### La letra y la forma

1. **Figtree** en toda la app, empaquetada con ella (`@fontsource-variable/figtree`). Se va Archivo y se va el estirado.
2. **Tarjetas livianas:** borde de 1 px y sin sombra dura. El naranja queda para lo que se toca y para «Quién paga ahora».
3. **Listas compactas:** saldos, deudas, participantes de Ajustes y últimas compras son una sola tarjeta con renglones
   separados por una línea. Un renglón simple mide 44 px, y uno de dos líneas, 60 px como máximo.
4. **Títulos de sección** en minúscula normal, sin mayúsculas espaciadas.

### Balances, el tablero

5. **Primera sección** abajo en el celular y en la barra lateral. Orden: Balances, Compras, Menús, Actividad, Ajustes.
6. **Qué muestra, en este orden en el celular:** tu saldo, tu gasto y total del grupo; «Quién paga ahora»; avisos y «Sin
   asignar», si hay; «Quién le paga a quién»; saldos; últimas compras; próximo menú; sobrantes resueltos, si hay.
7. **En la computadora:** «Quién paga ahora» y los tres montos en una fila; abajo, tres columnas: deudas, saldos, y últimas
   compras con próximo menú. A 1280 × 800, con 7 personas y 6 deudas, todo eso entra sin desplazar.
8. **Saldos:** de quien más tiene a favor a quien más debe. Tocar uno abre su desglose, como hoy.
9. **Deudas en el celular:** las 3 primeras y «Ver las N». En la computadora, todas.
10. **Últimas compras:** las 3 más nuevas entre compras y gastos, con quién pagó y la fecha. Tocar una lleva a Compras.
11. **Próximo menú:** el primero de hoy en adelante. Tocarlo lleva a Menús.
12. **«Cargar»** en Balances abre la misma elección que «Cargar» en Compras.

### El administrador y la invitación

13. **Crear el grupo:** el primer nombre que se pide es «Tu nombre». Esa persona queda como administradora y como «quién sos»
    en ese equipo. Al terminar, la app muestra «¡Listo! Ahora invitá al grupo».
14. **«Compartir por WhatsApp»** abre WhatsApp con el mensaje escrito y **un solo enlace**, el del grupo. La persona elige a
    quién mandarlo y lo manda. Al lado, «Copiar el enlace». Mensaje:

    > Te sumo a «<grupo>» en La Granja 🌞
    > Acá cargamos las compras y vemos quién le paga a quién. Tocá el enlace y elegí tu nombre:
    > <enlace>

15. **Dónde está:** en la pantalla del punto 13, en la barra lateral, arriba en el celular y en Ajustes. Solo lo ve el
    administrador.
16. **Vista previa del enlace en WhatsApp:** título «La Granja», una frase y una imagen con el logo. Es igual para todos los
    grupos: no dice el nombre ni nada del grupo.
17. **Lo que es solo del administrador:** compartir, cambiar el nombre del grupo, sumar, renombrar y desactivar gente, y
    pasarle la administración a otra persona. Los demás ven en Ajustes la lista de participantes y quién es el administrador.
18. **«¿Quién sos?»:** en un grupo con administrador no se ofrece sumarse con un nombre nuevo. Dice «¿No estás en la lista?
    Pedile a <administrador> que te sume».
19. **Un grupo que ya existía** no tiene administrador y sigue como hoy. En Ajustes aparece «Este grupo no tiene
    administrador» con el botón «Ser administrador», que pide confirmar.

### Un solo grupo

20. **Con un grupo en el equipo**, `/` abre ese grupo. Si hay varios de antes, el último que se abrió. No hay lista de
    recientes, ni «Crear un grupo», ni enlace para volver a Inicio.
21. **Sin grupo en el equipo**, `/` muestra «Entrá a tu grupo»: que toque el enlace que le mandaron o lo pegue ahí. No ofrece
    crear.
22. **Crear un grupo vive en `/crear`.** Nada en la app lleva ahí.
23. **Abrir el enlace de otro grupo** lo abre, y pasa a ser el grupo de ese equipo. Nada del anterior se borra.
24. **Si el grupo del equipo no existe**, se saca de los recientes y se muestra «Entrá a tu grupo», sin quedar dando vueltas.

## Decisiones cerradas

- **D1 · Figtree.** DECIDIDO por Leo (2026-12-22), entre tres letras. Reemplaza la letra de D8 de la spec 003.
- **D2 · Sin sombra dura en las tarjetas y renglones chicos.** Pedido por Leo (2026-12-22): los participantes se veían muy
  grandes. Reemplaza la forma de D8 de la spec 003 en las tarjetas. Los botones siguen en píldora.
- **D3 · Balances va primero y es el tablero.** DECIDIDO por Leo (2026-12-22). Conserva su nombre.
- **D4 · Sin grupo, solo se puede entrar.** DECIDIDO por Leo (2026-12-22). Crear es por una dirección aparte.
- **D5 · El administrador invita y maneja el grupo; todos cargan, editan y borran compras, gastos y menús.** DECIDIDO por Leo
  (2026-12-22).
- **D6 · No es un candado.** Sin cuentas, la app esconde lo que no corresponde, pero no lo impide: alguien puede elegir otro
  nombre en «¿Quién sos?», conocer `/crear`, o copiar el enlace que recibió. Leo lo sabe (2026-12-22).
- **D7 · Un solo enlace, el del grupo.** Mandar también la dirección de la app llevaría a gente a una pantalla sin grupo.
- **D8 · Las reglas de Firebase no cambian.** El administrador es un campo opcional, `adminId`, en el documento del grupo. Se
  suma esa línea a `Group` en `src/types/domain.ts`; C17 pasa a admitirla y ninguna otra.
- **D9 · La dirección publicada no se escribe en el repositorio.** El enlace sale de `window.location.origin`. La imagen de la
  vista previa necesita la dirección completa: se toma al compilar de la variable que da Vercel. Si no está, la página sale
  sin imagen y la publicación no falla.

## Decisiones delegadas al agente

- **Los tonos de los bordes y del botón de WhatsApp.** El criterio: contraste AA, C24, C25 y C34, en claro y en oscuro.
- **Cómo queda en Actividad el cambio de administrador.** El criterio: que las reglas publicadas lo acepten sin cambiarlas y
  que la línea se entienda.
- **Cómo se ve Balances en un grupo recién creado.** El criterio: que invite a cargar la primera compra, sin tarjetas vacías.
- **Qué pruebas viejas cambian.** Las que recorren Inicio, crear, compartir o el orden de las secciones se adaptan. El
  criterio: cada una sigue comprobando lo mismo, y el PR lista cuáles cambiaron y por qué.

## Condiciones de parada

- Si las reglas publicadas rechazan `adminId` o la línea de Actividad del administrador.
- Si algo pide cambiar otro campo de `src/types/domain.ts` o `firestore.rules`.
- Si abrir `/` directo en el grupo choca con la entrada (spec 005) o con abrir sin señal (spec 006).
- Si una prueba vieja se pone en rojo por algo que esta spec no cambia.

## Criterios de aceptación

| # | Qué | Cómo se comprueba |
|---|---|---|
| C83 | La letra es Figtree y nada se estira | `src/` y `package.json` no nombran Archivo ni `font-stretch`. Playwright: la letra calculada de títulos, texto y botones es Figtree, y no se pide afuera |
| C84 | Las listas son compactas | Playwright a 375 y 1280, con 7 personas: cada renglón de saldos mide entre 44 y 48 px, los de dos líneas hasta 60, y ninguna tarjeta tiene sombra |
| C85 | Balances va primero | Playwright: es la primera sección en las dos barras y la que se abre con el enlace del grupo. A 360 px entran las cinco |
| C86 | El tablero entra entero | Playwright a 1280 × 800, con 7 personas y 6 deudas: «Quién paga ahora», los tres montos, deudas, saldos, últimas compras y próximo menú se ven sin desplazar |
| C87 | El tablero dice la verdad | Playwright: saldos ordenados, y últimas compras y próximo menú coinciden con lo cargado, sin nada de la Papelera. Con 6 deudas, el celular muestra 3 y «Ver las 6» |
| C88 | Quien crea es administrador e invita | Playwright: crear en `/crear` no pregunta «¿Quién sos?», muestra la invitación, y el botón de WhatsApp lleva a `https://wa.me/?text=` con el mensaje del punto 14 y un solo enlace, el del grupo |
| C89 | Solo el administrador maneja el grupo | Playwright con dos equipos: el segundo no ve compartir, ni cambiar el nombre, ni sumar, renombrar o desactivar, ni sumarse solo. Sí carga, edita y borra una compra |
| C90 | Un grupo de antes se puede administrar | Playwright: un grupo sin `adminId` funciona como hoy; «Ser administrador» lo deja con uno; pasar la administración la cambia en los dos equipos |
| C91 | Hay un solo grupo | Playwright: con grupo, `/` lo abre y no hay «Crear un grupo» ni recientes; con dos, abre el último; sin grupo, solo se puede entrar; con uno que no existe, muestra «Entrá a tu grupo» |
| C92 | Las reglas no cambiaron y aceptan `adminId` | `git diff 82ae389 -- firestore.rules` vacío, y prueba con el emulador: crear con `adminId`, cambiarlo y su línea de Actividad se aceptan |
| C93 | El enlace tiene vista previa | Chequeo sobre `dist/`: título, frase e imagen con dirección completa si está la variable; sin ella, compila sin imagen. La imagen pesa menos de 300 KB. El repositorio no nombra la dirección publicada |
| C94 | Accesibilidad | axe sin problemas serios en Balances, Ajustes de administrador y de no administrador, `/crear`, invitación y «Entrá a tu grupo», en claro y oscuro, a 375 y 1280 |
| C95 | Sin señal sigue andando | Playwright: con grupo, abrir `/` sin señal muestra el tablero con sus datos. Pasan C75, C76 y C80 |
| C96 | Sigue todo en verde | `evals/run.sh` sin ningún `FAIL`, leyendo la línea «N pasan · M fallan» |
| C97 | La documentación dice lo nuevo | `ARCHITECTURE.md` nombra el tablero, el administrador, `/crear` y la vista previa; `decisions.md` tiene lo que decidió el agente |

Después de publicar: `node evals/published.mjs <url>`, `node evals/published-app.mjs <url>` (cierra C76 de la spec 006) y C93
contra la dirección.

## Rúbricas

Leo las marca con la app publicada, la computadora y dos celulares. Pasa con cinco «sí». Con R26 se cierra también R21 de la
spec 006.

| # | Pregunta |
|---|---|
| R22 | En la computadora, ¿la letra se lee bien y nada se ve estirado ni demasiado grande? |
| R23 | ¿Balances alcanza para saber cómo viene el finde, sin abrir otra sección? |
| R24 | Desde un iPhone, ¿«Compartir por WhatsApp» abre WhatsApp con el mensaje listo y la vista previa con el logo? |
| R25 | Quien recibe el enlace, ¿entra al grupo, elige su nombre y no puede crear otro? |
| R26 | La app ya instalada, ¿muestra esta versión a la segunda vez que se abre? **«Sí» de Leo, 2026-12-24** |

## Efectos que escapan del sistema

- **Se publica al subirse a `main`**, con el «sí» de Leo.
- **WhatsApp:** la app solo abre WhatsApp con el texto escrito. Ningún mensaje sale sin que la persona lo mande.
- **Quien tenga el enlace del grupo entra**, igual que hoy.
- **Datos:** los grupos que existen no se tocan. `adminId` se escribe cuando alguien toca «Ser administrador».
- **Deshacer:** Vercel puede volver a `82ae389`, que ya trae lo que maneja las versiones. Esa versión ignora `adminId`.

## Lo que hace Leo

| Cuándo | Qué |
|---|---|
| En el Gate 2 | Dar el «sí» para sumar y publicar |
| Apenas se publique, antes de invitar | En su grupo, Ajustes → «Ser administrador» |
| Después | Marcar R22–R26 |

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| Cuentas o contraseñas para que el administrador sea un candado | Si alguien cambia algo que no debía |
| Elegir entre varios grupos | Si Leo necesita dos grupos activos a la vez |
| Que el enlace abra la app instalada en iPhone, en vez de Safari | Si el iPhone lo permite para apps web |
| Sacar a alguien del todo | Hoy se desactiva y no se borra nada |
| Actualizar las pantallas de Figma | Si Leo las quiere al día |
| La animación con las fotos nuevas | Cuando Leo dé el «sí» |

## Avance

2026-12-22 · Construido en la rama `spec-007-tablero`. Falta el Gate 2, publicar y que Leo marque R22–R26; recién ahí se
archiva.

`bash evals/run.sh`: **95 pasan · 0 fallan**.

| Criterio | Resultado | Con qué |
|---|---|---|
| C83 | PASS | T11; sin Archivo ni `font-stretch` en `src/` y `package.json` |
| C84 | PASS | T12 |
| C85 | PASS | T13, N10, G19 |
| C86 | PASS | T14, con «Sin asignar» y sin él |
| C87 | PASS | T15, T22, Q01–Q04, Q07 |
| C88 | PASS | T16, Q05 |
| C89 | PASS | T17 |
| C90 | PASS | T18, Q06 |
| C91 | PASS | T20 |
| C92 | PASS | `git diff 82ae389 -- firestore.rules` vacío; X13 |
| C93 | PASS en `dist/` | `evals/link-preview.mjs` (`og.png` pesa 54 KB). Contra la dirección, después de publicar |
| C94 | PASS | T21, 4 corridas |
| C95 | PASS | T19, P01–P07, P13–P15, W01–W11, G17, G18 |
| C96 | PASS | 95 pasan · 0 fallan |
| C97 | PASS | `ARCHITECTURE.md` y 8 decisiones de la spec en `decisions.md` |

C88, C89, C91 y C92 se probaron rompiendo a propósito lo que miden (un segundo enlace en el mensaje, compartir a la vista
de todos, `/` sin abrir el grupo, reglas que rechazan `adminId`): los cuatro fallaron, y se volvió atrás.

**Corrección antes del Gate 2** (2026-12-22): en el celular, «Sin asignar» arranca plegado. Con 15 productos mide 62 px a
360 y a 375. T22 falla (12 renglones a la vista en vez de 0) si queda siempre desplegado. axe lo revisa plegado (G03, T21)
y desplegado (G06, T21).

### Pruebas anteriores que cambiaron

| Qué | Cambio | Por qué |
|---|---|---|
| Todo lo que crea un grupo (`seed.ts`, F, S, N, P, G) | Pasa por `/crear` (`e2e/crear.ts`) y ya no contesta «¿Quién sos?» | Puntos 13 y 22 |
| F01 | Comprueba que a quien crea no se le pregunta, y la elección de nombre en un segundo equipo | Punto 13 |
| F02, S01, G12, P01 | `/` abre el grupo en vez de listar recientes | Punto 20 |
| F21, G03, G06, K09, G17, P04, P08, P10 | Lo de Inicio se mira en «Entrá a tu grupo», olvidando antes el grupo del equipo | Puntos 20 y 21 |
| G05 | El pie de la barra lateral es el botón de WhatsApp, no «Volver al inicio» | Puntos 15 y 20 |
| G07 | Para llegar a «¿Quién sos?» se olvida quién es el equipo | Punto 13 |
| S08, W01–W11, P14 | El botón que marca «ya se ve la app» es «Abrir el grupo» | Punto 21 |
| S09, G16 | El botón es «Copiar el enlace» | Punto 14 |
| N05 | Le saca el administrador al grupo antes de sumarse con un nombre | Punto 18 |
| N10 | Orden nuevo de las secciones | Punto 5 |
| F06, F07, F08, N04, S03, G06 | En el celular despliegan «Sin asignar» antes de usarlo | Corrección antes del Gate 2 |
| `evals/published-app.mjs`, `e2e/build-version.mjs` | Reconocen y marcan «Entrá a tu grupo» | Punto 21 |
| C17 | Admite la línea de `adminId` | D8 |
| C28 | Busca Archivo, no Figtree | D1 |
| C75, C78 | Cambia solo su texto | Puntos 20 y 21 |

### Lo que no se comprobó

- WhatsApp de verdad y su vista previa (R24): solo se miró la dirección que se abre y las etiquetas.
- iPhone y la app instalada (R26).
- La variable de Vercel en una compilación real: se usó un valor inventado.
- En Ajustes, a 375 px, el renglón de quien administra con un nombre largo puede pasar a tres líneas (65 px).

Capturas, con nombres inventados: `docs/design/2026-12-22-tablero/`.
