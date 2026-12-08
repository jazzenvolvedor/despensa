import { beforeEach, describe, expect, it } from 'vitest'
import { consumirDosLotes, useDespensaStore } from '@/store/useDespensaStore'
import type { Lote } from '@/types/domain'

describe('consumirDosLotes (FEFO)', () => {
  it('consome primeiro do lote com validade mais próxima e atravessa múltiplos lotes', () => {
    const lotes: Lote[] = [
      { id: 'sem-val', produtoId: 'p1', quantidade: 2 },
      { id: 'vence-depois', produtoId: 'p1', quantidade: 3, validade: '2026-08-01' },
      { id: 'vence-antes', produtoId: 'p1', quantidade: 1, validade: '2026-07-01' },
    ]

    const { atualizados, removidosIds } = consumirDosLotes(lotes, 2.5)
    expect(removidosIds).toEqual(['vence-antes'])
    expect(atualizados).toEqual([{ id: 'vence-depois', produtoId: 'p1', quantidade: 1.5, validade: '2026-08-01' }])
  })
})

describe('useDespensaStore — invariantes de estoque e lotes', () => {
  beforeEach(async () => {
    await useDespensaStore.getState().apagarTodosOsDados()
  })

  it('registrarUso abate dos lotes em ordem FEFO e recusa quando estoque está zerado', async () => {
    const store = useDespensaStore.getState()
    const produto = await store.criarProduto({
      nome: 'Leite',
      categoria: 'Bebidas',
      local: 'Geladeira',
      unidade: 'L',
      tamanhoEmbalagem: 1,
      quantidadeAtual: 3,
      perecivel: true,
    })

    await store.substituirLotesDoProduto(produto.id, [
      { marca: 'Marca A', quantidade: 1, validade: '2026-06-10' },
      { marca: 'Marca B', quantidade: 2, validade: '2026-06-20' },
    ])

    const ok1 = await useDespensaStore.getState().registrarUso(produto.id, 1.5)
    expect(ok1).toBe(true)

    const estado = useDespensaStore.getState()
    expect(estado.produtos[produto.id].quantidadeAtual).toBe(1.5)
    const lotesRestantes = Object.values(estado.lotes).filter((l) => l.produtoId === produto.id)
    expect(lotesRestantes).toHaveLength(1)
    expect(lotesRestantes[0].marca).toBe('Marca B')
    expect(lotesRestantes[0].quantidade).toBe(1.5)

    // Consome o restante e tenta consumir com estoque zerado
    await useDespensaStore.getState().registrarUso(produto.id, 1.5)
    const okVazio = await useDespensaStore.getState().registrarUso(produto.id, 1)
    expect(okVazio).toBe(false)
    expect(useDespensaStore.getState().produtos[produto.id].quantidadeAtual).toBe(0)
  })

  it('abrirNovaEmbalagem retorna false com estoque zero e atravessa lotes quando necessário', async () => {
    const store = useDespensaStore.getState()
    const produto = await store.criarProduto({
      nome: 'Arroz',
      categoria: 'Alimentos',
      local: 'Despensa',
      unidade: 'kg',
      tamanhoEmbalagem: 2,
      quantidadeAtual: 3,
      perecivel: true,
    })

    await store.substituirLotesDoProduto(produto.id, [
      { marca: 'A', quantidade: 1, validade: '2026-07-01' },
      { marca: 'B', quantidade: 2, validade: '2026-08-01' },
    ])

    const abriu = await useDespensaStore.getState().abrirNovaEmbalagem(produto.id, new Date('2026-06-01T12:00:00Z'))
    expect(abriu).toBe(true)

    const estado = useDespensaStore.getState()
    expect(estado.produtos[produto.id].quantidadeAtual).toBe(1)
    const lotesRestantes = Object.values(estado.lotes).filter((l) => l.produtoId === produto.id)
    expect(lotesRestantes).toHaveLength(1)
    expect(lotesRestantes[0].marca).toBe('B')
    expect(lotesRestantes[0].quantidade).toBe(1)

    // Abre o resto e tenta abrir novamente com 0
    await useDespensaStore.getState().abrirNovaEmbalagem(produto.id, new Date('2026-06-15T12:00:00Z'))
    const abriuVazio = await useDespensaStore.getState().abrirNovaEmbalagem(produto.id, new Date('2026-06-16T12:00:00Z'))
    expect(abriuVazio).toBe(false)
  })

  it('finalizarListaDeCompras preserva soma de lotes quando o produto já usa lotes', async () => {
    const store = useDespensaStore.getState()
    const comLotes = await store.criarProduto({
      nome: 'Café',
      categoria: 'Alimentos',
      local: 'Despensa',
      unidade: 'pacote',
      tamanhoEmbalagem: 1,
      quantidadeAtual: 1,
      perecivel: false,
    })
    await store.substituirLotesDoProduto(comLotes.id, [{ marca: 'Pilão', quantidade: 1 }])

    const simples = await store.criarProduto({
      nome: 'Sal',
      categoria: 'Alimentos',
      local: 'Despensa',
      unidade: 'pacote',
      tamanhoEmbalagem: 1,
      quantidadeAtual: 1,
      perecivel: false,
    })

    await useDespensaStore.getState().finalizarListaDeCompras([
      { produtoId: comLotes.id, quantidade: 2, mercado: 'Mercado Bom' },
      { produtoId: simples.id, quantidade: 1, mercado: 'Mercado Bom' },
    ])

    const estado = useDespensaStore.getState()
    expect(estado.produtos[comLotes.id].quantidadeAtual).toBe(3)
    const lotesCafe = Object.values(estado.lotes).filter((l) => l.produtoId === comLotes.id)
    expect(lotesCafe.reduce((s, l) => s + l.quantidade, 0)).toBe(3)

    // Produto simples continua sem lotes desnecessários
    expect(estado.produtos[simples.id].quantidadeAtual).toBe(2)
    expect(Object.values(estado.lotes).filter((l) => l.produtoId === simples.id)).toHaveLength(0)
  })

  it('ajustarEstoque registra ajuste_inventario e arquivar/desarquivar funciona', async () => {
    const store = useDespensaStore.getState()
    const produto = await store.criarProduto({
      nome: 'Sabão',
      categoria: 'Limpeza',
      local: 'Área de serviço',
      unidade: 'un',
      tamanhoEmbalagem: 1,
      quantidadeAtual: 2,
      perecivel: false,
    })

    await useDespensaStore.getState().ajustarEstoque(produto.id, 5)
    const estado = useDespensaStore.getState()
    expect(estado.produtos[produto.id].quantidadeAtual).toBe(5)
    expect(Object.values(estado.eventos).some((e) => e.tipo === 'ajuste_inventario' && e.quantidade === 3)).toBe(true)

    await useDespensaStore.getState().arquivarProduto(produto.id)
    expect(useDespensaStore.getState().produtos[produto.id].arquivado).toBe(true)

    await useDespensaStore.getState().desarquivarProduto(produto.id)
    expect(useDespensaStore.getState().produtos[produto.id].arquivado).toBe(false)
  })
})
