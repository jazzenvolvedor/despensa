import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '@/layout/AppShell'
import { RotaErro } from '@/layout/RotaErro'

export const router = createBrowserRouter(
  [
    {
      element: <AppShell />,
      errorElement: <RotaErro />,
      children: [
        { path: '/', lazy: () => import('@/screens/Hoje/HojeScreen').then((m) => ({ Component: m.default })) },
        {
          path: '/estoque',
          lazy: () => import('@/screens/Estoque/EstoqueScreen').then((m) => ({ Component: m.default })),
        },
        {
          path: '/produto/:id',
          lazy: () => import('@/screens/Produto/ProdutoScreen').then((m) => ({ Component: m.default })),
        },
        {
          path: '/lista-de-compras',
          lazy: () => import('@/screens/ListaDeCompras/ListaDeComprasScreen').then((m) => ({ Component: m.default })),
        },
        {
          path: '/metricas',
          lazy: () => import('@/screens/Metricas/MetricasScreen').then((m) => ({ Component: m.default })),
        },
        {
          path: '/ajustes',
          lazy: () => import('@/screens/Ajustes/AjustesScreen').then((m) => ({ Component: m.default })),
        },
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL },
)
