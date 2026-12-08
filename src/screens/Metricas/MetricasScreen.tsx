import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { EstadoVazio } from '@/components/ui/EstadoVazio'
import { useDataAtual } from '@/hooks/useDataAtual'
import { useProdutosComputados, type ProdutoComPrevisao } from '@/hooks/useProdutosComputados'
import { calcularAcuraciaPrevisao } from '@/lib/acuracia'
import { formatarMoeda, formatarNumero } from '@/lib/format'
import { useDespensaStore } from '@/store/useDespensaStore'

interface ItemRanking {
  id: string
  nome: string
  valor: string
}

export default function MetricasScreen() {
  const itens = useProdutosComputados()
  const hoje = useDataAtual()
  const navigate = useNavigate()
  const produtos = useDespensaStore((s) => s.produtos)
  const eventos = useDespensaStore((s) => s.eventos)
  const ciclos = useDespensaStore((s) => s.ciclos)
  const compras = useDespensaStore((s) => s.compras)

  const topPorCusto = useMemo<ItemRanking[]>(
    () =>
      [...itens]
        .filter((item) => item.previsao.custoMensalEstimado !== null)
        .sort((a, b) => (b.previsao.custoMensalEstimado as number) - (a.previsao.custoMensalEstimado as number))
        .slice(0, 6)
        .map((item) => ({
          id: item.produto.id,
          nome: item.produto.nome,
          valor: formatarMoeda(item.previsao.custoMensalEstimado as number),
        })),
    [itens],
  )

  const topPorGiro = useMemo<ItemRanking[]>(() => {
    return itens
      .map((item) => ({
        item,
        giro:
          item.previsao.consumoDiario.valor !== null && item.produto.tamanhoEmbalagem > 0
            ? (item.previsao.consumoDiario.valor * 30) / item.produto.tamanhoEmbalagem
            : null,
      }))
      .filter((x): x is { item: ProdutoComPrevisao; giro: number } => x.giro !== null)
      .sort((a, b) => b.giro - a.giro)
      .slice(0, 6)
      .map(({ item, giro }) => ({ id: item.produto.id, nome: item.produto.nome, valor: `${formatarNumero(giro, 1)}x/mês` }))
  }, [itens])

  const gastoPorCategoria = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const item of itens) {
      if (item.previsao.custoMensalEstimado === null) continue
      mapa.set(item.produto.categoria, (mapa.get(item.produto.categoria) ?? 0) + item.previsao.custoMensalEstimado)
    }
    return Array.from(mapa.entries())
      .map(([categoria, valor]) => ({ categoria, valor: Math.round(valor * 100) / 100 }))
      .sort((a, b) => b.valor - a.valor)
  }, [itens])

  const desperdicio30Dias = useMemo(() => {
    const limite = new Date(hoje)
    limite.setDate(limite.getDate() - 30)
    let total = 0
    for (const evento of Object.values(eventos)) {
      if (evento.tipo !== 'descarte' && evento.tipo !== 'vencido') continue
      if (new Date(evento.data) < limite) continue
      const produto = produtos[evento.produtoId]
      if (!produto?.precoMedio || produto.tamanhoEmbalagem <= 0) continue
      total += evento.quantidade * (produto.precoMedio / produto.tamanhoEmbalagem)
    }
    return total
  }, [eventos, produtos, hoje])

  const acuracia = useMemo(
    () => calcularAcuraciaPrevisao(Object.values(produtos), Object.values(eventos), Object.values(ciclos), Object.values(compras)),
    [produtos, eventos, ciclos, compras],
  )

  if (itens.length === 0) {
    return (
      <EstadoVazio
        titulo="Sem métricas ainda"
        descricao="Cadastre seus produtos e registre usos ou compras para acompanhar custos, giro e acurácia."
        acao={
          <Botao onClick={() => navigate('/estoque')} className="mt-2">
            Ir para o estoque
          </Botao>
        }
      />
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4 pb-8">
      <div className="grid grid-cols-2 gap-3">
        <Cartao>
          <p className="font-body text-xs text-text-muted">Desperdício (30 dias)</p>
          <p className="mt-1 font-mono text-lg tabular-nums text-danger-texto">{formatarMoeda(desperdicio30Dias)}</p>
        </Cartao>
        <Cartao>
          <p className="font-body text-xs text-text-muted">Acurácia da previsão</p>
          <p className="mt-1 font-mono text-lg tabular-nums text-text">
            {acuracia.erroMedioDias !== null ? `± ${formatarNumero(acuracia.erroMedioDias, 1)} dias` : '—'}
          </p>
          {acuracia.amostras > 0 && (
            <p className="mt-0.5 font-body text-[11px] text-text-muted">{acuracia.amostras} ciclos avaliados</p>
          )}
        </Cartao>
      </div>

      {gastoPorCategoria.length > 0 && (
        <Cartao>
          <p className="mb-3 font-body text-sm font-bold text-text">Gasto mensal por categoria</p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gastoPorCategoria} layout="vertical" margin={{ left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis type="number" stroke="var(--text-muted)" fontSize={11} />
                <YAxis type="category" dataKey="categoria" stroke="var(--text-muted)" fontSize={11} width={90} />
                <Tooltip
                  formatter={(valor) => formatarMoeda(Number(valor))}
                  contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12 }}
                />
                <Bar dataKey="valor" fill="var(--primary)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Cartao>
      )}

      <Cartao>
        <p className="mb-3 font-body text-sm font-bold text-text">Top produtos por custo mensal</p>
        <RankingLista itens={topPorCusto} onAbrir={(produtoId) => navigate(`/produto/${produtoId}`)} />
      </Cartao>

      <Cartao>
        <p className="mb-3 font-body text-sm font-bold text-text">Top produtos por giro</p>
        <RankingLista itens={topPorGiro} onAbrir={(produtoId) => navigate(`/produto/${produtoId}`)} />
      </Cartao>
    </div>
  )
}

function RankingLista({ itens, onAbrir }: { itens: ItemRanking[]; onAbrir: (id: string) => void }) {
  if (itens.length === 0) return <p className="font-body text-xs text-text-muted">Sem dados suficientes ainda.</p>

  return (
    <ol className="flex flex-col gap-1">
      {itens.map((item, indice) => (
        <li key={item.id}>
          <button
            type="button"
            onClick={() => onAbrir(item.id)}
            className="flex min-h-10 w-full items-center justify-between gap-2 rounded-button px-1 text-left font-body text-sm text-text active:bg-surface-alt"
          >
            <span className="truncate">
              <span className="mr-2 font-mono text-xs text-text-muted">{indice + 1}</span>
              {item.nome}
            </span>
            <span className="shrink-0 font-mono text-xs tabular-nums text-text-muted">{item.valor}</span>
          </button>
        </li>
      ))}
    </ol>
  )
}
