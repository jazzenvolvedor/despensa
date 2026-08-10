import type { ReactNode } from 'react'
import { Gatinho } from '@/components/mascote/Gatinho'

interface EstadoVazioProps {
  titulo: string
  descricao?: string
  acao?: ReactNode
  /** false esconde o mascote — útil quando o cartão já é pequeno/denso */
  mascote?: boolean
  humorDoMascote?: 'feliz' | 'dormindo'
}

/** Estado vazio como convite, não tela em branco (spec — tela Hoje / Lista de compras). */
export function EstadoVazio({ titulo, descricao, acao, mascote = true, humorDoMascote = 'feliz' }: EstadoVazioProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      {mascote && <Gatinho humor={humorDoMascote} className="h-28 w-28" />}
      <p className="font-display text-lg font-extrabold text-text">{titulo}</p>
      {descricao && <p className="max-w-xs font-body text-sm text-text-muted">{descricao}</p>}
      {acao}
    </div>
  )
}
