import { differenceInCalendarDays } from 'date-fns'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { Contador } from '@/components/ui/Contador'
import { EstadoVazio } from '@/components/ui/EstadoVazio'
import { useProdutosComputados, type ProdutoComPrevisao } from '@/hooks/useProdutosComputados'
import { formatarDataCurta, formatarMoeda } from '@/lib/format'
import { useConfigStore } from '@/store/useConfigStore'
import { useDespensaStore } from '@/store/useDespensaStore'
import { useUiStore } from '@/store/useUiStore'
import type { Produto } from '@/types/domain'
import type { PrevisaoProduto } from '@/types/metrics'

type Agrupamento = 'categoria' | 'mercado'

interface ItemListaCompras {
  produto: Produto
  previsao: PrevisaoProduto
  quantidadeSugerida: number
}

function montarListaDeCompras(itens: ProdutoComPrevisao[], horizonteCompra: number, hoje: Date): ItemListaCompras[] {
  return itens
    .filter((item) => {
      if (item.previsao.estado !== 'ok') return true
      if (item.previsao.dataPrevistaFim === null) return false
      return differenceInCalendarDays(item.previsao.dataPrevistaFim, hoje) <= horizonteCompra
    })
    .map((item) => ({
      produto: item.produto,
      previsao: item.previsao,
      quantidadeSugerida: item.previsao.sugestaoDeCompra > 0 ? item.previsao.sugestaoDeCompra : item.produto.tamanhoEmbalagem,
    }))
}

