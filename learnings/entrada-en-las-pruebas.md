# La entrada tapa la app en las pruebas: lo que no se ve

- Las pruebas que no son de la entrada arrancan con `lagranja/entrada` guardado por el `storageState` de `playwright.config.ts`. Una prueba nueva que abra un contexto ya lo recibe. Las de `entrada.spec.ts` lo pisan con un navegador vacío.
- `inert` no saca lo de atrás del árbol de roles de Playwright: `getByRole('img', …)` encuentra el logo de Inicio y el de la bienvenida. Buscar adentro de `getByTestId('entrada')`.
- `ffmpeg` y `ffprobe` tienen que estar en el PATH para C51–C53 (`evals/entrada-video.mjs`).
- Para comparar píxeles (G18) no hay decodificador de PNG en el repo: se carga la captura en una página y se lee con un canvas.
