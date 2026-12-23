// L01–L05 (spec 009): qué se dibuja, qué color toca y qué marca se escribe.
import { afterEach, describe, expect, test, vi } from 'vitest'
import { createDevice } from '../data/device'
import { centerSquare, colorIndex, initialOf, markChanges, shownPhoto, usedByOthers } from './avatar'

describe('la foto de cada persona', () => {
  test('L01 solo se dibuja una imagen guardada adentro del grupo', () => {
    for (const buena of ['data:image/jpeg;base64,/9j/4AAQ==', 'data:image/webp;base64,UklGRg==']) expect(shownPhoto(buena)).toBe(buena)
    const malas = [
      'https://fotos.example.invalid/ana.jpg',
      '//fotos.example.invalid/ana.jpg',
      '/og.png',
      'data:image/svg+xml;base64,PHN2Zz4=',
      'data:text/html;base64,PGI+',
      'data:image/jpeg;base64,AAAA https://fotos.example.invalid/x',
      'data:image/jpeg,https://fotos.example.invalid/x',
      '',
      null,
      undefined,
      7,
      {},
    ]
    for (const mala of malas) expect(shownPhoto(mala), String(mala)).toBeNull()
  })

  test('L02 sin foto: la inicial y un color que sale de la persona', () => {
    expect(['Ana', ' beto', 'ñata', ''].map(initialOf)).toEqual(['A', 'B', 'Ñ', '?'])
    const ids = Array.from({ length: 200 }, (_, i) => `00${i}a3f9c1d27`)
    const colores = ids.map((id) => colorIndex(id, 6))
    expect(ids.map((id) => colorIndex(id, 6))).toEqual(colores)
    expect([...new Set(colores)].sort()).toEqual([0, 1, 2, 3, 4, 5])
  })

  test('L03 de la foto queda el cuadrado del medio', () => {
    expect(centerSquare(4000, 3000)).toEqual({ x: 500, y: 0, side: 3000 })
    expect(centerSquare(3000, 4000)).toEqual({ x: 0, y: 500, side: 3000 })
  })
})

describe('la marca de los equipos', () => {
  const gente = [{ id: 'ana', devices: ['otro'] }, { id: 'beto', devices: ['yo'] }, { id: 'caro' }]

  test('L04 se escribe solo lo que falta y se suelta el nombre anterior', () => {
    expect(markChanges(gente, 'beto', 'yo')).toEqual([])
    expect(markChanges(gente, 'caro', 'yo')).toEqual([{ id: 'beto', change: 'remove' }, { id: 'caro', change: 'add' }])
    // Recién cambió de Caro a Beto y la copia del equipo todavía no lo muestra.
    expect(markChanges(gente, 'beto', 'yo', 'caro')).toEqual([{ id: 'beto', change: 'add' }, { id: 'caro', change: 'remove' }])
    expect(usedByOthers(['yo'], 'yo')).toBe(false)
    expect(usedByOthers(['yo', 'otro'], 'yo')).toBe(true)
    for (const raro of [undefined, null, 'otro', 3]) expect(usedByOthers(raro, 'yo')).toBe(false)
  })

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
