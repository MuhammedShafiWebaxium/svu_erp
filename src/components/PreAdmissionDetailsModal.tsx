import { useEffect, useState, type ReactElement } from 'react'
import { PreAdmissionRecord } from './PreAdmissionForm'
import { FormError, Modal } from './ui/Controls'
import type { PreAdmissionDetails } from '../lib/preAdmission'

export default function PreAdmissionDetailsModal({ id, name, trigger }: { id: string; name: string; trigger: ReactElement }) {
  const [open, setOpen] = useState(false)
  const [application, setApplication] = useState<PreAdmissionDetails>()
  const [error, setError] = useState('')
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    fetch('/api/pre-admissions?' + new URLSearchParams({ id }), { signal: controller.signal })
      .then(async response => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Could not load the application.')
        if (!controller.signal.aborted) setApplication(result.application)
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message) })
    return () => controller.abort()
  }, [open, id])
  return <Modal open={open} onOpenChange={value => { setOpen(value); setError(''); setApplication(undefined) }}
    title={name} description="Pre admission application" wide
    trigger={trigger}>
    {error ? <FormError>{error}</FormError> : application ? <PreAdmissionRecord application={application} /> : <p className="mt-5" role="status">Loading application...</p>}
  </Modal>
}
