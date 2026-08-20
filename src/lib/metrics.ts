/**
 * Motor de métricas — puro, sem dependência de React, Zustand ou Dexie.
 * Toda função que precisa da data atual recebe `hoje: Date` injetado (nunca
 * `new Date()` internamente) para permanecer determinística em testes.
 */
import { addDays, differenceInCalendarDays, parseISO, startOfDay } from 'date-fns'
import type { Compra, CicloDeVidaRegistro, EventoConsumo, Lote, Produto } from '@/types/domain'
import {
  CONFIG_METRICAS_PADRAO,
  type Confianca,
  type ConfigMetricas,
  type ConsumoDiarioResultado,
  type EstadoAtencao,
  type PrevisaoProduto,
} from '@/types/metrics'

const ALPHA_PADRAO = 0.3
const JANELA_DIRETA_DIAS = 90
const MINIMO_DIAS_DIRETA = 14
const TAMANHO_BUCKET_DIAS = 7
const LIMITE_STDDEV_RELATIVO_ALTA = 0.25
const LIMITE_LOTE_CRITICO_DIAS = 3
const LIMITE_LOTE_ATENCAO_DIAS = 10

// ---------------------------------------------------------------------------
// Primitivas matemáticas
// ---------------------------------------------------------------------------

export function media(valores: number[]): number | null {
  if (valores.length === 0) return null
  return valores.reduce((soma, v) => soma + v, 0) / valores.length
}

export function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null
  const ordenados = [...valores].sort((a, b) => a - b)
  const meio = Math.floor(ordenados.length / 2)
  return ordenados.length % 2 === 0 ? (ordenados[meio - 1] + ordenados[meio]) / 2 : ordenados[meio]
}

/** Desvio padrão amostral (n-1). Requer ao menos 2 valores. */
export function desvioPadrao(valores: number[]): number | null {
  if (valores.length < 2) return null
  const m = media(valores) as number
  const somaQuadrados = valores.reduce((soma, v) => soma + (v - m) ** 2, 0)
  return Math.sqrt(somaQuadrados / (valores.length - 1))
}

/** Desvio padrão ÷ média. `null` quando não computável (poucas amostras ou média zero). */
export function desvioPadraoRelativo(valores: number[]): number | null {
  const m = media(valores)
  const dp = desvioPadrao(valores)
  if (m === null || dp === null || m === 0) return null
  return dp / m
}

/** Média móvel exponencial sobre uma série ordenada cronologicamente. */
export function ewma(serieCronologica: number[], alpha: number = ALPHA_PADRAO): number | null {
  if (serieCronologica.length === 0) return null
  let atual = serieCronologica[0]
  for (let i = 1; i < serieCronologica.length; i++) {
    atual = alpha * serieCronologica[i] + (1 - alpha) * atual
  }
  return atual
}

function paraData(iso: string): Date {
  return parseISO(iso)
}

// ---------------------------------------------------------------------------
// Estratégias de consumoDiario
// ---------------------------------------------------------------------------

/**
 * Estratégia 1 — direta: soma dos eventos de uso nos últimos 90 dias ÷ dias
 * observados, exigindo ao menos 14 dias de histórico. O EWMA é aplicado sobre
 * a taxa diária agregada em buckets semanais (não sobre o total bruto), para
 * que uma semana atípica não domine a estimativa.
 */
export function consumoDiretoPorEventos(
  eventos: EventoConsumo[],
  produtoId: string,
  hoje: Date,
): ConsumoDiarioResultado | null {
  const hojeDia = startOfDay(hoje)
  const limiteAntigo = addDays(hojeDia, -JANELA_DIRETA_DIAS)

  const eventosUso = eventos
    .filter((e) => e.produtoId === produtoId && e.tipo === 'uso')
    .map((e) => ({ evento: e, data: startOfDay(paraData(e.data)) }))
    .filter(({ data }) => data >= limiteAntigo && data <= hojeDia)
    .sort((a, b) => a.data.getTime() - b.data.getTime())

  if (eventosUso.length === 0) return null

  const primeiraData = eventosUso[0].data
  const diasObservados = differenceInCalendarDays(hojeDia, primeiraData)
  if (diasObservados < MINIMO_DIAS_DIRETA) return null

  const buckets: number[] = []
  for (let inicio = 0; inicio <= diasObservados; inicio += TAMANHO_BUCKET_DIAS) {
    const fim = Math.min(inicio + TAMANHO_BUCKET_DIAS, diasObservados + 1)
    const inicioData = addDays(primeiraData, inicio)
    const fimData = addDays(primeiraData, fim)
    const somaBucket = eventosUso
      .filter(({ data }) => data >= inicioData && data < fimData)
      .reduce((soma, { evento }) => soma + evento.quantidade, 0)
    const diasDoBucket = fim - inicio
    buckets.push(somaBucket / diasDoBucket)
  }

  return {
    valor: ewma(buckets),
    estrategia: 'direta',
    amostras: eventosUso.length,
    diasDeHistorico: diasObservados,
    numCiclosFechados: 0,
    desvioPadraoRelativo: desvioPadraoRelativo(buckets),
  }
}

