---
status: implementada
depends_on: [002, 003]
---

# Spec 004 · Datos compartidos con Firebase y publicación

Con esta spec, todos los del grupo ven y cargan lo mismo desde su propio celular, sin crear cuenta: alcanza con el enlace. Lo que uno carga le aparece a los demás al instante, y lo que se carga sin señal se sube solo cuando vuelve. Al final, la app queda publicada en internet.

**Avance:** la parte A pasó Gate 2 el 2026-12-19, con los cuatro «sí» de Leo (R1–R4) sobre su proyecto real. Leo sumó un pedido: el ícono para copiar el enlace (G16). La parte B está preparada y se sumó a `main` el 2026-12-20, con el «sí» de Leo y 54 chequeos en verde. Leo confirmó que puede usar el logo. El 2026-12-20 Leo decidió publicar en Vercel en lugar de Cloudflare: la parte C (`specs/done/004c-publicacion-vercel.md`) reemplaza los puntos 9 y 10 y se sumó a `main` ese día. C45 pasó contra el Firebase real el 2026-12-20. La app quedó publicada el 2026-12-21: contra la dirección real pasaron C43, C44 y C58, y Leo dio los cuatro «sí» de R5–R8 con dos celulares reales, así que pasa C46. La spec está cumplida.

**Tipo:** `feature` · **Flujo:** `requirements-first`, en dos partes. La A es el código y termina en Gate 2. La B es la publicación y arranca con un «sí» aparte de Leo.

## Estado previo

Describe `main` en el commit `1a16ee0`. Quien implemente corre primero `git log 1a16ee0..main --stat`.

- `src/data/GroupStore.ts` es la interfaz entre las pantallas y los datos. La única implementación, `localGroupStore.ts`, guarda en `localStorage` con claves `thefarm/…`.
- Las pantallas leen con `useSnapshot(token)`, que hoy devuelve el grupo en el acto o `null`. No existe el estado «cargando».
- Los formularios hacen `await store.saveX(...)` y después se cierran.
- No hay forma de compartir el enlace del grupo desde la app.
- `GroupLayout.tsx` dice «No encontramos este grupo en este equipo» cuando el grupo no está en el navegador.
- `evals/run.sh`: C1–C18, C20–C34 en verde. C26 y su flujo G02 exigen que toda petición vaya a `localhost:4173`.
- El plan (`docs/research/2026-12-12-plan-de-desarrollo.md`, sección 5) fija la forma de Firestore y unas reglas de seguridad de partida.
- La máquina no tiene Java ni `firebase-tools`. El repositorio es público.

## Qué se construye

### Parte A — los datos en Firebase

1. **`firestoreGroupStore.ts` en `src/data/`**, detrás de la interfaz `GroupStore`:
   - `initializeFirestore` con caché persistente en el equipo y varias pestañas (`persistentLocalCache` + `persistentMultipleTabManager`).
   - Inicio de sesión anónimo automático. Se inicializa Auth sin ventanas emergentes, para no traer código de terceros que no se usa.
   - Un oyente por el documento del grupo y uno por cada subcolección del plan: `participants`, `purchases`, `menus`, `general_expenses`, `leftover_resolutions`. Se sueltan al salir del grupo.
   - Quién sos y los grupos recientes siguen guardados en el navegador.
   - `localGroupStore.ts` se borra.
2. **Guardar no espera a internet.** Un guardado termina cuando quedó en el equipo. La promesa de Firestore se resuelve recién cuando contesta el servidor: si la pantalla la esperara, sin señal el formulario quedaría trabado.
3. **Estados nuevos del grupo:** cargando, listo, no existe y sin conexión (nunca se abrió en este equipo y no hay señal).
4. **Marca «Sin subir»** en cada tarjeta de Compras y Menús con cambios que todavía no llegaron al servidor, y un aviso arriba mientras no hay señal.
5. **Aviso de choque** al guardar un ticket, un menú o un gasto que otra persona cambió mientras se editaba (D3).
6. **«Compartir grupo»** en Ajustes: usa el menú de compartir del celular y, si no existe, copia el enlace.
7. **`firestore.rules`** y sus pruebas.
8. **Entorno de pruebas** con el emulador de Firebase. Nunca toca el proyecto real.

### Parte B — la publicación

