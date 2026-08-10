import { differenceInCalendarDays } from 'date-fns'
import type { ProdutoComPrevisao } from '@/hooks/useProdutosComputados'
import type { Confianca } from '@/types/metrics'

interface ReguaDoMesProps {
  itens: ProdutoComPrevisao[]
  onSelecionar: (produtoId: string) => void
}

interface PontoRegua {
  produtoId: string
  nome: string
  dias: number
  custo: number
  confianca: Confianca
}

const OPACIDADE_POR_CONFIANCA: Record<Confianca, number> = {
  alta: 1,
  media: 0.7,
  baixa: 0.45,
  aprendendo: 0.25,
}

const LARGURA = 640
const ALTURA = 72
const MARGEM = 20
const RAIO_MIN = 4
const RAIO_MAX = 14
const RAIO_TOQUE = 22

/**
 * Elemento assinatura da tela Hoje: os próximos 30 dias como faixa horizontal.
 * Cada produto vira um ponto em `dataPrevistaFim` — diâmetro ∝ custo de
 * reposição (preço médio da embalagem), opacidade ∝ confiança da previsão.
 * Único lugar da interface com permissão para ser ornamental (spec).
 */
export function ReguaDoMes({ itens, onSelecionar }: ReguaDoMesProps) {
  const hoje = new Date()

  const pontos: PontoRegua[] = itens
    .filter((item) => item.previsao.dataPrevistaFim !== null)
    .map((item) => {
      const dias = differenceInCalendarDays(item.previsao.dataPrevistaFim as Date, hoje)
      return {
        produtoId: item.produto.id,
        nome: item.produto.nome,
        dias: Math.max(0, Math.min(30, dias)),
        custo: item.produto.precoMedio ?? 0,
        confianca: item.previsao.confianca,
      }
    })
    .filter((ponto) => ponto.dias >= 0 && ponto.dias <= 30)

  if (pontos.length === 0) return null

  const custoMaximo = Math.max(...pontos.map((p) => p.custo), 1)

  function raioDoCusto(custo: number): number {
    return RAIO_MIN + (custo / custoMaximo) * (RAIO_MAX - RAIO_MIN)
  }

  function xDosDias(dias: number): number {
    return MARGEM + (dias / 30) * (LARGURA - MARGEM * 2)
  }

  return (
    <div className="overflow-x-auto px-4 pt-4">
      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        className="w-full min-w-[480px]"
        role="img"
        aria-label="Régua dos próximos 30 dias: cada ponto é um produto, posicionado em quando deve acabar"
      >
        <line x1={MARGEM} y1={ALTURA / 2} x2={LARGURA - MARGEM} y2={ALTURA / 2} stroke="var(--border)" strokeWidth={1} />

        {pontos.map((ponto) => (
          <g
            key={ponto.produtoId}
            className="cursor-pointer"
            onClick={() => onSelecionar(ponto.produtoId)}
            tabIndex={0}
            role="button"
            aria-label={ponto.nome}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onSelecionar(ponto.produtoId)
            }}
          >
            <circle cx={xDosDias(ponto.dias)} cy={ALTURA / 2} r={RAIO_TOQUE} fill="transparent" />
            <circle
              cx={xDosDias(ponto.dias)}
              cy={ALTURA / 2}
              r={raioDoCusto(ponto.custo)}
              fill="var(--primary)"
              opacity={OPACIDADE_POR_CONFIANCA[ponto.confianca]}
            />
            <title>{ponto.nome}</title>
          </g>
        ))}
      </svg>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-text-muted">
        <span>hoje</span>
        <span>+30 dias</span>
      </div>
    </div>
  )
}
