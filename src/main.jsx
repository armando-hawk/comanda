import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './app/App'
import './styles/global.css'

// El punto de entrada monta el router y mantiene la aplicación como una sola sesión web.
createRoot(document.querySelector('#root')).render(<HashRouter><App /></HashRouter>)
