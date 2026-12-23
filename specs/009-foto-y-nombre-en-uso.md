---
status: en curso
depends_on: [007]
---

# Spec 009 · La foto de cada persona y el aviso de «nombre en uso»

Pedido de Leo (2026-12-22): «Cuando el administrador comparte el link a un contacto para que se una al grupo, aparece la
animacion y luego la pantalla quien sos? le podemos agregar un avatar a cada personaje?». Eligió que sea «la imagen que
tiene cada uno en el whatsapp» y que la cargue el administrador.

El mismo día preguntó si al entrar «se valida con el numero de celular para que otro contacto no lo use». Hoy no se valida
nada. Entre un código por SMS y un aviso cuando el nombre ya está en uso, eligió sumar el aviso.

**Tipo:** `feature` · **Flujo:** `requirements-first`, en una sola parte con un Gate 2.

## Estado previo

Describe `main` en el commit `a856d1d`. Quien implemente corre primero `git log a856d1d..main --stat`.

- **«¿Quién sos?»** está dos veces: `WhoAreYou` en `src/screens/GroupLayout.tsx`, al entrar, y el panel «Cambiar quién sos»
  de `src/screens/Settings.tsx`. Las dos son una lista de botones con el nombre solo.
- **Ajustes** tiene una fila por persona (`ParticipantRow`), con «Renombrar» y «Desactivar» para quien administra
  (`canManage`; sin administrador, para todos).
- **Los datos:** `Participant` no guarda imagen. Las reglas publicadas de Firestore piden id, nombre, peso y activo, y no
  rechazan un campo de más. El registro de Actividad acepta solo una lista fija de acciones.
- **Elegir un nombre queda solo en ese equipo** (`setMe` en `src/data/device.ts`). Los demás no se enteran: dos celulares
  pueden ser la misma persona sin que nadie lo note.
- **La spec 008 está lista sin publicar**, en su propia rama. Toca los mismos dos archivos, en otras partes.

## Qué se construye

1. **En «¿Quién sos?», cada nombre lleva su foto** en un círculo a la izquierda, en las dos pantallas.
2. **Quien no tiene foto muestra su inicial** sobre un color. El color sale de la persona: es el mismo en todos los equipos.
3. **La foto se carga en Ajustes**, desde la fila de cada persona: tocar el círculo abre un panel con «Elegir foto» y, si ya
   hay una, «Quitar foto». Lo ve quien hoy puede renombrar.
4. **Antes de guardar se ve cómo queda**, recortada en círculo desde el centro, con «Guardar» y «Cancelar».
5. **La foto se achica en el equipo que la carga**: 192 × 192, menos de 20 KB. No se sube el original, y se pierden los datos
   que trae adentro, como el lugar donde se sacó.
6. **Llega sola a los demás equipos** y se ve sin señal, como el resto del grupo.
7. **Un nombre que ya usa otro equipo dice «en uso»** en las dos listas de «¿Quién sos?».
8. **Si alguien lo toca, la app pregunta antes de entrar:** «Ya lo está usando otro celular. ¿Sos vos?», con «Sí, soy yo» y
   «Elegir otro nombre». Con «Sí, soy yo» entra, y los dos equipos quedan con ese nombre.
9. **Al cambiar de nombre, este equipo suelta el anterior.** Si nadie más lo usa, deja de decir «en uso».
10. **Quien ya había entrado antes de esta versión** queda marcado solo, la próxima vez que abra la app. No se le pregunta nada.

## Decisiones cerradas

- **D1 · La foto es la de WhatsApp de cada uno.** DECIDIDO por Leo (2026-12-22).
- **D2 · La carga el administrador.** DECIDIDO por Leo (2026-12-22).
- **D3 · La app no la trae sola: se elige del equipo.** WhatsApp no le da a una página la foto de un contacto. En Android no
  deja capturarla y en iPhone lo está sumando. Lo más simple es que cada uno se la mande a Leo por chat.