/**
 * Estratégia 2 — por ciclo: usada quando o usuário só registra "abri" e
 * "acabou" (shampoo, detergente). `consumoDiario = tamanhoEmbalagem / duração`,
 * onde a duração é a série de `duracaoDias` dos ciclos fechados suavizada por
 * EWMA (recência) — a mediana é retida separadamente só para o cálculo de
 * confiança (robustez a outliers).
 */
export function consumoPorCiclos(
  ciclos: CicloDeVidaRegistro[],
  produtoId: string,
  tamanhoEmbalagem: number,
): ConsumoDiarioResultado | null {
  const fechados = ciclos
    .filter(
      (c): c is CicloDeVidaRegistro & { esgotadoEm: string; duracaoDias: number } =>
        c.produtoId === produtoId && c.esgotadoEm !== undefined && c.duracaoDias !== undefined && c.duracaoDias > 0,
    )
    .sort((a, b) => paraData(a.abertoEm).getTime() - paraData(b.abertoEm).getTime())

  if (fechados.length === 0 || tamanhoEmbalagem <= 0) return null

  const duracoes = fechados.map((c) => c.duracaoDias)
  const duracaoSuavizada = ewma(duracoes)
  if (duracaoSuavizada === null || duracaoSuavizada <= 0) return null

  const primeiroAbertoEm = paraData(fechados[0].abertoEm)
  const ultimoEsgotadoEm = paraData(fechados[fechados.length - 1].esgotadoEm)

  return {
    valor: tamanhoEmbalagem / duracaoSuavizada,
    estrategia: 'ciclo',
    amostras: fechados.length,
    diasDeHistorico: Math.max(differenceInCalendarDays(ultimoEsgotadoEm, primeiroAbertoEm), 0),
    numCiclosFechados: fechados.length,
    desvioPadraoRelativo: desvioPadraoRelativo(duracoes),
  }
}

/**
 * Estratégia 3 — por recompra: mediana (via EWMA de recência) do intervalo
 * entre compras consecutivas, mesma fórmula da estratégia 2.
 */
export function consumoPorRecompra(
  compras: Compra[],
  produtoId: string,
  tamanhoEmbalagem: number,
): ConsumoDiarioResultado | null {
  const doProduto = compras
    .filter((c) => c.produtoId === produtoId)
    .sort((a, b) => paraData(a.data).getTime() - paraData(b.data).getTime())

  if (doProduto.length < 2 || tamanhoEmbalagem <= 0) return null

  const intervalos: number[] = []
  for (let i = 1; i < doProduto.length; i++) {
    const dias = differenceInCalendarDays(paraData(doProduto[i].data), paraData(doProduto[i - 1].data))
    if (dias > 0) intervalos.push(dias)
  }
  if (intervalos.length === 0) return null

  const intervaloSuavizado = ewma(intervalos)
  if (intervaloSuavizado === null || intervaloSuavizado <= 0) return null

  return {
    valor: tamanhoEmbalagem / intervaloSuavizado,
    estrategia: 'recompra',
    amostras: doProduto.length,
    diasDeHistorico: differenceInCalendarDays(
      paraData(doProduto[doProduto.length - 1].data),
      paraData(doProduto[0].data),
    ),
    numCiclosFechados: 0,
    desvioPadraoRelativo: desvioPadraoRelativo(intervalos),
  }
}

export interface ParametrosConsumoDiario {
  eventos: EventoConsumo[]
  ciclos: CicloDeVidaRegistro[]
  compras: Compra[]
  produtoId: string
  tamanhoEmbalagem: number
  hoje?: Date
}

/** Cascata direta → ciclo → recompra → sem_dados. Nunca inventa um número. */
export function calcularConsumoDiario(params: ParametrosConsumoDiario): ConsumoDiarioResultado {
  const hoje = params.hoje ?? new Date()

  const direta = consumoDiretoPorEventos(params.eventos, params.produtoId, hoje)
  if (direta) return direta

  const ciclo = consumoPorCiclos(params.ciclos, params.produtoId, params.tamanhoEmbalagem)
  if (ciclo) return ciclo

  const recompra = consumoPorRecompra(params.compras, params.produtoId, params.tamanhoEmbalagem)
  if (recompra) return recompra

  return {
    valor: null,
    estrategia: 'sem_dados',
    amostras: 0,
    diasDeHistorico: 0,
    numCiclosFechados: 0,
    desvioPadraoRelativo: null,
  }
}

