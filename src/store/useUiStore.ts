import { create } from 'zustand'

export type TipoToast = 'sucesso' | 'erro' | 'info'

export interface Toast {
  id: string
  mensagem: string
  tipo: TipoToast
}

interface UiState {
  toasts: Toast[]
  mostrarToast: (mensagem: string, tipo?: TipoToast) => void
  removerToast: (id: string) => void
}

export const useUiStore = create<UiState>()((set) => ({
  toasts: [],

  mostrarToast: (mensagem, tipo = 'sucesso') => {
    const id = crypto.randomUUID()
    set((state) => ({ toasts: [...state.toasts, { id, mensagem, tipo }] }))
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
    }, 3000)
  },

  removerToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}))
