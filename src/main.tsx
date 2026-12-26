import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { followKeyboard } from './keyboard'
import { App } from './ui/App'
import './style.css'

followKeyboard()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
