import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EstadoBadge } from '@/components/produto/EstadoBadge'
import { ProdutoFormModal } from '@/components/produto/ProdutoFormModal'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { useProdutosComputados } from '@/hooks/useProdutosComputados'
import { fraseDePrevisao, ROTULO_CONFIANCA } from '@/lib/copy'
import { formatarData, formatarMoeda, formatarNumero } from '@/lib/format'
import { diasAteVencerMaisProximo, media } from '@/lib/metrics'
import { useDespensaStore } from '@/store/useDespensaStore'
import { useUiStore } from '@/store/useUiStore'
import type { TipoEventoConsumo } from '@/types/domain'

const ROTULO_TIPO_EVENTO: Record<TipoEventoConsumo, string> = {
  uso: 'Uso registrado',
  descarte: 'Descarte',
  vencido: 'Vencido',
  ajuste_inventario: 'Ajuste de estoque',
  embalagem_aberta: 'Embalagem aberta',
}

interface ItemHistorico {
  id: string
  data: string
  rotulo: string
  quantidade: number
}

export default function ProdutoScreen() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const itens = useProdutosComputados({ incluirArquivados: true })
  const item = itens.find((i) => i.produto.id === id)

  const eventos = useDespensaStore((s) => s.eventos)
  const compras = useDespensaStore((s) => s.compras)
  const ciclos = useDespensaStore((s) => s.ciclos)
  const lotes = useDespensaStore((s) => s.lotes)
  const abrirNovaEmbalagem = useDespensaStore((s) => s.abrirNovaEmbalagem)
  const mostrarToast = useUiStore((s) => s.mostrarToast)
  const [edicaoAberta, setEdicaoAberta] = useState(false)

  const lotesDoProduto = useMemo(() => Object.values(lotes).filter((l) => l.produtoId === id), [lotes, id])

  const ciclosFechadosDoProduto = useMemo(
    () =>
      Object.values(ciclos)
        .filter(
          (c): c is typeof c & { esgotadoEm: string; duracaoDias: number } =>
            c.produtoId === id && c.esgotadoEm !== undefined && c.duracaoDias !== undefined,
        )
        .sort((a, b) => a.abertoEm.localeCompare(b.abertoEm)),
    [ciclos, id],
  )

  const historico = useMemo<ItemHistorico[]>(() => {
    const dosEventos = Object.values(eventos)
      .filter((e) => e.produtoId === id)
      .map((e) => ({ id: e.id, data: e.data, rotulo: ROTULO_TIPO_EVENTO[e.tipo], quantidade: e.quantidade }))
    const dasCompras = Object.values(compras)
      .filter((c) => c.produtoId === id)
      .map((c) => ({
        id: c.id,
        data: c.data,
        rotulo: c.mercado ? `Compra — ${c.mercado}` : 'Compra',
        quantidade: c.quantidade,
      }))
    return [...dosEventos, ...dasCompras].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 20)
  }, [eventos, compras, id])

  if (!item) {
    return (
      <div className="p-4">
        <Botao variante="ghost" onClick={() => navigate('/estoque')}>
          ← Voltar
        </Botao>
        <p className="mt-4 font-body text-text-muted">Produto não encontrado.</p>
      </div>
    )
  }

  const { produto, previsao } = item
  const duracaoMedia = media(ciclosFechadosDoProduto.map((c) => c.duracaoDias))
  const dadosGrafico = ciclosFechadosDoProduto.map((c, indice) => ({ ciclo: `#${indice + 1}`, dias: c.duracaoDias }))
  const proximaValidadeDias = diasAteVencerMaisProximo(lotesDoProduto, new Date())

  async function aoAbrirEmbalagem() {
    await abrirNovaEmbalagem(produto.id)
    mostrarToast('Embalagem aberta registrada')
  }

  return (
    <div className="flex flex-col gap-4 p-4 pb-8">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-11 items-center gap-1 font-body text-sm text-text-muted"
        >
          ← Voltar
        </button>
        <div className="flex items-center gap-2">
          <EstadoBadge estado={previsao.estado} />
          <Botao tamanho="sm" variante="secondary" onClick={() => setEdicaoAberta(true)}>
            Editar
          </Botao>
        </div>
      </div>

      <div>
        <h1 className="font-display text-2xl font-extrabold text-text">{produto.nome}</h1>
        <p className="font-body text-sm text-text-muted">
          {produto.categoria} · {produto.local}
        </p>
      </div>

      <Cartao className="flex flex-col gap-1">
        <p className="font-mono text-sm tabular-nums text-text">{fraseDePrevisao(previsao, proximaValidadeDias)}</p>
        <p className="font-body text-xs text-text-muted">{ROTULO_CONFIANCA[previsao.confianca]}</p>
      </Cartao>

      <Cartao className="grid grid-cols-2 gap-4">
        <Estatistica rotulo="Estoque atual" valor={`${formatarNumero(produto.quantidadeAtual)} ${produto.unidade}`} />
        <Estatistica
          rotulo="Ponto de reposição"
          valor={previsao.pontoDeReposicao !== null ? `${formatarNumero(previsao.pontoDeReposicao)} ${produto.unidade}` : '—'}
        />
        <Estatistica
          rotulo="Sugestão de compra"
          valor={previsao.sugestaoDeCompra > 0 ? `${formatarNumero(previsao.sugestaoDeCompra)} ${produto.unidade}` : 'Nenhuma'}
        />
        <Estatistica
          rotulo="Custo mensal estimado"
          valor={previsao.custoMensalEstimado !== null ? formatarMoeda(previsao.custoMensalEstimado) : '—'}
        />
        <Estatistica rotulo="Previsão de término" valor={previsao.dataPrevistaFim ? formatarData(previsao.dataPrevistaFim) : '—'} />
        <Estatistica rotulo="Duração média do ciclo" valor={duracaoMedia !== null ? `${formatarNumero(duracaoMedia)} dias` : '—'} />
      </Cartao>

      {lotesDoProduto.length > 0 && (
        <Cartao className="flex flex-col gap-2">
          <p className="font-body text-sm font-bold text-text">Itens</p>
          <ul className="flex flex-col gap-2">
            {lotesDoProduto.map((lote) => (
              <li key={lote.id} className="flex items-center justify-between gap-2 font-body text-sm text-text">
                <span className="truncate">
                  {formatarNumero(lote.quantidade)} {produto.unidade}
                  {lote.marca && <span className="text-text-muted"> · {lote.marca}</span>}
                </span>
                {lote.validade && (
                  <span className="shrink-0 font-mono text-xs tabular-nums text-text-muted">
                    Vence {formatarData(lote.validade)}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="font-body text-xs text-text-muted">Para adicionar, remover ou corrigir um item, toque em Editar.</p>
        </Cartao>
      )}

      <Cartao className="flex flex-col gap-2">
        <p className="font-body text-sm font-bold text-text">Abri uma nova embalagem</p>
        <p className="font-body text-xs text-text-muted">
          Tira uma embalagem do estoque e começa a contar quanto tempo ela dura — é assim que eu aprendo a duração de
          produtos que você usa aos poucos de um pacote só (shampoo, detergente).
        </p>
        <Botao variante="secondary" onClick={aoAbrirEmbalagem}>
          Comecei a usar uma agora
        </Botao>
      </Cartao>

      {dadosGrafico.length > 0 && (
        <Cartao>
          <p className="mb-3 font-body text-sm font-bold text-text">Duração por ciclo</p>
          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dadosGrafico}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="ciclo" stroke="var(--text-muted)" fontSize={11} />
                <YAxis stroke="var(--text-muted)" fontSize={11} unit="d" />
                <Tooltip contentStyle={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12 }} />
                <Bar dataKey="dias" fill="var(--primary)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Cartao>
      )}

      <Cartao className="flex flex-col gap-2">
        <p className="font-body text-sm font-bold text-text">Histórico recente</p>
        {historico.length === 0 ? (
          <p className="font-body text-xs text-text-muted">Nenhum registro ainda.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {historico.map((entrada) => (
              <li key={entrada.id} className="flex items-center justify-between gap-2 font-body text-xs text-text-muted">
                <span className="truncate">{entrada.rotulo}</span>
                <span className="shrink-0 font-mono tabular-nums">
                  {formatarNumero(entrada.quantidade)} {produto.unidade} · {formatarData(entrada.data)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <ProdutoFormModal aberto={edicaoAberta} onFechar={() => setEdicaoAberta(false)} produtoExistente={produto} />
    </div>
  )
}

function Estatistica({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div>
      <p className="font-body text-xs text-text-muted">{rotulo}</p>
      <p className="font-mono text-sm tabular-nums text-text">{valor}</p>
    </div>
  )
}
