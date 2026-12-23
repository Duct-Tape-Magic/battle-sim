import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App.tsx'
import { keepSaves } from './ui/device.ts'
import './ui/styles.css'

const root = document.getElementById('root')
if (!root) throw new Error('The page is missing its #root element.')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

keepSaves()
// The published game keeps its files, so that it opens with no internet (tools/offline.ts). Without this it still plays.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => undefined))
}
