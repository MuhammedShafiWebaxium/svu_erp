import { AnimateUIProvider } from '@animate-ui/react/provider'
import { MotionConfig } from 'motion/react'
import { ThemeProvider, useTheme } from 'next-themes'
import { DropdownMenu } from '@animate-ui/react/primitives/radix-ui/dropdown-menu'
import { Check, Monitor, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'

export function AppThemeProvider({ children }: { children: ReactNode }) {
  return <ThemeProvider attribute="data-theme" storageKey="university-theme" defaultTheme="system" enableSystem disableTransitionOnChange>
    <MotionConfig reducedMotion="user"><AnimateUIProvider reducedMotion="user">{children}</AnimateUIProvider></MotionConfig>
  </ThemeProvider>
}

export function useCampusTheme() {
  const { resolvedTheme } = useTheme()
  return resolvedTheme === 'dark' ? 'dark' : 'light'
}

const options = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

export function ThemeMenu() {
  const { theme, setTheme } = useTheme()
  const Icon = options.find(option => option.value === theme)?.icon ?? Monitor
  return <DropdownMenu.Root>
    <DropdownMenu.Trigger className="ui-icon-button" aria-label="Theme">
      <Icon size={19} aria-hidden />
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content className="ui-menu ui-theme-menu" align="end" sideOffset={8}>
        <DropdownMenu.RadioGroup value={theme ?? 'system'} onValueChange={setTheme}>
          {options.map(({ value, label, icon: ItemIcon }) => (
            <DropdownMenu.RadioItem key={value} value={value} className="ui-option">
              <span className="flex items-center gap-2"><ItemIcon size={16} aria-hidden />{label}</span>
              <DropdownMenu.ItemIndicator><Check size={15} aria-hidden /></DropdownMenu.ItemIndicator>
            </DropdownMenu.RadioItem>
          ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
}
