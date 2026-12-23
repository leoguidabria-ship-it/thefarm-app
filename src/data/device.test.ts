// L05 (spec 009): el código de este equipo.
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createDevice } from './device'

describe('el código del equipo', () => {
  afterEach(() => vi.unstubAllGlobals())

  test('L05 el código del equipo es al azar, queda igual y no dice nada de quien entra', () => {
    const equipo = () => {
      const guardado = new Map<string, string>()
      vi.stubGlobal('window', {
        addEventListener: () => undefined,
        localStorage: { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v) },
      })
      const device = createDevice(() => undefined)
      const code = device.deviceCode()
      expect(device.deviceCode()).toBe(code)
      expect([...guardado]).toEqual([['lagranja/device', code]])
      return code
    }
    const codes = [equipo(), equipo()]
    for (const code of codes) expect(code).toMatch(/^[0-9a-f]{24}$/)
    expect(codes[0]).not.toBe(codes[1])
  })
})
