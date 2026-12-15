import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props<T extends string> {
  label: string
  value: T | ''
  onChange: (value: T) => void
  options: { value: T; label: string; icon?: LucideIcon }[]
}

/** Botones para elegir una opción (con ícono opcional). Cada uno mide al menos 44 px. */
export function ChoiceButtons<T extends string>({ label, value, onChange, options }: Props<T>) {
  return (
    <div className="space-y-1.5" role="group" aria-label={label}>
      <span className="text-sm font-medium">{label}</span>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map(({ value: v, label: text, icon: Icon }) => (
          <button
            key={v}
            type="button"
            aria-pressed={value === v}
            onClick={() => onChange(v)}
            className={cn(
              'control flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium',
              value === v ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-card hover:bg-accent',
            )}
          >
            {Icon ? <Icon className="size-4 shrink-0" /> : null}
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}
