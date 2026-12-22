// «Abrir con un enlace» (spec 006, punto 9).

/**
 * El token que hay en lo que se pegó: un enlace de grupo —solo o adentro del mensaje con el que se compartió— o el token
 * suelto. `null` si no hay. No mira de qué sitio es el enlace: la dirección de la app puede cambiar.
 */
export function groupTokenFrom(text: string): string | null {
  const clean = text.trim()
  if (/^[\w-]{22}$/.test(clean)) return clean
  return clean.match(/\/g\/([\w-]{22})(?![\w-])/)?.[1] ?? null
}
