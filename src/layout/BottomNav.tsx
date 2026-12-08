import { differenceInCalendarDays } from 'date-fns'
import { useMemo } from 'react'
import { NavLink } from 'react-router-dom'
import {
  IconeAjustes,
  IconeEstoque,
  IconeHoje,
  IconeListaDeCompras,
  IconeMetricas,
} from '@/components/ui/icones/IconesNav'
import { useDataAtual } from '@/hooks/useDataAtual'
import { useProdutosComputados } from '@/hooks/useProdutosComputados'
import { cn } from '@/lib/cn'
import { useConfigStore } from '@/store/useConfigStore'

const ITENS = [
  { to: '/', rotulo: 'Hoje', Icone: IconeHoje },
  { to: '/estoque', rotulo: 'Estoque', Icone: IconeEstoque },
  { to: '/lista-de-compras', rotulo: 'Lista', Icone: IconeListaDeCompras },
  { to: '/metricas', rotulo: 'Métricas', Icone: IconeMetricas },
  { to: '/ajustes', rotulo: 'Ajustes', Icone: IconeAjustes },
]

export function BottomNav() {
  const itens = useProdutosComputados()
  const horizonteCompra = useConfigStore((s) => s.horizonteCompra)
  const hoje = useDataAtual()

  const { qtdAlertas, qtdLista } = useMemo(() => {
    let alertas = 0
    let lista = 0
    for (const item of itens) {
      if (item.previsao.estado !== 'ok') {
        alertas++
        lista++
      } else if (
        item.previsao.dataPrevistaFim !== null &&
        differenceInCalendarDays(item.previsao.dataPrevistaFim, hoje) <= horizonteCompra
      ) {
        lista++
      }
    }
    return { qtdAlertas: alertas, qtdLista: lista }
  }, [itens, horizonteCompra, hoje])

  const badgePorRota: Record<string, number> = {
    '/': qtdAlertas,
    '/lista-de-compras': qtdLista,
  }

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm"
      aria-label="Navegação principal"
    >
      <div className="mx-auto flex w-full max-w-lg">
        {ITENS.map((item) => {
          const contagem = badgePorRota[item.to] ?? 0
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 font-body text-[11px] font-bold transition-colors active:opacity-75',
                  isActive ? 'text-primary-texto' : 'text-text-muted',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'relative flex h-7 w-12 items-center justify-center rounded-chip transition-colors',
                      isActive && 'bg-primary-soft',
                    )}
                  >
                    <item.Icone aria-hidden className="h-5 w-5" />
                    {contagem > 0 && (
                      <span
                        aria-label={`${contagem} ${contagem === 1 ? 'item' : 'itens'}`}
                        className="absolute -top-0.5 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary-texto px-1 font-mono text-[10px] font-bold leading-none text-surface"
                      >
                        {contagem > 99 ? '99+' : contagem}
                      </span>
                    )}
                  </span>
                  <span>{item.rotulo}</span>
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
