import { differenceInCalendarDays, parseISO } from 'date-fns'
import { create } from 'zustand'
import type { StoreApi } from 'zustand'
import { db } from '@/db/db'
import type { Compra, CicloDeVidaRegistro, EventoConsumo, Lote, Produto, TipoEventoConsumo } from '@/types/domain'

function paraRegistro<T extends { id: string }>(itens: T[]): Record<string, T> {
  const registro: Record<string, T> = {}
  for (const item of itens) registro[item.id] = item
  return registro
}

export type NovoProduto = Omit<Produto, 'id' | 'arquivado'>
export type NovoLote = Omit<Lote, 'id'>

export interface ItemCompra {
  produtoId: string
  quantidade: number
  precoUnitario?: number
  mercado?: string
}

export interface DespensaState {
  produtos: Record<string, Produto>
  lotes: Record<string, Lote>
  eventos: Record<string, EventoConsumo>
  compras: Record<string, Compra>
  ciclos: Record<string, CicloDeVidaRegistro>
  hidratado: boolean

  hidratar: () => Promise<void>

  criarProduto: (dados: NovoProduto) => Promise<Produto>
  atualizarProduto: (id: string, patch: Partial<Produto>) => Promise<void>
  arquivarProduto: (id: string) => Promise<void>

  registrarUso: (produtoId: string, quantidade: number, hoje?: Date) => Promise<void>

  /**
   * Marca "comecei a usar uma embalagem agora": tira uma embalagem do estoque
   * (4 pacotes → 3) e abre um ciclo de vida, fechando o anterior — é o ciclo
   * que alimenta a duração média para produtos do tipo abri/acabou.
   * Quando há marcas cadastradas, consome da que vence primeiro.
   */
  abrirNovaEmbalagem: (produtoId: string, hoje?: Date) => Promise<void>

  criarLote: (lote: NovoLote) => Promise<Lote>
  marcarLoteVencido: (loteId: string, hoje?: Date) => Promise<void>
  marcarLoteDescartado: (loteId: string, hoje?: Date) => Promise<void>
  /**
   * Substitui todos os lotes do produto pelo conjunto informado (remove os
   * antigos, cria os novos com ids frescos) e ajusta `quantidadeAtual` para a
   * soma. Usado pelo formulário de produto — criar/editar sempre declara o
   * estado final dos lotes, em vez de editar um a um.
   */
  substituirLotesDoProduto: (produtoId: string, lotes: Omit<Lote, 'id' | 'produtoId'>[]) => Promise<void>

  registrarCompraEAtualizarEstoque: (item: ItemCompra, hoje?: Date) => Promise<void>
  finalizarListaDeCompras: (itens: ItemCompra[], hoje?: Date) => Promise<void>
  apagarTodosOsDados: () => Promise<void>
}

type GetDespensa = StoreApi<DespensaState>['getState']
type SetDespensa = StoreApi<DespensaState>['setState']

/** Ciclo aberto mais recente do produto, ou null se não houver nenhum. */
function encontrarCicloAberto(estado: DespensaState, produtoId: string, hoje: Date): CicloDeVidaRegistro | null {
  const abertos = Object.values(estado.ciclos).filter((c) => c.produtoId === produtoId && c.esgotadoEm === undefined)
  if (abertos.length === 0) return null

  abertos.sort((a, b) => parseISO(b.abertoEm).getTime() - parseISO(a.abertoEm).getTime())
  const maisRecente = abertos[0]
  const duracaoDias = Math.max(differenceInCalendarDays(hoje, parseISO(maisRecente.abertoEm)), 0)
  return { ...maisRecente, esgotadoEm: hoje.toISOString(), duracaoDias }
}

