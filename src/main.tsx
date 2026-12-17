import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { concepts, scenes } from './core/content.ts'
import { App } from './ui/App.tsx'
import './ui/theme.css'
import './ui/motion.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App concepts={concepts} scenes={scenes} />
    </BrowserRouter>
  </StrictMode>,
)
