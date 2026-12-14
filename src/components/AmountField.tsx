import { Field } from '@/components/Field'
import { Input } from '@/components/ui/input'
import { evalAmount, formatMoney } from '@/lib/money'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

/** Campo de monto con calculadora (D7): muestra en vivo el resultado de la cuenta o por qué no se entiende. */
export function AmountField({ label, value, onChange, placeholder = 'Ej. 12.500 o 1500+2500' }: Props) {
  const result = value.trim() === '' ? null : evalAmount(value)
  const isCalc = /[+\-×*x]/i.test(value.trim())
  return (
    <Field
      label={label}
      hint={
        result === null ? undefined : !result.ok ? (
          <span className="text-destructive">{result.message}</span>
        ) : isCalc ? (
          <span>= {formatMoney(result.value.toString())}</span>
        ) : undefined
      }
    >
      <Input value={value} onChange={(e) => onChange(e.target.value)} inputMode="text" autoComplete="off" autoCapitalize="none" placeholder={placeholder} />
    </Field>
  )
}
