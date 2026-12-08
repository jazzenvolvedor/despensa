import { cn } from '@/lib/cn'

interface Opcao {
  valor: string
  rotulo: string
}

interface SelecaoProps {
  valor: string
  onAlterar: (valor: string) => void
  opcoes: Opcao[]
  rotulo?: string
  className?: string
}

export function Selecao({ valor, onAlterar, opcoes, rotulo, className }: SelecaoProps) {
  return (
    <label className={cn('flex flex-col gap-1 font-body text-sm text-text-muted', className)}>
      {rotulo && <span>{rotulo}</span>}
      <select
        value={valor}
        onChange={(e) => onAlterar(e.target.value)}
        className="h-11 rounded-button border border-border bg-surface px-3 font-body text-base text-text sm:text-sm"
      >
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </label>
  )
}
