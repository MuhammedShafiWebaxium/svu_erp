import { useState, type InputHTMLAttributes } from 'react'
import { Popover } from '@animate-ui/react/primitives/radix-ui/popover'
import { Check, ChevronDown, Globe2 } from 'lucide-react'
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js'

const flagImages = import.meta.glob<string>('/node_modules/flag-icons/flags/4x3/*.svg', {
  eager: true, import: 'default', query: '?url&no-inline',
})
const names = new Intl.DisplayNames(['en'], { type: 'region' })
const countries = getCountries().map(code => ({
  code, name: names.of(code) ?? code, dial: '+' + getCountryCallingCode(code),
  flag: flagImages['/node_modules/flag-icons/flags/4x3/' +
    (code === 'AC' ? 'sh-ac' : code === 'TA' ? 'sh-ta' : code.toLowerCase()) + '.svg'],
})).sort((a, b) => a.name.localeCompare(b.name, 'en'))

function CountryFlag({ country }: { country: (typeof countries)[number] }) {
  return country.flag
    ? <img className="phone-flag" src={country.flag} width={20} height={15} alt="" />
    : <span className="phone-iso" aria-hidden>{country.code}</span>
}

type Props = Pick<InputHTMLAttributes<HTMLInputElement>, 'id' | 'name' | 'required' | 'aria-invalid' | 'aria-describedby'> & {
  label: string
  defaultCountry?: CountryCode
  onValueChange?: (value: string) => void
}

export function PhoneField({ name, label, defaultCountry, onValueChange, ...inputProps }: Props) {
  const [country, setCountry] = useState(defaultCountry)
  const [number, setNumber] = useState('')
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = countries.find(item => item.code === country)
  const search = query.trim().toLowerCase()
  const matching = countries.filter(item => item.name.toLowerCase().includes(search) ||
    item.code.toLowerCase() === search || item.dial.includes(search))

  function update(raw: string, region = country) {
    const input = raw.trim()
    const parsed = parsePhoneNumberFromString(input, { defaultCountry: region, extract: false })
    const next = parsed?.isValid() && !parsed.ext ? parsed.number : input.startsWith('+') || !region || !input
      ? input : '+' + getCountryCallingCode(region) + ' ' + input
    setNumber(raw)
    setValue(next)
    onValueChange?.(next)
  }

  function choose(code: CountryCode) {
    const previous = number.trim().startsWith('+') ? parsePhoneNumberFromString(number) : undefined
    setCountry(code)
    update(previous?.nationalNumber ?? number, code)
    setOpen(false)
  }

  return <div className="phone-field">
    <Popover.Root open={open} onOpenChange={next => { setOpen(next); if (!next) setQuery('') }}>
      <Popover.Trigger type="button" className="ui-field phone-code"
        aria-label={label + ' country code' + (selected ? ': ' + selected.name + ' (' + selected.dial + ')' : '')}>
        {selected ? <><CountryFlag country={selected} /><span>{selected.dial}</span></> : <><Globe2 size={16} aria-hidden />Code</>}
        <ChevronDown size={14} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} aria-label={'Choose country code for ' + label} className="phone-menu">
          <input className="ui-field" type="search" aria-label="Search countries" value={query}
            placeholder="Search country or code" onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              if (matching.length === 1) choose(matching[0].code)
            }} />
          <div className="phone-options">
            {matching.map(item => <button type="button" key={item.code} aria-pressed={country === item.code}
              onClick={() => choose(item.code)} className="phone-option">
              <CountryFlag country={item} />
              <span>{item.name}</span><span className="phone-dial">{item.dial}</span>
              {country === item.code && <Check size={15} aria-hidden />}
            </button>)}
            {!matching.length && <p role="status" className="p-2 text-sm text-muted">No matching countries.</p>}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    <input {...inputProps} className="ui-field" type="tel" autoComplete="tel" placeholder="Phone number"
      value={number} onChange={event => update(event.target.value)}
      onBlur={() => {
        if (!number.trim().startsWith('+')) return
        const parsed = parsePhoneNumberFromString(number, { extract: false })
        if (parsed?.isValid() && parsed.country && !parsed.ext) {
          setCountry(parsed.country)
          update(parsed.formatNational(), parsed.country)
        }
      }} />
    {name && <input type="hidden" name={name} value={value} />}
  </div>
}
