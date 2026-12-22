# Publicar La Granja

La app se publica en Vercel, en el plan Hobby (gratuito). Vercel mira el repositorio de GitHub y hace todo solo.

**Estado:** publicada desde el 2026-12-21. C43, C44 y C58 pasaron contra la dirección real.

❓ marca lo que no se pudo comprobar sin una cuenta. Las pantallas de Vercel están en inglés y cambian seguido: los
nombres de abajo son los de su documentación al 2026-12-20. Cada paso lleva el enlace a la página de donde sale.

## Qué se publica y cuándo

- **Se publica `main`, cada vez que se le sube algo.** No hay un botón de confirmar: subir a `main` es publicar.
- **Importar el proyecto en Vercel también compila**: el botón se llama **Deploy**. Con los pasos de abajo esa primera
  compilación falla a propósito y no publica nada.
- Las otras ramas no se compilan ni se publican: lo dice `vercel.json` (`git.deploymentEnabled`).
- Se publican solo los archivos de la app. Los datos están en Firebase y no los toca ninguna publicación.
- Las reglas de Firebase **no** se publican con esto: se pegan a mano en la consola de Firebase.
- Desde la parte B de la spec 006, la app queda guardada en cada equipo que la abre. Publicar no la borra: la reemplaza
  la próxima vez que se abre (abajo, «Cómo llega una versión nueva a los equipos»).

En Vercel se publica lo que deja la compilación. Por eso la compilación (`npm run build:vercel`) termina con una puerta,
`scripts/check-publishable.mjs`. Si falla, la compilación falla y sigue en pie la versión anterior. Falla:

- fuera de Vercel;
- en una versión que no es la de producción;
- en una rama que no es `main`;
- con la versión de pruebas;
- si falta alguna de las cuatro variables de Firebase;
- si falta el manifiesto, `sw.js` o algo de lo que la app guarda en los equipos.

## Antes de conectar

- El logo se puede usar: Leo lo confirmó el 2026-12-20.
- Corré `npm.cmd run check:rules` (abajo, «Las reglas de Firebase») y fijate que pase.
- Tené a mano tu `.env.local`: de ahí salen los cuatro valores.
- **No conectes Vercel a un `main` sin `vercel.json`**: se publicaría sin encabezados y los enlaces de grupo darían error.

**La dirección no se escribe en el repositorio**, que es público: quien la tenga puede crear grupos. Va a ser
`<nombre>.vercel.app`, y el nombre sale del nombre del proyecto. Si ese nombre ya está tomado, Vercel da otro. La
spec 004c propone `la-granja`; como la spec es pública, esa dirección se puede adivinar. Si preferís que no, usá otro
nombre y no lo escribas acá.

## Conectar Vercel, paso a paso

1. En Vercel, **Create New** → **Project** ([Vercel][v-projects]).
2. Elegí GitHub. Cuando GitHub pregunte a qué repositorios darle acceso: **Only select repositories** y solo
   `thefarm-app` ([Vercel][v-github-access]).
3. Elegí `thefarm-app` y completá los campos de la tabla ([Vercel][v-git]). **No cargues variables todavía.**
4. **Deploy**. Esta primera compilación falla diciendo «Faltan variables de compilación»: está bien, no se publica
   nada ([Vercel][v-git]).
5. **Settings** → **Git**: apagá los comentarios en **Connected Git Repository** y apagá **`deployment_status`
   Events**. Los dos pondrían la dirección a la vista en GitHub ([Vercel][v-github-silence]).
6. **Settings** → **Environment Variables**: cargá las cuatro variables de abajo, cada una **solo para Production**
   ([Vercel][v-env]).
7. En la misma página, fijate que esté tildado **Enable access to System Environment Variables**. Sin eso la puerta no
   sabe que está en Vercel y no publica nada ([Vercel][v-system-env]). ❓ No está escrito si viene tildado.
8. **Settings** → **Deployment Protection**: dejá **Standard Protection**, que no protege la dirección de producción. Con
   **All Deployments**, la app pediría iniciar sesión en Vercel ([Vercel][v-protection]).