// ---------------------------------------------------------------------------
// Fórmulas derivadas
// ---------------------------------------------------------------------------

export function calcularDiasDeCobertura(quantidadeAtual: number, consumoDiario: number | null): number | null {
  if (consumoDiario === null || consumoDiario <= 0) return null
  return quantidadeAtual / consumoDiario
}

export function calcularDataPrevistaFim(hoje: Date, diasDeCobertura: number | null): Date | null {
  if (diasDeCobertura === null) return null
  return addDays(hoje, Math.round(diasDeCobertura))
}

export interface ParametrosPontoDeReposicao {
  consumoDiario: number | null
  leadTimeDias: number
  diasDeSeguranca: number
  /** quando presente, substitui o cálculo — é um override explícito do usuário */
  estoqueMinimoManual?: number
}

export function calcularPontoDeReposicao(params: ParametrosPontoDeReposicao): number | null {
  if (params.estoqueMinimoManual !== undefined) return params.estoqueMinimoManual
  if (params.consumoDiario === null) return null
  return params.consumoDiario * (params.leadTimeDias + params.diasDeSeguranca)
}

export interface ParametrosSugestaoDeCompra {
  tamanhoEmbalagem: number
  quantidadeAtual: number
  consumoDiario: number | null
  leadTimeDias: number
  diasDeSeguranca: number
  horizonteCompra: number
}

/**
 * consumoAlvo = consumoDiario × (leadTimeDias + diasDeSeguranca + horizonteCompra):
 * repõe até um nível que cobre o ponto de reposição MAIS a janela da lista de
 * compras, para o item não voltar a aparecer na lista logo em seguida.
 */
export function calcularSugestaoDeCompra(params: ParametrosSugestaoDeCompra): number {
  if (params.consumoDiario === null || params.consumoDiario <= 0 || params.tamanhoEmbalagem <= 0) return 0

  const consumoAlvo = params.consumoDiario * (params.leadTimeDias + params.diasDeSeguranca + params.horizonteCompra)
  const faltante = consumoAlvo - params.quantidadeAtual
  if (faltante <= 0) return 0

  return params.tamanhoEmbalagem * Math.ceil(faltante / params.tamanhoEmbalagem)
}

export function calcularCustoMensalEstimado(
  consumoDiario: number | null,
  precoMedio: number | undefined,
  tamanhoEmbalagem: number,
): number | null {
  if (consumoDiario === null || precoMedio === undefined || tamanhoEmbalagem <= 0) return null
  return consumoDiario * 30 * (precoMedio / tamanhoEmbalagem)
}

export function diasAteVencer(validade: string, hoje: Date): number {
  return differenceInCalendarDays(paraData(validade), hoje)
}

/** Menor `diasAteVencer` entre os lotes com validade definida, ou `null` se nenhum tiver. */
export function diasAteVencerMaisProximo(lotes: Lote[], hoje: Date): number | null {
  const dias = lotes.filter((l) => l.validade !== undefined).map((l) => diasAteVencer(l.validade as string, hoje))
  return dias.length > 0 ? Math.min(...dias) : null
}

// ---------------------------------------------------------------------------
// Confiança
// ---------------------------------------------------------------------------

export interface EvidenciaConfianca {
  numCiclosFechados: number
  diasDeEventos: number
  desvioPadraoRelativo: number | null
}

export function calcularConfianca(evidencia: EvidenciaConfianca): Confianca {
  const { numCiclosFechados, diasDeEventos, desvioPadraoRelativo: dpRelativo } = evidencia

  const elegivelAlta = numCiclosFechados >= 4 || diasDeEventos >= 60
  if (elegivelAlta) {
    const varianciaBaixa = dpRelativo !== null && dpRelativo < LIMITE_STDDEV_RELATIVO_ALTA
    return varianciaBaixa ? 'alta' : 'media'
  }

  const elegivelMedia = (numCiclosFechados >= 2 && numCiclosFechados <= 3) || (diasDeEventos >= 30 && diasDeEventos < 60)
  if (elegivelMedia) return 'media'

  const elegivelBaixa = numCiclosFechados === 1 || (diasDeEventos > 0 && diasDeEventos < 30)
  if (elegivelBaixa) return 'baixa'

  return 'aprendendo'
}

// ---------------------------------------------------------------------------
// Classificação e ordenação
// ---------------------------------------------------------------------------

export interface ParametrosClassificarEstado {
  quantidadeAtual: number
  diasDeCobertura: number | null
  pontoDeReposicao: number | null
  lotes: Lote[]
  leadTimeDias: number
  hoje: Date
}

