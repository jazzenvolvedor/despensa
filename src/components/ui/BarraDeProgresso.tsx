import { cn } from '@/lib/cn'

interface BarraDeProgressoProps {
  /** 0 a 1 */
  progresso: number
  tom?: 'ok' | 'warn' | 'danger'
  className?: string
}

const corPorTom: Record<NonNullable<BarraDeProgressoProps['tom']>, string> = {
  ok: 'bg-ok',
  warn: 'bg-warn',
  danger: 'bg-danger',
}

/** Transição de estado do produto anima em 400ms (spec — respeita prefers-reduced-motion via CSS global). */
export function BarraDeProgresso({ progresso, tom = 'ok', className }: BarraDeProgressoProps) {
  const largura = Math.max(0, Math.min(1, progresso)) * 100
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-chip bg-surface-alt', className)}>
      <div
        className={cn('h-full rounded-chip transition-[width] duration-[400ms] ease-out', corPorTom[tom])}
        style={{ width: `${largura}%` }}
      />
    </div>
  )
}
