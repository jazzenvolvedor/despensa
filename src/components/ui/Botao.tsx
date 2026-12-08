import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Variante = 'primary' | 'secondary' | 'ghost' | 'danger'
type Tamanho = 'md' | 'sm'

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante
  tamanho?: Tamanho
  children: ReactNode
}

// usa as variantes "-texto" (mais escuras) como fundo sólido, não as cores base do spec:
// texto branco/escuro sobre a cor base fica abaixo de AA (4.5:1) em pelo menos um dos temas
const estilosPorVariante: Record<Variante, string> = {
  primary: 'bg-primary-texto text-surface hover:opacity-90',
  secondary: 'bg-primary-soft text-text hover:opacity-80',
  ghost: 'bg-transparent text-text hover:bg-surface-alt',
  danger: 'bg-danger-texto text-surface hover:opacity-90',
}

// ambos os tamanhos mantêm min-h-11 (44px) — alvo de toque mínimo do spec;
// "sm" só reduz padding/fonte para caber mais ações lado a lado
const estilosPorTamanho: Record<Tamanho, string> = {
  md: 'min-h-11 px-4 text-sm',
  sm: 'min-h-11 px-3 text-xs',
}

export function Botao({ variante = 'primary', tamanho = 'md', className, children, ...props }: BotaoProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-button font-body font-bold transition-[opacity,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        estilosPorVariante[variante],
        estilosPorTamanho[tamanho],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
