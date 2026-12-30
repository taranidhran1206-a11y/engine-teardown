import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App.jsx'

// Let the first words paint before the engine is built.
requestAnimationFrame(() => setTimeout(() => createRoot(document.getElementById('root')).render(<App />), 30))
