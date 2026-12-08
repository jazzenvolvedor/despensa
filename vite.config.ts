import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const base = process.env.VITE_BASE_PATH ?? '/'

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      manifest: {
        id: base,
        name: 'Despensa — Controle de estoque doméstico',
        short_name: 'Despensa',
        description: 'Controle de estoque doméstico offline-first',
        theme_color: '#C95F81',
        background_color: '#FDF6F8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: base,
        scope: base,
        lang: 'pt-BR',
        categories: ['lifestyle', 'utilities', 'food'],
        icons: [
          { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: `${base}icons/icon-maskable-192.png`, sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: `${base}icons/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          {
            name: 'Hoje',
            short_name: 'Hoje',
            description: 'Ver o que precisa de atenção hoje',
            url: base,
            icons: [{ src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Estoque',
            short_name: 'Estoque',
            description: 'Abrir lista completa do estoque',
            url: `${base}estoque`,
            icons: [{ src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Lista de compras',
            short_name: 'Lista',
            description: 'Ver o que precisa comprar',
            url: `${base}lista-de-compras`,
            icons: [{ src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' }],
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2,webmanifest}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
      // Service worker só no build de produção. Em dev ele fazia precache
      // apenas do index.html — quando o servidor caía, servia esse HTML sem
      // os scripts e a página abria em branco. Para testar offline de verdade:
      // `npm run build && npm run preview`.
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
  },
})
