// Qué dice un `sw.js` ya armado. Lo usan la puerta (scripts/check-publishable.mjs) y los chequeos de evals/.

/**
 * `{ version, files }` (ruta → SHA-256) si guarda la app, `{ emergency: true }` si es la salida de emergencia, o `null` si
 * no es ninguno de los dos: por ejemplo, el HTML de la app, que es lo que se recibe cuando el archivo no existe.
 */
export function readWorker(text) {
  const head = text.match(/^const VERSION = "([0-9a-f]+)"\r?\nconst ARCHIVOS = (\{.*\})\r?\n/)
  if (head) return { version: head[1], files: JSON.parse(head[2]) }
  if (!text.trimStart().startsWith('<') && text.includes('self.registration.unregister()')) return { emergency: true }
  return null
}
