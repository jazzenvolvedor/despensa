import { useLocation } from 'react-router-dom'

const TITULOS: Record<string, string> = {
  '/': 'Hoje',
  '/estoque': 'Estoque',
  '/lista-de-compras': 'Lista de compras',
  '/metricas': 'Métricas',
  '/ajustes': 'Ajustes',
}

export function TopBar() {
  const location = useLocation()
  if (location.pathname.startsWith('/produto/')) return null

  const titulo = TITULOS[location.pathname] ?? 'Despensa'

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg px-4 py-3">
      <h1 className="font-display text-xl font-extrabold text-text">{titulo}</h1>
    </header>
  )
}
