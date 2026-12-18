import { Link } from '@tanstack/react-router'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowRight, LoaderCircle, type LucideIcon } from 'lucide-react'
import type { FormEvent, InputHTMLAttributes, ReactNode } from 'react'
import { FormError } from './Controls'
import { ThemeMenu } from './Theme'

export function AuthLayout({ staff, children, error, busy, onSubmit }: {
  staff?: boolean; children: ReactNode; error: string | null; busy: boolean; onSubmit: (e: FormEvent<HTMLFormElement>) => void
}) {
  const reduceMotion = useReducedMotion()
  return <main className="auth-layout">
    <div className="auth-brand-panel">
      <img src="/image/svu.jpg" alt="" />
      <div className="auth-brand-copy">
        <img src="/image/svu-mark.svg" alt="" width={48} height={48} />
        <p>Swami Vivekanand<br />University</p>
      </div>
    </div>
    <div className="auth-content">
      <div className="auth-utility"><ThemeMenu /></div>
      <motion.div className="auth-form-panel" initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: 'easeOut' }}>
        <h1>{staff ? 'Staff sign in' : 'Student sign in'}</h1>
        <p>{staff ? 'Use your university staff account.' : 'Use your registered mobile number and date of birth.'}</p>
        <form className="auth-form" onSubmit={onSubmit} noValidate>
          <FormError>{error}</FormError>
          {children}
          <button className="ui-button ui-primary auth-submit" type="submit" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign in'}
            {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden /> : <ArrowRight size={17} aria-hidden />}
          </button>
        </form>
        <div className="auth-switch">
          {staff ? <Link to="/login">Student sign in <ArrowRight size={15} /></Link>
            : <Link to="/admin/login">Staff sign in <ArrowRight size={15} /></Link>}
        </div>
      </motion.div>
    </div>
  </main>
}

export function AuthField({ label, icon: Icon, ...props }: InputHTMLAttributes<HTMLInputElement> & {label: string; icon: LucideIcon}) {
  return <div className="auth-input">
    <label htmlFor={props.id}>{label}</label>
    <div><Icon size={17} aria-hidden /><input className="ui-field" {...props} /></div>
  </div>
}
