import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import './data/installPrompt' // escucha desde el arranque el aviso de que se puede instalar
import { openStore } from './data/openStore'
import { watchVersions } from './data/savedApp'
import { StoreProvider } from './data/StoreContext'
import { Entrada } from './screens/Entrada'
import './index.css'

watchVersions()
const store = openStore()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {store ? (
      <StoreProvider store={store}>
        <Entrada>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </Entrada>
      </StoreProvider>
    ) : (
      <p className="p-6">A esta versión de la app le faltan datos de configuración. Están en .env.example.</p>
    )}
  </StrictMode>,
)
