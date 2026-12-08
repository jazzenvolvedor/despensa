import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EstadoBadge } from '@/components/produto/EstadoBadge'
import { ProdutoFormModal } from '@/components/produto/ProdutoFormModal'
import { Botao } from '@/components/ui/Botao'
import { CampoDeBusca } from '@/components/ui/CampoDeBusca'
import { Cartao } from '@/components/ui/Cartao'
import { ChipSelecionavel } from '@/components/ui/Chip'
import { EstadoVazio } from '@/components/ui/EstadoVazio'
import { useDataAtual } from '@/hooks/useDataAtual'
import { useProdutosComputados, type ProdutoComPrevisao } from '@/hooks/useProdutosComputados'
import { cn } from '@/lib/cn'
import { textoValidade } from '@/lib/copy'
import { formatarData, formatarNumero } from '@/lib/format'
import { diasAteVencer, diasAteVencerMaisProximo } from '@/lib/metrics'
import { useConfigStore } from '@/store/useConfigStore'
import { ordenarLotesFefo, useDespensaStore } from '@/store/useDespensaStore'

type Visualizacao = 'lista' | 'local'

export default function EstoqueScreen() {
  const todos = useProdutosComputados({ incluirArquivados: true })
  const itens = useMemo(() => todos.filter((i) => !i.produto.arquivado), [todos])
  const arquivados = useMemo(() => todos.filter((i) => i.produto.arquivado), [todos])

  const categorias = useConfigStore((s) => s.categorias)
  const locais = useConfigStore((s) => s.locais)
  const lotes = useDespensaStore((s) => s.lotes)
  const hoje = useDataAtual()
  const navigate = useNavigate()

  const [busca, setBusca] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState<string | null>(null)
  const [localFiltro, setLocalFiltro] = useState<string | null>(null)
  const [visualizacao, setVisualizacao] = useState<Visualizacao>('lista')
  const [mostrarArquivados, setMostrarArquivados] = useState(false)
  const [formularioAberto, setFormularioAberto] = useState(false)

  const temFiltroAtivo = busca.trim() !== '' || categoriaFiltro !== null || localFiltro !== null

  function limparFiltros() {
    setBusca('')
    setCategoriaFiltro(null)
    setLocalFiltro(null)
  }

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return itens.filter((item) => {
      if (termo && !item.produto.nome.toLowerCase().includes(termo)) return false
      if (categoriaFiltro && item.produto.categoria !== categoriaFiltro) return false
      if (localFiltro && item.produto.local !== localFiltro) return false
      return true
    })
  }, [itens, busca, categoriaFiltro, localFiltro])

  const grupos = useMemo(() => {
    if (visualizacao === 'lista') return [{ titulo: null as string | null, itens: filtrados }]

    const porLocal = new Map<string, ProdutoComPrevisao[]>()
    for (const item of filtrados) {
      const lista = porLocal.get(item.produto.local) ?? []
      lista.push(item)
      porLocal.set(item.produto.local, lista)
    }
    return Array.from(porLocal.entries()).map(([titulo, grupoItens]) => ({ titulo, itens: grupoItens }))
  }, [filtrados, visualizacao])

  return (
    <div className="flex flex-col gap-4 p-4">
      <CampoDeBusca valor={busca} onAlterar={setBusca} />

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        <ChipSelecionavel selecionado={categoriaFiltro === null} onClick={() => setCategoriaFiltro(null)}>
          Todas
        </ChipSelecionavel>
        {categorias.map((categoria) => (
          <ChipSelecionavel
            key={categoria}
            selecionado={categoriaFiltro === categoria}
            onClick={() => setCategoriaFiltro((atual) => (atual === categoria ? null : categoria))}
          >
            {categoria}
          </ChipSelecionavel>
        ))}
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        <ChipSelecionavel selecionado={localFiltro === null} onClick={() => setLocalFiltro(null)}>
          Todos os locais
        </ChipSelecionavel>
        {locais.map((local) => (
          <ChipSelecionavel
            key={local}
            selecionado={localFiltro === local}
            onClick={() => setLocalFiltro((atual) => (atual === local ? null : local))}
          >
            {local}
          </ChipSelecionavel>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <Botao tamanho="sm" variante={visualizacao === 'lista' ? 'primary' : 'secondary'} onClick={() => setVisualizacao('lista')}>
            Lista
          </Botao>
          <Botao tamanho="sm" variante={visualizacao === 'local' ? 'primary' : 'secondary'} onClick={() => setVisualizacao('local')}>
            Por local
          </Botao>
        </div>
        {itens.length > 0 && (
          <span className="font-mono text-xs tabular-nums text-text-muted">
            {filtrados.length} {filtrados.length === 1 ? 'item' : 'itens'}
          </span>
        )}
      </div>

      {itens.length === 0 ? (
        <EstadoVazio
          titulo="Sua despensa está vazia"
          descricao="Cadastre o primeiro produto — nome, unidade e tamanho da embalagem, do seu jeito."
          acao={
            <Botao onClick={() => setFormularioAberto(true)} className="mt-2">
              Cadastrar primeiro produto
            </Botao>
          }
        />
      ) : filtrados.length === 0 ? (
        <EstadoVazio
          titulo="Nada por aqui"
          descricao="Ajuste a busca ou os filtros para encontrar o que procura."
          mascote={false}
          acao={
            temFiltroAtivo ? (
              <Botao variante="secondary" tamanho="sm" onClick={limparFiltros}>
                Limpar filtros
              </Botao>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {grupos.map((grupo, indice) => (
            <section key={grupo.titulo ?? indice} className="flex flex-col gap-2">
              {grupo.titulo && <h2 className="font-display text-sm font-extrabold text-text-muted">{grupo.titulo}</h2>}
              <div className="flex flex-col gap-2">
                {grupo.itens.map((item) => (
                  <ItemEstoque
                    key={item.produto.id}
                    item={item}
                    lotes={lotes}
                    hoje={hoje}
                    onAbrir={() => navigate(`/produto/${item.produto.id}`)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {arquivados.length > 0 && (
        <section className="mt-2 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setMostrarArquivados((v) => !v)}
            className="flex min-h-11 items-center justify-between rounded-button px-1 font-body text-xs font-bold text-text-muted"
          >
            <span>Arquivados ({arquivados.length})</span>
            <span>{mostrarArquivados ? 'Ocultar' : 'Mostrar'}</span>
          </button>
          {mostrarArquivados && (
            <div className="flex flex-col gap-2 opacity-75">
              {arquivados.map((item) => (
                <ItemEstoque
                  key={item.produto.id}
                  item={item}
                  lotes={lotes}
                  hoje={hoje}
                  onAbrir={() => navigate(`/produto/${item.produto.id}`)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        aria-label="Novo produto"
        onClick={() => setFormularioAberto(true)}
        className="fixed right-4 bottom-[calc(3.5rem+env(safe-area-inset-bottom)+1rem)] z-10 flex h-14 w-14 items-center justify-center rounded-full bg-primary-texto text-2xl text-surface shadow-pink transition-transform active:scale-95 sm:right-[max(1rem,calc(50%-16rem+1rem))]"
      >
        +
      </button>

      <ProdutoFormModal aberto={formularioAberto} onFechar={() => setFormularioAberto(false)} />
    </div>
  )
}

interface ItemEstoqueProps {
  item: ProdutoComPrevisao
  lotes: ReturnType<typeof useDespensaStore.getState>['lotes']
  hoje: Date
  onAbrir: () => void
}

function ItemEstoque({ item, lotes, hoje, onAbrir }: ItemEstoqueProps) {
  const { produto, previsao } = item

  // ordenadas pela validade mais próxima — o que vence antes aparece primeiro
  const lotesDoProduto = useMemo(
    () => ordenarLotesFefo(Object.values(lotes).filter((l) => l.produtoId === produto.id)),
    [lotes, produto.id],
  )

  const proximaValidadeDias = diasAteVencerMaisProximo(lotesDoProduto, hoje)

  return (
    <Cartao
      role="button"
      tabIndex={0}
      onClick={onAbrir}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onAbrir()
        }
      }}
      className="flex cursor-pointer flex-col gap-2 transition-transform active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-body text-sm font-bold text-text">{produto.nome}</p>
          <p className="mt-0.5 truncate font-body text-xs text-text-muted">{produto.local}</p>
        </div>
        <EstadoBadge estado={previsao.estado} className="shrink-0" />
      </div>

      {lotesDoProduto.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {lotesDoProduto.map((lote) => {
            const dias = lote.validade ? diasAteVencer(lote.validade, hoje) : null
            return (
              <li key={lote.id} className="flex items-center justify-between gap-2">
                <span className="truncate font-body text-sm text-text">
                  {lote.marca ?? 'Sem marca'}
                  <span className="ml-2 font-mono text-xs tabular-nums text-text-muted">
                    {formatarNumero(lote.quantidade)} {produto.unidade}
                  </span>
                </span>
                {lote.validade && dias !== null && (
                  <span
                    className={cn(
                      'shrink-0 font-mono text-xs tabular-nums',
                      dias <= 3 ? 'font-bold text-danger-texto' : dias <= 10 ? 'text-warn-texto' : 'text-text-muted',
                    )}
                  >
                    {dias < 0 ? textoValidade(dias) : `Vence ${formatarData(lote.validade)}`}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-sm tabular-nums text-text">
            {formatarNumero(produto.quantidadeAtual)} {produto.unidade}
          </span>
          {proximaValidadeDias !== null && (
            <span
              className={cn(
                'font-mono text-xs tabular-nums',
                proximaValidadeDias <= 3
                  ? 'font-bold text-danger-texto'
                  : proximaValidadeDias <= 10
                    ? 'text-warn-texto'
                    : 'text-text-muted',
              )}
            >
              {textoValidade(proximaValidadeDias)}
            </span>
          )}
        </div>
      )}
    </Cartao>
  )
}
