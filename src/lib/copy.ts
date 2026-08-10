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
    const dias = Math.max(0, diasAteVencerLoteMaisProximo)
    const textoDias = dias === 0 ? 'hoje' : dias === 1 ? 'em 1 dia' : `em ${dias} dias`
    return previsao.estado === 'critico' ? `Vence ${textoDias}` : `Vence ${textoDias} — hora de comprar`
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