/** Registra um evento que reduz o estoque (uso, descarte ou vencido) e fecha o ciclo aberto se zerar. */
async function aplicarConsumo(
  get: GetDespensa,
  set: SetDespensa,
  params: { produtoId: string; quantidade: number; tipo: TipoEventoConsumo; hoje: Date },
): Promise<void> {
  const produto = get().produtos[params.produtoId]
  if (!produto) return

  const novaQuantidade = Math.max(0, produto.quantidadeAtual - params.quantidade)
  const evento: EventoConsumo = {
    id: crypto.randomUUID(),
    produtoId: params.produtoId,
    data: params.hoje.toISOString(),
    quantidade: params.quantidade,
    tipo: params.tipo,
  }
  const cicloFechado = novaQuantidade <= 0 ? encontrarCicloAberto(get(), params.produtoId, params.hoje) : null

  await db.transaction('rw', db.eventos, db.produtos, db.ciclos, async () => {
    await db.eventos.add(evento)
    await db.produtos.update(params.produtoId, { quantidadeAtual: novaQuantidade })
    if (cicloFechado) await db.ciclos.update(cicloFechado.id, { esgotadoEm: cicloFechado.esgotadoEm, duracaoDias: cicloFechado.duracaoDias })
  })

  set((state) => ({
    eventos: { ...state.eventos, [evento.id]: evento },
    produtos: { ...state.produtos, [params.produtoId]: { ...produto, quantidadeAtual: novaQuantidade } },
    ciclos: cicloFechado ? { ...state.ciclos, [cicloFechado.id]: cicloFechado } : state.ciclos,
  }))
}

async function registrarDescarteDeLote(
  get: GetDespensa,
  set: SetDespensa,
  loteId: string,
  tipo: 'descarte' | 'vencido',
  hoje: Date,
): Promise<void> {
  const lote = get().lotes[loteId]
  if (!lote) return
  const produto = get().produtos[lote.produtoId]
  if (!produto) return

  const novaQuantidade = Math.max(0, produto.quantidadeAtual - lote.quantidade)
  const evento: EventoConsumo = {
    id: crypto.randomUUID(),
    produtoId: lote.produtoId,
    data: hoje.toISOString(),
    quantidade: lote.quantidade,
    tipo,
  }
  const cicloFechado = novaQuantidade <= 0 ? encontrarCicloAberto(get(), lote.produtoId, hoje) : null

  await db.transaction('rw', db.eventos, db.produtos, db.ciclos, db.lotes, async () => {
    await db.eventos.add(evento)
    await db.produtos.update(lote.produtoId, { quantidadeAtual: novaQuantidade })
    await db.lotes.delete(loteId)
    if (cicloFechado) await db.ciclos.update(cicloFechado.id, { esgotadoEm: cicloFechado.esgotadoEm, duracaoDias: cicloFechado.duracaoDias })
  })

  set((state) => {
    const lotesRestantes = { ...state.lotes }
    delete lotesRestantes[loteId]
    return {
      eventos: { ...state.eventos, [evento.id]: evento },
      produtos: { ...state.produtos, [lote.produtoId]: { ...produto, quantidadeAtual: novaQuantidade } },
      lotes: lotesRestantes,
      ciclos: cicloFechado ? { ...state.ciclos, [cicloFechado.id]: cicloFechado } : state.ciclos,
    }
  })
}

