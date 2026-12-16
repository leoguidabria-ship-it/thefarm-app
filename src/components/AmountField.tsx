import { Minus, Plus, X } from 'lucide-react'
import { useId, useRef, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { evalAmount, formatMoney } from '@/lib/money'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  /** Ayuda en letra chica debajo del campo (se reemplaza por el resultado de la cuenta cuando hay una). */
  help?: ReactNode
}

const SIGNS = [
  { sign: '+', icon: Plus, name: 'Sumar' },
  { sign: '-', icon: Minus, name: 'Restar' },
  { sign: '×', icon: X, name: 'Multiplicar' },
] as const

/** Campo de monto con calculadora visible (D7, G4): botones + − × y el resultado de la cuenta en vivo. */
export function AmountField({ label, value, onChange, help }: Props) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const append = (sign: string) => {
    const next = value + sign
    // El valor se dibuja y el cursor vuelve al final en el mismo toque: si esperara al cuadro
    // siguiente, una tecla en ese hueco caería en otra posición y cambiaría el monto (G11).
    flushSync(() => onChange(next))
    input.current?.focus()
    input.current?.setSelectionRange(next.length, next.length)
  }
  const result = value.trim() === '' ? null : evalAmount(value)
  const isCalc = /[+\-×*x]/i.test(value.trim())
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-1.5">
        <Input ref={input} id={id} value={value} onChange={(e) => onChange(e.target.value)} inputMode="text" autoComplete="off" autoCapitalize="none" />
        {SIGNS.map(({ sign, icon: Icon, name }) => (
          <button
            key={sign}
            type="button"
            title={name}
            aria-label={`${name} (${sign})`}
            onClick={() => append(sign)}
            className="grid size-11 shrink-0 place-items-center control rounded-lg border-input bg-card hover:bg-accent active:bg-accent"
          >
            <Icon className="size-4" />
          </button>
        ))}
      </div>
      <p className="min-h-4 text-[13px] text-muted-foreground">
        {result !== null && !result.ok ? (
          <span className="text-destructive">{result.message}</span>
        ) : result !== null && isCalc ? (
          <span>= {formatMoney(result.value.toString())}</span>
        ) : (
          help
        )}
      </p>
    </div>
  )
}
