import { cn } from '@/lib/cn'
import { useUiStore, type TipoToast } from '@/store/useUiStore'

const estilosPorTipo: Record<TipoToast, string> = {
  sucesso: 'border-ok text-ok-texto',
  erro: 'border-danger text-danger-texto',
  info: 'border-primary text-primary-texto',
}

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts)
  if (toasts.length === 0) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(3.5rem_+_env(safe-area-inset-bottom)_+_1rem)] z-50 flex flex-col items-center gap-2 px-4">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className={cn(
            'pointer-events-auto rounded-button border bg-surface px-4 py-3 font-body text-sm shadow-pink',
            estilosPorTipo[toast.tipo],
          )}
        >
          {toast.mensagem}
        </div>
      ))}
    </div>
  )
}