9. Volvé a compilar: **Deployments** → los tres puntos de la compilación que falló → **Redeploy** → **Redeploy**
   ([Vercel][v-redeploy]). ❓ Si no ofrece **Redeploy**, usá **Create Deployment** con la rama `main` ([Vercel][v-git-ref]).
   Acá se publica.
10. Pasale la dirección al agente por el chat, nunca por el repositorio ([Vercel][v-urls]).

| Campo | Valor |
|---|---|
| **Project Name** | `la-granja` (o el que elijas: ver «Antes de conectar») |
| **Framework Preset** | Vite |
| **Root Directory** | Vacío (la raíz del repositorio) |
| **Build Command** | `npm run build:vercel` |
| **Output Directory** | `dist` |
| **Install Command** | Como viene |
| **Environment Variables** | Ninguna en este formulario |
| Versión de Node | Nada que cargar: la fija `engines.node` de `package.json` (`24.x`) |

`vercel.json` repite el preset, el comando y la carpeta, y le gana al formulario: si algo de la tabla queda distinto,
vale lo del repositorio ([Vercel][v-build]).

**Variables, en «Environment Variables», solo Production.** Copiá cada valor de `.env.local`, sin comillas ni
espacios:

| Nombre |
|---|
| `VITE_FIREBASE_API_KEY` |
| `VITE_FIREBASE_AUTH_DOMAIN` |
| `VITE_FIREBASE_PROJECT_ID` |
| `VITE_FIREBASE_APP_ID` |

- No las marques para **Preview** ni **Development**: ninguna rama que no sea `main` tiene que poder escribir en los
  datos reales.
- Cambiar una variable no cambia la app publicada: hay que volver a compilar (paso 9).

## Comprobar lo publicado

Desde la carpeta del proyecto, con tu dirección en lugar de `<dirección>`:

```
node evals/published.mjs https://<dirección>
```

| Dice | Qué significa |
|---|---|
| `PASS C43` | La app responde, también con el enlace de un grupo |
| `PASS C44` | Los encabezados están en la raíz y en un grupo, y el navegador no se queda con una versión vieja |
| `PASS C58` | Un archivo de código que no existe da 404 y no la app |
| `PASS C77` | `sw.js`, que maneja las versiones, llega bien y el navegador pregunta siempre por él. Dice qué versión está publicada |
| `PASS C93` | El enlace lleva el título, la frase y la imagen de la vista previa de WhatsApp |

Si `C93` dice que falta la imagen, revisá que siga tildado **Enable access to System Environment Variables** (paso 7):
de ahí sale la dirección con la que se arma ([Vercel][v-system-env]). Después, volvé a compilar (paso 9).

Si `C44` falla, contalo antes de seguir. Hay dos cosas que la documentación de Vercel no dice y se ven recién acá:

- ❓ si los encabezados se aplican también a lo que pasa por la redirección (el enlace de un grupo);
- ❓ qué `cache-control` manda Vercel para la app. Tiene que ser uno que obligue a preguntar antes de reusarla.

Después mirá estas cosas:

- Abrí la dirección en el celular y creá un grupo.
- ❓ En GitHub, abrí el tilde verde que queda al lado del último cambio **sin haber iniciado sesión**. El repositorio es
  público: fijate que ahí no aparezca la dirección. Si aparece, contalo antes de seguir.

Y con la app en un navegador de prueba, que no llega a Firebase ni escribe nada:

```
node evals/published-app.mjs https://<dirección>
```

| Dice | Qué significa |
|---|---|
| `PASS C75` | La app publicada abre sin señal |
| `PENDIENTE C76` | Quedó guardada la versión de hoy en este equipo. Volvé a correrlo después de publicar un cambio |
| `PASS C76` | La versión nueva llegó sin recargar la pantalla, y la segunda apertura la usa |

La versión guardada queda en `node_modules/.tmp/app-publicada`: `npm ci` la borra y hay que empezar de nuevo.

