import { useRouteError } from 'react-router-dom'
import { Botao } from '@/components/ui/Botao'

export function RotaErro() {
  const erro = useRouteError()
  const mensagem = erro instanceof Error ? erro.message : 'Algo inesperado aconteceu ao abrir esta tela.'

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-bg px-6 text-center">
      <p className="font-display text-lg font-extrabold text-text">Ops, algo saiu do esperado</p>
      <p className="max-w-xs font-body text-sm text-text-muted">{mensagem}</p>
      <Botao onClick={() => window.location.reload()}>Recarregar aplicativo</Botao>
    </div>
  )
}
