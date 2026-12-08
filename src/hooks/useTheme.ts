import { useEffect } from 'react'
import { useConfigStore } from '@/store/useConfigStore'

const COR_TEMA_CLARO = '#C95F81'
const COR_TEMA_ESCURO = '#241a1e'

/** Aplica a classe `.dark` no <html> e sincroniza `<meta name="theme-color">` conforme o tema escolhido. */
export function useTheme(): void {
  const tema = useConfigStore((s) => s.tema)

  useEffect(() => {
    const root = document.documentElement
    const consultaSistema = window.matchMedia('(prefers-color-scheme: dark)')

    try {
      localStorage.setItem('despensa-tema', tema)
    } catch {
      // ignora quando localStorage não está disponível (ex.: navegação privada restrita)
    }

    const aplicar = () => {
      const escuro = tema === 'escuro' || (tema === 'sistema' && consultaSistema.matches)
      root.classList.toggle('dark', escuro)

      const metaTheme = document.querySelector('meta[name="theme-color"]')
      if (metaTheme) metaTheme.setAttribute('content', escuro ? COR_TEMA_ESCURO : COR_TEMA_CLARO)

      const metaAppleStatus = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
      if (metaAppleStatus) metaAppleStatus.setAttribute('content', escuro ? 'black-translucent' : 'default')
    }

    aplicar()

    if (tema === 'sistema') {
      consultaSistema.addEventListener('change', aplicar)
      return () => consultaSistema.removeEventListener('change', aplicar)
    }
  }, [tema])
}
