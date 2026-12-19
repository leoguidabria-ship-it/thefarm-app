import { CloudOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useGroup } from './GroupContext'

/** Con señal, casi todo sube en un instante: la marca espera esto para no aparecer y desaparecer. */
const GRACE_MS = 1_000

/** En una tarjeta: lo último que se cambió todavía está solo en este equipo. Va al pie, sin mover el resto. */
export function NotUploaded() {
  const { online } = useGroup()
  const [late, setLate] = useState(!online)
  useEffect(() => {
    if (!online) return setLate(true)
    const timer = setTimeout(() => setLate(true), GRACE_MS)
    return () => clearTimeout(timer)
  }, [online])
  if (!late) return null
  return (
    <span className="mt-1 flex w-fit items-center gap-1.5 rounded-md bg-warn px-2 py-0.5 text-[13px] font-semibold text-warn-foreground">
      <CloudOff className="size-4 shrink-0" aria-hidden="true" /> Sin subir
    </span>
  )
}
