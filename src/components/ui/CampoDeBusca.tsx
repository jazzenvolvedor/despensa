import { cn } from '@/lib/cn'

interface CampoDeBuscaProps {
  valor: string
  onAlterar: (valor: string) => void
  placeholder?: string
  className?: string
}

export function CampoDeBusca({ valor, onAlterar, placeholder = 'Buscar produto', className }: CampoDeBuscaProps) {
  return (
    <input
      type="search"
      value={valor}
      onChange={(e) => onAlterar(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={cn(
        'h-11 w-full rounded-button border border-border bg-surface px-4 font-body text-sm text-text placeholder:text-text-muted',
        className,
      )}
    />
  )
}
