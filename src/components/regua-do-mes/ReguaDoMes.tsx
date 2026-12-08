import { differenceInCalendarDays } from 'date-fns'
import { useDataAtual } from '@/hooks/useDataAtual'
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

const LARGURA = 360
const ALTURA = 64
const MARGEM = 18
const RAIO_MIN = 4
const RAIO_MAX = 12
const RAIO_TOQUE = 22

/**
 * Elemento assinatura da tela Hoje: os próximos 30 dias como faixa horizontal.
 * Cada produto vira um ponto em `dataPrevistaFim` — diâmetro ∝ custo de
 * reposição (preço médio da embalagem), opacidade ∝ confiança da previsão.
 * Único lugar da interface com permissão para ser ornamental (spec).
 */
export function ReguaDoMes({ itens, onSelecionar }: ReguaDoMesProps) {
  const hoje = useDataAtual()

  const pontos: PontoRegua[] = itens
    .filter((item) => item.previsao.dataPrevistaFim !== null)
    .map((item) => {
      const diasReais = differenceInCalendarDays(item.previsao.dataPrevistaFim as Date, hoje)
      return {
        produtoId: item.produto.id,
        nome: item.produto.nome,
        diasReais,
        dias: Math.max(0, diasReais),
        custo: item.produto.precoMedio ?? 0,
        confianca: item.previsao.confianca,
      }
    })
    .filter((ponto) => ponto.diasReais <= 30)

  if (pontos.length === 0) return null

  const custoMaximo = Math.max(...pontos.map((p) => p.custo), 1)

  function raioDoCusto(custo: number): number {
    return RAIO_MIN + (custo / custoMaximo) * (RAIO_MAX - RAIO_MIN)
  }

  function xDosDias(dias: number): number {
    return MARGEM + (dias / 30) * (LARGURA - MARGEM * 2)
  }

  return (
    <div className="px-4 pt-4">
      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        className="w-full overflow-visible"
        role="img"
        aria-label="Régua dos próximos 30 dias: cada ponto é um produto, posicionado em quando deve acabar"
      >
        <line x1={MARGEM} y1={ALTURA / 2} x2={LARGURA - MARGEM} y2={ALTURA / 2} stroke="var(--border)" strokeWidth={1.5} />
        <line x1={xDosDias(0)} y1={ALTURA / 2 - 4} x2={xDosDias(0)} y2={ALTURA / 2 + 4} stroke="var(--border)" strokeWidth={1.5} />
        <line x1={xDosDias(15)} y1={ALTURA / 2 - 3} x2={xDosDias(15)} y2={ALTURA / 2 + 3} stroke="var(--border)" strokeWidth={1} />
        <line x1={xDosDias(30)} y1={ALTURA / 2 - 4} x2={xDosDias(30)} y2={ALTURA / 2 + 4} stroke="var(--border)" strokeWidth={1.5} />

        {pontos.map((ponto) => (
          <g
            key={ponto.produtoId}
            className="cursor-pointer"
            onClick={() => onSelecionar(ponto.produtoId)}
            tabIndex={0}
            role="button"
            aria-label={`${ponto.nome}, ${ponto.dias === 0 ? 'acaba hoje' : `acaba em ${ponto.dias} dias`}`}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelecionar(ponto.produtoId)
              }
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
        <span>+15 dias</span>
        <span>+30 dias</span>
      </div>
    </div>
  )
}
