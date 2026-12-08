import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface ChipProps extends HTMLAttributes<HTMLSpanElement> {
  tom?: 'neutro' | 'primary' | 'ok' | 'warn' | 'danger'
  children: ReactNode
}

const estilosPorTom: Record<NonNullable<ChipProps['tom']>, string> = {
  neutro: 'bg-surface-alt text-text-muted',
  primary: 'bg-primary-soft text-primary-texto',
  ok: 'bg-surface-alt text-ok-texto',
  warn: 'bg-surface-alt text-warn-texto',
  danger: 'bg-surface-alt text-danger-texto',
}

export function Chip({ tom = 'neutro', className, children, ...props }: ChipProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-chip px-3 py-1 font-body text-xs font-bold',
        estilosPorTom[tom],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}

interface ChipSelecionavelProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selecionado?: boolean
  children: ReactNode
}

export function ChipSelecionavel({ selecionado = false, className, children, ...props }: ChipSelecionavelProps) {
  return (
    <button
      type="button"
      aria-pressed={selecionado}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-chip border px-3 py-1 font-body text-xs font-bold transition-colors active:opacity-80',
        selecionado ? 'border-primary bg-primary-soft text-primary-texto' : 'border-border bg-surface text-text-muted',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
