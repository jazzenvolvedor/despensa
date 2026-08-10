import { describe, expect, it } from 'vitest'
import {
  calcularConfianca,
  calcularConsumoDiario,
  calcularCustoMensalEstimado,
  calcularDataPrevistaFim,
  calcularDiasDeCobertura,
  calcularPontoDeReposicao,
  calcularPrevisaoProduto,
  calcularSugestaoDeCompra,
  classificarEstado,
  consumoDiretoPorEventos,
  consumoPorCiclos,
  consumoPorRecompra,
  desvioPadrao,
  desvioPadraoRelativo,
  diasAteVencer,
  ewma,
  media,
  mediana,
  ordenarProdutosPorAtencao,
} from '@/lib/metrics'
import type { PrevisaoProduto } from '@/types/metrics'
import { criarCiclo, criarCompra, criarEvento, criarLote, criarProduto, diasAtras, diasDepois } from '@/test/fixtures/builders'

const HOJE = new Date('2026-08-10T12:00:00')

// ---------------------------------------------------------------------------
// Primitivas matemáticas
// ---------------------------------------------------------------------------

describe('media', () => {
  it('retorna null para lista vazia', () => {
    expect(media([])).toBeNull()
  })

  it('calcula a média aritmética', () => {
    expect(media([2, 4, 6])).toBeCloseTo(4)
  })
})

describe('mediana', () => {
  it('retorna null para lista vazia', () => {
    expect(mediana([])).toBeNull()
  })

  it('calcula a mediana com quantidade ímpar de valores', () => {
    expect(mediana([5, 1, 3])).toBe(3)
  })

  it('calcula a mediana com quantidade par de valores', () => {
    expect(mediana([1, 2, 3, 4])).toBe(2.5)
  })
})

describe('desvioPadrao', () => {
  it('retorna null com menos de 2 valores', () => {
    expect(desvioPadrao([])).toBeNull()
    expect(desvioPadrao([5])).toBeNull()
  })

  it('calcula o desvio padrão amostral (n-1)', () => {
    expect(desvioPadrao([2, 4])).toBeCloseTo(Math.SQRT2, 5)
  })
})

describe('desvioPadraoRelativo', () => {
  it('retorna null com menos de 2 valores', () => {
    expect(desvioPadraoRelativo([5])).toBeNull()
  })

  it('retorna null quando a média é zero', () => {
    expect(desvioPadraoRelativo([-1, 1])).toBeNull()
  })

  it('calcula desvio padrão dividido pela média', () => {
    expect(desvioPadraoRelativo([2, 4])).toBeCloseTo(Math.SQRT2 / 3, 5)
  })
})

describe('ewma', () => {
  it('retorna null para série vazia', () => {
    expect(ewma([])).toBeNull()
  })

  it('retorna o próprio valor para série de um elemento', () => {
    expect(ewma([42])).toBe(42)
  })

  it('aplica a média móvel exponencial com alpha=0.3', () => {
    // s0=10; s1=0.3*20+0.7*10=13; s2=0.3*30+0.7*13=18.1
    expect(ewma([10, 20, 30])).toBeCloseTo(18.1, 5)
  })

  it('aceita um alpha customizado', () => {
    // s0=10; s1=0.5*20+0.5*10=15
    expect(ewma([10, 20], 0.5)).toBeCloseTo(15, 5)
  })
})

// ---------------------------------------------------------------------------
// Estratégia 1 — direta
// ---------------------------------------------------------------------------

