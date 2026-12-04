import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { getNativePlatform } from './utils/appUpdater'
import './styles/theme.css'
import './styles/exhibits.css'

if (getNativePlatform() === 'android') document.documentElement.dataset.nativeAndroid = ''
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