9. **Cloudflare Workers con archivos estáticos** (`wrangler.jsonc`), con todas las rutas de la app llevando a `index.html`.
10. **Encabezados** (`public/_headers`): que los buscadores no la listen (`X-Robots-Tag: noindex`), que el enlace del grupo no viaje a otros sitios (`Referrer-Policy: no-referrer`) y que no se pueda incrustar en otra página.
11. **Publicar, probar en celulares reales** y dejar los pasos en `docs/publicacion.md`.

## Decisiones cerradas

- **D1 · Se publica en esta spec, al final.** DECIDIDO por Leo (2026-12-16). Porque sin publicar, nadie más puede abrir la app. La parte B pide su propio «sí».
- **D2 · Se empieza de cero.** DECIDIDO por Leo (2026-12-16): lo cargado hasta ahora fueron pruebas.
  - Los grupos viejos dejan de aparecer, pero la app no borra nada del navegador.
  - Para eso, las claves nuevas (quién sos y recientes) usan el prefijo `lagranja/`. Las `thefarm/…` no se leen ni se tocan.
- **D3 · Si dos editan lo mismo, se avisa y se elige.** DECIDIDO por Leo (2026-12-16).
  - Al guardar, si el documento ya no es igual al que se abrió, aparece «{Título} cambió mientras lo editabas» con dos botones: **«Ver lo nuevo»** (abre la versión actual y descarta lo propio) y **«Guardar lo mío»** (pisa).
  - Vale también si la otra persona lo mandó a la papelera. En ese caso, «Guardar lo mío» lo restaura con lo propio.
  - Límite aceptado: sin señal, o si los dos guardan casi en el mismo instante, no hay forma de avisar y queda lo último que llega al servidor.
  - Cada ticket, menú o gasto es un documento aparte: dos personas cargando cosas distintas nunca chocan.
- **D4 · Java 25 en la máquina.** DECIDIDO por Leo (2026-12-16): se instala `EclipseAdoptium.Temurin.25.JRE` con winget, para correr el emulador.
- **D5 · El enlace es la llave.** Viene del plan: quien tiene el enlace puede ver y editar todo el grupo, sin cuenta ni permisos por persona. Nadie puede listar grupos, y el token tiene 128 bits al azar.
- **D6 · Nada se borra de verdad.** Las reglas prohíben borrar cualquier documento. Borrar y restaurar cambian solo `deletedAt`, sin reescribir el resto.
- **D7 · El contrato no cambia.** `src/types/domain.ts`, `src/lib/ledger.ts` y los números de todos los flujos quedan igual. Lo pendiente de subir viaja al lado del grupo, no adentro de los documentos.
- **D8 · La configuración de Firebase no se sube al repositorio.** Va en `.env.local` y en Cloudflare, como pide el plan. Esos valores no son secretos (terminan en la app publicada), pero el repositorio es público y no hace falta regalarlos. Los completa Leo: el agente no los pide ni los escribe.
- **D9 · Plan gratuito.** El proyecto queda en Spark, sin tarjeta. La base va en São Paulo (`southamerica-east1`), edición Standard. El lugar no se puede cambiar después.

## Decisiones delegadas al agente

- **Cómo crece la interfaz `GroupStore`** (estados, pendientes, choque). Criterio: las pantallas no importan nada de Firebase y `firebase/*` se usa solo en `src/data/`.
- **Cómo se detecta el choque.** Criterio: comparar lo que se abrió con lo último que conoce el equipo, sin agregar campos al contrato.
- **Cómo elige la app entre el emulador y el proyecto real.** Criterio: se decide al compilar. La versión publicable no contiene la dirección del emulador, y una compilación de pruebas no puede apuntar al proyecto real aunque exista `.env.local`.
- **Cómo se ven «Sin subir» y el aviso sin señal.** Criterio: con `--warn` y texto, no solo color; sin mover lo que ya está en la tarjeta; AA en claro y oscuro.
- **Los textos nuevos.** Criterio: con vos, dicen qué pasó y cómo seguir, sin nombrar Firebase ni errores técnicos.
- **Qué validan las reglas además de X01–X08.** Criterio: la forma básica de cada documento, sin leer otros documentos por cada escritura salvo que haga falta (cada lectura gasta cuota).
- **Pruebas extra:** bienvenidas, con prefijo `V` (unitarias) o `G` (flujos).

## Condiciones de parada

El agente se detiene y pregunta, sin seguir por su cuenta, si:

