# La entrada: cómo se cambian las fotos

La entrada es la animación y la bienvenida que se ven al abrir la app en el celular, la primera vez del día. Cómo está
construida: `ARCHITECTURE.md`, sección «La entrada».

## Qué archivo se reemplaza

Uno solo: `src/assets/entrada.mp4`. La app lo importa por esa ruta; no hay otro lugar con el nombre ni la medida.
La bienvenida no cambia: el logo y el botón son de la app, no del video.

Para que el logo no salte, el video tiene que terminar con el logo quieto, sin la flecha, en el mismo lugar que la
bienvenida: ocupa lo mismo que `docs/design/2026-12-19-entrada/bienvenida.png` cuando el video llena la pantalla de 375 × 812.

Los logos (`src/assets/logo.webp` y `logo-fondo-oscuro.webp`) salen de los SVG de `docs/design/2026-12-19-entrada/`. Si cambia
la frase o el logo: se cambian los SVG y se corre `node scripts/logos.mjs` (necesita `ffmpeg` en el PATH). Los nombres de los
`.webp` no cambian.

## Las condiciones del video nuevo

| # | Condición |
|---|---|
| C50 | Las letras blancas del último cuadro y las de la bienvenida ocupan el mismo rectángulo, con 3 px de tolerancia por lado, a 360 × 640, 375 × 812 y 412 × 915 |
| C51 | Un solo archivo de 2.000.000 de bytes o menos, H.264, sin pista de sonido, 750 × 1624 y entre 5 y 8 segundos |
| C52 | 3 destellos o menos en cualquier segundo (WCAG 2.3.1): dos cambios opuestos de luminancia relativa de 0,1 o más, con el lado oscuro por debajo de 0,8, en el 7 % de la pantalla o más |
| C53 | Ningún cuadro con más del 10 % de la pantalla en rojo pleno (tono a 12° o menos del rojo, saturación de 0,7 o más y brillo de 0,4 o más) |

Sin sonido: los celulares no dejan arrancar solo un video con sonido.

## Cómo correr los chequeos solos

Necesitan `ffmpeg` y `ffprobe` en el PATH. Terminan en menos de un segundo.

```
node evals/entrada-video.mjs                       # C51, C52 y C53 sobre src/assets/entrada.mp4
node evals/entrada-video.mjs c52                   # uno solo
node evals/entrada-video.mjs --video ruta/nuevo.mp4   # sobre un archivo que todavía no está en la app
```

Sale con 0 si pasa, con 1 si algo falla (y dice qué) y con 2 si no puede medir. C50 es una prueba de Playwright (`G18`), que
usa `src/assets/entrada.mp4`:

```
npx firebase emulators:exec --project demo-lagranja "npx playwright test --project=entrada -g G18"
```

`evals/run.sh` corre todo junto (C47–C55).

## Si hay gente en las fotos

El repositorio y la app publicada son públicos. Hace falta que las personas estén de acuerdo antes de subir el video, y que no
se lea ninguna patente. El logo no lleva ninguna foto.

Desde el 2026-12-22 el video usa siete fotos propias del grupo y ninguna de banco. Leo confirmó ese día que las personas que
aparecen están de acuerdo. Los originales no están en el repositorio.

El 2026-12-24 se sumaron cuatro fotos propias más, al principio: son once. Se publican solo con la misma confirmación.