describe('consumoDiretoPorEventos', () => {
  it('retorna null sem eventos de uso', () => {
    const produto = criarProduto()
    expect(consumoDiretoPorEventos([], produto.id, HOJE)).toBeNull()
  })

  it('retorna null com menos de 14 dias de histórico', () => {
    const produtoId = 'p1'
    const eventos = [
      criarEvento({ produtoId, data: diasAtras(HOJE, 5), quantidade: 1 }),
      criarEvento({ produtoId, data: diasAtras(HOJE, 0), quantidade: 1 }),
    ]
    expect(consumoDiretoPorEventos(eventos, produtoId, HOJE)).toBeNull()
  })

  it('ignora eventos de outros produtos e de outros tipos', () => {
    const produtoId = 'p1'
    const eventos = [
      criarEvento({ produtoId: 'outro-produto', data: diasAtras(HOJE, 20), quantidade: 100 }),
      criarEvento({ produtoId, data: diasAtras(HOJE, 20), quantidade: 100, tipo: 'ajuste_inventario' }),
    ]
    expect(consumoDiretoPorEventos(eventos, produtoId, HOJE)).toBeNull()
  })

  it('exclui eventos com mais de 90 dias e ancora diasObservados no primeiro evento incluído', () => {
    const produtoId = 'p1'
    const eventos = [
      criarEvento({ produtoId, data: diasAtras(HOJE, 100), quantidade: 999 }), // fora da janela
      criarEvento({ produtoId, data: diasAtras(HOJE, 20), quantidade: 2 }),
      criarEvento({ produtoId, data: diasAtras(HOJE, 0), quantidade: 2 }),
    ]
    const resultado = consumoDiretoPorEventos(eventos, produtoId, HOJE)
    expect(resultado).not.toBeNull()
    expect(resultado!.diasDeHistorico).toBe(20)
    expect(resultado!.amostras).toBe(2)
  })

  it('calcula uma taxa constante corretamente (série sem variação)', () => {
    const produtoId = 'p1'
    const eventos = Array.from({ length: 30 }, (_, diasDesdeInicio) =>
      criarEvento({
        produtoId,
        data: diasAtras(HOJE, 29 - diasDesdeInicio),
        quantidade: 0.2,
      }),
    )
    const resultado = consumoDiretoPorEventos(eventos, produtoId, HOJE)
    expect(resultado).not.toBeNull()
    expect(resultado!.valor).toBeCloseTo(0.2, 5)
    expect(resultado!.diasDeHistorico).toBe(29)
    expect(resultado!.amostras).toBe(30)
    expect(resultado!.desvioPadraoRelativo).toBeCloseTo(0, 5)
  })

  it('o EWMA por bucket semanal evita que uma semana atípica domine a média simples', () => {
    const produtoId = 'p1'
    const eventos = Array.from({ length: 42 }, (_, diasDesdeInicio) => {
      const bucket = Math.floor(diasDesdeInicio / 7)
      const quantidade = bucket === 2 ? 1.0 : 0.1 // semana de pico no meio do período, não a mais recente
      return criarEvento({
        produtoId,
        data: diasAtras(HOJE, 41 - diasDesdeInicio),
        quantidade,
      })
    })

    const resultado = consumoDiretoPorEventos(eventos, produtoId, HOJE)
    expect(resultado).not.toBeNull()

    const mediaSimples = (0.1 * 7 * 5 + 1.0 * 7) / 41
    expect(mediaSimples).toBeCloseTo(0.2561, 4)

    // s0=0.1 s1=0.1 s2=0.3*1+0.7*0.1=0.37 s3=0.289 s4=0.2323 s5=0.19261
    expect(resultado!.valor).toBeCloseTo(0.19261, 4)
    expect(resultado!.valor!).toBeLessThan(mediaSimples)
  })
})

// ---------------------------------------------------------------------------
// Estratégia 2 — por ciclo
// ---------------------------------------------------------------------------

