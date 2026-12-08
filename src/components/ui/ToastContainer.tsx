import { cn } from '@/lib/cn'
import { useUiStore, type TipoToast } from '@/store/useUiStore'

const estilosPorTipo: Record<TipoToast, string> = {
  sucesso: 'border-ok text-ok-texto',
  erro: 'border-danger text-danger-texto',
  info: 'border-primary text-primary-texto',
}

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts)
  const removerToast = useUiStore((s) => s.removerToast)
  if (toasts.length === 0) return null

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(3.75rem+env(safe-area-inset-top))] z-50 flex flex-col items-center gap-2 px-4"
    >
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          role="status"
          onClick={() => removerToast(toast.id)}
          className={cn(
            'pointer-events-auto max-w-sm rounded-button border bg-surface px-4 py-2.5 font-body text-sm font-bold shadow-pink',
            estilosPorTipo[toast.tipo],
          )}
        >
          {toast.mensagem}
        </button>
      ))}
    </div>
  )
}
