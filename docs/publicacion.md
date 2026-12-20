# Publicar La Granja

La app se publica en Cloudflare Workers, en el plan gratuito. Cloudflare mira el repositorio de GitHub y hace todo solo.

**Estado:** preparado, todavía sin publicar.

❓ marca lo que no se pudo comprobar sin una cuenta. Las pantallas de Cloudflare están en inglés y cambian seguido:
los nombres de abajo son los de su documentación al 2026-12-19.

## Qué se publica y cuándo

- **Se publica `main`, cada vez que se le sube algo.** No hay un botón de confirmar: subir a `main` es publicar.
- **Conectar el repositorio por primera vez también publica.** El botón se llama «Save and Deploy».
- Las otras ramas no se publican.
- Se publican solo los archivos de la app. Los datos están en Firebase y no los toca ninguna publicación.
- Las reglas de Firebase **no** se publican con esto: se pegan a mano en la consola de Firebase.

La publicación se corta sola, y sigue en pie la versión anterior, si falta una variable de Firebase, si la versión es
la de pruebas o si la rama no es `main`.

## Antes de conectar

1. El logo se puede usar: Leo lo confirmó el 2026-12-20.
2. Corré `npm run check:rules` (abajo, «Las reglas de Firebase») y fijate que pase.
3. Tené a mano tu `.env.local`: de ahí salen los cuatro valores.

**La dirección no se escribe en el repositorio**, que es público: quien la tenga puede crear grupos. Va a ser
`la-granja.<tu subdominio>.workers.dev`. El subdominio lo elegís vos en Cloudflare y el resto se puede leer acá, así
que no uses tu nombre ni tu usuario de GitHub.

## Conectar Cloudflare, paso a paso

1. Entrá a <https://dash.cloudflare.com> y andá a **Workers & Pages**.
2. Elegí tu subdominio: **Change**, al lado de **Your subdomain**. ❓ En una cuenta nueva puede pedírtelo en otro momento.
3. **Create application** → **GitHub**. GitHub pregunta a qué repositorios darle acceso: **Only select repositories** y
   solo `thefarm-app`.
4. Elegí `thefarm-app` y completá los campos de la tabla.
5. **Save and Deploy**. Acá se publica.

| Campo | Valor |
|---|---|
| Nombre del proyecto | `la-granja` (tiene que ser igual al de `wrangler.jsonc`) |
| **Git branch** (rama de producción) | `main` |
| **Build command** | `npm run build` |
| **Deploy command** | `npm run deploy` |
| **Preview command** | No se usa: dejalo como viene |
| **Enable Preview Builds** (compilar otras ramas) | Apagado |
| **Root directory** | Vacío |
| **API token** | El que crea Cloudflare solo |
| Versión de Node | Nada que cargar: la fija `.nvmrc` (`24.22.1`) |

**Variables, en «Build variables and secrets».** Copiá cada valor de `.env.local`, sin comillas ni espacios:

| Nombre |
|---|
| `VITE_FIREBASE_API_KEY` |
| `VITE_FIREBASE_AUTH_DOMAIN` |
| `VITE_FIREBASE_PROJECT_ID` |
| `VITE_FIREBASE_APP_ID` |

- Hay otra sección con un nombre parecido, **Variables and Secrets**. No es esa: la app no las vería.
- ❓ Si el formulario inicial no deja cargar las variables o apagar las otras ramas, seguí igual. La primera
  compilación falla diciendo qué variable falta y no se publica nada. Después:
  1. Cargá las variables en **Settings** → **Build** → **Build variables and secrets**.
  2. Apagá **Enable Preview Builds** en **Settings** → **Build** → **Branch control**.
  3. Volvé a compilar: **Deployments** → **View build history** → los tres puntos → **Retry build**.
- Cambiar una variable no cambia la app publicada: hay que volver a compilar.

## Comprobar lo publicado

Desde la carpeta del proyecto, con tu dirección en lugar de `<dirección>`:

```
node evals/published.mjs https://<dirección>
```

Tiene que decir `PASS C43` (la app responde, también con el enlace de un grupo) y `PASS C44` (los encabezados están).

Después mirá estas tres cosas:

- Abrí la dirección en el celular y creá un grupo.
- En **Settings** → **Domains & Routes**, **Version URLs** tiene que decir apagado.
- ❓ En GitHub, abrí el tilde verde que queda al lado del último cambio **sin haber iniciado sesión**. El repositorio es
  público: fijate que ahí no aparezca la dirección. Si aparece, contalo antes de seguir.

Falta la prueba con dos celulares: las preguntas R5 a R8 de la spec 004, y R13 y R14 de la 005 (la animación).

