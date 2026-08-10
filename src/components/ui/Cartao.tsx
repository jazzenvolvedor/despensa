import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/cn'

interface CartaoProps extends HTMLAttributes<HTMLDivElement> {
  alt?: boolean
  children: ReactNode
}

export function Cartao({ alt = false, className, children, ...props }: CartaoProps) {
  return (
    <div
      className={cn(
        'rounded-card border border-border p-4 shadow-pink-sm',
        alt ? 'bg-surface-alt' : 'bg-surface',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
