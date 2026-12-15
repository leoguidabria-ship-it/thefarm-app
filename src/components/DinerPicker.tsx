import type { Participant } from '@/types/domain'
import { cn } from '@/lib/utils'

interface Props {
  label: string
  participants: Participant[]
  selected: string[]
  onChange: (ids: string[]) => void
  /** Si es verdadero solo se puede elegir uno. */
  single?: boolean
}

/** Fichas para elegir personas, con «Todos / Ninguno». Recibe solo las que se pueden elegir. */
export function DinerPicker({ label, participants, selected, onChange, single }: Props) {
  const toggle = (id: string) => {
    if (single) return onChange([id])
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])
  }
  return (
    <div className="space-y-1.5" role="group" aria-label={label}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        {single ? null : (
          <span className="flex gap-1">
            <button type="button" className="min-h-11 px-2 text-sm font-medium text-primary-text" onClick={() => onChange(participants.map((p) => p.id))}>
              Todos
            </button>
            <button type="button" className="min-h-11 px-2 text-sm font-medium text-primary-text" onClick={() => onChange([])}>
              Ninguno
            </button>
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {participants.map((p) => {
          const on = selected.includes(p.id)
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(p.id)}
              className={cn(
                'control min-h-11 rounded-btn px-4 text-sm font-medium transition-colors',
                on ? 'border-primary-border bg-primary text-primary-foreground' : 'border-input bg-card hover:bg-accent',
              )}
            >
              {p.name}
            </button>
          )
        })}
      </div>
    </div>
  )
}
