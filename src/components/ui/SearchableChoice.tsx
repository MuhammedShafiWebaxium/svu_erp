import { useState } from 'react'
import { Popover } from '@animate-ui/react/primitives/radix-ui/popover'
import { Check, ChevronDown } from 'lucide-react'

type Option = { value: string; label: string }

export function SearchableChoice({ id, label, name, options, disabled, onValueChange, 'aria-invalid': invalid, 'aria-describedby': describedBy }: {
  id: string
  label: string
  name?: string
  options: readonly Option[]
  disabled?: boolean
  onValueChange?: (value: string) => void
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}) {
  const [value, setValue] = useState('')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const search = query.trim().toLowerCase()
  const matches = options.filter(option =>
    option.label.toLowerCase().includes(search) || option.value.toLowerCase() === search)
  const selected = options.find(option => option.value === value)

  function choose(option: Option) {
    setValue(option.value)
    onValueChange?.(option.value)
    setOpen(false)
  }

  return <Popover.Root open={open} onOpenChange={next => {
    setOpen(next)
    if (next) setQuery('')
  }}>
    <Popover.Trigger id={id} type="button" className="ui-field ui-choice" disabled={disabled}
      aria-label={label} aria-invalid={invalid} aria-describedby={describedBy}>
      <span className="min-w-0 truncate">{selected?.label ?? 'Select an option'}</span>
      <ChevronDown size={16} className="shrink-0" aria-hidden />
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="phone-menu" align="start" sideOffset={6} aria-label={'Choose ' + label}>
        <input type="search" className="ui-field" aria-label={'Search ' + label}
          placeholder="Search options" value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault()
              if (matches.length === 1) choose(matches[0])
            }
          }} />
        <div className="phone-options">
          {matches.map(option => <button key={option.value} type="button" className="phone-option"
            aria-pressed={option.value === value} onClick={() => choose(option)}>
            <span className="flex-1">{option.label}</span>
            {option.value === value && <Check size={15} aria-hidden />}
          </button>)}
          {!matches.length && <p className="p-2 text-sm text-muted" role="status">No matching options.</p>}
        </div>
      </Popover.Content>
    </Popover.Portal>
    {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
  </Popover.Root>
}
