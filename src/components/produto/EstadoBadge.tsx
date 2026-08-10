import { Chip } from '@/components/ui/Chip'
import { ROTULO_ESTADO } from '@/lib/copy'
import type { EstadoAtencao } from '@/types/metrics'

const tomPorEstado: Record<EstadoAtencao, 'ok' | 'warn' | 'danger'> = {
  esgotado: 'danger',
  critico: 'danger',
  atencao: 'warn',
  ok: 'ok',
}

export function EstadoBadge({ estado, className }: { estado: EstadoAtencao; className?: string }) {
  return (
    <Chip tom={tomPorEstado[estado]} className={className}>
      {ROTULO_ESTADO[estado]}
    </Chip>
  )
}