Falta la prueba con dos celulares: las preguntas R5 a R8 de la spec 004, y R13 y R14 de la 005 (la animación).

### Las reglas de Firebase

**Con la spec 006 (Actividad) las reglas cambian, y hay que pegarlas antes de publicar.** Cada cambio guarda su línea
de Actividad en el mismo envío. Con las reglas de antes, Firebase rechaza el envío entero: **nadie puede guardar nada**
hasta que estén puestas. Las reglas nuevas no rompen la versión que está publicada: pegarlas primero es seguro.

En este orden, antes de sumar la rama de la spec 006 a `main`:

1. En la consola de Firebase, abrí el proyecto de La Granja → **Firestore Database** → pestaña **Rules**
   ([Firebase][f-rules-console]). ❓ Los nombres son los de la documentación; el agente no los vio en la consola.
2. Borrá todo lo que hay en el editor y pegá el contenido entero de `firestore.rules` de la rama `spec-006a-actividad`.
3. **Publish**. Tarda hasta un minuto en valer en todos lados ([Firebase][f-rules-console]).
4. Desde la carpeta del proyecto (la que tiene `.env.local`), corré el chequeo de la rama, que todavía no está en
   `main`. `<rama>` es la carpeta donde está la copia de la rama:

   ```
   node <rama>/evals/published-rules.mjs --real
   ```

   Ya sumada la rama, el mismo chequeo es `npm.cmd run check:rules`.

5. Tienen que salir `PASS C45` y `PASS C71`. Recién ahí se suma la rama a `main` y se publica.

Si `C71` dice que «con sesión, leer el registro tiene que estar permitido», las reglas puestas todavía son las de
antes: repetí los pasos 1 a 3.

| Dice | Qué significa |
|---|---|
| `PASS C45` | Rechazan leer sin sesión, listar grupos y borrar |
| `PASS C71` | Están las reglas del registro de Actividad: rechazan leerlo sin sesión, y editar o borrar una línea |
| `FAIL C45` o `FAIL C71` | Las reglas puestas no son las del repositorio. Pegá de nuevo `firestore.rules` en la consola |
| `NO SE PUDO COMPROBAR` | No dice nada de las reglas: falta internet, configuración o cuota. Arreglalo y repetí |

`npm.cmd run check:rules` prueba las reglas puestas en tu proyecto real, con los datos de `.env.local`. Corrélo cada vez
que las cambies. No toca grupos reales ni escribe documentos: editar una línea va con la condición de que exista, así
que aunque las reglas la dejaran pasar no se guarda nada. Crea un usuario anónimo y lo borra; si no pudo borrarlo,
avisa.

Si hubiera que volver a la versión anterior de la app (abajo), las reglas nuevas pueden quedarse: la versión anterior
guarda igual con ellas.

## Cómo llega una versión nueva a los equipos

La app queda guardada en cada equipo para abrir sin señal. Lo maneja `sw.js`.

- La **primera vez** que alguien abre la app después de publicar, ve la versión de antes. La nueva se baja sola.
- La **segunda vez** ve la nueva. Alcanza con cerrar y abrir, o con recargar.
- En el celular, la app que quedó abierta en segundo plano también cuenta: volver a ella después de 10 segundos es abrirla.
- Si hay un formulario abierto o algo a medio escribir, la pantalla no se recarga. La nueva entra en la próxima apertura.
- Sin señal, o si la bajada se corta, sigue la que estaba.

Para apurarla en un equipo: abrir la app con señal, esperar unos segundos, cerrarla y abrirla de nuevo.

## La salida de emergencia

Es una versión especial de `sw.js` que, en cada equipo, borra la app guardada y deja de guardarla. Desde ahí la app se abre
siempre de internet, como antes de la spec 006. **No borra datos**: quedan los grupos, quién sos, la sesión y lo que
todavía no se subió.

**Cuándo.** Si la app guardada quedó mal y publicar el arreglo no alcanza. Un error común de la app no la necesita: se
publica el arreglo y llega solo.

