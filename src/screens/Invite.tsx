import { Link, Navigate } from 'react-router'
import { useGroup } from './GroupContext'
import { ShareButtons, useInvite } from './Share'

/** Lo que aparece apenas se crea el grupo (spec 007, punto 13). Va sin la navegación. */
export function Invite() {
  const { data, isAdmin } = useGroup()
  const { message } = useInvite()
  if (!isAdmin) return <Navigate to=".." replace />
  return (
    <main className="mx-auto max-w-md space-y-4 px-5 py-10 lg:py-20">
      <h1 className="text-2xl font-bold">¡Listo! Ahora invitá al grupo</h1>
      <p className="text-muted-foreground">Un solo enlace: abre La Granja y entra directo a «{data.group.name}». No hace falta crear cuenta.</p>
      <p data-testid="invite-message" className="whitespace-pre-line rounded-xl bg-bubble px-3.5 py-3 text-sm text-bubble-foreground wrap-anywhere">
        {message}
      </p>
      <ShareButtons />
      <Link to=".." className="flex min-h-11 items-center justify-center rounded-btn text-sm font-bold text-primary-text hover:bg-accent">
        Ir a Balances
      </Link>
    </main>
  )
}
