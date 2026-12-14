import { CalendarDays } from 'lucide-react'
import { useId } from 'react'
import { Label } from '@/components/ui/label'
import { formatDate } from '@/lib/dates'

/**
 * Fecha siempre en día/mes/año (G6). El texto lo arma la app; encima va un `input type="date"`
 * transparente, así en el celular se sigue eligiendo con el selector del sistema.
 */
export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <div className="flex h-11 items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-base" aria-hidden="true" data-testid="date-display">
          <span>{value === '' ? 'Elegí la fecha' : formatDate(value)}</span>
          <CalendarDays className="size-4 text-muted-foreground" />
        </div>
        <input id={id} type="date" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full min-w-0 cursor-pointer opacity-0" />
      </div>
    </div>
  )
}