describe('consumoPorCiclos', () => {
  it('retorna null sem ciclos fechados', () => {
    const produtoId = 'p1'
    const ciclos = [criarCiclo({ produtoId, abertoEm: diasAtras(HOJE, 10) })] // ainda aberto
    expect(consumoPorCiclos(ciclos, produtoId, 300)).toBeNull()
  })

  it('retorna null quando tamanhoEmbalagem é inválido', () => {
    const produtoId = 'p1'
    const ciclos = [
      criarCiclo({ produtoId, abertoEm: diasAtras(HOJE, 30), esgotadoEm: diasAtras(HOJE, 0), duracaoDias: 30 }),
    ]
    expect(consumoPorCiclos(ciclos, produtoId, 0)).toBeNull()
  })

  it('calcula consumoDiario = tamanhoEmbalagem / duração com um único ciclo fechado', () => {
    const produtoId = 'p1'
    const ciclos = [
      criarCiclo({ produtoId, abertoEm: diasAtras(HOJE, 30), esgotadoEm: diasAtras(HOJE, 0), duracaoDias: 30 }),
    ]
    const resultado = consumoPorCiclos(ciclos, produtoId, 300)
    expect(resultado).not.toBeNull()
    expect(resultado!.valor).toBeCloseTo(10, 5)
    expect(resultado!.numCiclosFechados).toBe(1)
  })

  it('pondera a duração por recência (EWMA), divergindo da mediana simples', () => {
    const produtoId = 'p1'
    // durações cronológicas: 20, 20, 20, 40 — a mais recente é bem mais longa
    const duracoes = [20, 20, 20, 40]
    let cursor = 0
    const ciclos = duracoes.map((d) => {
      const abertoEm = diasAtras(HOJE, 130 - cursor)
      cursor += d
      const esgotadoEm = diasAtras(HOJE, 130 - cursor)
      return criarCiclo({ produtoId, abertoEm, esgotadoEm, duracaoDias: d })
    })

    const resultado = consumoPorCiclos(ciclos, produtoId, 520)
    expect(resultado).not.toBeNull()
    expect(mediana(duracoes)).toBe(20)
    // s0=20 s1=20 s2=20 s3=0.3*40+0.7*20=26
    expect(resultado!.valor).toBeCloseTo(520 / 26, 5)
    expect(resultado!.valor).not.toBeCloseTo(520 / 20, 2)
  })

  it('ignora ciclos ainda abertos ao lado de ciclos fechados', () => {
    const produtoId = 'p1'
    const ciclos = [
      criarCiclo({ produtoId, abertoEm: diasAtras(HOJE, 30), esgotadoEm: diasAtras(HOJE, 0), duracaoDias: 30 }),
      criarCiclo({ produtoId, abertoEm: diasAtras(HOJE, 5) }), // ainda aberto, sem esgotadoEm
    ]
    const resultado = consumoPorCiclos(ciclos, produtoId, 300)
    expect(resultado!.numCiclosFechados).toBe(1)
  })
})

// ---------------------------------------------------------------------------
// Estratégia 3 — por recompra
// ---------------------------------------------------------------------------

