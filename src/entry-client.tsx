import { AppThemeProvider } from './components/ui/Theme'
import { RouterProvider } from '@tanstack/react-router'
import { hydrateRoot, createRoot } from 'react-dom/client'
import { createRouter } from './router'

if (localStorage.getItem('svu-storage-version') !== 'postgres-v1') {
  for (const key of ['admin-key', 'staff-session', 'current-student', 'admin-preview-student']) localStorage.removeItem(key)
  localStorage.setItem('svu-storage-version', 'postgres-v1')
}

const router = createRouter()

const rootElement = document.getElementById('root')!

if (rootElement.innerHTML.trim().length > 0) {
  hydrateRoot(rootElement, <AppThemeProvider><RouterProvider router={router} /></AppThemeProvider>)
} else {
  createRoot(rootElement).render(<AppThemeProvider><RouterProvider router={router} /></AppThemeProvider>)
}
