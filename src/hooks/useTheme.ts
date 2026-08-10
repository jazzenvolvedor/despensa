import { useEffect } from 'react'
import { useConfigStore } from '@/store/useConfigStore'

/** Aplica a classe `.dark` no <html> conforme o tema escolhido (ou a preferência do sistema). */
export function useTheme(): void {
  const tema = useConfigStore((s) => s.tema)

  useEffect(() => {
    const root = document.documentElement
    const consultaSistema = window.matchMedia('(prefers-color-scheme: dark)')

    const aplicar = () => {
      const escuro = tema === 'escuro' || (tema === 'sistema' && consultaSistema.matches)
      root.classList.toggle('dark', escuro)
    }

    aplicar()

    if (tema === 'sistema') {
      consultaSistema.addEventListener('change', aplicar)
      return () => consultaSistema.removeEventListener('change', aplicar)
    }
  }, [tema])
}