### Las reglas de Firebase

```
npm run check:rules
```

Prueba las reglas puestas en tu proyecto real, con los datos de `.env.local`. Corrélo cada vez que las cambies.

| Dice | Qué significa |
|---|---|
| `PASS C45` | Rechazan leer sin sesión, listar grupos y borrar |
| `FAIL C45` | Las reglas puestas no son las del repositorio. Pegá de nuevo `firestore.rules` en la consola |
| `NO SE PUDO COMPROBAR` | No dice nada de las reglas: falta internet, configuración o cuota. Arreglalo y repetí |

No toca grupos reales ni escribe documentos. Crea un usuario anónimo y lo borra; si no pudo borrarlo, avisa.

## Volver a la versión anterior

1. En Cloudflare, **Workers & Pages** → `la-granja` → **Deployments**.
2. Tres puntos al lado de la versión que andaba → **Rollback**.

Tarda unos segundos. Los datos no cambian. **El próximo cambio que se suba a `main` vuelve a publicar lo último**: antes
hay que arreglar o deshacer el problema en `main`.

Si alguien tenía la app abierta, puede hacer falta que la recargue. No hay que borrar nada del navegador.

## Bajar la app

Va en este orden, porque una publicación nueva la vuelve a prender:

1. **Settings** → **Builds** → **Disconnect**: deja de publicar sola.
2. **Settings** → **Domains & Routes** → en `workers.dev`, **Disable**: la dirección deja de andar.

Para subirla de nuevo, volvé a conectar el repositorio. Los datos siguen en Firebase y quien tuviera la app abierta
puede seguir usándola hasta cerrarla.

## Límites del plan gratuito

| Qué | Límite | Fuente |
|---|---|---|
| Visitas a la app | Gratis y sin tope (no usa código de servidor) | [Cloudflare][c-assets] |
| Compilaciones | 3.000 minutos por mes, de a una, 20 minutos como máximo cada una | [Cloudflare][c-builds] |
| Archivos | 20.000 por versión, 25 MiB cada uno. La app tiene 11 | [Cloudflare][c-limits] |
| Firestore, lecturas | 50.000 por día | [Firebase][f-quotas] |
| Firestore, escrituras | 20.000 por día | [Firebase][f-quotas] |
| Firestore, datos guardados | 1 GiB | [Firebase][f-quotas] |
| Equipos nuevos que entran | 100 por hora desde una misma conexión | [Firebase][f-auth] |

Lo que se puede agotar primero son las lecturas de Firestore.

## Si algún día restringís la clave de Firebase por sitio

**No lo hagas sin cambiar antes `public/_headers`.** Google Cloud permite que una clave ande solo desde ciertos sitios, y
para saber desde dónde la usan mira el encabezado `Referer`. La app manda `Referrer-Policy: no-referrer`, que le saca
ese encabezado a todos los pedidos, también a los que van a Firebase.

- Comprobado: [`no-referrer` omite `Referer` en todos los pedidos][mdn].
- ❓ Muy probable, sin comprobar con una clave real: Google rechazaría a todos con «Requests from referer \<empty\> are
  blocked» y nadie nuevo podría entrar.
- La salida sería `Referrer-Policy: strict-origin`: le diría a otros sitios la dirección de la app, pero no el enlace
  del grupo. Es una decisión aparte.

Lo que protege los datos son las reglas, no la clave: [Firebase no la considera secreta][f-keys].

## De dónde sale cada cosa

- Conectar, desconectar y ver compilaciones: <https://developers.cloudflare.com/workers/ci-cd/builds/>
- Campos, variables de compilación y `WORKERS_CI`: <https://developers.cloudflare.com/workers/ci-cd/builds/configuration/>
- Otras ramas: <https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/>
- Versión de Node y de npm: <https://developers.cloudflare.com/workers/ci-cd/builds/build-image/>
- Repetir una compilación y el nombre del proyecto: <https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/>
- Permisos en GitHub: <https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/>
- Encabezados y caché: <https://developers.cloudflare.com/workers/static-assets/headers/>
- Rutas de la app: <https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/>
- Subdominio y apagar la dirección: <https://developers.cloudflare.com/workers/configuration/routing/workers-dev/>
- Direcciones de otras versiones: <https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/>
- Volver a una versión anterior: <https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/>

[c-assets]: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
[c-builds]: https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/
[c-limits]: https://developers.cloudflare.com/workers/platform/limits/
[f-quotas]: https://firebase.google.com/docs/firestore/quotas
[f-auth]: https://firebase.google.com/docs/auth/limits
[f-keys]: https://firebase.google.com/docs/projects/api-keys
[mdn]: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy
