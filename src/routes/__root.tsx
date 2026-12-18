import { Outlet, createRootRoute } from '@tanstack/react-router'
import { AppToasts } from '../components/ui/AppToasts'
import '../styles.css'

export const Route = createRootRoute({
  component: () => <AppToasts><Outlet /></AppToasts>,
})