1. **Settings** → **Environment Variables**: agregá `SALIDA_DE_EMERGENCIA` con el valor `1`, **solo para Production**
   ([Vercel][v-env]).
2. **Deployments** → los tres puntos de la última compilación de `main` → **Redeploy** → **Redeploy**. Una variable
   nueva vale recién al volver a compilar ([Vercel][v-redeploy]).

Al final de la compilación dice «SALIDA DE EMERGENCIA». `node evals/published.mjs https://<dirección>` tiene que decir
`PASS C77 … ESTÁ PUBLICADA LA SALIDA DE EMERGENCIA`.

**Qué pasa en cada equipo.** Hay que abrir la app dos veces con señal. En la primera, el navegador baja la salida, que
borra lo guardado, aunque la pantalla guardada no arranque. La segunda ya sale de internet. Un equipo que no la abre queda
como estaba hasta que la abra. No hay forma de avisarle ni de hacerlo desde acá.

**Cuánto dejarla.** Lo que haga falta: la app anda igual, solo que no abre sin señal. Para volver a la normalidad, con el
arreglo ya en `main`:

1. **Settings** → **Environment Variables**: borrá `SALIDA_DE_EMERGENCIA` ([Vercel][v-env-manage]).
2. **Redeploy**, como arriba. Cada equipo vuelve a guardar la app al abrirla ([Vercel][v-redeploy]).

Probado en Chromium, en esta máquina (`e2e/instalar.spec.ts`, P08 y P09): con cambios sin subir, con un formulario abierto y
con la app guardada rota a propósito. ❓ Sin probar en un iPhone.

## Volver a la versión anterior

**No vuelvas a una versión de antes de la parte B de la spec 006: usá la salida de emergencia.** Esas versiones no tienen
`sw.js`, así que los equipos que ya guardaron la app **se quedan en la versión que querés sacar**. Entre versiones que lo
tienen, volver atrás funciona, y a los equipos les llega como cualquier otra.


1. En la página del proyecto, en el recuadro de la versión de producción, **Instant Rollback**
   ([Vercel][v-rollback]).
2. Elegí la versión anterior → **Continue** → **Confirm Rollback** ([Vercel][v-rollback]).

Es instantáneo y los datos no cambian. En el plan gratuito solo se puede volver a la versión inmediatamente anterior.

**Después de volver atrás, lo que se sube a `main` ya no se publica solo.** Cuando el problema esté arreglado en `main`:

1. En el mismo recuadro, **Manage** → elegí la versión nueva → **Confirm**. Desde ahí vuelve a publicarse sola
   ([Vercel][v-rollback-undo]).

A cada equipo le llega como una versión nueva: se ve la segunda vez que se abre. No hay que borrar nada del navegador.

## Bajar la app

Para dejarla fuera de línea un tiempo:

1. **Settings** → **General** → **Pause Project** → escribí el nombre del proyecto → **Pause Project**. La dirección
   muestra un error 503 ([Vercel][v-pause]).
2. Para volver: **Settings** → **General** → **Resume Project**. Tarda unos minutos y no hay que compilar de nuevo
   ([Vercel][v-pause]).

Para sacarla del todo:

1. **Settings** → **General** → **Delete Project** → **Delete**, y confirmá con el nombre. No se puede deshacer
   ([Vercel][v-delete]).

Los datos siguen en Firebase. **Los equipos que guardaron la app la siguen abriendo**, y sigue llegando a Firebase, aunque la
dirección no conteste. Para sacarla de verdad, publicá antes la salida de emergencia y dale unos días.

## Límites del plan gratuito

| Qué | Límite | Fuente |
|---|---|---|
| Transferencia | 100 GB por mes | [Vercel][v-hobby] |
| Pedidos a la app | 1.000.000 por mes | [Vercel][v-hobby] |
| Si se pasa un límite | Esa parte se corta hasta que pasen 30 días | [Vercel][v-hobby] |
| Publicaciones | 100 por día, una compilación a la vez, 45 minutos como máximo cada una | [Vercel][v-limits] |
| Firestore, lecturas | 50.000 por día | [Firebase][f-quotas] |
| Firestore, escrituras | 20.000 por día. Desde la spec 006 cada cambio gasta una más: la línea de Actividad | [Firebase][f-quotas] |
| Firestore, datos guardados | 1 GiB | [Firebase][f-quotas] |
| Equipos nuevos que entran | 100 por hora desde una misma conexión | [Firebase][f-auth] |

