// Qué muestra «Instalar la app» en Ajustes (spec 006, punto 10). Pura: lo que lee del equipo se lo pasa quien la llama.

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

export function installMode(env: InstallEnv): InstallMode {
  if (env.installed) return 'ninguna'
  if (env.offered) return 'boton'
  // Un iPad se presenta como una Mac; ninguna Mac tiene pantalla táctil.
  const ios = /iPhone|iPad|iPod/.test(env.userAgent) || (/Macintosh/.test(env.userAgent) && env.maxTouchPoints > 1)
  if (!ios) return 'otro'
  // Los demás navegadores agregan su nombre, y los que van adentro de otra app no dicen «Safari».
  const other = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|GSA\/|Instagram|FBAN|FBAV/.test(env.userAgent) || !/Safari\//.test(env.userAgent)
  return other ? 'ios' : 'safari'
}
