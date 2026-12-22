import { describe, expect, it } from 'vitest'
import { groupTokenFrom } from './groupLink'
import { canOfferScreen, installMode, installPath } from './install'

const TOKEN = 'AbCdEfGhIjKlMnOpQrSt-_'
const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.0.0 Mobile/15E148 Safari/604.1'
const DENTRO_DE_OTRA_APP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36'
const env = (userAgent: string, more = {}) => ({ installed: false, offered: false, userAgent, maxTouchPoints: 0, ...more })

describe('Instalar la app', () => {
  it('I01 qué se muestra en cada equipo', () => {
    expect(installMode(env(ANDROID, { offered: true }))).toBe('boton')
    expect(installMode(env(ANDROID))).toBe('otro')
    expect(installMode(env(SAFARI, { maxTouchPoints: 5 }))).toBe('safari')
    expect(installMode(env(MAC, { maxTouchPoints: 5 })), 'un iPad que se presenta como Mac').toBe('safari')
    expect(installMode(env(MAC))).toBe('otro')
    expect(installMode(env(CHROME_IOS, { maxTouchPoints: 5 }))).toBe('ios')
    expect(installMode(env(DENTRO_DE_OTRA_APP, { maxTouchPoints: 5 }))).toBe('ios')
    for (const ua of [ANDROID, SAFARI, CHROME_IOS, MAC]) expect(installMode(env(ua, { installed: true, offered: true }))).toBe('ninguna')
  })
})

describe('Instalar en pocos toques', () => {
  it('I04 la pantalla solo se puede mostrar en un celular que pueda instalarla', () => {
    expect(canOfferScreen(env(ANDROID, { offered: true }))).toBe(true)
    expect(canOfferScreen(env(ANDROID))).toBe(false)
    expect(canOfferScreen(env(SAFARI))).toBe(true)
    expect(canOfferScreen(env(CHROME_IOS))).toBe(true)
    expect(canOfferScreen(env(MAC, { maxTouchPoints: 5 }))).toBe(true)
    expect(canOfferScreen(env(MAC, { offered: true })), 'una computadora con instalador').toBe(false)
    expect(canOfferScreen(env(SAFARI, { installed: true }))).toBe(false)
    expect(installPath(TOKEN, 'abc')).toBe(`/g/${TOKEN}/instalar?soy=abc`)
  })
})

describe('Abrir con un enlace', () => {
  it('I02 saca el token de un enlace, de un mensaje o del token suelto', () => {
    for (const text of [
      TOKEN,
      `  ${TOKEN}\n`,
      `https://ejemplo.com/g/${TOKEN}`,
      `ejemplo.com/g/${TOKEN}/compras`,
      `https://ejemplo.com/g/${TOKEN}?x=1#y`,
      `Sumate a «Finde» en La Granja https://ejemplo.com/g/${TOKEN}.`,
    ]) {
      expect(groupTokenFrom(text), text).toBe(TOKEN)
    }
  })
  it('I03 lo que no es un enlace de grupo no da nada', () => {
    for (const text of ['', '   ', 'hola', 'https://ejemplo.com/', `https://ejemplo.com/${TOKEN}`, `https://ejemplo.com/g/${TOKEN.slice(1)}`, `https://ejemplo.com/g/${TOKEN}x`, `${TOKEN}x`]) {
      expect(groupTokenFrom(text), text).toBeNull()
    }
  })
})
