// «Poné La Granja en tu celular» (spec 008): la pantalla que ofrece instalarla, en `/g/<token>/instalar?soy=<id>`.
// En iPhone esa dirección es la que guarda el ícono, así que acá siempre lleva el `soy` de este equipo.
import { SquarePlus, Share } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { writeInstallOffer } from '@/data/device'
import { useInstall } from '@/data/installPrompt'
import { canOfferScreen, installPath } from '@/lib/install'
import { useGroup } from './GroupContext'

export function Install() {
  const { token, meId } = useGroup()
  const { env, mode, install } = useInstall()
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const offerable = canOfferScreen(env)
  const fromSettings = (location.state as { desde?: string } | null)?.desde === 'ajustes'

  useEffect(() => {
    if (offerable) writeInstallOffer('vista')
  }, [offerable])

  // La computadora, la app instalada y un Android sin instalador no tienen nada que ver acá.
  if (!offerable) return <Navigate to=".." replace />
  // Quien llegó con la dirección de otra persona se llevaría su nombre en el ícono.
  if (params.get('soy') !== meId) return <Navigate to={installPath(token, meId)} replace state={location.state} />

  const leave = () => (fromSettings ? navigate(-1) : navigate('..', { replace: true }))

  return (
    <main aria-labelledby="install-title" className="mx-auto max-w-md space-y-5 px-5 py-10">
      <img src="/icon.svg" alt="" width={64} height={64} className="size-16" />
      <div className="space-y-2">
        <h1 id="install-title" className="text-2xl font-bold">Poné La Granja en tu celular</h1>
        <p className="text-muted-foreground">Queda con su ícono, como cualquier app, y abre sin señal.</p>
      </div>
      {mode === 'boton' ? (
        <Button
          className="w-full"
          onClick={() => {
            install?.()
            leave()
          }}
        >
          Instalar
        </Button>
      ) : (
        <ol aria-label="Pasos para instalarla" className="surface divide-y">
          <Step drawing={<Share className="size-7" />}>
            {mode === 'safari' ? (
              <>
                Tocá <strong>Compartir</strong>. Si no lo ves, está adentro del botón de los tres puntos.
              </>
            ) : (
              <>
                Tocá <strong>Compartir</strong> en el menú de este navegador. Si después no aparece el paso 2, abrí esta página en Safari.
              </>
            )}
          </Step>
          <Step drawing={<SquarePlus className="size-7" />}>
            Bajá por la lista y tocá <strong>Agregar a Inicio</strong>. En algunos iPhone dice «Agregar a pantalla de inicio».
          </Step>
          <Step drawing={<span className="text-[13px] font-bold">Agregar</span>}>
            Tocá <strong>Agregar</strong>, arriba. Si ves «Abrir como app web», dejalo prendido.
          </Step>
        </ol>
      )}
      <Button variant="ghost" className="w-full" onClick={leave}>
        {fromSettings ? 'Volver' : 'Ahora no'}
      </Button>
    </main>
  )
}

/** Un paso con el dibujo del botón que hay que tocar. El texto ya lo nombra: el dibujo no se lee en voz alta. */
function Step({ drawing, children }: { drawing: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 p-3">
      <span aria-hidden="true" data-testid="step-drawing" className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
        {drawing}
      </span>
      <p className="min-w-0 text-[15px] leading-snug">{children}</p>
    </li>
  )
}
