import { useState, type FormEvent } from 'react'
import { ArrowDown, CircleCheck, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { FormError } from './ui/Controls'
import { useToast } from './ui/AppToasts'
import { checkpoints, currentStudentLevel, studentLevelUpdate, type StudentLevels } from '../lib/studentLevels'
import type { z } from 'zod'

type Update = z.infer<typeof studentLevelUpdate>

export default function StudentLevelControl({ studentId, name, levels, enrollment, enrollmentConfirmed, evaluated, onSaved }: {
  studentId: string; name: string; levels: StudentLevels; enrollment?: string; enrollmentConfirmed?: boolean; evaluated: boolean
  onSaved: (update: Update) => void
}) {
  const [open, setOpen] = useState(false)
  const [answer, setAnswer] = useState('')
  const [number, setNumber] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const notify = useToast()
  const current = currentStudentLevel(levels, enrollmentConfirmed)
  const [levelNumber, levelLabel] = current.split('. ')
  const checkpoint = checkpoints[Number(levelNumber) - 1]
  const complete = !levelLabel
  const next = checkpoint ? currentStudentLevel({ ...levels, [checkpoint.key]: true }, enrollmentConfirmed) : 'All levels complete'
  const nextNumber = next.split('. ')[0]
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || complete) return
    if (checkpoint && !answer) { setError('Select Yes or No.'); return }
    const parsed = studentLevelUpdate.safeParse(checkpoint
      ? { kind: 'checkpoint', key: checkpoint.key, completed: answer === 'true' }
      : { kind: 'enrollment', enrollment: number })
    if (!parsed.success) { setError(parsed.error.issues[0].message); return }
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/students', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ studentId, update: parsed.data }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not save the level.')
      onSaved(parsed.data)
      setOpen(false)
      notify('Student level updated')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the level.')
    } finally { setSaving(false) }
  }

  return <Dialog.Root open={open} onOpenChange={nextOpen => {
    if (saving) return
    if (nextOpen) {
      const status = checkpoint ? levels[checkpoint.key] : undefined
      setAnswer(status === undefined ? '' : String(status))
      setNumber(enrollment ?? '')
      setError('')
    }
    setOpen(nextOpen)
  }}>
    <Dialog.Trigger asChild>
      <button type="button" className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-current px-2.5 py-1 text-sm font-medium text-ink hover:bg-subtle"
        aria-label={'Manage levels for ' + name + ': ' + current}>
        {complete ? <CircleCheck size={16} aria-hidden="true" /> :
          <span className="grid size-5 place-items-center rounded bg-ink text-xs text-canvas" aria-hidden="true">{levelNumber}</span>}
        {levelLabel ?? current}
      </button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="ui-overlay ui-overlay-animated" />
      <Dialog.Content className="student-level-drawer">
        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            <header className="flex items-center justify-between gap-3">
              <Dialog.Title className="text-xl font-bold">{complete ? 'Student levels' : 'Upgrade student level'}</Dialog.Title>
              <Dialog.Close asChild>
                <button type="button" className="rounded-lg p-2 hover:bg-subtle" aria-label="Close" disabled={saving}><X size={18} /></button>
              </Dialog.Close>
            </header>
            <Dialog.Description className="flex items-center gap-3 font-semibold">
              <span className="grid size-11 place-items-center rounded-xl bg-subtle" aria-hidden="true">{initials}</span>{name}
            </Dialog.Description>
            <div className="rounded-xl border border-line bg-subtle p-3">
              <div className="rounded-lg border border-line bg-panel p-3">
                <p className="text-xs text-muted">Current level</p>
                <p className="font-semibold">{complete ? current : levelNumber + ' · ' + levelLabel}</p>
              </div>
              {!complete && <>
                <ArrowDown size={20} className="mx-auto my-1.5 text-muted" aria-hidden="true" />
                <div className="rounded-lg border border-line bg-panel p-3">
                  <p className="text-xs text-muted">Next level</p>
                  <p className="font-semibold">{next === 'All levels complete' ? next : 'Level ' + nextNumber}</p>
                </div>
              </>}
            </div>
            {checkpoint && <fieldset disabled={saving} className="space-y-2">
              <legend className="text-sm font-semibold">{checkpoint.question}</legend>
              {checkpoint.key === 'evaluationVerified' && <p className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                {evaluated && <CircleCheck size={17} className="text-emerald-600" aria-hidden="true" />}
                Evaluation status: {evaluated ? 'Completed' : 'Not completed'}
              </p>}
              <div className="flex gap-2">
                {[['true', 'Yes'], ['false', 'No']].map(([value, label]) => <label key={value}
                  className="flex flex-1 cursor-pointer items-center gap-2 rounded-lg border border-line p-2.5 text-sm has-checked:border-current">
                  <input type="radio" name="level-answer" value={value} checked={answer === value} onChange={() => setAnswer(value)} />{label}
                </label>)}
              </div>
            </fieldset>}
            {!checkpoint && !complete && <label className="block text-sm font-medium">Enrollment number
              <input className="ui-field mt-1" value={number} disabled={saving} maxLength={100} onChange={event => setNumber(event.target.value)} />
            </label>}
            <FormError>{error}</FormError>
          </div>
          <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">
            <Dialog.Close asChild><button type="button" className="ui-button" disabled={saving}>{complete ? 'Close' : 'Cancel'}</button></Dialog.Close>
            {!complete && <button type="submit" className="ui-button ui-primary"
              disabled={saving || (checkpoint ? !answer : !number.trim())}>
              {saving ? 'Saving…' : answer === 'false' ? 'Save as pending' : next === 'All levels complete' ? 'Complete levels' : 'Upgrade to Level ' + nextNumber}
            </button>}
          </footer>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
