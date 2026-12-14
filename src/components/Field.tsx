import { useId, type ReactElement, type ReactNode, cloneElement } from 'react'
import { Label } from '@/components/ui/label'

/** Etiqueta + control. Le pasa el `id` al control para que el rótulo lo nombre. */
export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactElement<{ id?: string }> }) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {cloneElement(children, { id })}
      {hint ? <p className="text-[13px] text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {message}
    </p>
  )
}
