import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { followKeyboard } from './keyboard'
import { App } from './ui/App'
import './style.css'
import './social.css'
import './settings.css'
import { applyColors } from './theme'

followKeyboard()
applyColors()
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
