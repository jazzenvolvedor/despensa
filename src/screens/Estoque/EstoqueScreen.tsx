import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EstadoBadge } from '@/components/produto/EstadoBadge'
import { ProdutoFormModal } from '@/components/produto/ProdutoFormModal'
import { Botao } from '@/components/ui/Botao'
import { CampoDeBusca } from '@/components/ui/CampoDeBusca'
import { Cartao } from '@/components/ui/Cartao'
import { ChipSelecionavel } from '@/components/ui/Chip'
import { Contador } from '@/components/ui/Contador'
import { EstadoVazio } from '@/components/ui/EstadoVazio'
import { useProdutosComputados, type ProdutoComPrevisao } from '@/hooks/useProdutosComputados'
import { useConfigStore } from '@/store/useConfigStore'
import { useDespensaStore } from '@/store/useDespensaStore'
import type { Unidade } from '@/types/domain'

type Visualizacao = 'lista' | 'local'

function passoParaUnidade(unidade: Unidade): number {
  switch (unidade) {
    case 'kg':
    case 'L':
      return 0.1
    case 'g':
    case 'ml':
      return 10
    default:
      return 1
  }
}

export default function EstoqueScreen() {
  const itens = useProdutosComputados()
  const categorias = useConfigStore((s) => s.categorias)
  const locais = useConfigStore((s) => s.locais)
  const ajustarQuantidade = useDespensaStore((s) => s.ajustarQuantidade)
  const navigate = useNavigate()

  const [busca, setBusca] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState<string | null>(null)
  const [localFiltro, setLocalFiltro] = useState<string | null>(null)
  const [visualizacao, setVisualizacao] = useState<Visualizacao>('lista')
  const [formularioAberto, setFormularioAberto] = useState(false)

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

      <div className="flex gap-2 overflow-x-auto pb-1">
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

      <div className="flex gap-2 overflow-x-auto pb-1">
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

      <div className="flex gap-2">
        <Botao tamanho="sm" variante={visualizacao === 'lista' ? 'primary' : 'secondary'} onClick={() => setVisualizacao('lista')}>
          Lista
        </Botao>
        <Botao tamanho="sm" variante={visualizacao === 'local' ? 'primary' : 'secondary'} onClick={() => setVisualizacao('local')}>
          Por local
        </Botao>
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
                    onAjustar={(quantidade) => ajustarQuantidade(item.produto.id, quantidade)}
                    onAbrir={() => navigate(`/produto/${item.produto.id}`)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <button
        type="button"
        aria-label="Novo produto"
        onClick={() => setFormularioAberto(true)}
        className="fixed right-4 bottom-[calc(3.5rem_+_env(safe-area-inset-bottom)_+_1rem)] z-10 flex h-14 w-14 items-center justify-center rounded-full bg-primary-texto text-2xl text-surface shadow-pink"
      >
        +
      </button>

      <ProdutoFormModal aberto={formularioAberto} onFechar={() => setFormularioAberto(false)} />
    </div>
  )
}

interface ItemEstoqueProps {
  item: ProdutoComPrevisao
  onAjustar: (quantidade: number) => void
  onAbrir: () => void
}

function ItemEstoque({ item, onAjustar, onAbrir }: ItemEstoqueProps) {
  const { produto, previsao } = item

  return (
    <Cartao className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <button type="button" onClick={onAbrir} className="min-w-0 flex-1 text-left">
          <p className="truncate font-body text-sm font-bold text-text">{produto.nome}</p>
          <p className="mt-0.5 truncate font-body text-xs text-text-muted">
            {produto.categoria} · {produto.local}
          </p>
        </button>
        <EstadoBadge estado={previsao.estado} className="shrink-0" />
      </div>

      <Contador
        valor={produto.quantidadeAtual}
        unidade={produto.unidade}
        passo={passoParaUnidade(produto.unidade)}
        onAlterar={onAjustar}
      />
    </Cartao>
  )
}
