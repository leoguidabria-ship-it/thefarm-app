import { useState } from 'react'
import { colorIndex, initialOf, shownPhoto } from '@/lib/avatar'
import { cn } from '@/lib/utils'
import type { Participant } from '@/types/domain'

// Fondo y letra de la paleta, cada par con contraste AA en claro y en oscuro (evals/theme-contrast.mjs).
const COLORS = [
  'bg-primary text-primary-foreground',
  'bg-secondary text-secondary-foreground',
  'bg-sidebar text-sidebar-foreground',
  'bg-bubble text-bubble-foreground',
  'bg-whatsapp text-whatsapp-foreground',
  'bg-foreground text-background',
]

/**
 * La foto de una persona, o su inicial, en un círculo. Es adorno: el nombre siempre está al lado, así que no se lee.
 */
export function Avatar({ person, className }: { person: Pick<Participant, 'id' | 'name' | 'avatar'>; className?: string }) {
  const photo = shownPhoto(person.avatar)
  // Una foto que no se puede abrir muestra la inicial, no un hueco.
  const [broken, setBroken] = useState<string | null>(null)
  const src = photo === broken ? null : photo
  return (
    <span
      data-testid="avatar"
      aria-hidden="true"
      className={cn('flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-base font-bold', src ? 'bg-muted' : COLORS[colorIndex(person.id, COLORS.length)], className)}
    >
      {src ? <img src={src} alt="" className="size-full object-cover" onError={() => setBroken(src)} /> : initialOf(person.name)}
    </span>
  )
}
