import { describe, expect, it } from 'vitest'
import { fraseDePrevisao, textoValidade } from '@/lib/copy'
import type { PrevisaoProduto } from '@/types/metrics'

function criarPrevisaoBase(overrides: Partial<PrevisaoProduto> = {}): PrevisaoProduto {
  return {
    produtoId: 'p1',
    consumoDiario: {
      valor: 1,
      estrategia: 'direta',
      amostras: 10,
      diasDeHistorico: 30,
      numCiclosFechados: 0,
      desvioPadraoRelativo: 0.1,
    },
    diasDeCobertura: 20,
    dataPrevistaFim: new Date('2026-06-20T12:00:00Z'),
    pontoDeReposicao: 8,
    sugestaoDeCompra: 0,
    custoMensalEstimado: 30,
    confianca: 'media',
    estado: 'ok',
    ...overrides,
  }
}

describe('textoValidade', () => {
  it('formata lotes já vencidos corretamente', () => {
    expect(textoValidade(-5)).toBe('Venceu há 5 dias')
    expect(textoValidade(-1)).toBe('Venceu ontem')
  })

  it('formata lotes vencendo hoje, em 1 dia e no futuro', () => {
    expect(textoValidade(0)).toBe('Vence hoje')
    expect(textoValidade(1)).toBe('Vence em 1 dia')
    expect(textoValidade(7)).toBe('Vence em 7 dias')
  })
})

describe('fraseDePrevisao', () => {
  it('exibe vencimento passado sem mascarar como "Vence hoje"', () => {
    const prev = criarPrevisaoBase({ estado: 'critico', diasDeCobertura: 15 })
    expect(fraseDePrevisao(prev, -3)).toBe('Venceu há 3 dias')
    expect(fraseDePrevisao(prev, -1)).toBe('Venceu ontem')
  })

  it('exibe atenção de lote quando lote vence antes do estoque acabar', () => {
    const prev = criarPrevisaoBase({ estado: 'atencao', diasDeCobertura: 25 })
    expect(fraseDePrevisao(prev, 6)).toBe('Vence em 6 dias — hora de comprar')
  })

  it('retorna Acabou quando esgotado', () => {
    const prev = criarPrevisaoBase({ estado: 'esgotado', diasDeCobertura: 0 })
    expect(fraseDePrevisao(prev, -2)).toBe('Acabou')
  })
})