- **D4 · La foto se guarda adentro del grupo**, en un campo opcional de la persona (`avatar`). Sin servicio de archivos, sin
  costo y sin cambiar los permisos de Firebase. La ve quien tenga el enlace, igual que todo lo demás.
- **D5 · No queda anotado en Actividad.** Anotarlo obliga a Leo a cambiar los permisos a mano.
- **D6 · La animación sigue yendo antes de «¿Quién sos?».** DECIDIDO por Leo (2026-12-22).
- **D7 · Solo se dibuja una imagen guardada adentro del grupo** (`data:image/jpeg` o `data:image/webp`). Una dirección de
  internet se ignora y se ve la inicial: quien tiene el enlace puede escribir, y así nadie hace que los equipos llamen afuera.
- **D8 · Es un aviso, no una traba.** DECIDIDO por Leo (2026-12-22). Evita equivocaciones; no impide que alguien se haga pasar
  por otro. La misma persona puede entrar desde el celular y la computadora, o cambiar de teléfono, sin quedarse afuera.
- **D9 · El equipo se marca con un código al azar, guardado en la persona** (campo opcional). No se guarda el número de
  celular, ni el modelo, ni ningún dato de quien entra. No queda en Actividad.
- **D10 · Sale de `main`**, para publicarse sin esperar a la spec 008.

## Decisiones delegadas al agente

- **Los colores de las iniciales.** El criterio: contraste AA en claro y oscuro, con la paleta de la app.
- **Cómo se guarda la marca.** El criterio: dos equipos que eligen a la vez no se pisan, y se escribe una sola vez por equipo y
  nombre, no en cada apertura.
- **Tamaño del círculo y del botón.** El criterio: la foto se reconoce, y con 8 personas la lista entra en 375 × 812 sin
  desplazarse.
- **Cómo se achica.** El criterio: respeta la orientación y anda en Safari, Chrome y la computadora, sin sumar una librería.

## Condiciones de parada

- Si las reglas publicadas de Firestore rechazan la foto, o hay que cambiarlas.
- Si guardar la foto pisa un cambio hecho desde otro equipo, o la versión anterior de la app borra la foto o la marca al renombrar.

## Criterios de aceptación

La numeración sigue después de la spec 008 (C105, R28).

| # | Qué | Cómo se comprueba |
|---|---|---|
| C106 | La foto se ve en «¿Quién sos?» | Playwright: con una persona con foto y otra sin, en la entrada y en «Cambiar quién sos» aparecen la foto y la inicial. El botón se sigue llamando como la persona |
| C107 | Se carga desde Ajustes | Playwright: elegir una imagen, ver cómo queda, guardar; aparece en otro equipo abierto en el mismo grupo. «Cancelar» no guarda. «Quitar foto» vuelve a la inicial |
| C108 | Solo la carga quien puede | Playwright: quien no administra ve las fotos en Ajustes y no puede cambiarlas |
| C109 | Queda liviana y sin datos de más | Playwright con una foto de 4000 × 3000, girada y con ubicación: se guarda de 192 × 192, derecha, en menos de 20 KB y sin esos datos |
| C110 | Un archivo que no sirve no rompe nada | Playwright: con un archivo que no es imagen avisa en castellano y no guarda |
| C111 | No se llama afuera | Unitaria y Playwright: con una dirección de internet en `avatar` se ve la inicial y no hay ningún pedido a esa dirección |
| C112 | Los permisos no cambian | Emulador: `firestore.rules` sin cambios acepta la foto. Renombrar o desactivar no la borra |
| C113 | Accesibilidad y espacio | axe sin problemas serios en las tres pantallas, claro y oscuro, a 375 y 1280. Con 8 personas la lista entra en 375 × 812 |
| C114 | Sigue todo en verde | `evals/run.sh` sin ningún `FAIL` |
| C115 | La documentación dice lo nuevo | `ARCHITECTURE.md` y `decisions.md` |
| C116 | Avisa si el nombre está en uso | Playwright con dos equipos: el primero elige a Ana; el segundo ve «en uso», la toca y se le pregunta. «Elegir otro nombre» no entra; «Sí, soy yo» entra. Un nombre libre entra sin preguntar |
| C117 | La marca dice la verdad | Playwright: al cambiar de nombre se suelta el anterior, salvo que lo use otro equipo. Un equipo que ya había elegido queda marcado al abrir, sin preguntas. Volver a elegir el propio nombre no avisa. Sin señal, elegir un nombre anda igual |
| C118 | La marca no dice nada de la persona | Unitaria y emulador: se guarda solo un código al azar, `firestore.rules` no cambia y Actividad no suma líneas |