export default function ListaDeComprasScreen() {
  const itens = useProdutosComputados()
  const navigate = useNavigate()
  const compras = useDespensaStore((s) => s.compras)
  const horizonteCompra = useConfigStore((s) => s.horizonteCompra)
  const finalizarListaDeCompras = useDespensaStore((s) => s.finalizarListaDeCompras)
  const mostrarToast = useUiStore((s) => s.mostrarToast)

  const [agrupamento, setAgrupamento] = useState<Agrupamento>('categoria')
  const [desmarcados, setDesmarcados] = useState<Record<string, boolean>>({})
  const [quantidades, setQuantidades] = useState<Record<string, number>>({})

  const hoje = useMemo(() => new Date(), [])
  const itensLista = useMemo(() => montarListaDeCompras(itens, horizonteCompra, hoje), [itens, horizonteCompra, hoje])

  const mercadoPorProduto = useMemo(() => {
    const mapa = new Map<string, string>()
    const listaCompras = Object.values(compras)
      .filter((c) => c.mercado)
      .sort((a, b) => b.data.localeCompare(a.data))
    for (const compra of listaCompras) {
      if (!mapa.has(compra.produtoId)) mapa.set(compra.produtoId, compra.mercado as string)
    }
    return mapa
  }, [compras])

  function estaSelecionado(produtoId: string): boolean {
    return !desmarcados[produtoId]
  }

  function quantidadeDe(item: ItemListaCompras): number {
    return quantidades[item.produto.id] ?? item.quantidadeSugerida
  }

  const grupos = useMemo(() => {
    const chaveDoGrupo = (item: ItemListaCompras) =>
      agrupamento === 'categoria' ? item.produto.categoria : mercadoPorProduto.get(item.produto.id) ?? 'Mercado não definido'

    const mapa = new Map<string, ItemListaCompras[]>()
    for (const item of itensLista) {
      const chave = chaveDoGrupo(item)
      const lista = mapa.get(chave) ?? []
      lista.push(item)
      mapa.set(chave, lista)
    }
    return Array.from(mapa.entries())
  }, [itensLista, agrupamento, mercadoPorProduto])

  const custoTotalSelecionado = itensLista
    .filter((item) => estaSelecionado(item.produto.id) && item.produto.precoMedio !== undefined)
    .reduce((soma, item) => soma + (quantidadeDe(item) * (item.produto.precoMedio as number)) / item.produto.tamanhoEmbalagem, 0)

  async function aoFinalizar() {
    const selecionados = itensLista.filter((item) => estaSelecionado(item.produto.id))
    if (selecionados.length === 0) return

    await finalizarListaDeCompras(
      selecionados.map((item) => ({ produtoId: item.produto.id, quantidade: quantidadeDe(item) })),
    )
    setDesmarcados({})
    setQuantidades({})
    mostrarToast('Compras registradas')
  }

  if (itens.length === 0) {
    return (
      <EstadoVazio
        titulo="Sua despensa está vazia"
        descricao="Cadastre seus produtos primeiro — a lista de compras é gerada a partir do que você registrar."
        acao={
          <Botao onClick={() => navigate('/estoque')} className="mt-2">
            Cadastrar primeiro produto
          </Botao>
        }
      />
    )
  }

  if (itensLista.length === 0) {
    const proximo = itens
      .filter((item) => item.previsao.dataPrevistaFim !== null)
      .sort((a, b) => (a.previsao.dataPrevistaFim as Date).getTime() - (b.previsao.dataPrevistaFim as Date).getTime())[0]

    return (
      <EstadoVazio
        titulo="Nada para comprar agora"
        descricao={
          proximo?.previsao.dataPrevistaFim
            ? `O próximo é: ${proximo.produto.nome}, por volta de ${formatarDataCurta(proximo.previsao.dataPrevistaFim)}.`
            : undefined
        }
      />
    )
  }

  const totalSelecionados = itensLista.filter((item) => estaSelecionado(item.produto.id)).length

  return (
    <div className="flex flex-col gap-4 p-4 pb-36">
      <div className="flex gap-2">
        <Botao tamanho="sm" variante={agrupamento === 'categoria' ? 'primary' : 'secondary'} onClick={() => setAgrupamento('categoria')}>
          Por categoria
        </Botao>
        <Botao tamanho="sm" variante={agrupamento === 'mercado' ? 'primary' : 'secondary'} onClick={() => setAgrupamento('mercado')}>
          Por mercado
        </Botao>
      </div>

      <div className="flex flex-col gap-5">
        {grupos.map(([titulo, itensDoGrupo]) => (
          <section key={titulo} className="flex flex-col gap-2">
            <h2 className="font-display text-sm font-extrabold text-text-muted">{titulo}</h2>
            <div className="flex flex-col gap-2">
              {itensDoGrupo.map((item) => (
                <ItemListaDeComprasCard
                  key={item.produto.id}
                  item={item}
                  selecionado={estaSelecionado(item.produto.id)}
                  quantidade={quantidadeDe(item)}
                  onAlternarSelecao={() =>
                    setDesmarcados((atual) => ({ ...atual, [item.produto.id]: !atual[item.produto.id] }))
                  }
                  onAlterarQuantidade={(q) => setQuantidades((atual) => ({ ...atual, [item.produto.id]: q }))}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="fixed inset-x-0 bottom-[calc(3.5rem_+_env(safe-area-inset-bottom)_+_2px)] z-10 border-t border-border bg-surface p-4">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
          <div>
            <p className="font-body text-xs text-text-muted">
              {totalSelecionados} {totalSelecionados === 1 ? 'item' : 'itens'} selecionado{totalSelecionados === 1 ? '' : 's'}
            </p>
            {custoTotalSelecionado > 0 && (
              <p className="font-mono text-sm tabular-nums text-text">{formatarMoeda(custoTotalSelecionado)}</p>
            )}
          </div>
          <Botao onClick={aoFinalizar} disabled={totalSelecionados === 0}>
            Finalizar compra
          </Botao>
        </div>
      </div>
    </div>
  )
}

interface ItemListaDeComprasCardProps {
  item: ItemListaCompras
  selecionado: boolean
  quantidade: number
  onAlternarSelecao: () => void
  onAlterarQuantidade: (quantidade: number) => void
}

function ItemListaDeComprasCard({
  item,
  selecionado,
  quantidade,
  onAlternarSelecao,
  onAlterarQuantidade,
}: ItemListaDeComprasCardProps) {
  const { produto } = item

  return (
    <Cartao className="flex items-start gap-2">
      <label className="flex h-11 w-11 shrink-0 -m-2 items-center justify-center">
        <input
          type="checkbox"
          checked={selecionado}
          onChange={onAlternarSelecao}
          aria-label={`Selecionar ${produto.nome}`}
          className="h-5 w-5 accent-primary"
        />
      </label>
      <div className="flex flex-1 flex-col gap-2">
        <div>
          <p className="font-body text-sm font-bold text-text">{produto.nome}</p>
          <p className="mt-0.5 font-body text-xs text-text-muted">
            {produto.categoria}
            {produto.precoMedio !== undefined &&
              ` · ${formatarMoeda((quantidade * produto.precoMedio) / produto.tamanhoEmbalagem)}`}
          </p>
        </div>
        <Contador valor={quantidade} unidade={produto.unidade} onAlterar={onAlterarQuantidade} />
      </div>
    </Cartao>
  )
}
