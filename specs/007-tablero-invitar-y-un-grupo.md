---
status: en curso
depends_on: [006]
---

# Spec 007 · Balances como tablero, invitar por WhatsApp, y un solo grupo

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
| R26 | La app ya instalada, ¿muestra esta versión a la segunda vez que se abre? |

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
