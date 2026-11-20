import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './app/App'
import './styles/global.css'

createRoot(document.querySelector('#root')).render(<HashRouter><App /></HashRouter>)
