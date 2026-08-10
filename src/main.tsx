import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/globals.css'
import App from './App.tsx'

// Em desenvolvimento não existe service worker. Se algum ficou instalado de
// uma sessão anterior, ele é removido aqui junto com seus caches — senão volta
// a servir um index.html sem os scripts quando o servidor de dev cai, e a
// página abre em branco.
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registros) => {
    for (const registro of registros) registro.unregister()
  })
  caches?.keys().then((chaves) => {
    for (const chave of chaves) caches.delete(chave)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
