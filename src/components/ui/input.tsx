import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'control h-11 w-full min-w-0 rounded-lg border-input bg-card px-3 text-base placeholder:text-muted-foreground disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'control h-11 w-full min-w-0 rounded-lg border-input bg-card px-2 text-base',
        className,
      )}
      {...props}
    />
  )
}
