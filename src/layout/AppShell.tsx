import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Botao } from '@/components/ui/Botao'
import { ToastContainer } from '@/components/ui/ToastContainer'
import { usePwaInit } from '@/hooks/usePwa'
import { useTheme } from '@/hooks/useTheme'
import { useDespensaStore } from '@/store/useDespensaStore'
import { usePwaStore } from '@/store/usePwaStore'
import { BottomNav } from './BottomNav'
import { TopBar } from './TopBar'

export function AppShell() {
  useTheme()
  usePwaInit()

  const location = useLocation()
  const hidratar = useDespensaStore((s) => s.hidratar)
  const hidratado = useDespensaStore((s) => s.hidratado)
  const erroHidratacao = useDespensaStore((s) => s.erroHidratacao)
  const precisaAtualizar = usePwaStore((s) => s.precisaAtualizar)
  const acaoAtualizar = usePwaStore((s) => s.acaoAtualizar)

  useEffect(() => {
    hidratar()
  }, [hidratar])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [location.pathname])

  if (!hidratado) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg">
        <p className="font-display text-text-muted">Carregando…</p>
      </div>
    )
  }

  if (erroHidratacao) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-bg px-6 text-center">
        <p className="font-display text-lg font-extrabold text-text">Não foi possível abrir sua despensa</p>
        <p className="max-w-xs font-body text-sm text-text-muted">{erroHidratacao}</p>
        <Botao onClick={() => hidratar()}>Tentar novamente</Botao>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <TopBar />

      {precisaAtualizar && acaoAtualizar && (
        <div
          role="status"
          className="border-b border-border bg-primary-soft px-4 py-2.5"
        >
          <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-3">
            <p className="font-body text-xs font-bold text-primary-texto">Nova versão do aplicativo disponível</p>
            <Botao tamanho="sm" onClick={() => acaoAtualizar()}>
              Atualizar
            </Botao>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-lg flex-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        <Suspense
          fallback={
            <div className="flex items-center justify-center py-16">
              <p className="font-display text-sm text-text-muted">Carregando…</p>
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
      <BottomNav />
      <ToastContainer />
    </div>
  )
}
