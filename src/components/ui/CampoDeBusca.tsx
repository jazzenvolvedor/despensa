import { cn } from '@/lib/cn'

interface CampoDeBuscaProps {
  valor: string
  onAlterar: (valor: string) => void
  placeholder?: string
  className?: string
}

export function CampoDeBusca({ valor, onAlterar, placeholder = 'Buscar produto', className }: CampoDeBuscaProps) {
  return (
    <div className={cn('relative flex items-center', className)}>
      <input
        type="search"
        value={valor}
        onChange={(e) => onAlterar(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-button border border-border bg-surface px-4 pr-11 font-body text-base text-text placeholder:text-text-muted sm:text-sm"
      />
      {valor.length > 0 && (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => onAlterar('')}
          className="absolute right-0 flex h-11 w-11 items-center justify-center rounded-button text-lg text-text-muted hover:text-text"
        >
          ×
        </button>
      )}
    </div>
  )
}
