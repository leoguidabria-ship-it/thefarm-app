import { Link as LinkIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import logoOnDark from '@/assets/logo-fondo-oscuro.webp'
import logo from '@/assets/logo.webp'
import { ErrorNote } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useRecent } from '@/data/StoreContext'
import { groupTokenFrom } from '@/lib/groupLink'

/**
 * La dirección sola (spec 007, puntos 20 y 21): con un grupo en este equipo, se abre; sin ninguno, solo se puede
 * entrar. `gone` llega cuando el grupo del equipo dejó de existir: ahí se muestra esto aunque queden otros de antes.
 */
export function Start() {
  const recent = useRecent()
  const gone = (useLocation().state as { gone?: boolean } | null)?.gone === true
  if (recent[0] && !gone) return <Navigate to={`/g/${recent[0].token}`} replace />
  return <EnterGroup gone={gone} />
}

/**
 * «Entrá a tu grupo». La app instalada en un iPhone no comparte la memoria de Safari, y los enlaces se abren en Safari:
 * pegar el enlace es la forma de llegar a un grupo desde ahí (spec 006, punto 9).
 */
function EnterGroup({ gone }: { gone: boolean }) {
  const navigate = useNavigate()
  const [link, setLink] = useState('')
  const [error, setError] = useState<string | null>(null)

  const open = (e: FormEvent) => {
    e.preventDefault()
    const token = groupTokenFrom(link)
    if (!token) return setError(link.trim() === '' ? 'Pegá primero el enlace del grupo' : 'Eso no es el enlace de un grupo. Copialo entero del mensaje de WhatsApp')
    navigate(`/g/${token}`)
  }

  return (
    <main className="mx-auto max-w-md space-y-5 px-5 py-10 lg:py-20">
      <picture>
        <source srcSet={logoOnDark} media="(prefers-color-scheme: dark)" />
        <img src={logo} alt="La Granja, new year weekend" width={996} height={728} className="h-auto w-48" />
      </picture>
      <div className="space-y-2 pt-2">
        <h1 className="text-2xl font-bold">Entrá a tu grupo</h1>
        {gone ? (
          <p role="status" className="rounded-lg bg-warn px-3 py-2 text-sm text-warn-foreground">
            El grupo que tenías en este equipo ya no existe.
          </p>
        ) : null}
        <p className="text-muted-foreground">Tocá el enlace que te mandaron por WhatsApp. Si ya instalaste la app, pegalo acá:</p>
      </div>
      <form className="space-y-3" onSubmit={open} noValidate>
        <Label htmlFor="group-link" className="sr-only">
          Enlace del grupo
        </Label>
        <Input id="group-link" value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        <ErrorNote message={error} />
        <Button type="submit" className="w-full">
          <LinkIcon /> Abrir el grupo
        </Button>
      </form>
    </main>
  )
}
