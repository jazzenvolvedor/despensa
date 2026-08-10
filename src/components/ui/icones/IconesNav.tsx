import type { SVGProps } from 'react'

/*
 * Ícones de navegação do pacote entregue pelo design ("Navegação, app & favicon").
 * Todos em viewBox 24×24, traço 2px, pontas e cantos arredondados, `currentColor`
 * — a cor vem do tema, sem precisar de variante por modo claro/escuro.
 * Fonte: design/icons/*.svg
 */

type IconeProps = SVGProps<SVGSVGElement>

const propsBase = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} satisfies Partial<IconeProps>

/** Casinha — tela Hoje. */
export function IconeHoje(props: IconeProps) {
  return (
    <svg {...propsBase} {...props}>
      <path d="M3.5 11.2 12 4.5l8.5 6.7" />
      <path d="M5.5 10v8.5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V10" />
      <path d="M9.5 20v-4.5a2.5 2.5 0 0 1 5 0V20" />
    </svg>
  )
}

/** Caixote — tela Estoque. */
export function IconeEstoque(props: IconeProps) {
  return (
    <svg {...propsBase} {...props}>
      <rect x="4" y="7" width="16" height="13" rx="2.5" />
      <path d="M4 11.5h16" />
      <path d="M9.5 7V5.5a2 2 0 0 1 2-2h1a2 2 0 0 1 2 2V7" />
    </svg>
  )
}

/** Checklist — tela Lista de compras. */
export function IconeListaDeCompras(props: IconeProps) {
  return (
    <svg {...propsBase} {...props}>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <path d="M7.4 9.3l1.4 1.4 2.7-2.9" />
      <path d="M13.8 9.5h2.8" />
      <path d="M7.4 14.8l1.4 1.4 2.7-2.9" />
      <path d="M13.8 15h2.8" />
    </svg>
  )
}

/** Barras — tela Métricas. */
export function IconeMetricas(props: IconeProps) {
  return (
    <svg {...propsBase} {...props}>
      <path d="M4 20h16" />
      <path d="M6.5 20v-4" />
      <path d="M12 20V8.5" />
      <path d="M17.5 20v-7" />
    </svg>
  )
}

/** Controles deslizantes — tela Ajustes. */
export function IconeAjustes(props: IconeProps) {
  return (
    <svg {...propsBase} {...props}>
      <path d="M4 8.5h8.7" />
      <path d="M17.3 8.5H20" />
      <circle cx="15" cy="8.5" r="2.3" />
      <path d="M4 15.5h2.7" />
      <path d="M11.3 15.5H20" />
      <circle cx="9" cy="15.5" r="2.3" />
    </svg>
  )
}
