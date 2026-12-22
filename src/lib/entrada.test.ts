import { describe, expect, it } from 'vitest'
import { planDeEntrada, type EntradaEntorno } from './entrada'

const base: EntradaEntorno = { computadora: false, horizontal: false, reducirMovimiento: false, ahorroDeDatos: false, hoy: '2026-12-20', ultimoDia: null }

describe('planDeEntrada', () => {
  it('V01 en el celular, la primera vez del día, hay animación', () => {
    expect(planDeEntrada(base)).toBe('video')
    expect(planDeEntrada({ ...base, ultimoDia: '2026-12-19' })).toBe('video')
  })
  it('V02 el resto del día y en la computadora, la app directo', () => {
    expect(planDeEntrada({ ...base, ultimoDia: '2026-12-20' })).toBe('ninguna')
    expect(planDeEntrada({ ...base, computadora: true })).toBe('ninguna')
  })
  it('V03 reducir movimiento, ahorro de datos y celular acostado van a la bienvenida', () => {
    expect(planDeEntrada({ ...base, reducirMovimiento: true })).toBe('bienvenida')
    expect(planDeEntrada({ ...base, ahorroDeDatos: true })).toBe('bienvenida')
    expect(planDeEntrada({ ...base, horizontal: true })).toBe('bienvenida')
  })
  it('V04 lo guardado que no sirve cuenta como no visto; una fecha futura, como visto', () => {
    expect(planDeEntrada({ ...base, ultimoDia: 'cualquier cosa' })).toBe('video')
    expect(planDeEntrada({ ...base, ultimoDia: '2026-12-21' })).toBe('ninguna')
  })
})
