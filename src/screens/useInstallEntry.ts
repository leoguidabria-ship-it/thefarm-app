// Cuándo la app ofrece instalarla sola (spec 008, punto 1): una vez por celular, al entrar al grupo y antes de Balances.
// Nunca tapa a quien ya está usando la app: se decide al entrar y no se vuelve a decidir mientras el grupo está abierto.
import { useEffect, useState } from 'react'
import { readInstallOffer, writeInstallOffer } from '@/data/device'
import { useInstall } from '@/data/installPrompt'
import { canOfferScreen, isPhone } from '@/lib/install'

/** Lo que se espera el aviso de Android cuando en la apertura anterior llegó tarde. */
const LATE_OFFER_MS = 2000

/** Dónde se está adentro del grupo. «Invitá al grupo» va antes de entrar: no cuenta. */
export type Place = 'inicio' | 'invitar' | 'instalar' | 'otro'

export function useInstallEntry(place: Place, ready: boolean): 'ofrecer' | 'esperar' | 'seguir' {
  const { env, install } = useInstall()
  const [decided, setDecided] = useState(false)
  const [waited, setWaited] = useState(false)
  const state = readInstallOffer()

  let entry: 'ofrecer' | 'esperar' | 'seguir' = 'seguir'
  if (!decided && ready && place === 'inicio' && state !== 'vista') {
    if (canOfferScreen(env)) entry = 'ofrecer'
    else if (state === 'pendiente' && !waited && !env.installed && isPhone(env)) entry = 'esperar'
  }

  useEffect(() => {
    if (ready && place !== 'invitar' && entry !== 'esperar') setDecided(true)
  }, [ready, place, entry])

  useEffect(() => {
    if (entry !== 'esperar') return
    const timer = setTimeout(() => {
      writeInstallOffer(null) // no llegó: que la próxima apertura no vuelva a esperar
      setWaited(true)
    }, LATE_OFFER_MS)
    return () => clearTimeout(timer)
  }, [entry])

  // El aviso de Android llegó cuando ya se estaba usando la app: se ofrece la próxima vez que se abra.
  const late = decided && install !== null && canOfferScreen(env)
  useEffect(() => {
    if (late && readInstallOffer() === null) writeInstallOffer('pendiente')
  }, [late])

  return entry
}
