// Plata y cantidades en los bordes de la interfaz: leer lo que se escribe y mostrar lo que se guarda.
// Solo BigInt y enteros; nada de punto flotante (spec 002, D6 y D7). ARS sin centavos.
import type { ItemUnit, MilliQty, MoneyString } from '../types/domain'

export const NO_CENTS_MESSAGE = 'Sin centavos: escribí pesos enteros'

export type ParseResult<T> = { ok: true; value: T } | { ok: false; message: string }

// ---------------------------------------------------------------------------------------------
// Leer montos (D6, D7)
// ---------------------------------------------------------------------------------------------

const NUMBER_TOKEN = /^(?:\d{1,3}(?:\.\d{3})+|\d+)$/

function readPesos(token: string): ParseResult<bigint> {
  if (token.includes(',')) return { ok: false, message: NO_CENTS_MESSAGE }
  if (!NUMBER_TOKEN.test(token)) return { ok: false, message: 'No entiendo ese monto. Escribí solo números, por ejemplo 12.500 o 1500+2500' }
  return { ok: true, value: BigInt(token.replace(/\./g, '')) }
}

/**
 * Lee un monto escrito en pesos enteros, con cuentas de `+`, `-` y `×` (también `*` o `x`).
 * Devuelve el resultado en centavos. Una cuenta mal formada, con centavos o negativa es error.
 */
export function evalAmount(text: string): ParseResult<bigint> {
  const clean = text.replace(/\s+/g, '').replace(/[*x]/gi, '×').replace(/\$/g, '')
  if (clean === '') return { ok: false, message: 'Escribí un monto' }
  if (/[/÷]/.test(clean)) return { ok: false, message: 'No se puede dividir. Usá +, - o ×' }
  if (/[^0-9.,+\-×]/.test(clean)) return { ok: false, message: 'No entiendo ese monto. Escribí solo números, por ejemplo 12.500 o 1500+2500' }

  // Suma de términos; cada término es un producto de números.
  const parts = clean.split(/([+-])/)
  let total = 0n
  let sign = 1n
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    if (i % 2 === 1) {
      sign = part === '-' ? -1n : 1n
      continue
    }
    if (part === '') return { ok: false, message: 'La cuenta está incompleta. Revisá los + y los -' }
    let product = 1n
    for (const factor of part.split('×')) {
      const n = readPesos(factor)
      if (!n.ok) return n
      product *= n.value
    }
    total += sign * product
  }
  if (total < 0n) return { ok: false, message: 'El resultado no puede ser negativo' }
  return { ok: true, value: total * 100n }
}

/** Monto positivo en centavos, como `MoneyString`. */
export function parseAmount(text: string): ParseResult<MoneyString> {
  const r = evalAmount(text)
  if (!r.ok) return r
  if (r.value === 0n) return { ok: false, message: 'El monto tiene que ser mayor que cero' }
  return { ok: true, value: r.value.toString() }
}

/** Monto en centavos que puede ser cero (por ejemplo un reparto exacto donde alguien paga 0). */
export function parseAmountOrZero(text: string): ParseResult<MoneyString> {
  if (text.trim() === '') return { ok: true, value: '0' }
  const r = evalAmount(text)
  return r.ok ? { ok: true, value: r.value.toString() } : r
}

// ---------------------------------------------------------------------------------------------
// Cantidades
// ---------------------------------------------------------------------------------------------

/**
 * «1,5» o «1.5» → 1500. Hasta 3 decimales, mayor que cero. El punto es decimal, no de miles como en los montos: hay
 * teclados de celular que solo traen el punto, y al reabrir un ítem `toInputQty` nunca escribe puntos.
 */
export function parseQuantity(text: string): ParseResult<MilliQty> {
  const clean = text.trim()
  if (clean === '') return { ok: false, message: 'Escribí una cantidad' }
  const m = /^(?=.*\d)(\d*)(?:[.,](\d*))?$/.exec(clean)
  if (!m) return { ok: false, message: 'Cantidad inválida. Escribí un número positivo, por ejemplo 2 o 1,5' }
  const decimals = m[2] ?? ''
  if (decimals.length > 3) return { ok: false, message: 'Hasta 3 decimales, por ejemplo 1,125' }
  const milli = BigInt(m[1]) * 1000n + BigInt((decimals + '000').slice(0, 3))
  if (milli === 0n) return { ok: false, message: 'La cantidad tiene que ser mayor que cero' }
  if (milli > BigInt(Number.MAX_SAFE_INTEGER)) return { ok: false, message: 'Esa cantidad es demasiado grande' }
  return { ok: true, value: Number(milli) }
}

