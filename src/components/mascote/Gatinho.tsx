interface GatinhoProps {
  humor?: 'feliz' | 'dormindo'
  className?: string
}

/*
 * Mascote da Despensa — mesma geometria do gatinho que o design usa no ícone
 * do app (design/icons/app-icon.svg), recolorida para viver sobre o fundo das
 * telas em vez do quadrado rosa: pelo claro, traços no rosa profundo.
 */
export function Gatinho({ humor = 'feliz', className }: GatinhoProps) {
  return (
    <svg viewBox="56 60 400 400" className={className} role="img" aria-label="Gatinho mascote da Despensa">
      {/* orelhas */}
      <polygon points="140,182 166,80 252,160" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth="6" strokeLinejoin="round" />
      <polygon points="372,182 346,80 260,160" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth="6" strokeLinejoin="round" />

      {/* cabeça */}
      <circle cx="256" cy="302" r="142" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth="6" />

      {/* miolo das orelhas */}
      <polygon points="168,150 176,104 216,154" fill="var(--primary-claro)" />
      <polygon points="344,150 336,104 296,154" fill="var(--primary-claro)" />

      {/* bochechas */}
      <circle cx="192" cy="326" r="17" fill="var(--primary-claro)" opacity="0.85" />
      <circle cx="320" cy="326" r="17" fill="var(--primary-claro)" opacity="0.85" />

      {/* olhos */}
      {humor === 'feliz' ? (
        <>
          <circle cx="210" cy="296" r="15" fill="var(--primary-texto)" />
          <circle cx="302" cy="296" r="15" fill="var(--primary-texto)" />
        </>
      ) : (
        <>
          <path
            d="M193 292 Q210 310 227 292"
            fill="none"
            stroke="var(--primary-texto)"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M285 292 Q302 310 319 292"
            fill="none"
            stroke="var(--primary-texto)"
            strokeWidth="9"
            strokeLinecap="round"
          />
        </>
      )}

      {/* focinho */}
      <path d="M245 316 H267 L256 333 Z" fill="var(--primary-texto)" />
      <path
        d="M256 333 Q246 345 237 338 M256 333 Q266 345 275 338"
        fill="none"
        stroke="var(--primary-texto)"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {/* bigodes */}
      <path
        d="M150 300 H78 M150 319 H85 M362 300 H434 M362 319 H427"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="6"
        strokeLinecap="round"
      />

      {humor === 'dormindo' && (
        <text x="360" y="150" fontSize="54" fontWeight="800" fill="var(--primary-claro)" fontFamily="Nunito, sans-serif">
          z
        </text>
      )}
    </svg>
  )
}
