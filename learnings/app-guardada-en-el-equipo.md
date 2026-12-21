# La app guardada en el equipo (`sw.js`): lo que tropieza

- Después de un cambio, `http://localhost:4173` (`npm run review`, `npm run preview`) muestra primero la versión de antes. Se ve
  en la segunda carga. Para empezar de cero: en Chrome, DevTools → Application → Storage → **Clear site data**, que también
  borra los datos locales de ese puerto.
- Playwright con `serviceWorkers: 'block'` hace que `register()` no falle ni registre nada: el código no puede contar con lo
  que devuelve.
- Un `sw.js` que falta no da error en Vercel: llega la app, con 200. Mirar el tipo o el contenido, nunca el código.
- `registration.active !== <el de antes>` sirve para saber que entró otra versión en una pantalla que nadie controla (la
  primera visita); en las demás avisa `controllerchange`.
