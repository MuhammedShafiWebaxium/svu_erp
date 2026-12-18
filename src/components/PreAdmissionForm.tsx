import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Building2, ClipboardList, GraduationCap, UserRound } from 'lucide-react'
import {
  academicStandings, academicSystems, educationModes, faculties, genders, preAdmissionSchema,
  programmeDurations, programmeLevels, programmes, yesNo, type PreAdmissionDetails, type PreAdmissionField,
} from '../lib/preAdmission'
import { Choice, FormError } from './ui/Controls'
import { PhoneField } from './ui/PhoneField'
import { useToast } from './ui/AppToasts'
import { SearchableChoice } from './ui/SearchableChoice'
import { DatePicker, dateKey } from './ui/DatePicker'
import { Country, State } from 'country-state-city'

const countries = Country.getAllCountries()
  .map(country => ({ value: country.isoCode, label: country.name }))
  .sort((a, b) => a.label.localeCompare(b.label))

type Field = {
  name: PreAdmissionField
  label: string
  choices?: readonly string[]
  type?: 'date' | 'email' | 'tel' | 'month' | 'address' | 'year'
  optional?: boolean
}
const sections: { title: string; icon: typeof UserRound; fields: Field[] }[] = [
  { title: 'Personal Information', icon: UserRound, fields: [
    { name: 'fullName', label: 'Full name (as per official records)' },
    { name: 'fatherName', label: "Father's name" },
    { name: 'motherName', label: "Mother's name" },
    { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
    { name: 'gender', label: 'Gender', choices: genders, optional: true },
    { name: 'nationality', label: 'Nationality' },
    { name: 'governmentId', label: 'Government ID / Identification number' },
    { name: 'email', label: 'Email address', type: 'email' },
    { name: 'mobile', label: 'Mobile number with country code', type: 'tel' },
    { name: 'emergencyContact', label: 'Emergency contact number', type: 'tel' },
    { name: 'permanentAddress', label: 'Permanent address', type: 'address' },
    { name: 'residentialAddress', label: 'Current residential address', type: 'address' },
  ] },
  { title: 'Admission and Programme Information', icon: ClipboardList, fields: [
    { name: 'faculty', label: 'Faculty / School', choices: faculties },
    { name: 'programme', label: 'Programme applied for', choices: programmes },
    { name: 'programmeLevel', label: 'Programme level', choices: programmeLevels },
  ] },
  { title: 'Previous Institution / University Identification', icon: Building2, fields: [
    { name: 'institutionName', label: 'Name of previous institution / university' },
    { name: 'institutionCountry', label: 'Country' },
    { name: 'institutionState', label: 'State / Province' },
    { name: 'educationMode', label: 'Mode of education', choices: educationModes },
    { name: 'academicSystem', label: 'Academic system', choices: academicSystems },
    { name: 'creditSystem', label: 'Credit system followed', choices: yesNo },
    { name: 'gradingSystem', label: 'Grading system followed', choices: yesNo },
  ] },
  { title: 'Previous Academic Programme Details', icon: GraduationCap, fields: [
    { name: 'previousProgramme', label: 'Previous programme name', choices: programmes },
    { name: 'programmeDuration', label: 'Programme duration', choices: programmeDurations },
    { name: 'academicStartYear', label: 'Academic period: start year', type: 'year' },
    { name: 'academicEndYear', label: 'Academic period: end year', type: 'year' },
    { name: 'lastExamination', label: 'Last examination appeared (month and year)', type: 'month' },
    { name: 'academicStanding', label: 'Academic standing', choices: academicStandings },
  ] },
]

type Issue = { field: PropertyKey | undefined; message: string }
function ApplicationField({ field, error, countryCode, onCountryChange }: {
  field: Field; error?: string; countryCode: string; onCountryChange: (code: string) => void
}) {
  const { name, label, type, optional, choices } = field
  const id = 'pre-admission-' + name
  const hintId = id + '-error'
  const fieldProps = { name, id, required: !optional, 'aria-invalid': Boolean(error), 'aria-describedby': error ? hintId : undefined }
  const options = choices?.map(value => ({ value, label: value })) ?? []
  if (optional && choices) options.unshift({ value: 'none', label: 'Not specified' })
  const states = name === 'institutionState' && countryCode
    ? State.getStatesOfCountry(countryCode).map(state => ({ value: state.name, label: state.name }))
      .sort((a, b) => a.label.localeCompare(b.label))
    : []
  return <div className="min-w-0 space-y-1">
    <label className="block text-sm font-medium" htmlFor={id}>{label}{optional && <span className="ml-1 text-xs text-muted">(optional)</span>}</label>
    {name === 'institutionCountry' ? <>
      <SearchableChoice id={id} label={label} onValueChange={onCountryChange} options={countries}
        aria-invalid={fieldProps['aria-invalid']} aria-describedby={fieldProps['aria-describedby']} />
      <input type="hidden" name={name} value={countries.find(country => country.value === countryCode)?.label ?? ''} />
    </> : name === 'institutionState' ? (
      <SearchableChoice key={countryCode} {...fieldProps} label={label} disabled={!countryCode}
        options={states.length ? states : [{ value: 'Not applicable', label: 'Not applicable' }]} />
    ) : choices ? <Choice {...fieldProps} label={label} options={options} />
      : type === 'tel' ? <PhoneField {...fieldProps} label={label} defaultCountry="IN" />
      : type === 'date' || type === 'month' ? <DatePicker {...fieldProps} label={label} mode={type} max={dateKey(new Date())} />
      : type === 'address' ? <textarea {...fieldProps} className="ui-field resize-y" rows={3} maxLength={1000} />
        : <input {...fieldProps} className="ui-field" type={type === 'year' ? 'text' : type ?? 'text'}
            maxLength={type === 'year' ? 4 : undefined} inputMode={type === 'year' ? 'numeric' : undefined}
            placeholder={type === 'year' ? 'YYYY' : undefined} />}
    {error && <p id={hintId} className="text-sm text-rose-500">{error}</p>}
  </div>
}

export function PreAdmissionForm() {
  const notify = useToast()
  const [countryCode, setCountryCode] = useState('')
  const navigate = useNavigate()
  const [issues, setIssues] = useState<Issue[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const submitted = useRef(false)

  function showIssues(next: Issue[]) {
    setIssues(next)
    setError('Check the highlighted fields and try again.')
    if (next[0]?.field) document.getElementById('pre-admission-' + String(next[0].field))?.focus()
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitted.current) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (data.gender === 'none') delete data.gender
    const input = preAdmissionSchema.safeParse(data)
    if (!input.success) {
      showIssues(input.error.issues.map(issue => ({ field: issue.path[0], message: issue.message })))
      return
    }
    submitted.current = true
    setSaving(true)
    setError('')
    setIssues([])
    try {
      const response = await fetch('/api/pre-admissions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input.data),
      })
      const result = await response.json()
      if (!response.ok || !result.id) {
        if (result.issues?.length) showIssues(result.issues)
        else setError(result.error || 'Could not save the application.')
        return
      }
      await navigate({ to: '/pre-admissions', search: {} })
      notify('Pre-admission application saved')
    } catch {
      setError('Could not save the application. Check your connection and try again.')
    } finally {
      submitted.current = false
      setSaving(false)
    }
  }

  return <form noValidate onSubmit={save} className="space-y-5">
    {sections.map(({ title, fields, icon: Icon }) => (
      <fieldset key={title} className="min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-6">
        <legend className="px-2 text-base font-semibold text-ink">
          <span className="inline-flex items-center gap-2"><Icon size={18} className="shrink-0 text-[#ed143d]" aria-hidden />{title}</span>
        </legend>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {fields.map(field => <ApplicationField key={field.name} field={field}
            countryCode={countryCode} onCountryChange={setCountryCode}
            error={issues.find(issue => issue.field === field.name)?.message} />)}
        </div>
      </fieldset>
    ))}
    <FormError>{error}</FormError>
    <div className="flex flex-wrap justify-end gap-3">
      <Link className="ui-button" to="/pre-admissions" search={{}}>Cancel</Link>
      <button type="submit" disabled={saving} className="ui-button ui-primary">{saving ? 'Saving...' : 'Save pre admission'}</button>
    </div>
  </form>
}

export function PreAdmissionRecord({ application }: { application: PreAdmissionDetails }) {
  return <div className="mt-5 space-y-5">
    {application.admissionBatch && <p className="text-sm">Admission batch: {application.admissionBatch}</p>}
    {sections.map(({ title, fields }) => <section key={title} className="border-t border-line pt-4">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      <dl className="grid gap-3 sm:grid-cols-2">
        {fields.map(({ name, label }) => <div key={name} className="min-w-0">
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="break-words whitespace-pre-wrap text-sm">{application[name] || 'Not specified'}</dd>
        </div>)}
      </dl>
    </section>)}
  </div>
}
