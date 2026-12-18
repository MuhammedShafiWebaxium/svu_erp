import { AuthLayout } from './ui/AuthLayout'
import { DatePicker, dateKey } from './ui/DatePicker'
import { PhoneField } from './ui/PhoneField'
import { studentLoginSchema, formError } from '../lib/formSchemas'
import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';

export default function LoginPage() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: { preventDefault(): void }) => {
    e.preventDefault();
    const result = studentLoginSchema.safeParse({ phone, dob });
    setErrorMsg(null);
    if (!result.success) { setErrorMsg(formError(result.error)); return; }
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/student-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result.data),
      });
      const data = await res.json();
      if (data.success && data.student) {
        localStorage.removeItem('staff-session');
        localStorage.setItem('current-student', JSON.stringify(data.student));
        navigate({ to: '/' });
      } else {
        setErrorMsg(data.error || 'Invalid SVU student phone number or date of birth.');
      }
    } catch (err) {
      setErrorMsg(`Connection error: ${(err as Error).message}`);
    } finally {
      setIsLoading(false);
    }
  };

  return <AuthLayout error={errorMsg} busy={isLoading} onSubmit={handleSubmit}>
    <div className="auth-input">
      <label htmlFor="phone">Mobile / WhatsApp number</label>
      <PhoneField id="phone" label="Mobile / WhatsApp number" onValueChange={setPhone} required />
    </div>
    <div className="auth-input">
      <label htmlFor="dob">Date of birth</label>
      <DatePicker id="dob" label="Date of birth" max={dateKey(new Date())}
        onValueChange={value => setDob(value.split('-').reverse().join(''))} required />
    </div>
  </AuthLayout>
}
