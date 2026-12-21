---
status: implementada
depends_on: [004, 005]
---

# Spec 004 · Parte C · La publicación pasa a Vercel

**Aprobada por Leo en Gate 1 el 2026-12-20.**

**Avance:** implementada el 2026-12-20 en la rama `spec-004c-vercel`, con `evals/run.sh` en 60 pasan · 0 fallan (C56–C62 incluidos; C43, C44 y C58 contra un servidor local que aplica `vercel.json`). Leo la aprobó en Gate 2 el 2026-12-20 (merge ef06d2b, 60 en verde sobre `main`). Publicada el 2026-12-21: contra la dirección real pasaron C43, C44 (los encabezados también llegan a los enlaces de grupo) y C58, y Vercel manda `public, max-age=0, must-revalidate`. C46 pasó con R5–R8 de Leo en dos celulares reales. Lo que decidió el agente está en `decisions.md`, entradas del 2026-12-20 de `[publicación]` y `[pruebas]`.

Con esta parte, La Granja se publica en Vercel en lugar de Cloudflare. La app no cambia: cambian las piezas que la
publican, la guía de `docs/publicacion.md` y los chequeos. Al terminar, Leo conecta Vercel y la app queda en internet en
una dirección propia, `<nombre>.vercel.app`, sin el nombre de otro proyecto.

**Tipo:** `chore` · **Flujo:** `requirements-first` · **Agente:** `ambiguous-spec` (hay puntos que la documentación de
Vercel no aclara y solo se comprueban con la app publicada)

## Por qué

- **D10 · Se publica en Vercel, plan Hobby (gratuito).** DECIDIDO por Leo (2026-12-20). Cloudflare falló tres veces al
  crear el proyecto («Internal server error»), y la dirección iba a llevar el subdominio de la cuenta, que es el de Raíz
  Presente. En Vercel cada proyecto tiene su propia dirección.
- Reemplaza el punto 9 y el 10 de la parte B («Cloudflare Workers» y `public/_headers`). Lo demás de la spec 004 sigue
  igual: C45 (las reglas reales) ya pasó y no depende de dónde se publique.

## Estado previo

Describe `main` en el commit `30d5771`. Quien implemente corre primero `git log 30d5771..main --stat`.

- Lo de Cloudflare: `wrangler.jsonc`, `public/_headers`, la dependencia `wrangler`, el script `deploy`,
  `scripts/check-publishable.mjs` (mira `WORKERS_CI` y `WORKERS_CI_BRANCH`), el plugin `publishableOnly` de
  `vite.config.ts` (mira `WORKERS_CI`), `evals/published-local.mjs` (levanta `wrangler dev`), `evals/published.mjs`
  (C43/C44 contra una dirección), y `docs/publicacion.md`.
- `evals/run.sh` corre C43/C44 contra `wrangler dev`. En la máquina de Leo, Windows bloquea el programa que usa
  `wrangler dev` (Smart App Control): esos dos fallan ahí sin que sea culpa de la app.
- Nada se publicó nunca. En Cloudflare puede haber quedado un proyecto a medio crear (ver «Lo que hace Leo»).

## Qué se construye

