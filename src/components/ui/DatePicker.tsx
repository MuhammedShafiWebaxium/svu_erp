import { useEffect, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Popover } from '@animate-ui/react/primitives/radix-ui/popover'
import { DayPicker, type DateRange } from 'react-day-picker'
import 'react-day-picker/style.css'
import { Choice } from './Controls'

export function dateKey(date: Date) {
  const year = String(date.getFullYear()).padStart(4, '0')
  return [year, String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

function dateFromKey(key: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return undefined
  const date = new Date(key + 'T12:00:00')
  return !Number.isNaN(date.valueOf()) && dateKey(date) === key ? date : undefined
}

function parseField(text: string, mode: 'date' | 'month') {
  const raw = text.trim()
  if (mode === 'month') {
    const match = /^(\d{2})[/-]?(\d{4})$/.exec(raw)
    const key = match ? match[2] + '-' + match[1] : raw
    return dateFromKey(key + '-01') ? key : ''
  }
  const match = /^(\d{2})([/-]?)(\d{2})\2(\d{4})$/.exec(raw)
  const key = match ? [match[4], match[3], match[1]].join('-') : raw
  return dateFromKey(key) ? key : ''
}

function formatField(value: string, mode: 'date' | 'month') {
  if (!value) return ''
  const [year, month, day] = value.split('-')
  return mode === 'month' ? month + '/' + year : [day, month, year].join('/')
}

const monthNames = Array.from({ length: 12 }, (_, month) =>
  new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(2024, month, 1)))

type PickerProps = {
  defaultValue?: string
  id: string
  label: string
  name?: string
  mode?: 'date' | 'month'
  required?: boolean
  max?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  onValueChange?: (value: string) => void
}

export function DatePicker({ id, label, name, mode = 'date', required, max, onValueChange, defaultValue = '', ...accessibility }: PickerProps) {
  const [text, setText] = useState(() => formatField(defaultValue, mode))
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => max && dateFromKey(max) || new Date())
  const value = parseField(text, mode)
  const selected = dateFromKey(mode === 'month' ? value + '-01' : value)
  const latest = max ? dateFromKey(max) : undefined
  const endMonth = latest ?? new Date(new Date().getFullYear() + 25, 11)
  const startMonth = new Date(1900, 0)
  const years = Array.from({ length: endMonth.getFullYear() - 1899 }, (_, index) => 1900 + index).reverse()
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const lastMonthIndex = year === endMonth.getFullYear() ? endMonth.getMonth() : 11
  const step = mode === 'month' ? 12 : 1

  function write(next: string) {
    setText(next)
    onValueChange?.(parseField(next, mode))
  }

  function choose(date: Date) {
    const key = dateKey(date)
    write(formatField(mode === 'month' ? key.slice(0, 7) : key, mode))
    setOpen(false)
  }

  return <div className="campus-date-field">
    <input {...accessibility} type="text" className="ui-field" id={id} value={text} required={required}
      inputMode="numeric" placeholder={mode === 'month' ? 'MM/YYYY' : 'DD/MM/YYYY'}
      onChange={event => write(event.target.value)}
      onBlur={() => { if (value) setText(formatField(value, mode)) }} />
    {name && <input type="hidden" name={name} value={value} />}
    <Popover.Root open={open} onOpenChange={next => {
      if (next && selected) setMonth(selected > endMonth ? endMonth : selected < startMonth ? startMonth : selected)
      setOpen(next)
    }}>
      <Popover.Trigger type="button" className="ui-icon-button campus-date-trigger" aria-label={'Open calendar for ' + label}>
        <CalendarDays size={17} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="campus-calendar" aria-label={label + ' calendar'} align="end" sideOffset={7}>
          <div className={mode === 'date' ? 'campus-calendar-nav' : 'campus-month-header'}>
            <button type="button" className="ui-icon-button" aria-label={mode === 'date' ? 'Previous month' : 'Previous year'}
              disabled={mode === 'date' ? year === 1900 && monthIndex === 0 : year === 1900}
              onClick={() => setMonth(new Date(year, monthIndex - step, 1))}><ChevronLeft size={17} /></button>
            {mode === 'date' && <Choice label="Month" value={String(monthIndex)} menuClassName="campus-calendar-menu"
              options={monthNames.slice(0, lastMonthIndex + 1).map((label, index) => ({ label, value: String(index) }))}
              onValueChange={value => setMonth(new Date(year, Number(value), 1))} />}
            <Choice label="Year" value={String(year)} menuClassName="campus-calendar-menu"
              options={years.map(year => ({ label: String(year), value: String(year) }))}
              onValueChange={value => {
                const nextYear = Number(value)
                const nextMonth = nextYear === endMonth.getFullYear() ? Math.min(monthIndex, endMonth.getMonth()) : monthIndex
                setMonth(new Date(nextYear, nextMonth, 1))
              }} />
            <button type="button" className="ui-icon-button" aria-label={mode === 'date' ? 'Next month' : 'Next year'}
              disabled={year === endMonth.getFullYear() && (mode === 'month' || monthIndex >= lastMonthIndex)}
              onClick={() => {
                const next = new Date(year, monthIndex + step, 1)
                setMonth(next > endMonth ? endMonth : next)
              }}><ChevronRight size={17} /></button>
          </div>
          {mode === 'date' ? <DayPicker mode="single" selected={selected} onSelect={date => { if (date) choose(date) }}
            className="campus-calendar-single" month={month} onMonthChange={setMonth} hideNavigation
            startMonth={startMonth} endMonth={endMonth} weekStartsOn={1} autoFocus
            disabled={latest ? { after: latest } : undefined} /> : (
              <>
                <div className="campus-month-grid">
                  {monthNames.map((item, index) => {
                    const date = new Date(month.getFullYear(), index, 1)
                    return <button key={item} type="button" className="ui-button" disabled={date > endMonth}
                      aria-pressed={value === dateKey(date).slice(0, 7)} onClick={() => choose(date)}>{item}</button>
                  })}
                </div>
              </>
            )}
          <div className="campus-calendar-footer">
            <button type="button" className="ui-button" onClick={() => { write(''); setOpen(false) }}><X size={14} /> Clear</button>
            <button type="button" className="ui-button" disabled={Boolean(latest && dateKey(new Date()) > dateKey(latest))}
              onClick={() => choose(new Date())}>{mode === 'date' ? 'Today' : 'This month'}</button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  </div>
}

