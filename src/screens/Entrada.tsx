// La entrada (spec 005): una capa por encima de la app con la animación y la bienvenida.
// Se decide una sola vez, al abrir (`planDeEntrada`). Detrás, la app sigue cargando pero no se toca (`inert`).
import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import logoOnDark from '@/assets/logo-fondo-oscuro.webp'
import videoUrl from '@/assets/entrada.mp4'
import { DESKTOP_QUERY } from '@/components/useIsDesktop'
import { readEntryDay, readMe, writeEntryDay } from '@/data/device'
import { isStandalone } from '@/data/installPrompt'
import { saveApp } from '@/data/savedApp'
import { todayISO } from '@/lib/dates'
import { planDeEntrada } from '@/lib/entrada'
import { groupTokenFrom } from '@/lib/groupLink'

/** Si el video no bajó entero en este tiempo, se va a la bienvenida. */
const ESPERA_DEL_VIDEO_MS = 3000

type Fase = 'cargando' | 'video' | 'bienvenida' | 'cerrada'

function planAlAbrir() {
  const mq = (q: string) => window.matchMedia(q).matches
  const conexion = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  const grupo = groupTokenFrom(window.location.pathname)
  return planDeEntrada({
    computadora: mq(DESKTOP_QUERY),
    instalada: isStandalone(),
    grupoSinElegir: grupo !== null && readMe(grupo) === null,
    horizontal: mq('(orientation: landscape)'),
    reducirMovimiento: mq('(prefers-reduced-motion: reduce)'),
    ahorroDeDatos: conexion?.saveData === true,
    hoy: todayISO(),
    ultimoDia: readEntryDay(),
  })
}

export function Entrada({ children }: { children: ReactNode }) {
  const [plan] = useState(planAlAbrir)
  const [fase, setFase] = useState<Fase>(plan === 'ninguna' ? 'cerrada' : plan === 'video' ? 'cargando' : 'bienvenida')
  const capa = useRef<HTMLDivElement>(null)
  const entrar = useRef<HTMLButtonElement>(null)
  const abierta = fase !== 'cerrada'

  const irALaBienvenida = () => setFase((actual) => (actual === 'cargando' || actual === 'video' ? 'bienvenida' : actual))

  // Mientras carga el video, el foco queda en la capa (el primer Tab llega al botón de saltar). Cada vez que se llega a
  // la bienvenida, el foco queda en la flecha. El anillo del foco solo se dibuja después de usar el teclado (`.entrada`).
  useEffect(() => {
    if (fase === 'bienvenida') entrar.current?.focus()
    else if (fase === 'cargando') capa.current?.focus()
  }, [fase])

  // Guardar la app en el equipo baja archivos: recién cuando el video terminó de bajar, o no hay video.
  useEffect(() => {
    if (fase !== 'cargando') void saveApp()
  }, [fase])

  // La capa es modal: Tab da la vuelta adentro y no sale al navegador ni a la app de atrás.
  const darLaVuelta = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') {
      e.currentTarget.dataset.teclado = ''
      return
    }
    e.currentTarget.dataset.teclado = ''
    const botones = Array.from(e.currentTarget.querySelectorAll('button')).filter((b) => getComputedStyle(b).visibility !== 'hidden')
    const primero = botones[0]
    const ultimo = botones[botones.length - 1]
    if (!primero) return
    const activo = document.activeElement
    if (e.shiftKey && (activo === primero || activo === e.currentTarget)) ultimo.focus()
    else if (!e.shiftKey && activo === ultimo) primero.focus()
    else return
    e.preventDefault()
  }

  return (
    <>
      <div className="contents" inert={abierta}>
        {children}
      </div>
      {abierta && (
        <div ref={capa} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Bienvenida a La Granja" data-testid="entrada" data-fase={fase} className="entrada" onKeyDown={darLaVuelta}>
          <div className="entrada-escena">
            <img src={logoOnDark} alt="La Granja, new year weekend" width={996} height={728} className="entrada-logo" />
            {plan === 'video' && <Animacion fase={fase} onListo={() => setFase((f) => (f === 'cargando' ? 'video' : f))} onFin={irALaBienvenida} />}
            <button
              ref={entrar}
              type="button"
              aria-label="Ingresar"
              data-animar={plan === 'video' || undefined}
              className="entrada-boton"
              // Un Enter dejado apretado en «Saltar la animación» sigue repitiéndose sobre la flecha: no entra.
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.repeat) e.preventDefault()
              }}
              onClick={() => {
                writeEntryDay(todayISO())
                setFase('cerrada')
              }}
            >
              <ArrowRight size={24} strokeWidth={1.5} aria-hidden="true" />
            </button>
            {(fase === 'cargando' || fase === 'video') && (
              <button
                type="button"
                aria-label="Saltar la animación"
                className="entrada-saltar"
                onClick={irALaBienvenida}
              />
            )}
          </div>
        </div>
      )}
    </>
  )
}

/** Baja el video entero, lo reproduce desde la memoria y avisa cuando termina o falla. */
function Animacion({ fase, onListo, onFin }: { fase: Fase; onListo: () => void; onFin: () => void }) {
  const [src, setSrc] = useState<string | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const alTerminar = useRef(onFin)
  alTerminar.current = onFin
  const bajando = useRef<AbortController | null>(null)

  useEffect(() => {
    const control = new AbortController()
    bajando.current = control
    let url: string | null = null
    let vigente = true
    const espera = setTimeout(() => control.abort(), ESPERA_DEL_VIDEO_MS)
    fetch(videoUrl, { signal: control.signal })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status))
        return r.arrayBuffer()
      })
      .then((bytes) => {
        clearTimeout(espera)
        if (!vigente) return
        url = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }))
        setSrc(url)
      })
      .catch(() => {
        clearTimeout(espera)
        if (vigente) alTerminar.current()
      })
    return () => {
      vigente = false
      clearTimeout(espera)
      control.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [])

  // Si se saltó la animación, se corta la descarga y el video.
  useEffect(() => {
    if (fase !== 'bienvenida') return
    bajando.current?.abort()
    video.current?.pause()
  }, [fase])

  useEffect(() => {
    const v = video.current
    if (!src || !v) return
    v.muted = true
    let guarda: ReturnType<typeof setTimeout> | undefined
    const alArrancar = () => {
      onListo()
      // Por si «ended» no llega nunca (un video que se traba a la mitad).
      guarda = setTimeout(() => alTerminar.current(), ((v.duration || 8) + 1.5) * 1000)
    }
    v.addEventListener('playing', alArrancar, { once: true })
    v.play().catch(() => alTerminar.current())
    return () => {
      v.removeEventListener('playing', alArrancar)
      clearTimeout(guarda)
    }
    // `onListo` solo cambia de identidad entre renders; lo que importa es `src`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])

  if (!src) return null
  return (
    <video
      ref={video}
      src={src}
      muted
      playsInline
      preload="auto"
      aria-hidden="true"
      className="entrada-video"
      data-listo={fase === 'video' || undefined}
      onEnded={onFin}
      onError={onFin}
    />
  )
}
