import { CalendarDays } from 'lucide-react'
import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { formatDate } from '@/lib/dates'

/**
 * Fecha siempre en día/mes/año (G6). El texto lo arma la app; encima va un `input type="date"`
 * transparente, así en el celular se sigue eligiendo con el selector del sistema. En la computadora, Chrome y Edge abren
 * el calendario solo desde su ícono, que acá no se ve: por eso ese ícono ocupa todo el campo.
 */
export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <div className="flex h-11 items-center justify-between gap-2 control rounded-lg border-input bg-card px-3 text-base" aria-hidden="true" data-testid="date-display">
          <span>{value === '' ? 'Elegí la fecha' : formatDate(value)}</span>
          <CalendarDays className="size-4 text-muted-foreground" />
        </div>
        <input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} className="peer absolute inset-0 h-full w-full min-w-0 cursor-pointer opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:m-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:p-0" />
        {/* El borde del foco: el del campo transparente no se ve. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-lg peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-focus-visible:outline-solid" />
      </div>
    </div>
  )
}