describe('consumoPorRecompra', () => {
  it('retorna null sem compras', () => {
    expect(consumoPorRecompra([], 'p1', 1)).toBeNull()
  })

  it('retorna null com apenas uma compra', () => {
    const compras = [criarCompra({ produtoId: 'p1', data: diasAtras(HOJE, 10) })]
    expect(consumoPorRecompra(compras, 'p1', 1)).toBeNull()
  })

  it('calcula consumoDiario a partir do intervalo mediano/suavizado entre compras', () => {
    const produtoId = 'p1'
    const compras = [
      criarCompra({ produtoId, data: diasAtras(HOJE, 60) }),
      criarCompra({ produtoId, data: diasAtras(HOJE, 30) }),
      criarCompra({ produtoId, data: diasAtras(HOJE, 0) }),
    ]
    // intervalos: 30, 30 -> ewma constante = 30
    const resultado = consumoPorRecompra(compras, produtoId, 300)
    expect(resultado).not.toBeNull()
    expect(resultado!.valor).toBeCloseTo(10, 5)
    expect(resultado!.amostras).toBe(3)
  })

  it('ignora intervalos de dias iguais (compras duplicadas no mesmo dia)', () => {
    const produtoId = 'p1'
    const compras = [
      criarCompra({ produtoId, data: diasAtras(HOJE, 30) }),
      criarCompra({ produtoId, data: diasAtras(HOJE, 30) }), // mesma data — intervalo 0, ignorado
      criarCompra({ produtoId, data: diasAtras(HOJE, 0) }),
    ]
    const resultado = consumoPorRecompra(compras, produtoId, 300)
    expect(resultado).not.toBeNull()
    expect(resultado!.valor).toBeCloseTo(10, 5)
  })

  it('retorna null quando todas as compras caem no mesmo dia', () => {
    const produtoId = 'p1'
    const compras = [
      criarCompra({ produtoId, data: diasAtras(HOJE, 0) }),
      criarCompra({ produtoId, data: diasAtras(HOJE, 0) }),
    ]
    expect(consumoPorRecompra(compras, produtoId, 300)).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Cascata calcularConsumoDiario
// ---------------------------------------------------------------------------

describe('calcularConsumoDiario', () => {
  it('prioriza a estratégia direta mesmo quando ciclos e compras também existem', () => {
    const produtoId = 'p1'
    const eventos = Array.from({ length: 20 }, (_, i) =>
      criarEvento({ produtoId, data: diasAtras(HOJE, 19 - i), quantidade: 1 }),
    )
    const ciclos = [
      criarCiclo({ produtoId, abertoEm: diasAtras(HOJE, 30), esgotadoEm: diasAtras(HOJE, 0), duracaoDias: 30 }),
    ]
    const compras = [
      criarCompra({ produtoId, data: diasAtras(HOJE, 60) }),
      criarCompra({ produtoId, data: diasAtras(HOJE, 0) }),
    ]

    const resultado = calcularConsumoDiario({
      eventos,
      ciclos,
      compras,
      produtoId,
      tamanhoEmbalagem: 300,
      hoje: HOJE,
    })
    expect(resultado.estrategia).toBe('direta')
  })

  it('cai para a estratégia por ciclo quando não há eventos diretos suficientes', () => {
    const produtoId = 'p1'
    const ciclos = [
      criarCiclo({ produtoId, abertoEm: diasAtras(HOJE, 30), esgotadoEm: diasAtras(HOJE, 0), duracaoDias: 30 }),
    ]
    const resultado = calcularConsumoDiario({
      eventos: [],
      ciclos,
      compras: [],
      produtoId,
      tamanhoEmbalagem: 300,
      hoje: HOJE,
    })
    expect(resultado.estrategia).toBe('ciclo')
  })

  it('cai para a estratégia por recompra quando só há histórico de compras', () => {
    const produtoId = 'p1'
    const compras = [
      criarCompra({ produtoId, data: diasAtras(HOJE, 60) }),
      criarCompra({ produtoId, data: diasAtras(HOJE, 0) }),
    ]
    const resultado = calcularConsumoDiario({
      eventos: [],
      ciclos: [],
      compras,
      produtoId,
      tamanhoEmbalagem: 300,
      hoje: HOJE,
    })
    expect(resultado.estrategia).toBe('recompra')
  })

  it('retorna sem_dados/null quando não há nenhuma evidência', () => {
    const resultado = calcularConsumoDiario({
      eventos: [],
      ciclos: [],
      compras: [],
      produtoId: 'p1',
      tamanhoEmbalagem: 300,
      hoje: HOJE,
    })
    expect(resultado.estrategia).toBe('sem_dados')
    expect(resultado.valor).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Fórmulas derivadas
// ---------------------------------------------------------------------------

describe('calcularDiasDeCobertura', () => {
  it('retorna null quando consumoDiario é null', () => {
    expect(calcularDiasDeCobertura(10, null)).toBeNull()
  })

  it('retorna null quando consumoDiario é zero ou negativo', () => {
    expect(calcularDiasDeCobertura(10, 0)).toBeNull()
  })

  it('divide quantidadeAtual por consumoDiario', () => {
    expect(calcularDiasDeCobertura(10, 2)).toBe(5)
  })
})

describe('calcularDataPrevistaFim', () => {
  it('retorna null quando diasDeCobertura é null', () => {
    expect(calcularDataPrevistaFim(HOJE, null)).toBeNull()
  })

  it('soma diasDeCobertura (arredondado) a partir de hoje', () => {
    const resultado = calcularDataPrevistaFim(HOJE, 5.4)
    expect(resultado).not.toBeNull()
    expect(diasAteVencer(resultado!.toISOString(), HOJE)).toBe(5)
  })
})

describe('calcularPontoDeReposicao', () => {
  it('retorna null quando consumoDiario é null e não há override manual', () => {
    expect(calcularPontoDeReposicao({ consumoDiario: null, leadTimeDias: 3, diasDeSeguranca: 5 })).toBeNull()
  })

  it('calcula consumoDiario * (leadTimeDias + diasDeSeguranca)', () => {
    expect(calcularPontoDeReposicao({ consumoDiario: 2, leadTimeDias: 3, diasDeSeguranca: 5 })).toBe(16)
  })

  it('estoqueMinimoManual substitui o cálculo quando presente', () => {
    expect(
      calcularPontoDeReposicao({ consumoDiario: null, leadTimeDias: 3, diasDeSeguranca: 5, estoqueMinimoManual: 2 }),
    ).toBe(2)
    expect(
      calcularPontoDeReposicao({ consumoDiario: 100, leadTimeDias: 3, diasDeSeguranca: 5, estoqueMinimoManual: 2 }),
    ).toBe(2)
  })
})

describe('calcularSugestaoDeCompra', () => {
  const base = { tamanhoEmbalagem: 5, leadTimeDias: 3, diasDeSeguranca: 5, horizonteCompra: 14 }

  it('retorna 0 quando consumoDiario é null — nunca inventa uma quantidade', () => {
    expect(calcularSugestaoDeCompra({ ...base, consumoDiario: null, quantidadeAtual: 0 })).toBe(0)
  })

  it('retorna 0 quando o estoque atual já cobre o consumoAlvo', () => {
    expect(calcularSugestaoDeCompra({ ...base, consumoDiario: 0.1, quantidadeAtual: 100 })).toBe(0)
  })

  it('arredonda para cima em múltiplos de tamanhoEmbalagem', () => {
    // consumoAlvo = 1 * (3+5+14) = 22; faltante = 22 - 2 = 20; ceil(20/5)*5 = 20
    const resultado = calcularSugestaoDeCompra({ ...base, consumoDiario: 1, quantidadeAtual: 2 })
    expect(resultado).toBe(20)
  })
})

describe('calcularCustoMensalEstimado', () => {
  it('retorna null quando consumoDiario é null', () => {
    expect(calcularCustoMensalEstimado(null, 10, 5)).toBeNull()
  })

  it('retorna null quando precoMedio está ausente', () => {
    expect(calcularCustoMensalEstimado(1, undefined, 5)).toBeNull()
  })

  it('calcula consumoDiario * 30 * (precoMedio / tamanhoEmbalagem)', () => {
    expect(calcularCustoMensalEstimado(1, 25, 5)).toBeCloseTo(150, 5)
  })
})

describe('diasAteVencer', () => {
  it('calcula dias até uma data futura', () => {
    expect(diasAteVencer(diasDepois(HOJE, 5), HOJE)).toBe(5)
  })

  it('retorna número negativo para datas já vencidas', () => {
    expect(diasAteVencer(diasAtras(HOJE, 3), HOJE)).toBe(-3)
  })
})

// ---------------------------------------------------------------------------
// Confiança
// ---------------------------------------------------------------------------

describe('calcularConfianca', () => {
  it('alta com exatamente 4 ciclos fechados e baixa variância', () => {
    expect(calcularConfianca({ numCiclosFechados: 4, diasDeEventos: 0, desvioPadraoRelativo: 0.1 })).toBe('alta')
  })

  it('alta é rebaixada para média quando a variância é alta', () => {
    expect(calcularConfianca({ numCiclosFechados: 4, diasDeEventos: 0, desvioPadraoRelativo: 0.25 })).toBe('media')
    expect(calcularConfianca({ numCiclosFechados: 4, diasDeEventos: 0, desvioPadraoRelativo: null })).toBe('media')
  })

  it('alta com exatamente 60 dias de eventos e baixa variância', () => {
    expect(calcularConfianca({ numCiclosFechados: 0, diasDeEventos: 60, desvioPadraoRelativo: 0.1 })).toBe('alta')
  })

  it('média com 2 a 3 ciclos fechados', () => {
    expect(calcularConfianca({ numCiclosFechados: 2, diasDeEventos: 0, desvioPadraoRelativo: null })).toBe('media')
    expect(calcularConfianca({ numCiclosFechados: 3, diasDeEventos: 0, desvioPadraoRelativo: null })).toBe('media')
  })

  it('média com 30 a 59 dias de eventos', () => {
    expect(calcularConfianca({ numCiclosFechados: 0, diasDeEventos: 30, desvioPadraoRelativo: null })).toBe('media')
    expect(calcularConfianca({ numCiclosFechados: 0, diasDeEventos: 59, desvioPadraoRelativo: null })).toBe('media')
  })

  it('baixa com exatamente 1 ciclo fechado', () => {
    expect(calcularConfianca({ numCiclosFechados: 1, diasDeEventos: 0, desvioPadraoRelativo: null })).toBe('baixa')
  })

  it('baixa com menos de 30 dias de eventos', () => {
    expect(calcularConfianca({ numCiclosFechados: 0, diasDeEventos: 29, desvioPadraoRelativo: null })).toBe('baixa')
  })

  it('aprendendo sem nenhuma evidência', () => {
    expect(calcularConfianca({ numCiclosFechados: 0, diasDeEventos: 0, desvioPadraoRelativo: null })).toBe(
      'aprendendo',
    )
  })
})

// ---------------------------------------------------------------------------
// Classificação de atenção
// ---------------------------------------------------------------------------

describe('classificarEstado', () => {
  const base = { pontoDeReposicao: null, lotes: [], leadTimeDias: 3, hoje: HOJE }

  it('esgotado quando quantidadeAtual é zero, independentemente de outros dados', () => {
    expect(classificarEstado({ ...base, quantidadeAtual: 0, diasDeCobertura: 100 })).toBe('esgotado')
  })

  it('critico quando diasDeCobertura é exatamente leadTimeDias (fronteira)', () => {
    expect(classificarEstado({ ...base, quantidadeAtual: 5, diasDeCobertura: 3 })).toBe('critico')
  })

  it('não é critico quando diasDeCobertura está logo acima de leadTimeDias', () => {
    expect(classificarEstado({ ...base, quantidadeAtual: 5, diasDeCobertura: 3.5 })).not.toBe('critico')
  })

  it('critico quando um lote vence em exatamente 3 dias', () => {
    const lotes = [criarLote({ produtoId: 'p1', validade: diasDepois(HOJE, 3) })]
    expect(classificarEstado({ ...base, quantidadeAtual: 5, diasDeCobertura: null, lotes })).toBe('critico')
  })

  it('atencao quando quantidadeAtual é exatamente igual ao pontoDeReposicao (fronteira)', () => {
    expect(
      classificarEstado({ ...base, quantidadeAtual: 10, diasDeCobertura: 20, pontoDeReposicao: 10 }),
    ).toBe('atencao')
  })

  it('atencao quando um lote vence em exatamente 10 dias', () => {
    const lotes = [criarLote({ produtoId: 'p1', validade: diasDepois(HOJE, 10) })]
    expect(classificarEstado({ ...base, quantidadeAtual: 5, diasDeCobertura: null, lotes })).toBe('atencao')
  })

  it('ok quando nada é acionado, mesmo sem previsão (produto novo sem histórico)', () => {
    expect(classificarEstado({ ...base, quantidadeAtual: 5, diasDeCobertura: null })).toBe('ok')
  })

  it('ok quando o lote vence além dos limites de alerta', () => {
    const lotes = [criarLote({ produtoId: 'p1', validade: diasDepois(HOJE, 11) })]
    expect(classificarEstado({ ...base, quantidadeAtual: 100, diasDeCobertura: 200, lotes })).toBe('ok')
  })
})

describe('ordenarProdutosPorAtencao', () => {
  function criarPrevisao(estado: PrevisaoProduto['estado'], diasDeCobertura: number | null): PrevisaoProduto {
    return {
      produtoId: `${estado}-${diasDeCobertura}`,
      consumoDiario: {
        valor: null,
        estrategia: 'sem_dados',
        amostras: 0,
        diasDeHistorico: 0,
        numCiclosFechados: 0,
        desvioPadraoRelativo: null,
      },
      diasDeCobertura,
      dataPrevistaFim: null,
      pontoDeReposicao: null,
      sugestaoDeCompra: 0,
      custoMensalEstimado: null,
      confianca: 'aprendendo',
      estado,
    }
  }

  it('ordena por grupo de estado e depois por diasDeCobertura crescente, nulls por último', () => {
    const entrada = [
      criarPrevisao('ok', 5),
      criarPrevisao('critico', 2),
      criarPrevisao('atencao', null),
      criarPrevisao('esgotado', null),
      criarPrevisao('critico', 1),
      criarPrevisao('atencao', 8),
    ]

    const ordenado = ordenarProdutosPorAtencao(entrada)
    expect(ordenado.map((p) => p.estado)).toEqual(['esgotado', 'critico', 'critico', 'atencao', 'atencao', 'ok'])
    expect(ordenado[1].diasDeCobertura).toBe(1)
    expect(ordenado[2].diasDeCobertura).toBe(2)
    expect(ordenado[3].diasDeCobertura).toBe(8)
    expect(ordenado[4].diasDeCobertura).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// Orquestrador — calcularPrevisaoProduto
// ---------------------------------------------------------------------------

describe('calcularPrevisaoProduto', () => {
  it('resolve um produto novo sem nenhum histórico sem lançar erro', () => {
    const produto = criarProduto({ quantidadeAtual: 5 })
    const previsao = calcularPrevisaoProduto({
      produto,
      eventos: [],
      lotes: [],
      compras: [],
      ciclos: [],
      hoje: HOJE,
    })

    expect(previsao.consumoDiario.valor).toBeNull()
    expect(previsao.diasDeCobertura).toBeNull()
    expect(previsao.dataPrevistaFim).toBeNull()
    expect(previsao.pontoDeReposicao).toBeNull()
    expect(previsao.sugestaoDeCompra).toBe(0)
    expect(previsao.custoMensalEstimado).toBeNull()
    expect(previsao.confianca).toBe('aprendendo')
    expect(previsao.estado).toBe('ok')
  })

  it('produto novo com quantidadeAtual zero é esgotado, mesmo sem histórico', () => {
    const produto = criarProduto({ quantidadeAtual: 0 })
    const previsao = calcularPrevisaoProduto({ produto, eventos: [], lotes: [], compras: [], ciclos: [], hoje: HOJE })
    expect(previsao.estado).toBe('esgotado')
  })

  it('estoqueMinimoManual do produto substitui o pontoDeReposicao calculado', () => {
    const produto = criarProduto({ quantidadeAtual: 5, estoqueMinimoManual: 2 })
    const previsao = calcularPrevisaoProduto({ produto, eventos: [], lotes: [], compras: [], ciclos: [], hoje: HOJE })
    expect(previsao.pontoDeReposicao).toBe(2)
  })

  it('fluxo completo com eventos diretos produz previsão e estado consistentes', () => {
    const produto = criarProduto({ id: 'arroz', tamanhoEmbalagem: 5, quantidadeAtual: 1, precoMedio: 25 })
    const eventos = Array.from({ length: 30 }, (_, i) =>
      criarEvento({ produtoId: produto.id, data: diasAtras(HOJE, 29 - i), quantidade: 0.15 }),
    )

    const previsao = calcularPrevisaoProduto({
      produto,
      eventos,
      lotes: [],
      compras: [],
      ciclos: [],
      hoje: HOJE,
    })

    expect(previsao.consumoDiario.estrategia).toBe('direta')
    expect(previsao.diasDeCobertura).toBeCloseTo(1 / 0.15, 1)
    expect(previsao.custoMensalEstimado).not.toBeNull()
    // diasDeCobertura (~6.7) <= leadTimeDias padrão (3)? não — então não é critico por cobertura
    expect(previsao.estado).not.toBe('esgotado')
  })

  it('usa a data atual real quando hoje não é informado', () => {
    const produto = criarProduto({ quantidadeAtual: 5 })
    expect(() =>
      calcularPrevisaoProduto({ produto, eventos: [], lotes: [], compras: [], ciclos: [] }),
    ).not.toThrow()
  })
})
