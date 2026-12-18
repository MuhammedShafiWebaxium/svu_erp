import { ToggleGroup } from '@animate-ui/react/primitives/radix-ui/toggle-group'
import { AlertDialog, Dialog, Select as RadixSelect } from 'radix-ui'
import { Select as AnimatedSelect } from '@animate-ui/react/primitives/radix-ui/select'
import { Check, ChevronDown, ChevronUp, CircleAlert, X } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

type ChoiceProps = {
  disableMenuAnimation?: boolean
  disabled?: boolean
  menuClassName?: string
  label: string
  id?: string
  required?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  name?: string
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  options: readonly { value: string; label: string }[]
}

export function Choice({ label, id, options, menuClassName, disableMenuAnimation, 'aria-invalid': invalid, 'aria-describedby': describedBy, ...props }: ChoiceProps) {
  const Select = disableMenuAnimation ? RadixSelect : AnimatedSelect
  return <Select.Root {...props}>
    <Select.Trigger id={id} className="ui-field ui-choice" aria-label={label} aria-invalid={invalid} aria-describedby={describedBy}>
      <Select.Value placeholder="Select an option" />
      <Select.Icon asChild><ChevronDown size={16} aria-hidden /></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className={menuClassName ? 'ui-menu ' + menuClassName : 'ui-menu'} position="popper" sideOffset={6}>
        <Select.ScrollUpButton className="ui-select-scroll"><ChevronUp size={14} /></Select.ScrollUpButton>
        <Select.Viewport>
          {options.map(option => <Select.Item key={option.value} value={option.value} className="ui-option">
            <Select.ItemText>{option.label}</Select.ItemText>
            <Select.ItemIndicator><Check size={15} aria-hidden /></Select.ItemIndicator>
          </Select.Item>)}
        </Select.Viewport>
        <Select.ScrollDownButton className="ui-select-scroll"><ChevronDown size={14} /></Select.ScrollDownButton>
      </Select.Content>
    </Select.Portal>
  </Select.Root>
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null
  return <div className="ui-error" role="alert"><CircleAlert size={17} aria-hidden /><span>{children}</span></div>
}

export function ConfirmAction({ trigger, title, description, action, onConfirm, open, onOpenChange }: {
  trigger?: ReactElement; title: string; description: string; action: string; onConfirm: () => void
  open?: boolean; onOpenChange?: (open: boolean) => void
}) {
  return <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>}
    <AlertDialog.Portal>
      <AlertDialog.Overlay className="ui-overlay ui-overlay-animated" />
      <AlertDialog.Content className="ui-dialog">
        <AlertDialog.Title className="ui-dialog-title">{title}</AlertDialog.Title>
        <AlertDialog.Description className="ui-dialog-description">{description}</AlertDialog.Description>
        <div className="ui-dialog-actions">
          <AlertDialog.Cancel className="ui-button">Cancel</AlertDialog.Cancel>
          <AlertDialog.Action className="ui-button ui-primary" onClick={onConfirm}>{action}</AlertDialog.Action>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Portal>
  </AlertDialog.Root>
}

export function Modal({ open, onOpenChange, trigger, title, description, children, wide, headerIcon }: {
  open: boolean; onOpenChange: (open: boolean) => void; trigger: ReactElement; title: string; description: string; children: ReactNode; wide?: boolean
  headerIcon?: ReactNode
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="ui-overlay ui-overlay-animated" />
      <Dialog.Content className={wide ? 'ui-dialog ui-dialog-wide' : 'ui-dialog'}>
        <div className={headerIcon ? 'flex items-center gap-4 border-b border-line pb-4' : undefined}>
          {headerIcon && <span aria-hidden="true" className="shrink-0 border-r border-line pr-4 text-ink">{headerIcon}</span>}
          <div className="min-w-0">
            <Dialog.Title className="ui-dialog-title">{title}</Dialog.Title>
            <Dialog.Description className="ui-dialog-description">{description}</Dialog.Description>
          </div>
        </div>
        <Dialog.Close className="ui-dialog-close" aria-label="Close"><X size={18} /></Dialog.Close>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

export function SegmentedFilter({ label, value, options, onChange }: {
  label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void
}) {
  return <ToggleGroup.Root type="single" className="ui-segmented" aria-label={label} value={value}
    onValueChange={next => { if (next) onChange(next) }}>
    {options.map(option => <ToggleGroup.Item key={option.value} value={option.value} className="ui-segment">
      {option.label}
    </ToggleGroup.Item>)}
  </ToggleGroup.Root>
}