- **Terminó la parte A.** Informa y espera Gate 2. La parte B no arranca sin el «sí» de Leo.
- Un flujo F, K o G existente necesita cambiar sus pasos o sus números, salvo G02 (ver C26). Esperar a que cargue el grupo está permitido.
- Algo obliga a tocar el contrato, el motor o una prueba de la spec 001.
- Java o el emulador no se pueden instalar o correr.
- Hace falta entrar a una cuenta de Leo, pasar al plan pago o escribir en el proyecto real.
- Las reglas del plan y las de esta spec se contradicen en algo que no está resuelto acá.

## Criterios de aceptación

### Parte A

| # | Criterio | Eval |
|---|---|---|
| C35 | Sigue en verde todo lo anterior | `evals/run.sh` corre C1–C18 y C20–C34 sin `FAIL`, ahora contra el emulador |
| C26 | (Cambia) La app no pide nada fuera de ella y de Firebase | G02 acepta el origen de la app y el emulador, y nada más. En `dist/`, además de no haber Google Fonts, no aparece `apis.google.com` |
| C36 | Los datos se comparten | Pasan S01–S09 (abajo) |
| C37 | Las reglas protegen los datos | Pasan X01–X08 con `@firebase/rules-unit-testing` |
| C38 | Firebase vive en un solo lugar | Un `grep` de `firebase` en `src/` solo encuentra `src/data/` |
| C39 | Las pruebas no tocan el proyecto real | Las pruebas usan un proyecto `demo-…`, que no puede alcanzar servicios reales. `dist/` de producción no contiene `127.0.0.1` ni `localhost:8080` |
| C40 | No se sube configuración | `git grep -E "AIza[0-9A-Za-z_-]{30,}"` no encuentra nada, y `.env.local` está ignorado |
| C41 | Nada de lo viejo se toca | Prueba: con claves `thefarm/…` cargadas, abrir la app y crear un grupo las deja idénticas, y no aparecen en Recientes |
| C42 | `ARCHITECTURE.md` describe lo nuevo | Nombra Firestore, el emulador, los estados del grupo, «Sin subir» y el aviso de choque |

### Parte B

| # | Criterio | Eval |
|---|---|---|
| C43 | La app responde publicada | `curl` a la raíz y a `/g/` + un token cualquiera devuelve 200 y el HTML de la app |
| C44 | Los encabezados están | `curl -I` muestra `noindex`, `no-referrer` y la prohibición de incrustarla |
| C45 | Las reglas reales son las del repositorio | Un script contra el proyecto real, sin sesión, recibe rechazo al leer un grupo. Con sesión anónima, recibe rechazo al listar grupos y al borrar |
| C46 | Anda entre celulares | R5–R8 de la rúbrica |

## Flujos entre dos equipos

Dos navegadores separados, Ana y Beto, a 375 × 812, contra el emulador. «Aparece» quiere decir sin recargar y en menos de 5 segundos. Montos en pesos.

| # | Flujo | Resultado esperado |
|---|---|---|
| S01 | Ana crea «Finde compartido» con Ana, Beto y Caro. Beto abre el enlace | Beto ve «¿Quién sos?» con los tres, elige Beto y entra. El grupo queda en sus Recientes |
| S02 | Ana carga el ticket «Coto»: Vacío, comida, 2 kg a `10000` | A Beto le aparece «Coto» con `$ 20.000` |
| S03 | A la vez, Ana carga un gasto de `9000` y Beto uno de `3000`, los dos iguales entre los tres. Antes, el Vacío se resuelve con «Se lo queda quien lo compró» | Los dos ven los dos gastos y los mismos saldos: Ana `+$ 5.000`, Beto `-$ 1.000`, Caro `-$ 4.000` |
| S04 | Ana se queda sin señal y carga «Hielo»: súper, 1 u a `4000` | El formulario se cierra en menos de 1 segundo. La tarjeta dice «Sin subir» y el total se actualiza. Beto no lo ve. Al volver la señal, la marca se va y a Beto le aparece |
| S05 | Ana carga un ticket sin señal, cierra la pestaña, vuelve la señal y abre el grupo de nuevo | El ticket está, se sube solo y a Beto le aparece |
| S06 | Ana abre «Coto». Beto le cambia el precio a `12000` y guarda. Ana cambia el título a «Coto del 30» y guarda | A Ana le aparece el aviso. Con «Ver lo nuevo», ve `$ 24.000` y el título «Coto». Repetido con «Guardar lo mío», los dos ven «Coto del 30» con `$ 20.000` |
| S07 | Beto manda a la papelera un ticket que Ana tiene abierto, y Ana guarda | A Ana le aparece el aviso. Con «Guardar lo mío», el ticket vuelve a la lista de los dos |
| S08 | Abrir un enlace con un token que no existe y, aparte, abrir por primera vez un grupo real sin señal (con la app ya cargada) | El primero dice que el grupo no existe. El segundo dice que falta conexión, y entra solo cuando vuelve |
| S09 | Ajustes → «Compartir grupo», en un navegador sin menú de compartir | Copia el enlace completo del grupo y lo confirma en pantalla |

