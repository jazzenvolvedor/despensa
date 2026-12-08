import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { usePwaStore, type BeforeInstallPromptEvent } from '@/store/usePwaStore'
import { useUiStore } from '@/store/useUiStore'

/**
 * Inicializa os recursos de PWA no AppShell:
 * - Registro do service worker (offline-first + atualizações seguras)
 * - Captura do evento `beforeinstallprompt` (instalação nativa)
 * - Detecção de modo standalone (`appinstalled` / `display-mode`)
 * - Solicitação silenciosa de armazenamento persistente (`navigator.storage.persist`)
 */
export function usePwaInit(): void {
  const definirEventoInstalacao = usePwaStore((s) => s.definirEventoInstalacao)
  const definirInstalado = usePwaStore((s) => s.definirInstalado)
  const definirStatusSw = usePwaStore((s) => s.definirStatusSw)
  const definirArmazenamentoPersistente = usePwaStore((s) => s.definirArmazenamentoPersistente)
  const mostrarToast = useUiStore((s) => s.mostrarToast)

  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      // Verifica atualizações quando o usuário volta para o app instalado
      const verificarAtualizacao = () => {
        if (document.visibilityState === 'visible' && navigator.onLine) {
          registration.update().catch(() => {})
        }
      }
      document.addEventListener('visibilitychange', verificarAtualizacao)
    },
    onOfflineReady() {
      mostrarToast('Pronto para funcionar offline', 'info')
    },
  })

  useEffect(() => {
    definirStatusSw({
      precisaAtualizar: needRefresh,
      prontoOffline: offlineReady,
      acaoAtualizar: () => updateServiceWorker(true),
    })
  }, [needRefresh, offlineReady, updateServiceWorker, definirStatusSw])

  useEffect(() => {
    const aoBeforeInstall = (e: Event) => {
      e.preventDefault()
      definirEventoInstalacao(e as BeforeInstallPromptEvent)
    }

    const aoInstalar = () => {
      definirInstalado(true)
      mostrarToast('Aplicativo instalado!')
    }

    const mqStandalone = window.matchMedia('(display-mode: standalone)')
    const aoMudarModo = (e: MediaQueryListEvent) => definirInstalado(e.matches)

    window.addEventListener('beforeinstallprompt', aoBeforeInstall)
    window.addEventListener('appinstalled', aoInstalar)
    mqStandalone.addEventListener('change', aoMudarModo)

    return () => {
      window.removeEventListener('beforeinstallprompt', aoBeforeInstall)
      window.removeEventListener('appinstalled', aoInstalar)
      mqStandalone.removeEventListener('change', aoMudarModo)
    }
  }, [definirEventoInstalacao, definirInstalado, mostrarToast])

  useEffect(() => {
    async function solicitarPersistencia() {
      if (!navigator.storage?.persist) return
      try {
        const jaPersistente = await navigator.storage.persisted?.()
        if (jaPersistente) {
          definirArmazenamentoPersistente(true)
          return
        }
        const concedido = await navigator.storage.persist()
        definirArmazenamentoPersistente(concedido)
      } catch {
        definirArmazenamentoPersistente(null)
      }
    }

    solicitarPersistencia()
  }, [definirArmazenamentoPersistente])
}
