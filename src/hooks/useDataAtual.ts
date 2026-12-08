import { useEffect, useState } from 'react'

function chaveDia(data: Date): string {
  return `${data.getFullYear()}-${data.getMonth()}-${data.getDate()}`
}

/**
 * Mantém a data de referência atualizada mesmo quando o PWA fica aberto em
 * segundo plano de um dia para o outro (comum em apps instalados no celular).
 */
export function useDataAtual(): Date {
  const [hoje, setHoje] = useState(() => new Date())

  useEffect(() => {
    const verificarViradaDeDia = () => {
      const agora = new Date()
      setHoje((atual) => (chaveDia(atual) === chaveDia(agora) ? atual : agora))
    }

    const aoFocar = () => {
      if (document.visibilityState === 'visible') verificarViradaDeDia()
    }

    document.addEventListener('visibilitychange', aoFocar)
    window.addEventListener('focus', verificarViradaDeDia)
    const intervalo = window.setInterval(verificarViradaDeDia, 60_000 * 15)

    return () => {
      document.removeEventListener('visibilitychange', aoFocar)
      window.removeEventListener('focus', verificarViradaDeDia)
      window.clearInterval(intervalo)
    }
  }, [])

  return hoje
}
