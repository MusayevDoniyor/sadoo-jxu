'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Lock, Mail } from 'lucide-react';
import { Alert, Field } from '../../components/ui';
import { apiBase } from '../../lib/api';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(`${apiBase}/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) throw new Error(res.status === 429 ? 'Juda ko‘p urinish. Keyinroq qayta urining.' : 'Email yoki parol noto‘g‘ri.');
      setPassword('');
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setPassword('');
      setError(err instanceof TypeError ? 'Server bilan aloqa yo‘q.' : err instanceof Error ? err.message : 'Kirishda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-head">
          <div className="brand-logo">
            <Image src="/logo-mark.png" alt="" width={48} height={48} priority />
          </div>
          <div>
            <h1>SADOO Admin</h1>
            <p className="muted">Tizimga kirish</p>
          </div>
        </div>
        {error && <Alert>{error}</Alert>}
        <div className="form">
          <Field label="Email">
            <div className="input-icon">
              <Mail size={16} />
              <input type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="username" placeholder="admin@example.uz" autoFocus />
            </div>
          </Field>
          <Field label="Parol">
            <div className="input-icon">
              <Lock size={16} />
              <input type="password" className="input" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} maxLength={128} autoComplete="current-password" placeholder="••••••••" />
            </div>
          </Field>
        </div>
        <button type="submit" className="btn primary" disabled={loading}>
          {loading ? 'Tekshirilmoqda…' : 'Kirish'}
        </button>
      </form>
    </main>
  );
}
