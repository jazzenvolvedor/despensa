import { useMemo } from 'react'
import { useDataAtual } from '@/hooks/useDataAtual'
import { calcularPrevisaoProduto, ordenarProdutosPorAtencao } from '@/lib/metrics'
import { useConfigStore } from '@/store/useConfigStore'
import { useDespensaStore } from '@/store/useDespensaStore'
import type { Produto } from '@/types/domain'
import type { PrevisaoProduto } from '@/types/metrics'

export interface ProdutoComPrevisao {
  produto: Produto
  previsao: PrevisaoProduto
}

/** Junta o estado da store com `metrics.ts` (puro) e devolve a lista já ordenada por atenção. */
export function useProdutosComputados(opts: { incluirArquivados?: boolean } = {}): ProdutoComPrevisao[] {
  const { incluirArquivados = false } = opts

  const hoje = useDataAtual()
  const produtos = useDespensaStore((s) => s.produtos)
  const eventos = useDespensaStore((s) => s.eventos)
  const lotes = useDespensaStore((s) => s.lotes)
  const compras = useDespensaStore((s) => s.compras)
  const ciclos = useDespensaStore((s) => s.ciclos)

  const leadTimeDias = useConfigStore((s) => s.leadTimeDias)
  const diasDeSeguranca = useConfigStore((s) => s.diasDeSeguranca)
  const horizonteCompra = useConfigStore((s) => s.horizonteCompra)

  return useMemo(() => {
    const listaEventos = Object.values(eventos)
    const listaLotes = Object.values(lotes)
    const listaCompras = Object.values(compras)
    const listaCiclos = Object.values(ciclos)
    const config = { leadTimeDias, diasDeSeguranca, horizonteCompra }

    const itens: ProdutoComPrevisao[] = Object.values(produtos)
      .filter((produto) => incluirArquivados || !produto.arquivado)
      .map((produto) => ({
        produto,
        previsao: calcularPrevisaoProduto({
          produto,
          eventos: listaEventos,
          lotes: listaLotes,
          compras: listaCompras,
          ciclos: listaCiclos,
          config,
          hoje,
        }),
      }))

    const porProdutoId = new Map(itens.map((item) => [item.produto.id, item]))
    const previsoesOrdenadas = ordenarProdutosPorAtencao(itens.map((item) => item.previsao))
    return previsoesOrdenadas.map((previsao) => porProdutoId.get(previsao.produtoId) as ProdutoComPrevisao)
  }, [produtos, eventos, lotes, compras, ciclos, leadTimeDias, diasDeSeguranca, horizonteCompra, incluirArquivados, hoje])
}
