// Invitar al grupo (spec 007, puntos 14 y 15): WhatsApp con el mensaje escrito, o copiar el enlace.
import { Check, Copy, MessageCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { inviteMessage, whatsappUrl } from '@/lib/invite'
import { cn } from '@/lib/utils'
import { useGroup } from './GroupContext'

/** El enlace del grupo, el mensaje que lo lleva y la dirección de WhatsApp. El enlace sale de donde está la app (D9). */
export function useInvite() {
  const { data, token } = useGroup()
  const url = `${window.location.origin}/g/${token}`
  const message = inviteMessage(data.group.name, url)
  return { url, message, whatsapp: whatsappUrl(message) }
}

/** Abre WhatsApp. La app no manda nada: la persona elige a quién y lo manda. */
export function WhatsAppLink({ className, iconOnly }: { className?: string; iconOnly?: boolean }) {
  const { whatsapp } = useInvite()
  return (
    <a
      href={whatsapp}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={iconOnly ? 'Compartir por WhatsApp' : undefined}
      title={iconOnly ? 'Compartir por WhatsApp' : undefined}
      className={cn(buttonVariants({ variant: 'whatsapp', size: iconOnly ? 'icon' : 'default' }), iconOnly && '[&_svg]:size-5', className)}
    >
      <MessageCircle aria-hidden="true" />
      {iconOnly ? null : 'Compartir por WhatsApp'}
    </a>
  )
}

export function ShareButtons({ onCopyFailed }: { onCopyFailed?: () => void }) {
  const { url } = useInvite()
  const [note, setNote] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // La tilde dura un momento y vuelve el ícono de copiar.
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 2_000)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setNote('Enlace copiado. Pegalo donde quieras compartirlo.')
    } catch {
      setNote('No se pudo copiar solo. Mantené apretado el enlace y copialo.')
      onCopyFailed?.()
    }
  }

  return (
    <div className="space-y-2">
      <WhatsAppLink className="w-full" />
      <Button variant="outline" className="w-full" onClick={copy}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Copiar el enlace
      </Button>
      <p aria-live="polite" className="text-sm font-medium empty:hidden">
        {note}
      </p>
    </div>
  )
}
