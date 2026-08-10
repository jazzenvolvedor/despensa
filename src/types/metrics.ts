export type Confianca = 'alta' | 'media' | 'baixa' | 'aprendendo'

export type EstadoAtencao = 'esgotado' | 'critico' | 'atencao' | 'ok'

export type EstrategiaConsumo = 'direta' | 'ciclo' | 'recompra' | 'sem_dados'

export interface ConfigMetricas {
  leadTimeDias: number
  diasDeSeguranca: number
  horizonteCompra: number
}

export const CONFIG_METRICAS_PADRAO: ConfigMetricas = {
  leadTimeDias: 3,
  diasDeSeguranca: 5,
  horizonteCompra: 14,
}

/** Resultado de uma das estratégias de cálculo de consumoDiario, com a evidência usada. */
export interface ConsumoDiarioResultado {
  valor: number | null
  estrategia: EstrategiaConsumo
  /** número de eventos/ciclos/compras usados na estimativa */
  amostras: number
  /** intervalo de dias coberto pela evidência usada */
  diasDeHistorico: number
  /** só relevante para a estratégia 'ciclo' */
  numCiclosFechados: number
  /** desvio padrão ÷ média da série de observações; null quando não computável */
  desvioPadraoRelativo: number | null
}

export interface PrevisaoProduto {
  produtoId: string
  consumoDiario: ConsumoDiarioResultado
  diasDeCobertura: number | null
  dataPrevistaFim: Date | null
  pontoDeReposicao: number | null
  sugestaoDeCompra: number
  custoMensalEstimado: number | null
  confianca: Confianca
  estado: EstadoAtencao
}
