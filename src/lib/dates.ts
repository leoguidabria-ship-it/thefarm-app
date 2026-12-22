// Fechas como texto YYYY-MM-DD, sin zona horaria.

/** Hoy en el reloj del equipo, como YYYY-MM-DD. */
export function todayISO(): string {
  const d = new Date()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

/** `30/12`, para los renglones del tablero (spec 007). */
export function shortDate(value: string): string {
  return isValidDate(value) ? `${value.slice(8, 10)}/${value.slice(5, 7)}` : value
}

/** `30/12/2026`: siempre día/mes/año, sin depender del idioma del navegador (G6). */
export function formatDate(value: string): string {
  if (!isValidDate(value)) return value
  return `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`
}
