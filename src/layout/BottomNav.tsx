import { NavLink } from 'react-router-dom'
import {
  IconeAjustes,
  IconeEstoque,
  IconeHoje,
  IconeListaDeCompras,
  IconeMetricas,
} from '@/components/ui/icones/IconesNav'
import { cn } from '@/lib/cn'

const ITENS = [
  { to: '/', rotulo: 'Hoje', Icone: IconeHoje },
  { to: '/estoque', rotulo: 'Estoque', Icone: IconeEstoque },
  { to: '/lista-de-compras', rotulo: 'Lista', Icone: IconeListaDeCompras },
  { to: '/metricas', rotulo: 'Métricas', Icone: IconeMetricas },
  { to: '/ajustes', rotulo: 'Ajustes', Icone: IconeAjustes },
]

export function BottomNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
      aria-label="Navegação principal"
    >
      {ITENS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) =>
            cn(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 py-2 font-body text-[11px] font-bold',
              isActive ? 'text-primary-texto' : 'text-text-muted',
            )
          }
        >
          <item.Icone aria-hidden className="h-6 w-6" />
          {item.rotulo}
        </NavLink>
      ))}
    </nav>
  )
}