export function classificarEstado(params: ParametrosClassificarEstado): EstadoAtencao {
  const { quantidadeAtual, diasDeCobertura, pontoDeReposicao, lotes, leadTimeDias, hoje } = params

  if (quantidadeAtual <= 0) return 'esgotado'

  const diasAteVencerLotes = lotes
    .filter((l): l is Lote & { validade: string } => l.validade !== undefined)
    .map((l) => diasAteVencer(l.validade, hoje))

  const loteCritico = diasAteVencerLotes.some((d) => d <= LIMITE_LOTE_CRITICO_DIAS)
  if ((diasDeCobertura !== null && diasDeCobertura <= leadTimeDias) || loteCritico) return 'critico'

  const loteAtencao = diasAteVencerLotes.some((d) => d <= LIMITE_LOTE_ATENCAO_DIAS)
  if ((pontoDeReposicao !== null && quantidadeAtual <= pontoDeReposicao) || loteAtencao) return 'atencao'

  return 'ok'
}

const ORDEM_ESTADO: Record<EstadoAtencao, number> = {
  esgotado: 0,
  critico: 1,
  atencao: 2,
  ok: 3,
}

/** esgotado → critico → atencao → ok; dentro do grupo, menor diasDeCobertura primeiro (nulls por último). */
export function ordenarProdutosPorAtencao(previsoes: PrevisaoProduto[]): PrevisaoProduto[] {
  return [...previsoes].sort((a, b) => {
    const diffEstado = ORDEM_ESTADO[a.estado] - ORDEM_ESTADO[b.estado]
    if (diffEstado !== 0) return diffEstado

    const coberturaA = a.diasDeCobertura ?? Number.POSITIVE_INFINITY
    const coberturaB = b.diasDeCobertura ?? Number.POSITIVE_INFINITY
    return coberturaA - coberturaB
  })
}

// ---------------------------------------------------------------------------
// Orquestrador
// ---------------------------------------------------------------------------

export interface ParametrosPrevisaoProduto {
  produto: Produto
  eventos: EventoConsumo[]
  lotes: Lote[]
  compras: Compra[]
  ciclos: CicloDeVidaRegistro[]
  config?: ConfigMetricas
  hoje?: Date
}

export function calcularPrevisaoProduto(params: ParametrosPrevisaoProduto): PrevisaoProduto {
  const hoje = params.hoje ?? new Date()
  const config = params.config ?? CONFIG_METRICAS_PADRAO
  const { produto, eventos, lotes, compras, ciclos } = params

  const lotesDoProduto = lotes.filter((l) => l.produtoId === produto.id)

  const consumoDiario = calcularConsumoDiario({
    eventos,
    ciclos,
    compras,
    produtoId: produto.id,
    tamanhoEmbalagem: produto.tamanhoEmbalagem,
    hoje,
  })

  const diasDeCobertura = calcularDiasDeCobertura(produto.quantidadeAtual, consumoDiario.valor)
  const dataPrevistaFim = calcularDataPrevistaFim(hoje, diasDeCobertura)
  const pontoDeReposicao = calcularPontoDeReposicao({
    consumoDiario: consumoDiario.valor,
    leadTimeDias: config.leadTimeDias,
    diasDeSeguranca: config.diasDeSeguranca,
    estoqueMinimoManual: produto.estoqueMinimoManual,
  })
  const sugestaoDeCompra = calcularSugestaoDeCompra({
    tamanhoEmbalagem: produto.tamanhoEmbalagem,
    quantidadeAtual: produto.quantidadeAtual,
    consumoDiario: consumoDiario.valor,
    leadTimeDias: config.leadTimeDias,
    diasDeSeguranca: config.diasDeSeguranca,
    horizonteCompra: config.horizonteCompra,
  })
  const custoMensalEstimado = calcularCustoMensalEstimado(consumoDiario.valor, produto.precoMedio, produto.tamanhoEmbalagem)
  const confianca = calcularConfianca({
    numCiclosFechados: consumoDiario.numCiclosFechados,
    diasDeEventos: consumoDiario.diasDeHistorico,
    desvioPadraoRelativo: consumoDiario.desvioPadraoRelativo,
  })
  const estado = classificarEstado({
    quantidadeAtual: produto.quantidadeAtual,
    diasDeCobertura,
    pontoDeReposicao,
    lotes: lotesDoProduto,
    leadTimeDias: config.leadTimeDias,
    hoje,
  })

  return {
    produtoId: produto.id,
    consumoDiario,
    diasDeCobertura,
    dataPrevistaFim,
    pontoDeReposicao,
    sugestaoDeCompra,
    custoMensalEstimado,
    confianca,
    estado,
  }
}
