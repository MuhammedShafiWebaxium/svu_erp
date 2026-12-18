import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Toast } from 'radix-ui'
import { Check, CircleAlert, Info, X } from 'lucide-react'

type Tone = 'success' | 'error' | 'info'
type Notice = { id: number; message: string; tone: Tone }
const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {})
let sequence = 0

export function useToast() {
  return useContext(ToastContext)
}

export function AppToasts({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([])
  const notify = useCallback((message: string, tone: Tone = 'success') => {
    const notice = { id: ++sequence, message, tone }
    setNotices(previous => [...previous.slice(-2), notice])
  }, [])
  return <ToastContext.Provider value={notify}>
    <Toast.Provider duration={4500} swipeDirection="right">
      {children}
      {notices.map(({ id, message, tone }) => {
        const Icon = tone === 'success' ? Check : tone === 'error' ? CircleAlert : Info
        return <Toast.Root key={id} className="app-toast" data-tone={tone} onOpenChange={open => {
          if (!open) setNotices(previous => previous.filter(notice => notice.id !== id))
        }}>
          <span className="app-toast-icon"><Icon size={18} aria-hidden /></span>
          <Toast.Title className="app-toast-message">{message}</Toast.Title>
          <Toast.Close className="app-toast-close" aria-label="Dismiss notification"><X size={16} aria-hidden /></Toast.Close>
        </Toast.Root>
      })}
      <Toast.Viewport className="app-toast-viewport" />
    </Toast.Provider>
  </ToastContext.Provider>
}
