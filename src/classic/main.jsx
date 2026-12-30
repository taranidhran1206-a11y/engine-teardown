import { createRoot } from 'react-dom/client'
import './classic.css'
import { setState } from '../store.js'
import App from './App.jsx'

setState({ paint: 'portimao' })
requestAnimationFrame(() => setTimeout(() => createRoot(document.getElementById('root')).render(<App />), 30))
