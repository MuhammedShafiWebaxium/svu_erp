import { useEffect, type ReactNode } from 'react'
import { Dialog } from '@animate-ui/react/primitives/radix-ui/dialog'
import { GraduationCap, X } from 'lucide-react'

export function WorkspaceBrand({ portal }: { portal: 'Staff' | 'Student' }) {
  return <div className="workspace-brand">
    <span className="workspace-mark"><GraduationCap size={23} aria-hidden /></span>
    <div><strong>SVU Campus</strong><span>{portal} portal</span></div>
  </div>
}

export function WorkspaceNavigation({ open, onClose, children }: {
  open: boolean; onClose: () => void; children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const desktop = window.matchMedia('(min-width: 64rem)')
    const closeOnDesktop = () => { if (desktop.matches) onClose() }
    closeOnDesktop()
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [open, onClose])

  return <>
    <aside className="workspace-sidebar hidden lg:flex">{children}</aside>
    <Dialog.Root open={open} onOpenChange={value => { if (!value) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-overlay lg:hidden" />
        <Dialog.Content from="left" className="workspace-sidebar workspace-drawer"
          onCloseAutoFocus={event => {
            const trigger = document.querySelector<HTMLButtonElement>('button[aria-label="Toggle navigation"]')
            if (trigger?.getClientRects().length) {
              event.preventDefault()
              trigger.focus()
            }
          }}>
          <Dialog.Title className="sr-only">Campus navigation</Dialog.Title>
          <Dialog.Description className="sr-only">Choose a section of the campus portal.</Dialog.Description>
          <Dialog.Close className="workspace-drawer-close ui-icon-button" aria-label="Close navigation"><X size={18} /></Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </>
}

export function PageHeading({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return <header className="workspace-heading">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {actions && <div className="workspace-heading-actions">{actions}</div>}
  </header>
}
