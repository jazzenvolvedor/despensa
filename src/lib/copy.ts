import type { Confianca, EstadoAtencao, PrevisaoProduto } from '@/types/metrics'
import { formatarDataCurta } from './format'

export const ROTULO_ESTADO: Record<EstadoAtencao, string> = {
  esgotado: 'Esgotado',
  critico: 'Crítico',
  atencao: 'Atenção',
  ok: 'Em dia',
}

export const ROTULO_CONFIANCA: Record<Confianca, string> = {
  alta: 'Confiança alta',
  media: 'Confiança média',
  baixa: 'Confiança baixa',
  aprendendo: 'Aprendendo',
}

/** Texto amigável de validade para um lote (lida com vencidos, hoje, amanhã e futuro). */
export function textoValidade(dias: number): string {
  if (dias < -1) return `Venceu há ${Math.abs(dias)} dias`
  if (dias === -1) return 'Venceu ontem'
  if (dias === 0) return 'Vence hoje'
  if (dias === 1) return 'Vence em 1 dia'
  return `Vence em ${dias} dias`
}

/**
 * Frase curta no tom direto do spec: "Acaba em 2 dias", "Acaba em 9 dias —
 * hora de comprar", "Registre mais alguns usos para eu prever a duração".
 *
 * Quando o motivo do alerta é um lote vencendo antes do estoque acabar (a
 * classificação de estado considera as duas coisas), a frase acompanha o
 * motivo real em vez da cobertura — senão o texto contradiz o selo de estado.
 */
export function fraseDePrevisao(previsao: PrevisaoProduto, diasAteVencerLoteMaisProximo: number | null = null): string {
  if (previsao.estado === 'esgotado') return 'Acabou'

  const coberturaDias = previsao.diasDeCobertura !== null ? Math.round(previsao.diasDeCobertura) : null
  const loteEhOMotivo =
    diasAteVencerLoteMaisProximo !== null && (coberturaDias === null || diasAteVencerLoteMaisProximo < coberturaDias)

  if (loteEhOMotivo) {
    const base = textoValidade(diasAteVencerLoteMaisProximo)
    return previsao.estado === 'critico' ? base : `${base} — hora de comprar`
  }

  if (previsao.confianca === 'aprendendo') return 'Registre mais alguns usos para eu prever a duração'
  if (previsao.diasDeCobertura === null) return 'Sem previsão ainda'

  const dias = Math.max(0, Math.round(previsao.diasDeCobertura))
  const textoDias = dias === 0 ? 'hoje' : dias === 1 ? 'em 1 dia' : `em ${dias} dias`

  if (previsao.estado === 'critico') return `Acaba ${textoDias}`
  if (previsao.estado === 'atencao') return `Acaba ${textoDias} — hora de comprar`

  return previsao.dataPrevistaFim
    ? `Acaba ${textoDias}, por volta de ${formatarDataCurta(previsao.dataPrevistaFim)}`
    : `Acaba ${textoDias}`
}
