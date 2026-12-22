// Cuándo se muestra la entrada (spec 005). Pura: lo que lee del equipo se lo pasa quien la llama.
import { isValidDate } from './dates'

export type EntradaEntorno = {
  /** Ventana de 1024 px de ancho o más (`DESKTOP_QUERY`). */
  computadora: boolean
  /** Se está usando la app instalada. */
  instalada: boolean
  /** Se abrió la dirección de un grupo en el que este equipo todavía no eligió quién es. */
  grupoSinElegir: boolean
  horizontal: boolean
  reducirMovimiento: boolean
  ahorroDeDatos: boolean
  /** Hoy en el reloj del equipo, `YYYY-MM-DD`. */
  hoy: string
  /** El último día en que se tocó la flecha, tal como está guardado (o null). */
  ultimoDia: string | null
}

/** Lo que se ve al abrir: nada (la app directo), la bienvenida sola, o la animación y después la bienvenida. */
export type EntradaPlan = 'ninguna' | 'bienvenida' | 'video'

export function planDeEntrada(e: EntradaEntorno): EntradaPlan {
  if (e.computadora) return 'ninguna'
  // Quien recibe el enlace va directo a «¿Quién sos?» (spec 008, D5). No cuenta como vista.
  if (e.grupoSinElegir && !e.instalada) return 'ninguna'
  // Una fecha guardada que no es de hoy ni de antes (el reloj del equipo se atrasó) cuenta como vista.
  if (e.ultimoDia !== null && isValidDate(e.ultimoDia) && e.ultimoDia >= e.hoy) return 'ninguna'
  if (e.horizontal || e.reducirMovimiento || e.ahorroDeDatos) return 'bienvenida'
  return 'video'
}