Lo que se puede agotar primero son las lecturas de Firestore. Actividad lee solo mientras está abierta, de a 50 líneas.

## Si algún día restringís la clave de Firebase por sitio

**No lo hagas sin cambiar antes `vercel.json`.** Google Cloud permite que una clave ande solo desde ciertos sitios, y
para saber desde dónde la usan mira el encabezado `Referer`. La app manda `Referrer-Policy: no-referrer`, que le saca
ese encabezado a todos los pedidos, también a los que van a Firebase.

- Comprobado: [`no-referrer` omite `Referer` en todos los pedidos][mdn].
- ❓ Muy probable, sin comprobar con una clave real: Google rechazaría a todos con «Requests from referer \<empty\> are
  blocked» y nadie nuevo podría entrar.
- La salida sería `Referrer-Policy: strict-origin`: le diría a otros sitios la dirección de la app, pero no el enlace
  del grupo. Es una decisión aparte.

Lo que protege los datos son las reglas, no la clave: [Firebase no la considera secreta][f-keys].

## Limpiar lo de Cloudflare

Antes de Vercel la app iba a publicarse en Cloudflare, y nunca llegó a publicarse. Lo que pudo quedar se borra cuando
quieras, en cualquier orden. **No toques nada que no sea de La Granja**: la cuenta de Cloudflare tiene otro proyecto.

- En Cloudflare, **Workers & Pages**: borrá `la-granja` o `thefarm-app` si aparecen. ❓ Puede no haber nada: la
  creación falló.
- En Cloudflare, **My Profile** → **API Tokens**: borrá «thefarm-app build token».
- En GitHub, **Settings** → **Applications** → **Installed GitHub Apps** → la de Cloudflare → **Configure**: sacale
  `thefarm-app` de **Repository access**. Si la app solo tenía ese repositorio, podés desinstalarla.

## De dónde sale cada cosa

Leídas el 2026-12-20:

- Crear el proyecto: <https://vercel.com/docs/projects/managing-projects>
- Importar desde GitHub, el formulario y la rama de producción: <https://vercel.com/docs/git>
- Acceso de Vercel a GitHub, comentarios y `deployment_status`: <https://vercel.com/docs/git/vercel-for-github>
- Solo `main` (`git.deploymentEnabled`, patrones de minimatch): <https://vercel.com/docs/project-configuration/git-configuration>
- Preset, comando, carpeta y quién le gana a quién: <https://vercel.com/docs/builds/configure-a-build>
- `vercel.json`: redirecciones (primero los archivos que existen), encabezados y esquema: <https://vercel.com/docs/project-configuration/vercel-json>
- Vite en Vercel y la redirección de las rutas: <https://vercel.com/docs/frameworks/frontend/vite>
- Variables del proyecto: <https://vercel.com/docs/environment-variables>
- `VERCEL`, `VERCEL_ENV`, `VERCEL_GIT_COMMIT_REF`, `VERCEL_PROJECT_PRODUCTION_URL` (leída el 2026-12-22) y la casilla que las prende: <https://vercel.com/docs/environment-variables/system-environment-variables>
- Versión de Node (`engines.node`): <https://vercel.com/docs/functions/runtimes/node-js/node-js-versions>
- Versión de npm (la que trae Node 24: npm 11): <https://vercel.com/docs/package-managers>
- Caché: <https://vercel.com/docs/caching/cache-control-headers>. Da `public, max-age=0, must-revalidate` como valor por
  defecto, pero hablando de funciones; para archivos estáticos no lo dice.
