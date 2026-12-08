import { useLocation } from 'react-router-dom'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { usePwaStore } from '@/store/usePwaStore'

const TITULOS: Record<string, string> = {
  '/': 'Hoje',
  '/estoque': 'Estoque',
  '/lista-de-compras': 'Lista de compras',
  '/metricas': 'Métricas',
  '/ajustes': 'Ajustes',
}

export function TopBar() {
  const location = useLocation()
  const online = useOnlineStatus()
  const eventoInstalacao = usePwaStore((s) => s.eventoInstalacao)
  const instalado = usePwaStore((s) => s.instalado)
  const instalarApp = usePwaStore((s) => s.instalarApp)

  if (location.pathname.startsWith('/produto/')) return null

  const titulo = TITULOS[location.pathname] ?? 'Despensa'

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-2 px-4 py-3">
        <h1 className="font-display text-xl font-extrabold text-text">{titulo}</h1>

        <div className="flex items-center gap-2">
          {!online && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-chip bg-surface-alt px-2.5 py-1 font-body text-[11px] font-bold text-text-muted"
            >
              <span className="h-2 w-2 rounded-full bg-warn" aria-hidden="true" />
              Offline
            </span>
          )}
          {eventoInstalacao && !instalado && (
            <button
              type="button"
              onClick={() => instalarApp()}
              className="inline-flex min-h-9 items-center rounded-chip bg-primary-soft px-3 py-1 font-body text-xs font-bold text-primary-texto transition-opacity active:opacity-80"
            >
              Instalar app
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