1. **`vercel.json`** en la raíz del repositorio, con `$schema: https://openapi.vercel.sh/vercel.json`:
   - todas las rutas de la app llevan a `index.html` (incluido `/g/<token>`);
   - los mismos cinco encabezados de hoy en todas las respuestas: `X-Robots-Tag: noindex`,
     `Referrer-Policy: no-referrer`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Frame-Options: DENY`,
     `X-Content-Type-Options: nosniff`;
   - solo se publica `main`: `git.deploymentEnabled` apagado para toda rama que no sea `main`.
2. **La puerta antes de publicar**, adaptada a Vercel. En Vercel no hay comando de publicación aparte: lo que deja la
   compilación se publica. Entonces la puerta va dentro de la compilación, en un comando nuevo `npm run build:vercel`
   (compila y después corre la puerta). Si la puerta falla, la compilación falla y sigue en pie la versión anterior.
   Rechaza, nombrando qué falta y sin mostrar valores:
   - fuera de Vercel (`VERCEL` distinto de `1`);
   - una versión que no es la de producción (`VERCEL_ENV` distinto de `production`);
   - una rama que no es `main` (`VERCEL_GIT_COMMIT_REF`);
   - una compilación de pruebas, o una a la que le falte alguna de las cuatro variables de Firebase.
3. **Se saca todo lo de Cloudflare:** `wrangler.jsonc`, `public/_headers`, la dependencia `wrangler`, el script
   `deploy`, `published-local.mjs` y las menciones a `WORKERS_CI`.
4. **La versión de Node** queda fijada para Vercel con `engines.node` en `package.json` (Vercel no menciona `.nvmrc`).
5. **`docs/publicacion.md` reescrita para Vercel**, con el mismo esquema de hoy: qué se publica y cuándo, conectar paso a
   paso, comprobar, volver atrás, bajar la app, límites del plan gratuito y de dónde sale cada cosa.
6. **`ARCHITECTURE.md` y `decisions.md`** dicen que se publica en Vercel y por qué. Las entradas viejas no se reescriben.

## Decisiones cerradas

- **D10** (arriba).
- **D11 · Solo se publica `main`, como en la parte B.** Las otras ramas no generan versiones. Así una rama sin revisar
  nunca escribe en los datos reales de Firebase.
- **D12 · La dirección no se escribe en el repositorio**, que es público. Leo apaga en Vercel los comentarios en GitHub y
  los avisos de publicación (`deployment_status`), que pondrían la dirección a la vista en GitHub.
- **D8 sigue:** las cuatro variables las carga Leo en Vercel, solo para Producción. El agente no las pide ni las escribe.

## Decisiones delegadas al agente

- **Cómo comprobar C43/C44 sin cuenta.** `vercel dev` pide iniciar sesión, así que no sirve. El agente elige entre un
  servidor local que aplique `vercel.json` o chequear `vercel.json` como archivo, y deja C43/C44 de verdad para la
  dirección publicada. Lo que elija tiene que correr en la máquina de Leo sin que Windows lo bloquee.
- **Qué responde una ruta de `/assets/` que no existe.** Hoy devuelve la app con 200, y por eso no hay caché largo. El
  agente decide el patrón de la redirección; C58 pide que devuelva 404.
- **El caché.** La documentación de Vercel no dice qué `Cache-Control` manda para archivos estáticos. El agente no agrega
  uno sin una fuente, y deja anotado qué comprobar en la dirección publicada.

## Condiciones de parada

- Si la documentación de Vercel contradice algo de esta spec (por ejemplo, que `git.deploymentEnabled` no acepte apagar
  todo menos `main`), el agente se detiene y lo cuenta, sin inventar otra salida.
- Si algún paso necesita entrar a una cuenta (Vercel, GitHub, Firebase, Cloudflare), no lo hace: lo deja escrito para
  Leo.
- Si algún chequeo anterior se pone en rojo y no es por el cambio de publicación.

## Criterios de aceptación

| # | Qué | Cómo se comprueba |
|---|---|---|
| C56 | No queda nada de Cloudflare | `git grep -nE "wrangler\|WORKERS_CI\|workers\.dev"` fuera de `specs/`, `decisions.md` y `docs/research/` no encuentra nada, y `package.json` no tiene `wrangler` |
| C57 | `vercel.json` dice lo que tiene que decir | Una prueba lee el archivo: todas las rutas de la app van a `/index.html`, los cinco encabezados están en todas las rutas y solo `main` publica |
| C58 | Lo que falta da 404 | Con el método que elija el agente: `/assets/no-existe.js` no devuelve la app |
| C59 | La puerta rechaza lo que no se publica | Pruebas de `check-publishable.mjs`: rechaza sin `VERCEL=1`, con `VERCEL_ENV=preview`, en otra rama, con una compilación de pruebas y sin cada una de las cuatro variables. Acepta el caso correcto |
| C60 | La compilación de Vercel corta sola | `npm run build:vercel` sin las variables de Vercel termina con error y nombra qué falta |
| C61 | Sigue todo en verde | `evals/run.sh` sin ningún `FAIL`, leyendo la línea «N pasan · M fallan» (salir con 0 no alcanza) |
| C62 | La guía es la de Vercel | `docs/publicacion.md` no nombra Cloudflare salvo para limpiarlo, no tiene la dirección y cada paso cita su página de Vercel |
| C43 | La app responde publicada | Contra la dirección real: la raíz y `/g/` + un token cualquiera devuelven 200 y el HTML de la app |
| C44 | Los encabezados están | Contra la dirección real, en la raíz y en `/g/<token>`: `noindex`, `no-referrer` y la prohibición de incrustarla. La documentación no dice si los encabezados se aplican a lo que pasa por la redirección: esto lo comprueba |
| C46 | Anda entre celulares | R5–R8 de la spec 004, y R13–R14 de la 005 |

C43, C44 y C46 se corren después de que Leo conecta Vercel.

## Efectos que escapan del sistema

- **Conectar Vercel publica.** Desde ahí, **cada cambio que se sube a `main` se publica solo**: cada «sí, subila» pasa a
  ser un «sí, publicala».
- **No conectar Vercel antes de sumar esta parte.** El `main` de hoy no tiene `vercel.json`: se publicaría sin
  encabezados y los enlaces de grupo darían error.
- La dirección `.vercel.app` se asigna por orden de llegada. Si `la-granja` ya está tomada, Vercel da otra.
- **Deshacer:** en Hobby se puede volver solo a la versión inmediatamente anterior. También se puede pausar el proyecto
  (la dirección muestra un error 503) o borrarlo. Los datos quedan en Firebase.

## Lo que hace Leo

| Cuándo | Qué |
|---|---|
| Cuando quiera | En Cloudflare: borrar lo que haya quedado de La Granja (`la-granja` o `thefarm-app` en Workers y Pages) y el token «thefarm-app build token». En GitHub, sacarle a Cloudflare el acceso a `thefarm-app`. **Nada de Raíz Presente** |
| Después del Gate 2 | En Vercel: importar `thefarm-app` desde GitHub (dándole acceso solo a ese repositorio), nombre `la-granja`, comando de compilación `npm run build:vercel`, carpeta `dist`, las cuatro variables solo para Producción. Después, apagar los comentarios y `deployment_status` en Settings → Git, y pasarme la dirección |

## Fuera de alcance

| Qué | Qué lo trae |
|---|---|
| Versiones de prueba por rama, protegidas con login de Vercel | Si Leo quiere revisar ramas desde el celular antes de sumarlas |
| Dominio propio | Si Leo compra uno |
| Todo lo de la spec 006 (Actividad, CSV, instalarla como app) | La spec 006 |

## Fuentes

Leídas el 2026-12-20:

- Vite en Vercel y la redirección: <https://vercel.com/docs/frameworks/frontend/vite>, <https://vercel.com/docs/routing/rewrites>
- Encabezados y `vercel.json`: <https://vercel.com/docs/project-configuration/vercel-json>, <https://vercel.com/docs/headers>
- Solo `main`: <https://vercel.com/docs/project-configuration/git-configuration>
- Variables del sistema: <https://vercel.com/docs/environment-variables/system-environment-variables>
- Variables del proyecto: <https://vercel.com/docs/environment-variables>
- Dirección: <https://vercel.com/docs/domains/working-with-domains>, <https://vercel.com/docs/deployments/generated-urls>
- Protección: <https://vercel.com/docs/deployment-protection>
- GitHub: <https://vercel.com/docs/git/vercel-for-github>
- Volver atrás: <https://vercel.com/docs/instant-rollback>
- Node: <https://vercel.com/docs/functions/runtimes/node-js/node-js-versions>
- Límites: <https://vercel.com/docs/limits>, <https://vercel.com/docs/plans/hobby>
- Pausar o borrar: <https://vercel.com/docs/projects/managing-projects>

❓ Sin confirmar en la documentación (lo cierra el agente, o la dirección publicada):
- si los encabezados se aplican a lo que pasa por la redirección;
- qué `Cache-Control` manda Vercel por defecto para archivos estáticos;
- si hay que prender a mano «Enable access to System Environment Variables» (si no está prendido, la puerta rechaza y no
  se publica nada).