- Protección: <https://vercel.com/docs/deployment-protection>
- Direcciones: <https://vercel.com/docs/deployments/generated-urls>
- Volver a compilar: <https://vercel.com/docs/deployments/managing-deployments>
- Volver atrás: <https://vercel.com/docs/instant-rollback>
- Límites: <https://vercel.com/docs/limits>, <https://vercel.com/docs/plans/hobby>

Leídas el 2026-12-21, para la app instalada:

- Agregarla en iPhone: [guía de Apple para iOS 26 y 27][a-webapp]. **Compartir** → **Agregar a Inicio** → **Abrir como app
  web** → **Agregar**. La app muestra tres pasos (**Compartir**, **Agregar a Inicio**, **Agregar**) y nombra también
  «Agregar a pantalla de inicio». El ícono abre la dirección desde la que se agregó (spec 008).
- Desde iOS 26 todo sitio agregado a Inicio abre como app: [WebKit][webkit-26] (leída el 2026-12-22).
- En iOS 16.4 o más nuevo se puede también desde el menú de compartir de Chrome, Edge y Firefox; antes, solo desde
  Safari: [MDN][mdn-install].
- Qué pide Chrome para ofrecer el instalador: nombre, íconos de 192 y 512, `start_url` y `display`: [MDN][mdn-install].
- Instalarla en Android a mano: [ayuda de Chrome][c-install].
- El navegador busca un `sw.js` nuevo cada vez que se abre la app: [web.dev][w-lifecycle].
- Un `sw.js` que no llega como código se rechaza y sigue el anterior; darse de baja vale desde la próxima apertura:
  [especificación][w3c-sw], «Update» y «Unregister».
- Safari borra lo guardado por un sitio tras siete días de uso sin tocarlo; a la app instalada no: [WebKit][webkit-7].

[v-projects]: https://vercel.com/docs/projects/managing-projects#creating-a-project
[v-github-access]: https://vercel.com/docs/git/vercel-for-github#grant-the-vercel-github-app-access-to-the-repository
[v-git]: https://vercel.com/docs/git#deploying-a-git-repository
[v-git-ref]: https://vercel.com/docs/git#creating-a-deployment-from-a-git-reference
[v-github-silence]: https://vercel.com/docs/git/vercel-for-github#silence-github-comments
[v-env]: https://vercel.com/docs/environment-variables#environments
[v-env-manage]: https://vercel.com/docs/environment-variables/managing-environment-variables
[v-system-env]: https://vercel.com/docs/environment-variables/system-environment-variables#enable-system-environment-variables
[v-protection]: https://vercel.com/docs/deployment-protection#standard-protection
[v-redeploy]: https://vercel.com/docs/deployments/managing-deployments#redeploy-a-project
[v-urls]: https://vercel.com/docs/deployments/generated-urls
[v-build]: https://vercel.com/docs/builds/configure-a-build#build-command
[v-rollback]: https://vercel.com/docs/instant-rollback#how-to-roll-back-deployments
[v-rollback-undo]: https://vercel.com/docs/instant-rollback#undo-a-rollback
[v-pause]: https://vercel.com/docs/projects/managing-projects#pausing-a-project
[v-delete]: https://vercel.com/docs/projects/managing-projects#deleting-a-project
[v-hobby]: https://vercel.com/docs/plans/hobby
[v-limits]: https://vercel.com/docs/limits
[f-quotas]: https://firebase.google.com/docs/firestore/quotas
[f-rules-console]: https://firebase.google.com/docs/rules/manage-deploy#edit_and_update_your_rules
[f-auth]: https://firebase.google.com/docs/auth/limits
[f-keys]: https://firebase.google.com/docs/projects/api-keys
[a-webapp]: https://support.apple.com/es-lamr/guide/iphone/iphea86e5236/ios
[mdn-install]: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
[c-install]: https://support.google.com/chrome/answer/9658361?hl=es-419&co=GENIE.Platform%3DAndroid
[w-lifecycle]: https://web.dev/articles/service-worker-lifecycle
[w3c-sw]: https://w3c.github.io/ServiceWorker/
[webkit-7]: https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/
[mdn]: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy
[webkit-26]: https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
