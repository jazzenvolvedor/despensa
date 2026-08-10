import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      bg: 'var(--bg)',
      surface: 'var(--surface)',
      'surface-alt': 'var(--surface-alt)',
      border: 'var(--border)',
      primary: 'var(--primary)',
      'primary-soft': 'var(--primary-soft)',
      'primary-claro': 'var(--primary-claro)',
      'primary-texto': 'var(--primary-texto)',
      text: 'var(--text)',
      'text-corpo': 'var(--text-corpo)',
      'text-muted': 'var(--text-muted)',
      ok: 'var(--ok)',
      'ok-texto': 'var(--ok-texto)',
      warn: 'var(--warn)',
      'warn-texto': 'var(--warn-texto)',
      danger: 'var(--danger)',
      'danger-texto': 'var(--danger-texto)',
      accent: 'var(--accent)',
    },
    // Nunito (arredondada, kawaii) em display e corpo; mono só para números tabulares
    fontFamily: {
      display: ['Nunito', 'sans-serif'],
      body: ['Nunito', 'sans-serif'],
      mono: ['"JetBrains Mono"', 'monospace'],
    },
    borderRadius: {
      none: '0px',
      card: '20px',
      button: '14px',
      chip: '999px',
      full: '9999px',
    },
    extend: {
      boxShadow: {
        pink: '0 10px 30px rgba(201,95,129,0.18)',
        'pink-sm': '0 4px 20px rgba(201,95,129,0.12)',
      },
    },
  },
  plugins: [],
} satisfies Config
