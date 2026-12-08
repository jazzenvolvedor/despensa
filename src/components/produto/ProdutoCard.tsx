import { useMemo, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarraDeProgresso } from '@/components/ui/BarraDeProgresso'
import { Botao } from '@/components/ui/Botao'
import { Cartao } from '@/components/ui/Cartao'
import { useDataAtual } from '@/hooks/useDataAtual'
import type { ProdutoComPrevisao } from '@/hooks/useProdutosComputados'
import { fraseDePrevisao } from '@/lib/copy'
import { diasAteVencerMaisProximo } from '@/lib/metrics'
import { useConfigStore } from '@/store/useConfigStore'
import { useDespensaStore } from '@/store/useDespensaStore'
import { useUiStore } from '@/store/useUiStore'
import { EstadoBadge } from './EstadoBadge'

const TOM_POR_ESTADO = { esgotado: 'danger', critico: 'danger', atencao: 'warn', ok: 'ok' } as const

export function ProdutoCard({ item }: { item: ProdutoComPrevisao }) {
  const { produto, previsao } = item
  const navigate = useNavigate()
  const hoje = useDataAtual()
  const registrarUso = useDespensaStore((s) => s.registrarUso)
  const registrarCompra = useDespensaStore((s) => s.registrarCompraEAtualizarEstoque)
  const mostrarToast = useUiStore((s) => s.mostrarToast)

  const leadTimeDias = useConfigStore((s) => s.leadTimeDias)
  const diasDeSeguranca = useConfigStore((s) => s.diasDeSeguranca)
  const horizonteCompra = useConfigStore((s) => s.horizonteCompra)
  const horizonteReferencia = Math.max(1, leadTimeDias + diasDeSeguranca + horizonteCompra)

  const lotes = useDespensaStore((s) => s.lotes)
  const diasAteVencer = useMemo(() => {
    const lotesDoProduto = Object.values(lotes).filter((l) => l.produtoId === produto.id)
    return diasAteVencerMaisProximo(lotesDoProduto, hoje)
  }, [lotes, produto.id, hoje])

  async function aoRegistrarUso(e: MouseEvent) {
    e.stopPropagation()
    const quantidade = previsao.consumoDiario.valor ?? produto.tamanhoEmbalagem / 30
    const registrou = await registrarUso(produto.id, quantidade)
    if (registrou) mostrarToast('Uso registrado')
  }

  async function aoComprar(e: MouseEvent) {
    e.stopPropagation()
    await registrarCompra({ produtoId: produto.id, quantidade: produto.tamanhoEmbalagem })
    mostrarToast('Compra registrada')
  }

  const progresso = previsao.diasDeCobertura !== null ? previsao.diasDeCobertura / horizonteReferencia : null
  const semEstoque = produto.quantidadeAtual <= 0

  return (
    <Cartao
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/produto/${produto.id}`)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          navigate(`/produto/${produto.id}`)
        }
      }}
      className="cursor-pointer transition-transform active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-body text-sm font-bold text-text">{produto.nome}</p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-text-muted">
            {fraseDePrevisao(previsao, diasAteVencer)}
          </p>
        </div>
        <EstadoBadge estado={previsao.estado} className="shrink-0" />
      </div>

      {progresso !== null && (
        <BarraDeProgresso progresso={progresso} tom={TOM_POR_ESTADO[previsao.estado]} className="mt-3" />
      )}

      <div className="mt-3 flex gap-2">
        <Botao tamanho="sm" variante="secondary" onClick={aoRegistrarUso} disabled={semEstoque}>
          Registrar uso
        </Botao>
        <Botao tamanho="sm" variante="ghost" onClick={aoComprar}>
          Comprei
        </Botao>
      </div>
    </Cartao>
  )
}