/** Entero positivo («2», «3») para las partes de un reparto. */
export function parseWholeNumber(text: string): ParseResult<number> {
  const clean = text.trim()
  if (!/^\d+$/.test(clean) || BigInt(clean) === 0n || clean.length > 9) return { ok: false, message: 'Escribí un número entero mayor que cero' }
  return { ok: true, value: Number(clean) }
}

/** «33,33» o «33.33» → 3333 (centésimas de punto porcentual; 10000 = 100 %). Hasta 2 decimales. */
export function parsePercent(text: string): ParseResult<number> {
  const clean = text.trim().replace(/%$/, '').trim()
  if (clean === '') return { ok: true, value: 0 }
  const m = /^(\d+)(?:[.,](\d*))?$/.exec(clean)
  if (!m || (m[2] ?? '').length > 2) return { ok: false, message: 'Porcentaje inválido. Por ejemplo 25 o 33,33' }
  const v = BigInt(m[1]) * 100n + BigInt(((m[2] ?? '') + '00').slice(0, 2))
  if (v > 10000n) return { ok: false, message: 'El porcentaje no puede pasar de 100' }
  return { ok: true, value: Number(v) }
}

/** Precio por 1 unidad entera a partir del total pagado: total × 1000 / cantidad, al centavo (medio hacia arriba). */
export function unitPriceFromTotal(qty: MilliQty, total: MoneyString): MoneyString {
  const q = BigInt(qty)
  return ((2n * BigInt(total) * 1000n + q) / (2n * q)).toString()
}

// ---------------------------------------------------------------------------------------------
// Mostrar montos y cantidades (D6)
// ---------------------------------------------------------------------------------------------

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Pesos enteros de un monto en centavos: el medio hacia arriba, con el signo aparte. */
function pesos(cents: MoneyString): { negative: boolean; digits: string } {
  const c = BigInt(cents)
  const abs = c < 0n ? -c : c
  const rounded = (abs + 50n) / 100n
  return { negative: c < 0n && rounded !== 0n, digits: groupThousands(rounded.toString()) }
}

/** `$ 12.500`. Un monto negativo muestra `-$ 12.500`. */
export function formatMoney(cents: MoneyString): string {
  const p = pesos(cents)
  return `${p.negative ? '-' : ''}$ ${p.digits}`
}

/** Saldo con signo: `+$ 17.500`, `-$ 12.500`, `$ 0`. */
export function formatSigned(cents: MoneyString): string {
  const p = pesos(cents)
  if (p.digits === '0') return '$ 0'
  return `${p.negative ? '-' : '+'}$ ${p.digits}`
}

/** `1,5`, `3`, `0,75`: hasta 3 decimales, sin ceros de más. */
export function formatNumber(qty: MilliQty): string {
  const whole = Math.trunc(qty / 1000)
  const frac = String(qty - whole * 1000).padStart(3, '0').replace(/0+$/, '')
  return frac === '' ? groupThousands(String(whole)) : `${groupThousands(String(whole))},${frac}`
}

/** `1,5 kg`, `3 u`, `0,75 l`. */
export function formatQty(qty: MilliQty, unit: ItemUnit): string {
  return `${formatNumber(qty)} ${unit}`
}

/** Porcentaje guardado en centésimas: 3333 → `33,33`. */
export function formatPercent(basisPoints: number): string {
  const whole = Math.trunc(basisPoints / 100)
  const frac = String(basisPoints - whole * 100).padStart(2, '0').replace(/0+$/, '')
  return frac === '' ? String(whole) : `${whole},${frac}`
}

/** Para volver a poner un monto guardado en un campo de texto: `12500`. */
export function toInputAmount(cents: MoneyString): string {
  return (BigInt(cents) / 100n).toString()
}

/** Para volver a poner una cantidad guardada en un campo de texto: `1,5`. */
export function toInputQty(qty: MilliQty): string {
  return formatNumber(qty).replace(/\./g, '')
}
