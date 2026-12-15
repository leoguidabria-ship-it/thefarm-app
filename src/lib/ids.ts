// Identificadores y marcas de tiempo. Usa el generador criptográfico del navegador (disponible
// también fuera de contextos seguros, a diferencia de crypto.randomUUID).

/** Token del grupo: 16 bytes al azar en base64url sin relleno (22 caracteres). */
export function generateGroupToken(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Identificador de un documento: 12 bytes al azar en hexadecimal. */
export function newId(): string {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

let lastTimestamp = 0

/** Milisegundos desde 1970, estrictamente crecientes dentro de la sesión: ordena lo cargado en el mismo instante. */
export function nextTimestamp(): number {
  lastTimestamp = Math.max(Date.now(), lastTimestamp + 1)
  return lastTimestamp
}
