import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import { createLocalGroupStore } from './data/localGroupStore'
import { StoreProvider } from './data/StoreContext'
import './index.css'

// Fase A de la spec 003: `?estilo=a|b|c` elige la dirección de estilo. Se lee una vez al cargar y
// queda solo en memoria (un atributo de <html>); no se guarda en el navegador. Sin parámetro, la A.
const estilo = new URLSearchParams(window.location.search).get('estilo')
if (estilo === 'b' || estilo === 'c') document.documentElement.dataset.estilo = estilo

const store = createLocalGroupStore()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StoreProvider>
  </StrictMode>,
)
