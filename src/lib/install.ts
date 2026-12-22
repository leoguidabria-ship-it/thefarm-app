// Qué se ofrece para instalar la app (spec 006, punto 10; spec 008). Puro: lo que lee del equipo se lo pasa quien llama.

export type InstallEnv = {
  /** Se está usando la app instalada, o se acaba de instalar. */
  installed: boolean
  /** El navegador ofreció su instalador. */
  offered: boolean
  userAgent: string
  maxTouchPoints: number
}

/**
 * `ninguna`: no aparece la sección. `boton`: el instalador del navegador. `safari` y `ios`: los pasos de iPhone y iPad,
 * en Safari y en otro navegador. `otro`: el navegador no ofreció instalarla.
 */
export type InstallMode = 'ninguna' | 'boton' | 'safari' | 'ios' | 'otro'

/**
 * iPhone o iPad. `pwa/plugin.ts` copia el texto de esta función dentro de la página para no declarar ahí el manifiesto:
 * no puede usar nada de afuera de ella.
 */
export function isIOS(userAgent: string, maxTouchPoints: number): boolean {
  // Un iPad se presenta como una Mac; ninguna Mac tiene pantalla táctil.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
}

export function installMode(env: InstallEnv): InstallMode {
  if (env.installed) return 'ninguna'
  if (env.offered) return 'boton'
  if (!isIOS(env.userAgent, env.maxTouchPoints)) return 'otro'
  // Los demás navegadores agregan su nombre, y los que van adentro de otra app no dicen «Safari».
  const other = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\/|Instagram|FBAN|FBAV/.test(env.userAgent) || !/Safari\//.test(env.userAgent)
  return other ? 'ios' : 'safari'
}

/** El navegador de un celular o una tableta: la app solo se ofrece sola ahí (spec 008, punto 1). */
export const isPhone = (env: InstallEnv) => isIOS(env.userAgent, env.maxTouchPoints) || /Android/.test(env.userAgent)

/** Se puede mostrar la pantalla de instalar: en iPhone y iPad siempre; en Android, con el instalador del navegador. */
export function canOfferScreen(env: InstallEnv): boolean {
  const mode = installMode(env)
  return isPhone(env) && (mode === 'boton' || mode === 'safari' || mode === 'ios')
}

/** La dirección que guarda el ícono del iPhone: la pantalla de instalar, con quién sos (spec 008, punto 4). */
export const installPath = (token: string, meId: string) => `/g/${token}/instalar?soy=${encodeURIComponent(meId)}`
