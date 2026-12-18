import { AuthField, AuthLayout } from './ui/AuthLayout'
import { adminLoginSchema, formError } from '../lib/formSchemas'
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { LockKeyhole, Mail } from 'lucide-react'

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    const result = adminLoginSchema.safeParse({ email, password });
    setErrorMsg(null);
    if (!result.success) { setErrorMsg(formError(result.error)); return; }
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result.data),
      });
      const data = await res.json();
      if (data.success) {
        localStorage.removeItem('current-student');
        localStorage.setItem('staff-session', '1');

        localStorage.removeItem('admin-key');
        navigate({ to: '/' });
      } else {
        setErrorMsg(data.error || 'Invalid staff credentials.');
      }
    } catch (err) {
      setErrorMsg(`Connection error: ${(err as Error).message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return <AuthLayout staff error={errorMsg} busy={isLoading} onSubmit={handleSubmit}>
    <AuthField id="email" icon={Mail} label="Staff email address" type="email" autoComplete="username"
      value={email} onChange={event => setEmail(event.target.value)} required />
    <AuthField id="password" icon={LockKeyhole} label="Password" type="password" autoComplete="current-password"
      value={password} onChange={event => setPassword(event.target.value)} required />
  </AuthLayout>
}
