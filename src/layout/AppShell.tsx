import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { ToastContainer } from '@/components/ui/ToastContainer'
import { useTheme } from '@/hooks/useTheme'
import { useDespensaStore } from '@/store/useDespensaStore'
import { BottomNav } from './BottomNav'
import { TopBar } from './TopBar'

export function AppShell() {
  useTheme()

  const hidratar = useDespensaStore((s) => s.hidratar)
  const hidratado = useDespensaStore((s) => s.hidratado)

  useEffect(() => {
    hidratar()
  }, [hidratar])

  if (!hidratado) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-bg">
        <p className="font-display text-text-muted">Carregando…</p>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-text">
      <TopBar />
      <main className="flex-1 pb-24">
        <Outlet />
      </main>
      <BottomNav />
      <ToastContainer />
    </div>
  )
}
