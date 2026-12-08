import { useState } from 'react'
import { cn } from '@/lib/cn'

interface ContadorProps {
  valor: number
  onAlterar: (novoValor: number) => void
  passo?: number
  min?: number
  unidade?: string
  className?: string
}

/** Ajuste de quantidade por stepper e por entrada direta (spec — tela Estoque). */
export function Contador({ valor, onAlterar, passo = 1, min = 0, unidade, className }: ContadorProps) {
  const [textoEditando, setTextoEditando] = useState<string | null>(null)

  function confirmarTexto() {
    if (textoEditando === null) return
    const numero = Number(textoEditando.replace(',', '.'))
    setTextoEditando(null)
    if (Number.isFinite(numero) && numero >= min) onAlterar(numero)
  }

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <button
        type="button"
        aria-label="Diminuir"
        disabled={valor <= min}
        onClick={() => onAlterar(Math.max(min, arredondar(valor - passo)))}
        className="flex h-11 w-11 items-center justify-center rounded-button border border-border bg-surface text-lg text-text active:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-40"
      >
        −
      </button>

      <input
        type="text"
        inputMode="decimal"
        aria-label="Quantidade"
        value={textoEditando ?? String(valor)}
        onChange={(e) => setTextoEditando(e.target.value.replace(/[^0-9.,]/g, ''))}
        onBlur={confirmarTexto}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
        className="h-11 w-20 rounded-button border border-border bg-surface text-center font-mono text-base tabular-nums text-text"
      />

      {unidade && <span className="font-mono text-sm text-text-muted">{unidade}</span>}

      <button
        type="button"
        aria-label="Aumentar"
        onClick={() => onAlterar(arredondar(valor + passo))}
        className="flex h-11 w-11 items-center justify-center rounded-button border border-border bg-surface text-lg text-text active:bg-surface-alt"
      >
        +
      </button>
    </div>
  )
}

function arredondar(valor: number): number {
  return Math.round(valor * 1000) / 1000
}
