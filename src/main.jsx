// Source file: provides main code used by this application.
// POS start: index.html gives React a root; React mounts App; App selects the page route.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/work-sans'
import '@fontsource-variable/material-symbols-outlined/wght.css'
import './index.css'
import './styles/theme.css'
import { ThemeProvider } from './theme/ThemeProvider.jsx'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider><App /></ThemeProvider>
  </StrictMode>,
)