## Pruebas de las reglas

| # | Intento | Resultado |
|---|---|---|
| X01 | Sin sesión: leer, crear o editar cualquier cosa | Rechazado |
| X02 | Con sesión: listar `groups` | Rechazado |
| X03 | Con sesión: leer un grupo por su token y sus subcolecciones | Permitido |
| X04 | Crear un grupo con un token que no tiene 22 caracteres base64url, o con un `id` distinto del token | Rechazado |
| X05 | Crear y editar documentos válidos en las cinco subcolecciones | Permitido |
| X06 | Borrar un grupo o un documento de cualquier subcolección | Rechazado |
| X07 | Escribir en una subcolección que no está en la lista | Rechazado |
| X08 | Guardar un documento sin sus campos obligatorios, o con un monto que no es un texto de dígitos | Rechazado |

## Rúbricas

**Gate 2, parte A (R1–R4).** Leo la marca con la app abierta en dos ventanas, contra su proyecto real. Claude la revisa antes con el emulador. Pasa con cuatro «sí».

| # | Pregunta |
|---|---|
| R1 | ¿Lo que cargás en una ventana aparece en la otra sin hacer nada? |
| R2 | ¿Se entiende qué está «Sin subir» y que no se perdió? |
| R3 | Cuando los dos editan lo mismo, ¿el aviso deja claro qué pasa con cada botón? |
| R4 | ¿Compartir el grupo es fácil de encontrar? |

**Cierre, parte B (R5–R8).** Leo la marca con dos celulares reales y la app publicada. Pasa con cuatro «sí».

| # | Pregunta |
|---|---|
| R5 | ¿Otra persona abrió el enlace en su celular y entró sin ayuda? |
| R6 | ¿Se carga un ticket cómodo, sin que el teclado tape lo que escribís? |
| R7 | Con la app abierta, en modo avión, ¿cargaste algo y se subió al volver la señal? |
| R8 | ¿Se ve bien en un iPhone (Safari) y en un Android (Chrome)? |

## Efectos que escapan del sistema

- **Parte A:** instalar Java y `firebase-tools` deja programas en la máquina, y el emulador baja sus archivos la primera vez. Los datos de prueba viven solo en el emulador, que se vacía al apagarse. En Gate 2, Leo crea grupos en su proyecto real.
- **Parte B:** la app queda en internet y cualquiera que tenga la dirección puede abrirla y crear grupos. Desde que se conecta Cloudflare, **cada cambio que se sube a `main` se publica solo**: por eso nada se sube sin el «sí» de Leo. Las ramas no se publican.
- **Antes de publicar:** Leo confirma que puede usar el logo.
- **Deshacer:** Cloudflare permite volver a la versión anterior o bajar la app. Los datos quedan en Firebase.

## Lo que hace Leo

Los pasos están en el brain, en `firebase-pasos.md` de la iniciativa. El agente no entra a ninguna cuenta.

| Cuándo | Qué |
|---|---|
| Antes de Gate 2 | Crear el proyecto de Firebase, la base de datos y el acceso anónimo, y completar `.env.local` |
| En Gate 2 | Pegar `firestore.rules` en la consola de Firebase |
| En la parte B | Crear la cuenta de Cloudflare, conectar el repositorio y cargar las mismas variables |

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| Abrir la app desde cero sin señal, e instalarla como app | La spec 005. Hasta entonces, sin señal anda solo si ya estaba abierta |
| Actividad y exportar a CSV | La spec 005 |
| Pasar a Firebase los grupos viejos | Si Leo necesita recuperar uno |
| Cuentas, permisos por persona o grupos de solo lectura | Si un enlace llega a quien no debía, o alguien del grupo lo pide |
| Cambiar el enlace de un grupo | Lo mismo |
| Protección contra programas que abusen de la app (App Check) | Si el consumo diario pasa la mitad de la cuota gratuita sin explicación |
| Dominio propio | Si Leo compra uno |