export type CalendarRange = { start: string; end: string }
const presets = ['Today', 'Last 7 days', 'Last 30 days', 'This month'] as const

export function DateRangePicker({ value, onChange, label = 'Date range' }: {
  value: CalendarRange; onChange: (range: CalendarRange) => void; label?: string
}) {
  const [open, setOpen] = useState(false)
  const [wide, setWide] = useState(false)
  const [draft, setDraft] = useState<DateRange>()
  const [month, setMonth] = useState(new Date())
  const [pickingEnd, setPickingEnd] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(min-width: 720px)')
    function sync() { setWide(media.matches) }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  function preset(option: typeof presets[number]) {
    const from = new Date()
    const to = new Date(from)
    if (option === 'Last 7 days') from.setDate(from.getDate() - 6)
    if (option === 'Last 30 days') from.setDate(from.getDate() - 29)
    if (option === 'This month') {
      from.setDate(1)
      to.setMonth(to.getMonth() + 1, 0)
    }
    setDraft({ from, to })
    setMonth(from)
    setPickingEnd(false)
  }

  const summary = value.start && value.end ? formatField(value.start, 'date') + ' - ' + formatField(value.end, 'date') : label
  return <Popover.Root open={open} onOpenChange={next => {
    if (next) {
      const from = dateFromKey(value.start)
      setDraft(from ? { from, to: dateFromKey(value.end) } : undefined)
      setMonth(from ?? new Date())
      setPickingEnd(false)
    }
    setOpen(next)
  }}>
    <Popover.Trigger type="button" className="ui-button"><CalendarDays size={17} aria-hidden />{summary}</Popover.Trigger>
    <Popover.Portal>
      <Popover.Content className="campus-calendar campus-range" aria-label={label} sideOffset={7} align="start">
        <div className="campus-range-presets">{presets.map(item =>
          <button key={item} type="button" className="ui-button" onClick={() => preset(item)}>{item}</button>)}</div>
        <DayPicker mode="range" selected={draft} onSelect={(_, day) => {
          const from = draft?.from
          if (pickingEnd && from) {
            setDraft(dateKey(day) < dateKey(from) ? { from: day, to: from } : { from, to: day })
          } else setDraft({ from: day, to: undefined })
          setPickingEnd(!pickingEnd)
        }} month={month} onMonthChange={setMonth} weekStartsOn={1} numberOfMonths={wide ? 2 : 1} />
        <p className="text-sm text-muted" aria-live="polite">{pickingEnd ? 'Select an end date.' : 'Select a start date or a preset.'}</p>
        <div className="campus-calendar-footer">
          <button type="button" className="ui-button" onClick={() => { onChange({ start: '', end: '' }); setOpen(false) }}>Clear</button>
          <button type="button" className="ui-button ui-primary" disabled={!draft?.from || !draft.to} onClick={() => {
            if (!draft?.from || !draft.to) return
            onChange({ start: dateKey(draft.from), end: dateKey(draft.to) })
            setOpen(false)
          }}>Apply range</button>
        </div>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
}
