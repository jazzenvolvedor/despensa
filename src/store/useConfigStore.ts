import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { CATEGORIAS_PADRAO, LOCAIS_PADRAO } from '@/types/domain'
import { CONFIG_METRICAS_PADRAO } from '@/types/metrics'
import { idbStorage } from './idb-storage'

export type Tema = 'claro' | 'escuro' | 'sistema'

interface ConfigState {
  leadTimeDias: number
  diasDeSeguranca: number
  horizonteCompra: number
  categorias: string[]
  locais: string[]
  tema: Tema

  definirLeadTimeDias: (dias: number) => void
  definirDiasDeSeguranca: (dias: number) => void
  definirHorizonteCompra: (dias: number) => void
  definirTema: (tema: Tema) => void
  adicionarCategoria: (categoria: string) => void
  removerCategoria: (categoria: string) => void
  adicionarLocal: (local: string) => void
  removerLocal: (local: string) => void
}

export const useConfigStore = create<ConfigState>()(
  persist(
    (set) => ({
      leadTimeDias: CONFIG_METRICAS_PADRAO.leadTimeDias,
      diasDeSeguranca: CONFIG_METRICAS_PADRAO.diasDeSeguranca,
      horizonteCompra: CONFIG_METRICAS_PADRAO.horizonteCompra,
      categorias: [...CATEGORIAS_PADRAO],
      locais: [...LOCAIS_PADRAO],
      tema: 'sistema',

      definirLeadTimeDias: (dias) => set({ leadTimeDias: dias }),
      definirDiasDeSeguranca: (dias) => set({ diasDeSeguranca: dias }),
      definirHorizonteCompra: (dias) => set({ horizonteCompra: dias }),
      definirTema: (tema) => set({ tema }),
      adicionarCategoria: (categoria) =>
        set((state) => (state.categorias.includes(categoria) ? state : { categorias: [...state.categorias, categoria] })),
      removerCategoria: (categoria) => set((state) => ({ categorias: state.categorias.filter((c) => c !== categoria) })),
      adicionarLocal: (local) =>
        set((state) => (state.locais.includes(local) ? state : { locais: [...state.locais, local] })),
      removerLocal: (local) => set((state) => ({ locais: state.locais.filter((l) => l !== local) })),
    }),
    {
      name: 'despensa-config',
      storage: createJSONStorage(() => idbStorage),
    },
  ),
)