export const useDespensaStore = create<DespensaState>()((set, get) => ({
  produtos: {},
  lotes: {},
  eventos: {},
  compras: {},
  ciclos: {},
  hidratado: false,

  hidratar: async () => {
    const [produtos, lotes, eventos, compras, ciclos] = await Promise.all([
      db.produtos.toArray(),
      db.lotes.toArray(),
      db.eventos.toArray(),
      db.compras.toArray(),
      db.ciclos.toArray(),
    ])
    set({
      produtos: paraRegistro(produtos),
      lotes: paraRegistro(lotes),
      eventos: paraRegistro(eventos),
      compras: paraRegistro(compras),
      ciclos: paraRegistro(ciclos),
      hidratado: true,
    })
  },

  criarProduto: async (dados) => {
    const produto: Produto = { id: crypto.randomUUID(), arquivado: false, ...dados }
    await db.produtos.add(produto)
    set((state) => ({ produtos: { ...state.produtos, [produto.id]: produto } }))
    return produto
  },

  atualizarProduto: async (id, patch) => {
    await db.produtos.update(id, patch)
    set((state) => {
      const atual = state.produtos[id]
      if (!atual) return state
      return { produtos: { ...state.produtos, [id]: { ...atual, ...patch } } }
    })
  },

  arquivarProduto: async (id) => {
    await get().atualizarProduto(id, { arquivado: true })
  },

  registrarUso: async (produtoId, quantidade, hoje = new Date()) => {
    await aplicarConsumo(get, set, { produtoId, quantidade, tipo: 'uso', hoje })
  },

  abrirNovaEmbalagem: async (produtoId, hoje = new Date()) => {
    const produto = get().produtos[produtoId]
    if (!produto || produto.quantidadeAtual <= 0) return

    // uma embalagem: 1 para unidades de contagem (tamanhoEmbalagem = 1), o peso/volume do pacote no resto
    const umaEmbalagem = Math.min(produto.tamanhoEmbalagem, produto.quantidadeAtual)
    const novaQuantidade = Math.max(0, produto.quantidadeAtual - umaEmbalagem)

    // consome da marca que vence primeiro; sem validade, da primeira da lista
    const lotesDoProduto = Object.values(get().lotes).filter((l) => l.produtoId === produtoId)
    const loteEscolhido = [...lotesDoProduto].sort((a, b) => {
      if (a.validade && b.validade) return a.validade.localeCompare(b.validade)
      if (a.validade) return -1
      if (b.validade) return 1
      return 0
    })[0]

    const loteAtualizado =
      loteEscolhido && loteEscolhido.quantidade > umaEmbalagem
        ? { ...loteEscolhido, quantidade: loteEscolhido.quantidade - umaEmbalagem }
        : null
    const loteRemovidoId = loteEscolhido && !loteAtualizado ? loteEscolhido.id : null

    // fecha o ciclo anterior (a embalagem que estava em uso acabou de terminar)
    const cicloFechado = encontrarCicloAberto(get(), produtoId, hoje)
    const novoCiclo: CicloDeVidaRegistro = { id: crypto.randomUUID(), produtoId, abertoEm: hoje.toISOString() }

    // registrado como tipo próprio: a estratégia de consumo direto só olha 'uso',
    // então isso não atrapalha o cálculo por ciclo desses produtos
    const evento: EventoConsumo = {
      id: crypto.randomUUID(),
      produtoId,
      data: hoje.toISOString(),
      quantidade: umaEmbalagem,
      tipo: 'embalagem_aberta',
    }

    await db.transaction('rw', db.ciclos, db.produtos, db.lotes, db.eventos, async () => {
      if (cicloFechado) {
        await db.ciclos.update(cicloFechado.id, { esgotadoEm: cicloFechado.esgotadoEm, duracaoDias: cicloFechado.duracaoDias })
      }
      await db.ciclos.add(novoCiclo)
      await db.produtos.update(produtoId, { quantidadeAtual: novaQuantidade })
      await db.eventos.add(evento)
      if (loteAtualizado) await db.lotes.update(loteAtualizado.id, { quantidade: loteAtualizado.quantidade })
      if (loteRemovidoId) await db.lotes.delete(loteRemovidoId)
    })

    set((state) => {
      const lotesAtualizados = { ...state.lotes }
      if (loteAtualizado) lotesAtualizados[loteAtualizado.id] = loteAtualizado
      if (loteRemovidoId) delete lotesAtualizados[loteRemovidoId]
      return {
        ciclos: {
          ...state.ciclos,
          ...(cicloFechado ? { [cicloFechado.id]: cicloFechado } : {}),
          [novoCiclo.id]: novoCiclo,
        },
        produtos: { ...state.produtos, [produtoId]: { ...produto, quantidadeAtual: novaQuantidade } },
        lotes: lotesAtualizados,
        eventos: { ...state.eventos, [evento.id]: evento },
      }
    })
  },

  criarLote: async (lote) => {
    const novoLote: Lote = { id: crypto.randomUUID(), ...lote }
    await db.lotes.add(novoLote)
    set((state) => ({ lotes: { ...state.lotes, [novoLote.id]: novoLote } }))
    return novoLote
  },

  marcarLoteVencido: async (loteId, hoje = new Date()) => {
    await registrarDescarteDeLote(get, set, loteId, 'vencido', hoje)
  },

  marcarLoteDescartado: async (loteId, hoje = new Date()) => {
    await registrarDescarteDeLote(get, set, loteId, 'descarte', hoje)
  },

  substituirLotesDoProduto: async (produtoId, lotes) => {
    const produto = get().produtos[produtoId]
    if (!produto) return

    const existentes = Object.values(get().lotes).filter((l) => l.produtoId === produtoId)
    const idsRemovidos = existentes.map((l) => l.id)
    const novosLotes: Lote[] = lotes.map((l) => ({ id: crypto.randomUUID(), produtoId, ...l }))

    // Sem lotes, a quantidade é controlada direto no produto (o formulário já a
    // definiu) — somar uma lista vazia aqui zeraria o estoque por engano.
    const novaQuantidade =
      novosLotes.length > 0 ? novosLotes.reduce((soma, l) => soma + l.quantidade, 0) : produto.quantidadeAtual

    await db.transaction('rw', db.lotes, db.produtos, async () => {
      if (idsRemovidos.length > 0) await db.lotes.bulkDelete(idsRemovidos)
      if (novosLotes.length > 0) {
        await db.lotes.bulkAdd(novosLotes)
        await db.produtos.update(produtoId, { quantidadeAtual: novaQuantidade })
      }
    })

    set((state) => {
      const lotesAtualizados = { ...state.lotes }
      for (const id of idsRemovidos) delete lotesAtualizados[id]
      for (const l of novosLotes) lotesAtualizados[l.id] = l
      return {
        lotes: lotesAtualizados,
        produtos: { ...state.produtos, [produtoId]: { ...produto, quantidadeAtual: novaQuantidade } },
      }
    })
  },

  registrarCompraEAtualizarEstoque: async (item, hoje = new Date()) => {
    await get().finalizarListaDeCompras([item], hoje)
  },

  finalizarListaDeCompras: async (itens, hoje = new Date()) => {
    const estadoAtual = get()
    const novasCompras: Compra[] = []
    const produtosAtualizados: Record<string, Produto> = {}

    for (const item of itens) {
      const produto = produtosAtualizados[item.produtoId] ?? estadoAtual.produtos[item.produtoId]
      if (!produto) continue

      novasCompras.push({
        id: crypto.randomUUID(),
        produtoId: item.produtoId,
        data: hoje.toISOString(),
        quantidade: item.quantidade,
        precoUnitario: item.precoUnitario,
        mercado: item.mercado,
      })
      produtosAtualizados[item.produtoId] = { ...produto, quantidadeAtual: produto.quantidadeAtual + item.quantidade }
    }

    if (novasCompras.length === 0) return

    await db.transaction('rw', db.compras, db.produtos, async () => {
      await db.compras.bulkAdd(novasCompras)
      await Promise.all(
        Object.values(produtosAtualizados).map((p) => db.produtos.update(p.id, { quantidadeAtual: p.quantidadeAtual })),
      )
    })

    set((state) => ({
      compras: { ...state.compras, ...paraRegistro(novasCompras) },
      produtos: { ...state.produtos, ...produtosAtualizados },
    }))
  },

  apagarTodosOsDados: async () => {
    await db.transaction('rw', db.produtos, db.lotes, db.eventos, db.compras, db.ciclos, async () => {
      await Promise.all([
        db.produtos.clear(),
        db.lotes.clear(),
        db.eventos.clear(),
        db.compras.clear(),
        db.ciclos.clear(),
      ])
    })
    set({ produtos: {}, lotes: {}, eventos: {}, compras: {}, ciclos: {} })
  },
}))
