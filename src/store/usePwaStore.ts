import { create } from 'zustand'

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

function detectarStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
}

function detectarIosSafari(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const ehIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const ehChromeOuFirefoxIos = /CriOS|FxiOS|EdgiOS/.test(ua)
  return ehIos && !ehChromeOuFirefoxIos
}

interface PwaState {
  eventoInstalacao: BeforeInstallPromptEvent | null
  instalado: boolean
  ehIosSafari: boolean
  bannerInstalacaoDispensado: boolean
  precisaAtualizar: boolean
  prontoOffline: boolean
  armazenamentoPersistente: boolean | null
  acaoAtualizar: (() => Promise<void>) | null

  definirEventoInstalacao: (evento: BeforeInstallPromptEvent | null) => void
  definirInstalado: (instalado: boolean) => void
  dispensarBannerInstalacao: () => void
  definirStatusSw: (status: {
    precisaAtualizar: boolean
    prontoOffline: boolean
    acaoAtualizar: (() => Promise<void>) | null
  }) => void
  definirArmazenamentoPersistente: (valor: boolean | null) => void
  instalarApp: () => Promise<'accepted' | 'dismissed' | 'indisponivel'>
}

function lerBannerDispensado(): boolean {
  try {
    return localStorage.getItem('despensa-install-dismissed') === '1'
  } catch {
    return false
  }
}

export const usePwaStore = create<PwaState>()((set, get) => ({
  eventoInstalacao: null,
  instalado: detectarStandalone(),
  ehIosSafari: detectarIosSafari(),
  bannerInstalacaoDispensado: lerBannerDispensado(),
  precisaAtualizar: false,
  prontoOffline: false,
  armazenamentoPersistente: null,
  acaoAtualizar: null,

  definirEventoInstalacao: (evento) => set({ eventoInstalacao: evento }),
  definirInstalado: (instalado) => set({ instalado, ...(instalado ? { eventoInstalacao: null } : {}) }),
  dispensarBannerInstalacao: () => {
    try {
      localStorage.setItem('despensa-install-dismissed', '1')
    } catch {
      // ignora
    }
    set({ bannerInstalacaoDispensado: true })
  },
  definirStatusSw: ({ precisaAtualizar, prontoOffline, acaoAtualizar }) =>
    set({ precisaAtualizar, prontoOffline, acaoAtualizar }),
  definirArmazenamentoPersistente: (valor) => set({ armazenamentoPersistente: valor }),

  instalarApp: async () => {
    const evento = get().eventoInstalacao
    if (!evento) return 'indisponivel'
    await evento.prompt()
    const { outcome } = await evento.userChoice
    if (outcome === 'accepted') {
      set({ eventoInstalacao: null, instalado: true })
    }
    return outcome
  },
}))
