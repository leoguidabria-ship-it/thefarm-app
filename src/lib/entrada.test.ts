import { describe, expect, it } from 'vitest'
import { planDeEntrada, type EntradaEntorno } from './entrada'

const base: EntradaEntorno = { computadora: false, instalada: false, grupoSinElegir: false, horizontal: false, reducirMovimiento: false, ahorroDeDatos: false, hoy: '2026-12-20', ultimoDia: null }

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
  it('V05 en el navegador, el enlace de un grupo sin nadie elegido va directo; instalada, como siempre', () => {
    for (const otro of [{}, { reducirMovimiento: true }, { horizontal: true }]) expect(planDeEntrada({ ...base, grupoSinElegir: true, ...otro })).toBe('ninguna')
    expect(planDeEntrada({ ...base, grupoSinElegir: true, instalada: true })).toBe('video')
    expect(planDeEntrada({ ...base, instalada: true })).toBe('video')
  })
  it('V04 lo guardado que no sirve cuenta como no visto; una fecha futura, como visto', () => {
    expect(planDeEntrada({ ...base, ultimoDia: 'cualquier cosa' })).toBe('video')
    expect(planDeEntrada({ ...base, ultimoDia: '2026-12-21' })).toBe('ninguna')
  })
})