Las pruebas usan imágenes dibujadas y los nombres de ejemplo. **Ninguna foto real entra al repositorio, que es público.**

Después de publicar: `node evals/published.mjs <url>` y `node evals/published-app.mjs <url>`.

## Rúbricas

Leo las marca con la app publicada.

| # | Pregunta |
|---|---|
| R29 | Desde tu celular, ¿pudiste cargar la foto de cada persona sin ayuda? |
| R30 | Quien recibe el enlace, ¿se reconoce de un vistazo en «¿Quién sos?»? |
| R31 | Desde otro celular, al tocar un nombre ya usado, ¿se entiende el aviso? |

❓ Que cada persona esté de acuerdo con que su foto esté en el grupo: lo cierra Leo antes de cargarla. Si cada uno le manda la
suya, queda resuelto.

## Efectos que escapan del sistema

- **Se publica al subirse a `main`**, con el «sí» de Leo.
- **Datos:** suma dos campos opcionales a cada persona. **Deshacer:** Vercel puede volver a `a856d1d`; esa versión los ignora.

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| La foto en Balances, Compras y Menús | Si Leo la quiere también ahí después de verla |
| Que cada uno cambie la suya | Si Leo no quiere cargarlas él |
| Validar el celular con un código por SMS | Si el grupo deja de ser gente conocida. Pide el plan pago de Firebase |
| Mover o acercar el recorte | Si alguna foto queda mal centrada (R29) |
| Actualizar Figma | Si Leo lo quiere al día |

## Avance

2026-12-22, rama `spec-009-fotos`. Implementada y sin publicar. La spec sigue `en curso` hasta que Leo marque R29–R31.

`bash evals/run.sh`: **108 pasan · 0 fallan** (16 min 49 s, con el emulador). `git log a856d1d..main` estaba vacío.

| # | Evidencia |
|---|---|
| C106 | `PASS`: J02 |
| C107 | `PASS`: J01, J04 |
| C108 | `PASS`: J03 |
| C109 | `PASS`: J05, L03 |
| C110 | `PASS`: J06 |
| C111 | `PASS`: L01, J07 |
| C112 | `PASS`: X14, J03; `firestore.rules` sin diferencias con `a856d1d` |
| C113 | `PASS`: J11 |
| C114 | `PASS`: ningún `FAIL` |
| C115 | `PASS`: `ARCHITECTURE.md` y 5 decisiones en `decisions.md` |
| C116 | `PASS`: J08 |
| C117 | `PASS`: J09, L04 |
| C118 | `PASS`: L05, X15, J10 |

Rotos a propósito y vueltos atrás; la prueba nombrada falló:

| Criterio | Qué se rompió | Falló |
|---|---|---|
| C107 | El panel guarda al elegir, así que «Cancelar» no deshace | J01 |
| C109 | La imagen entera se aplasta, sin recortar el centro | J05 |
| C111 | Se dibuja cualquier texto de `avatar` | L01, J07 |
| C116 | No se pregunta por un nombre en uso | J08 |
| C117 | El nombre anterior no se suelta | L04, J09 |

Capturas con dibujos de ejemplo: `docs/design/2026-12-22-fotos/`.

Sin comprobar:

- Safari y un iPhone o Android reales: la orientación al achicar se probó solo en Chromium.
- El selector de fotos del celular.
- Las reglas puestas en el proyecto real (no cambian) y los chequeos contra lo publicado.
- La unión con la rama `spec-008-instalar`.
